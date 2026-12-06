import fs from 'fs';
import { execSync } from 'child_process';

const COOKED_SONGS = [
  { id: '-tKVN2mAKRI', lang: 'ja', q: 'DAOKO 米津玄師 打上花火', dur: 293 },
  { id: '48dZqMeIQ7U', lang: 'zh', q: '跳楼机 LBI利比', dur: 197 },
  { id: '5qMhIBHHRA4', lang: 'ja', q: '7co nekojarashi', dur: 168 },
  { id: '8dqNwVUofxo', lang: 'ja', q: 'RADWIMPS ふたりごと', dur: 266 },
  { id: '9eL4Scy4-Ys', lang: 'vi', q: 'Đạt G Ác Mộng Đẹp', dur: 302 },
  { id: 'ALzAAAWTr1A', lang: 'zh', q: '跳楼机 LBI利比', dur: 201 },
  { id: 'OBiTTOc7-Sw', lang: 'ja', q: 'ユイカ 恋泥棒', dur: 230 },
  { id: 'OIBODIPC_8Y', lang: 'ja', q: 'YOASOBI 勇者', dur: 204 },
  { id: 'SAtVrwS86pE', lang: 'ja', q: 'Novelbright 透明', dur: 192 },
  { id: 'XyzaMpAVm3s', lang: 'ko', q: 'DAVICHI 이 사랑', dur: 229 },
  { id: 'ZRtdQ81jPUQ', lang: 'ja', q: 'YOASOBI アイドル', dur: 226 },
  { id: 'clU8c2fpk2s', lang: 'ja', q: '米津玄師 Lemon', dur: 272 },
  { id: 'n89SKAymNfA', lang: 'ja', q: 'RADWIMPS なんでもないや movie', dur: 345 },
  { id: 'rghnNC1lRXc', lang: 'ja', q: '星街すいせい GHOST', dur: 240 }
];

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function cleanText(t) {
  return (t || '').replace(/[\s、。！？,.!?'"「」『』〜~()（）]+/g, '').toLowerCase();
}

function getPeakOffset(offsets) {
  if (offsets.length === 0) return 0;
  // Histogram with 0.5s bins
  const bins = {};
  for (const o of offsets) {
    const b = Math.round(o * 2) / 2;
    bins[b] = (bins[b] || 0) + 1;
  }
  let maxCount = 0;
  let bestBin = 0;
  for (const b in bins) {
    if (bins[b] > maxCount) {
      maxCount = bins[b];
      bestBin = parseFloat(b);
    }
  }
  // Average offsets within +/- 0.6s of bestBin
  const cluster = offsets.filter(o => Math.abs(o - bestBin) <= 0.6);
  return cluster.reduce((a, b) => a + b, 0) / cluster.length;
}

async function fetchSyncedLrc(query, lang, dur) {
  await sleep(700); // polite rate limit
  const res = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(query));
  const data = await res.json();
  if (!Array.isArray(data)) return null;

  // Filter candidates that have syncedLyrics
  let candidates = data.filter(d => d.syncedLyrics);
  if (candidates.length === 0) return null;

  // Filter by script matching target language
  if (lang === 'ko') {
    const filtered = candidates.filter(c => /[\uac00-\ud7af]/.test(c.syncedLyrics));
    if (filtered.length > 0) candidates = filtered;
  } else if (lang === 'zh') {
    const filtered = candidates.filter(c => /[\u4e00-\u9fa5]/.test(c.syncedLyrics));
    if (filtered.length > 0) candidates = filtered;
  } else if (lang === 'ja') {
    const filtered = candidates.filter(c => /[\u3040-\u30ff]/.test(c.syncedLyrics));
    if (filtered.length > 0) candidates = filtered;
  }

  // Sort by closest duration to target YouTube video
  if (dur) {
    candidates.sort((a, b) => Math.abs((a.duration || 0) - dur) - Math.abs((b.duration || 0) - dur));
  }

  return candidates[0].syncedLyrics;
}

function parseLrc(syncedLyrics) {
  const lines = syncedLyrics.split('\n');
  const result = [];
  for (const line of lines) {
    const m = line.match(/\[(\d+):(\d+\.\d+)\]\s*(.*)/);
    if (!m) continue;
    const time = parseInt(m[1]) * 60 + parseFloat(m[2]);
    const text = m[3].trim();
    if (text) {
      result.push({ time, text });
    }
  }
  return result;
}

async function fixSong(song) {
  console.log(`\n========================================`);
  console.log(`[${song.id}] Fixing ${song.q} (${song.lang})...`);
  console.log(`========================================`);

  const lrcText = await fetchSyncedLrc(song.q, song.lang, song.dur);
  if (!lrcText) {
    console.error(`[${song.id}] ❌ Failed to fetch LRC from LRCLIB`);
    return false;
  }

  const lrcLines = parseLrc(lrcText);
  console.log(`[${song.id}] Parsed ${lrcLines.length} LRC lines`);
  if (lrcLines.length < 10) {
    console.error(`[${song.id}] ❌ Insufficient LRC lines (${lrcLines.length})`);
    return false;
  }

  // Load reference cache cues
  const refPath = `server/transcripts_cache/${song.id}_${song.lang}.json`;
  let refCues = [];
  if (fs.existsSync(refPath)) {
    const parsed = JSON.parse(fs.readFileSync(refPath, 'utf8'));
    refCues = parsed.segments || (Array.isArray(parsed) ? parsed : []);
  }

  // Calculate text-matched offsets
  const offsets = [];
  for (const lrc of lrcLines) {
    const cl = cleanText(lrc.text);
    if (cl.length < 3) continue;
    for (const ref of refCues) {
      const cr = cleanText(ref.text);
      if (cl === cr || (cl.length > 5 && cr.includes(cl)) || (cr.length > 5 && cl.includes(cr))) {
        offsets.push((ref.start ?? ref.startTime) - lrc.time);
      }
    }
  }

  const peakOffset = getPeakOffset(offsets);
  console.log(`[${song.id}] Matched ${offsets.length} anchor cues -> Peak Offset: ${peakOffset.toFixed(3)}s`);

  // Construct aligned cues
  const fixedCues = [];
  for (let i = 0; i < lrcLines.length; i++) {
    const rawStart = lrcLines[i].time + peakOffset;
    let start = Math.max(0, round3(rawStart));

    // Ensure strict monotonicity with previous cue
    if (fixedCues.length > 0) {
      const prev = fixedCues[fixedCues.length - 1];
      if (start <= prev.start) {
        start = round3(prev.start + 0.3);
      }
      // If previous cue duration extends past current start, truncate it cleanly
      if (prev.start + prev.duration > start) {
        prev.duration = round3(Math.max(0.5, start - prev.start));
      }
    }

    // Default duration until next line or capped
    let nextStart = (i < lrcLines.length - 1) ? Math.max(start + 0.5, round3(lrcLines[i + 1].time + peakOffset)) : (start + 4.0);
    let duration = round3(nextStart - start);

    // If gap is large (instrumental break), cap display duration so subtitle doesn't hang
    const maxDur = Math.min(8.0, Math.max(2.5, lrcLines[i].text.length * 0.35));
    if (duration > maxDur) {
      duration = round3(maxDur);
    }

    fixedCues.push({
      start,
      duration,
      text: lrcLines[i].text
    });
  }

  // Verification step
  let zeroDur = 0, backwards = 0, identical = 0;
  for (let i = 0; i < fixedCues.length; i++) {
    if (fixedCues[i].duration <= 0) zeroDur++;
    if (i > 0) {
      if (fixedCues[i].start < fixedCues[i - 1].start) backwards++;
      if (fixedCues[i].start === fixedCues[i - 1].start) identical++;
    }
  }

  if (zeroDur > 0 || backwards > 0 || identical > 0) {
    console.error(`[${song.id}] ❌ Validation failed: zeroDur=${zeroDur}, backwards=${backwards}, identical=${identical}`);
    return false;
  }

  console.log(`[${song.id}] ✅ Validation PASSED: ${fixedCues.length} cues, 0 errors, span: ${fixedCues[0].start}s - ${round3(fixedCues[fixedCues.length - 1].start + fixedCues[fixedCues.length - 1].duration)}s`);

  // Write to temporary cues file
  const tmpFile = `/tmp/fixed_${song.id}.json`;
  fs.writeFileSync(tmpFile, JSON.stringify(fixedCues, null, 2));

  // Run enrich_and_upload.js
  console.log(`[${song.id}] Running enrich_and_upload...`);
  const cmd = `node scripts/enrich_and_upload.js --video-id="${song.id}" --lang="${song.lang}" --cues="${tmpFile}"`;
  execSync(cmd, { stdio: 'inherit' });

  console.log(`[${song.id}] 🎉 Successfully fixed and uploaded!`);
  return true;
}

async function main() {
  const targetId = process.argv[2];
  const list = targetId ? COOKED_SONGS.filter(s => s.id === targetId) : COOKED_SONGS;

  console.log(`Starting fix pipeline for ${list.length} song(s)...`);
  const results = [];
  for (const song of list) {
    try {
      const ok = await fixSong(song);
      results.push({ id: song.id, ok });
    } catch (e) {
      console.error(`[${song.id}] ERROR:`, e.message);
      results.push({ id: song.id, ok: false, error: e.message });
    }
  }

  console.log('\n========================================');
  console.log('FINAL RESULTS:');
  console.log(JSON.stringify(results, null, 2));
}

main();
