#!/usr/bin/env node
/**
 * Unified Grammar Sync Pipeline: lingua-tube -> voca_flutter -> video-grading-catalog.
 *
 * 1. Builds canonical JSON packs & rules in public/data/grammar/
 * 2. Gzips patterns & translations into voca_flutter/assets/grammar/
 * 3. Copies declarative rules (en.json, vi.json) into voca_flutter/tool/rules/
 * 4. Runs `dart run tool/compile_grammar.dart` in voca_flutter
 * 5. Recompiles functions-src/data/video-grading-catalog.mjs from Flutter's indices
 *
 * Usage:
 *   node scripts/sync-grammar-to-flutter.mjs [path/to/voca_flutter]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LT_ROOT = path.resolve(__dirname, '..');
const FLUTTER_ROOT = path.resolve(process.argv[2] || path.join(LT_ROOT, '..', 'voca_flutter'));
const PUB_GRAMMAR = path.join(LT_ROOT, 'public', 'data', 'grammar');
const FL_GRAMMAR = path.join(FLUTTER_ROOT, 'assets', 'grammar');
const FL_TRANS = path.join(FL_GRAMMAR, 'translations');
const FL_RULES = path.join(FLUTTER_ROOT, 'tool', 'rules');

const LEARNING_LANGS = ['ja', 'zh', 'ko', 'en', 'vi'];
const UI_LANGS = ['vi', 'ja', 'ko', 'zh'];

function gzipCopy(src, dest) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const raw = fs.readFileSync(src);
    const gz = gzipSync(raw, { level: 9 });
    fs.writeFileSync(dest, gz);
}

function main() {
    if (!fs.existsSync(FLUTTER_ROOT)) {
        throw new Error(`Flutter workspace not found: ${FLUTTER_ROOT}`);
    }

    console.log('[sync-grammar] Step 1/5: Building canonical JSON grammar packs in lingua-tube...');
    execFileSync('node', [path.join(LT_ROOT, 'scripts', 'build-grammar-json.mjs')], {
        cwd: LT_ROOT,
        stdio: 'inherit'
    });

    console.log('[sync-grammar] Step 2/5: Gzipping patterns & translations into voca_flutter/assets/grammar/...');
    for (const lang of LEARNING_LANGS) {
        gzipCopy(
            path.join(PUB_GRAMMAR, 'patterns', `${lang}.json`),
            path.join(FL_GRAMMAR, `grammar_${lang}.json.gz`)
        );
        for (const ui of UI_LANGS) {
            const srcTrans = path.join(PUB_GRAMMAR, 'translations', lang, `${ui}.json`);
            if (!fs.existsSync(srcTrans)) continue;
            gzipCopy(srcTrans, path.join(FL_TRANS, `${lang}_${ui}.json.gz`));
        }
    }

    console.log('[sync-grammar] Step 3/5: Copying declarative rules into voca_flutter/tool/rules/...');
    fs.mkdirSync(FL_RULES, { recursive: true });
    for (const lang of ['en', 'vi']) {
        fs.copyFileSync(
            path.join(PUB_GRAMMAR, 'rules', `${lang}.json`),
            path.join(FL_RULES, `${lang}.json`)
        );
    }

    console.log('[sync-grammar] Step 4/5: Compiling offline indices in voca_flutter...');
    execFileSync('dart', ['run', 'tool/compile_grammar.dart'], {
        cwd: FLUTTER_ROOT,
        stdio: 'inherit'
    });

    console.log('[sync-grammar] Step 5/5: Recompiling lingua-tube video-grading-catalog.mjs...');
    execFileSync('node', [
        path.join(LT_ROOT, 'scripts', 'compile-video-grading-catalog.mjs'),
        FL_GRAMMAR
    ], {
        cwd: LT_ROOT,
        stdio: 'inherit'
    });

    console.log('[sync-grammar] Complete! Both repos and grading catalog are in sync.');
}

main();
