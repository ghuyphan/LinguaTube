import fs from 'fs';
import { execSync } from 'child_process';

const targetList = JSON.parse(fs.readFileSync('/tmp/doraemon_all_target.json', 'utf8'))
  .filter(v => !["wNylndnHlpI", "kQDwd-fLfVs", "uCVIqo-2Rdk", "bI6krB42BzY", "rTp5lZK2lYk"].includes(v.video_id));

const ids = targetList.map(v => `'${v.video_id}'`).join(', ');
const sql = `UPDATE video_languages SET sub_languages = '["ja","vi","en"]' WHERE video_id IN (${ids});`;
fs.writeFileSync('/tmp/update_sub_langs_clean.sql', sql);
console.log(`Generated clean SQL for ${targetList.length} videos.`);

try {
  execSync(`npx wrangler d1 execute linguatube-vocab --remote --file=/tmp/update_sub_langs_clean.sql -y`, { stdio: 'inherit' });
  console.log('Successfully updated sub_languages in D1!');
} catch (err) {
  console.error('Failed to execute D1 SQL:', err);
}
