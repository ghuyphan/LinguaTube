const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function syncSong(videoId, sourceLang, targets) {
  const aiPath = path.join('server', 'transcripts_cache', `${videoId}_${sourceLang}.ai.json`);
  if (!fs.existsSync(aiPath)) {
    console.error(`AI transcript not found: ${aiPath}`);
    return;
  }
  const aiData = JSON.parse(fs.readFileSync(aiPath, 'utf8'));
  const aiSegments = aiData.segments;

  targets.forEach(tgtLang => {
    const trPath = path.join('translations', videoId, `${sourceLang}-${tgtLang}.json`);
    if (!fs.existsSync(trPath)) {
      console.warn(`Translation file not found: ${trPath}`);
      return;
    }
    const trData = JSON.parse(fs.readFileSync(trPath, 'utf8'));
    const trSegments = trData.segments;

    if (aiSegments.length !== trSegments.length) {
      console.error(`Length mismatch for ${videoId} ${sourceLang}-${tgtLang}: AI has ${aiSegments.length}, TR has ${trSegments.length}`);
      return;
    }

    // Update start and duration in translation to match AI cues 100%
    aiSegments.forEach((aiSeg, i) => {
      trSegments[i].start = aiSeg.start;
      trSegments[i].duration = aiSeg.duration;
      trSegments[i].text = aiSeg.text;
    });

    trData.timestamp = Date.now();
    fs.writeFileSync(trPath, JSON.stringify(trData, null, 2), 'utf8');
    console.log(`✅ Synced timestamps for ${trPath} (${trSegments.length} segments)`);

    // Also update server/transcripts_cache for local dev server
    const devPath1 = path.join('server', 'transcripts_cache', `${videoId}_${sourceLang}_${tgtLang}.json`);
    const devPath2 = path.join('server', 'transcripts_cache', `${videoId}_${sourceLang}_${tgtLang}_dual.json`);
    fs.writeFileSync(devPath1, JSON.stringify(trData, null, 2), 'utf8');
    fs.writeFileSync(devPath2, JSON.stringify(trData, null, 2), 'utf8');

    // Upload to Cloudflare R2
    console.log(`Uploading ${videoId}/${sourceLang}-${tgtLang}.json to R2...`);
    execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/${sourceLang}-${tgtLang}.json --file="${trPath}" --remote`, { stdio: 'inherit' });
  });
}

console.log('=== SYNCING IDOL (ZRtdQ81jPUQ) ===');
syncSong('ZRtdQ81jPUQ', 'ja', ['vi', 'en']);

console.log('\n=== SYNCING RADWIMPS (EQ94zflNqn4) ===');
syncSong('EQ94zflNqn4', 'ja', ['vi', 'en']);

console.log('\n🎉 Timestamp synchronization complete!');
