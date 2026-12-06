/**
 * Helper to upload localized subtitles to R2
 * Usage: node scripts/upload_localized_subtitles.mjs <videoId> <viFilePath> <enFilePath>
 */
import { execSync } from 'child_process';
import fs from 'fs';

const [,, videoId, viFile, enFile] = process.argv;

if (!videoId || !viFile || !enFile) {
  console.error("Usage: node scripts/upload_localized_subtitles.mjs <videoId> <viFilePath> <enFilePath>");
  process.exit(1);
}

function upload(file, remoteKey) {
  console.log(`Uploading ${file} to ${remoteKey}...`);
  execSync(`npx wrangler r2 object put linguatube-transcripts/${remoteKey} --remote --file="${file}"`, { stdio: 'inherit' });
  console.log(`Successfully uploaded ${remoteKey}`);
}

try {
  upload(viFile, `translations/${videoId}/ja-vi.json`);
  upload(enFile, `translations/${videoId}/ja-en.json`);
  console.log(`[DONE] Both translations uploaded for ${videoId}`);
} catch (err) {
  console.error(`Error uploading:`, err);
  process.exit(1);
}
