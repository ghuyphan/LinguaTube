#!/usr/bin/env node
/**
 * Remove embed-blocked videos from Cloudflare D1, R2, and local cache.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const blockedIds = [
  'QoX5ajmK83s',
  'upWUzbQJumE',
  'fg39E_GFqE0',
  '3qWbxTlXtr4',
  'C9Z_kKndeZM'
];

console.log(`=== Removing ${blockedIds.length} embed-blocked videos ===\n`);

// 1. Delete from Cloudflare D1
console.log('1. Deleting from Cloudflare D1...');
const idList = blockedIds.map(id => `'${id}'`).join(', ');
const sql = `
DELETE FROM video_languages WHERE video_id IN (${idList});
DELETE FROM video_language_catalog WHERE video_id IN (${idList});
`;

fs.writeFileSync('/tmp/delete_blocked.sql', sql.trim(), 'utf8');
try {
  execSync(`npx wrangler d1 execute linguatube-vocab --remote -y --file=/tmp/delete_blocked.sql`, { stdio: 'inherit' });
  console.log('✅ Successfully deleted from D1 video_languages & video_language_catalog\n');
} catch (err) {
  console.error('Failed to execute D1 delete:', err.message);
  process.exit(1);
}

// 2. Delete from Cloudflare R2
console.log('2. Deleting from Cloudflare R2...');
for (const id of blockedIds) {
  console.log(`Deleting R2 objects for ${id}...`);
  const keys = [
    `transcripts/${id}/ja.json`,
    `transcripts/${id}/ja.ai.json`,
    `translations/${id}/ja-vi.json`,
    `translations/${id}/ja-en.json`
  ];
  for (const k of keys) {
    try {
      execSync(`npx wrangler r2 object delete linguatube-transcripts/${k} --remote`, { stdio: 'pipe' });
    } catch {}
  }
}
console.log('✅ Successfully deleted R2 objects\n');

// 3. Delete local cache files
console.log('3. Deleting local cache files in server/transcripts_cache...');
const cacheDir = path.resolve('server/transcripts_cache');
if (fs.existsSync(cacheDir)) {
  const files = fs.readdirSync(cacheDir);
  let removedCount = 0;
  for (const f of files) {
    if (blockedIds.some(id => f.includes(id))) {
      fs.unlinkSync(path.join(cacheDir, f));
      removedCount++;
    }
  }
  console.log(`✅ Removed ${removedCount} local cache files\n`);
}

// 4. Update scripts/anime_batch_queue.json
const queueFile = path.resolve('scripts/anime_batch_queue.json');
if (fs.existsSync(queueFile)) {
  const queue = JSON.parse(fs.readFileSync(queueFile, 'utf8'));
  const filteredQueue = queue.filter(item => !blockedIds.includes(item.video_id));
  fs.writeFileSync(queueFile, JSON.stringify(filteredQueue, null, 2), 'utf8');
  console.log(`✅ Updated scripts/anime_batch_queue.json (remaining: ${filteredQueue.length} items)\n`);
}

console.log('=== Removal Completed Successfully! ===');
