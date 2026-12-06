import fs from 'fs';
import path from 'path';

const [,, movieId] = process.argv;
if (!movieId) {
  console.error("Usage: node scripts/assemble_movie_subs.js <movieId>");
  process.exit(1);
}

const dir = `/tmp/movie_${movieId}`;
const manifestFile = path.join(dir, 'manifest.json');
if (!fs.existsSync(manifestFile)) {
  console.error(`Manifest not found: ${manifestFile}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const totalChunks = manifest.total_chunks;
const expectedTotal = manifest.total_cues;

console.log(`Checking ${totalChunks} chunks for movie ${movieId} (expected ${expectedTotal} cues)...`);

const viSegments = [];
const enSegments = [];

for (let i = 0; i < totalChunks; i++) {
  const transFile = path.join(dir, `translated_chunk_${i}.json`);
  if (!fs.existsSync(transFile)) {
    console.error(`Missing translated chunk: ${transFile}`);
    process.exit(1);
  }
  const chunkData = JSON.parse(fs.readFileSync(transFile, 'utf8'));
  for (const item of chunkData) {
    viSegments.push({
      start: item.start,
      duration: item.duration,
      text: item.text,
      translation: item.translation_vi || item.translation || ""
    });
    enSegments.push({
      start: item.start,
      duration: item.duration,
      text: item.text,
      translation: item.translation_en || item.translation || ""
    });
  }
}

if (viSegments.length !== expectedTotal || enSegments.length !== expectedTotal) {
  console.error(`Count mismatch! VI: ${viSegments.length}, EN: ${enSegments.length}, Expected: ${expectedTotal}`);
  process.exit(1);
}

const viOut = {
  source: "localized_llm",
  sourceLanguage: "ja",
  targetLanguage: "vi",
  timestamp: Date.now(),
  segments: viSegments
};

const enOut = {
  source: "localized_llm",
  sourceLanguage: "ja",
  targetLanguage: "en",
  timestamp: Date.now(),
  segments: enSegments
};

const viPath = path.join(dir, `localized_${movieId}_ja_vi.json`);
const enPath = path.join(dir, `localized_${movieId}_ja_en.json`);

fs.writeFileSync(viPath, JSON.stringify(viOut, null, 2));
fs.writeFileSync(enPath, JSON.stringify(enOut, null, 2));

console.log(`Successfully assembled ${expectedTotal} segments!`);
console.log(`Saved VI: ${viPath}`);
console.log(`Saved EN: ${enPath}`);
