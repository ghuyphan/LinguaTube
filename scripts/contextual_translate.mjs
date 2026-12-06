#!/usr/bin/env node
/**
 * Contextual Dual-Subtitle Translator & Batch Assembler (scripts/contextual_translate.mjs)
 * --------------------------------------------------------------------------------------
 * Replaces naive cue-by-cue / raw MT scripts with sliding-window contextual translation:
 *   1) `--prepare`: splits `server/transcripts_cache/{videoId}_{lang}.ai.json` into overlapping
 *      dialogue windows (prev_context + active cues + next_context) bundled with glossary &
 *      speaker/register notes so an LLM/subagent translates each line in full conversational context.
 *   2) `--assemble`: merges translated batch outputs, enforces glossary canonical spellings &
 *      source-script leak checks, and emits `/tmp/{videoId}_{tgt}.json` ready for `verify_and_publish.js`.
 *   3) `--auto-llm`: (optional, when GEMINI_API_KEY or OPENAI_API_KEY is exported) translates those
 *      same contextual windows directly via LLM with structured JSON output + retry.
 *
 * Examples:
 *   node scripts/contextual_translate.mjs --prepare --video-id=mKS67U6ZEWM --lang=ja --targets=vi,en --glossary=scripts/glossaries/mushoku_tensei.json
 *   node scripts/contextual_translate.mjs --assemble --video-id=mKS67U6ZEWM --lang=ja --targets=vi,en --glossary=scripts/glossaries/mushoku_tensei.json
 *   GEMINI_API_KEY=... node scripts/contextual_translate.mjs --auto-llm --video-id=mKS67U6ZEWM --lang=ja --targets=vi,en --glossary=scripts/glossaries/mushoku_tensei.json
 */

import fs from 'fs';
import path from 'path';
import { translationsMatchLanguage } from '../functions-src/utils/translation-cache.js';

const LANG_NAMES = {
  ja: 'Japanese',
  en: 'English',
  vi: 'Vietnamese',
  zh: 'Chinese',
  ko: 'Korean'
};

function parseArgs() {
  const args = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq !== -1) {
      args[a.slice(2, eq)] = a.slice(eq + 1);
    } else {
      const k = a.slice(2);
      if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        args[k] = argv[++i];
      } else {
        args[k] = true;
      }
    }
  }
  return args;
}

function defaultTargets(src) {
  if (src === 'en') return ['vi', 'ja'];
  if (src === 'vi') return ['en', 'ja'];
  return ['vi', 'en'];
}

function toList(val) {
  if (Array.isArray(val)) return val.map(v => String(v || '').trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

function loadGlossaryDoc(glossaryPath) {
  if (!glossaryPath) return { meta: {}, terms: [] };
  if (!fs.existsSync(glossaryPath)) {
    throw new Error(`Glossary file not found: ${glossaryPath}`);
  }
  const raw = JSON.parse(fs.readFileSync(glossaryPath, 'utf8'));
  const meta = raw?._meta && typeof raw._meta === 'object' ? { ...raw._meta } : {};
  if (raw?.context_notes && !meta.context_notes) meta.context_notes = raw.context_notes;
  if (raw?.series && !meta.series) meta.series = raw.series;

  const list = Array.isArray(raw?.terms || raw) ? (raw?.terms || raw) : Object.entries(raw || {})
    .filter(([k, v]) => !['_meta', 'context_notes', 'series'].includes(k) && v && typeof v === 'object')
    .map(([source, v]) => ({ source, ...v }));

  const terms = list
    .filter(item => item && typeof item.source === 'string' && item.source.trim())
    .map(item => {
      const expected = {};
      for (const [k, v] of Object.entries(item)) {
        if (['source', 'forbidden', 'aliases', 'ja_aliases'].includes(k)) continue;
        const vals = toList(v);
        if (vals.length) expected[k.toLowerCase()] = vals;
      }
      return {
        source: item.source.trim(),
        aliases: [...toList(item.aliases), ...toList(item.ja_aliases)],
        expected,
        forbidden: toList(item.forbidden)
      };
    });

  return { meta, terms };
}

function sourceScriptLeakRegex(sourceLang, tgtLang) {
  if (sourceLang === tgtLang) return null;
  if (sourceLang === 'ja' && (tgtLang === 'en' || tgtLang === 'vi')) {
    return /[\u3040-\u30FF]/;
  }
  if (sourceLang === 'ko' && (tgtLang === 'en' || tgtLang === 'vi' || tgtLang === 'ja')) {
    return /[\uAC00-\uD7AF\u1100-\u11FF]/;
  }
  if (sourceLang === 'zh' && (tgtLang === 'en' || tgtLang === 'vi')) {
    return /[\u4E00-\u9FFF]/;
  }
  return null;
}

function normalizeWithGlossary(text, tgtLang, terms) {
  let out = String(text || '').trim();
  for (const term of terms) {
    const canonical = term.expected?.[tgtLang]?.[0];
    if (!canonical || !term.forbidden?.length) continue;
    for (const bad of term.forbidden) {
      if (!bad || bad.toLowerCase() === canonical.toLowerCase()) continue;
      const escaped = bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gui');
      out = out.replace(re, canonical);
    }
  }
  return out;
}

function buildContextPrompt(batch, sourceLang, tgtLang, glossaryDoc, extraNotes) {
  const srcName = LANG_NAMES[sourceLang] || sourceLang;
  const tgtName = LANG_NAMES[tgtLang] || tgtLang;
  const notes = [glossaryDoc.meta?.series ? `Series: ${glossaryDoc.meta.series}` : '', glossaryDoc.meta?.context_notes || '', extraNotes || '']
    .filter(Boolean)
    .join('\n');

  const glossaryLines = glossaryDoc.terms
    .filter(t => t.expected?.[tgtLang]?.length)
    .map(t => `- ${t.source} -> ${t.expected[tgtLang].join(' / ')}`)
    .join('\n');

  const prevText = batch.prev_context.map(c => `[${c.index}] ${c.text}`).join('\n');
  const activeText = batch.cues.map(c => `[${c.index}] ${c.text}`).join('\n');
  const nextText = batch.next_context.map(c => `[${c.index}] ${c.text}`).join('\n');

  return [
    `Translate these ${srcName} subtitle cues into natural, idiomatic ${tgtName} in full conversational context.`,
    `Requirements:`,
    `- Preserve dialogue continuity across split clauses, ellipses, and speaker pronouns/register (tớ/cậu, con/mẹ, tôi/ông, etc.).`,
    `- Return ONLY a JSON object mapping every exact cue index string ("${batch.cues[0].index}".."${batch.cues[batch.cues.length - 1].index}") to its ${tgtName} subtitle string.`,
    `- Zero untranslated ${srcName} characters, zero HTML/XML tags (<t>), and zero bracketed translator notes.`,
    notes ? `\nContext Notes:\n${notes}` : '',
    glossaryLines ? `\nGlossary (must follow consistently):\n${glossaryLines}` : '',
    prevText ? `\n[PREVIOUS CONTEXT - DO NOT OUTPUT]\n${prevText}` : '',
    `\n[TRANSLATE THESE CUES]\n${activeText}`,
    nextText ? `\n[NEXT CONTEXT - DO NOT OUTPUT]\n${nextText}` : ''
  ].filter(Boolean).join('\n');
}

function buildBatches(segments, batchSize, overlap) {
  const batches = [];
  for (let start = 0; start < segments.length; start += batchSize) {
    const end = Math.min(segments.length, start + batchSize);
    const prevStart = Math.max(0, start - overlap);
    const nextEnd = Math.min(segments.length, end + overlap);
    batches.push({
      batchIndex: batches.length,
      startIndex: start,
      endIndex: end - 1,
      prev_context: segments.slice(prevStart, start).map((s, k) => ({ index: prevStart + k, text: s.text.trim() })),
      cues: segments.slice(start, end).map((s, k) => ({ index: start + k, start: s.start, duration: s.duration, text: s.text.trim() })),
      next_context: segments.slice(end, nextEnd).map((s, k) => ({ index: end + k, text: s.text.trim() }))
    });
  }
  return batches;
}

async function callGeminiJson(prompt, expectedCount) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) return null;
  const model = process.env.VOCA_LLM_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json'
      }
    })
  });
  if (!res.ok) {
    throw new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).length < expectedCount) {
    throw new Error(`Gemini returned incomplete map (${Object.keys(parsed || {}).length}/${expectedCount})`);
  }
  return parsed;
}

async function callOpenAiJson(prompt, expectedCount) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.VOCA_LLM_MODEL || 'gpt-4o-mini';
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You are a professional anime and spoken-media subtitle translator. Output valid JSON object only.' },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (!res.ok) {
    throw new Error(`OpenAI API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const json = await res.json();
  const rawText = json?.choices?.[0]?.message?.content || '';
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).length < expectedCount) {
    throw new Error(`OpenAI returned incomplete map (${Object.keys(parsed || {}).length}/${expectedCount})`);
  }
  return parsed;
}

function validateAndWriteTarget(videoId, sourceLang, tgtLang, segments, translatedArray, glossaryDoc, outPrefix) {
  const leakRe = sourceScriptLeakRegex(sourceLang, tgtLang);
  const errors = [];
  const normalized = translatedArray.map((val, idx) => {
    const cleaned = normalizeWithGlossary(val, tgtLang, glossaryDoc.terms);
    if (!cleaned) {
      errors.push(`Cue ${idx} is empty`);
    } else if (leakRe && leakRe.test(cleaned)) {
      errors.push(`Cue ${idx} contains untranslated source script: "${cleaned}"`);
    }
    return cleaned;
  });

  const built = segments.map((s, idx) => ({
    start: s.start,
    duration: s.duration,
    text: s.text,
    translation: normalized[idx]
  }));
  if (!translationsMatchLanguage(built, tgtLang)) {
    errors.push(`Failed translationsMatchLanguage() check for ${tgtLang}`);
  }
  if (errors.length) {
    throw new Error(`[${videoId} / ${tgtLang}] Validation failed:\n  - ${errors.slice(0, 10).join('\n  - ')}`);
  }

  const outPath = path.join(outPrefix, `${videoId}_${tgtLang}.json`);
  fs.writeFileSync(outPath, JSON.stringify(normalized, null, 2));
  console.log(`[${videoId} / ${tgtLang}] Wrote ${normalized.length} contextual cues -> ${outPath}`);
  return outPath;
}

async function main() {
  const args = parseArgs();
  const videoId = args['video-id'];
  const lang = String(args.lang || 'ja').toLowerCase();
  const targets = (typeof args.targets === 'string' ? args.targets.split(',') : defaultTargets(lang))
    .map(t => t.trim().toLowerCase())
    .filter(Boolean);
  const aiPath = args.ai || path.join('server', 'transcripts_cache', `${videoId}_${lang}.ai.json`);
  const glossaryDoc = loadGlossaryDoc(typeof args.glossary === 'string' ? args.glossary : null);
  const batchSize = Math.max(10, Number(args['batch-size'] || 40));
  const overlap = Math.max(0, Number(args.overlap ?? 5));
  const workDir = String(args['work-dir'] || args['out-dir'] || args['in-dir'] || `/tmp/voca_trans_${videoId}`);
  const outPrefix = String(args['out-prefix'] || '/tmp');
  const extraNotes = typeof args['context-notes'] === 'string' ? args['context-notes'] : '';

  if (!videoId || !fs.existsSync(aiPath) || (!args.prepare && !args.assemble && !args['auto-llm'])) {
    console.error('Usage: node scripts/contextual_translate.mjs --prepare|--assemble|--auto-llm --video-id=<ID> --lang=<LANG> [--targets=vi,en] [--glossary=<path>] [--context-notes="..."]');
    process.exit(1);
  }

  const aiData = JSON.parse(fs.readFileSync(aiPath, 'utf8'));
  const segments = aiData.segments || [];
  if (!segments.length) throw new Error(`No segments in ${aiPath}`);

  const batches = buildBatches(segments, batchSize, overlap);

  if (args.prepare) {
    fs.mkdirSync(workDir, { recursive: true });
    for (const tgtLang of targets) {
      const promptFiles = [];
      for (const b of batches) {
        const tag = String(b.batchIndex).padStart(3, '0');
        const batchJsonPath = path.join(workDir, `${tgtLang}_input_${tag}.json`);
        const expectedOutPath = path.join(workDir, `${tgtLang}_output_${tag}.json`);
        const prompt = buildContextPrompt(b, lang, tgtLang, glossaryDoc, extraNotes);
        fs.writeFileSync(batchJsonPath, JSON.stringify({
          videoId,
          sourceLang: lang,
          targetLang: tgtLang,
          batchIndex: b.batchIndex,
          range: [b.startIndex, b.endIndex],
          expectedOutputFile: expectedOutPath,
          prompt,
          prev_context: b.prev_context,
          cues: b.cues,
          next_context: b.next_context
        }, null, 2));
        promptFiles.push({ input: batchJsonPath, output: expectedOutPath, count: b.cues.length });
      }
      fs.writeFileSync(path.join(workDir, `${tgtLang}_manifest.json`), JSON.stringify({
        videoId,
        sourceLang: lang,
        targetLang: tgtLang,
        totalCues: segments.length,
        batches: promptFiles
      }, null, 2));
      console.log(`[${videoId} / ${tgtLang}] Prepared ${batches.length} contextual batches (size=${batchSize}, overlap=${overlap}) in ${workDir}`);
    }
  }

  if (args.assemble) {
    for (const tgtLang of targets) {
      const mergedPath = path.join(workDir, `${tgtLang}_all.json`);
      const out = new Array(segments.length).fill('');
      if (fs.existsSync(mergedPath)) {
        const raw = JSON.parse(fs.readFileSync(mergedPath, 'utf8'));
        if (Array.isArray(raw)) {
          raw.forEach((v, i) => { if (i < out.length) out[i] = String(v || ''); });
        } else if (raw && typeof raw === 'object') {
          for (const [k, v] of Object.entries(raw)) {
            const idx = Number(k);
            if (Number.isInteger(idx) && idx >= 0 && idx < out.length) out[idx] = String(v || '');
          }
        }
      } else {
        for (const b of batches) {
          const tag = String(b.batchIndex).padStart(3, '0');
          const batchOutPath = path.join(workDir, `${tgtLang}_output_${tag}.json`);
          if (!fs.existsSync(batchOutPath)) {
            throw new Error(`Missing translated batch file: ${batchOutPath}`);
          }
          const raw = JSON.parse(fs.readFileSync(batchOutPath, 'utf8'));
          if (Array.isArray(raw)) {
            if (raw.length !== b.cues.length) {
              throw new Error(`${batchOutPath} length ${raw.length} != ${b.cues.length}`);
            }
            b.cues.forEach((c, offset) => { out[c.index] = String(raw[offset] || ''); });
          } else {
            for (const c of b.cues) {
              out[c.index] = String(raw[String(c.index)] ?? raw[c.index] ?? '');
            }
          }
        }
      }
      validateAndWriteTarget(videoId, lang, tgtLang, segments, out, glossaryDoc, outPrefix);
    }
  }

  if (args['auto-llm']) {
    if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY && !process.env.OPENAI_API_KEY) {
      console.error('FAIL: --auto-llm requires GEMINI_API_KEY (or GOOGLE_API_KEY) or OPENAI_API_KEY in environment. Otherwise use --prepare + subagent/LLM authoring + --assemble.');
      process.exit(1);
    }
    for (const tgtLang of targets) {
      const out = new Array(segments.length).fill('');
      for (const b of batches) {
        const prompt = buildContextPrompt(b, lang, tgtLang, glossaryDoc, extraNotes);
        let mapped = null;
        let lastErr = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            mapped = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)
              ? await callGeminiJson(prompt, b.cues.length)
              : await callOpenAiJson(prompt, b.cues.length);
            if (mapped) break;
          } catch (e) {
            lastErr = e;
            await new Promise(r => setTimeout(r, 800 * attempt));
          }
        }
        if (!mapped) throw lastErr || new Error(`LLM translation failed on batch ${b.batchIndex}`);
        for (const c of b.cues) {
          out[c.index] = String(mapped[String(c.index)] ?? mapped[c.index] ?? '');
        }
        console.log(`[${videoId} / ${tgtLang}] LLM translated batch ${b.batchIndex + 1}/${batches.length} (cues ${b.startIndex}..${b.endIndex})`);
      }
      validateAndWriteTarget(videoId, lang, tgtLang, segments, out, glossaryDoc, outPrefix);
    }
  }
}

main().catch(err => {
  console.error(err?.message || err);
  process.exit(1);
});
