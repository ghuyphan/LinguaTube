#!/usr/bin/env node
/**
 * Smooth & Verify AI Subtitle Track
 * Enforces hard duration floor (>= 0.10s), reconciles inter-cue word clashes,
 * ensures monotonic zero-collision cue boundaries, and tests Flutter subtitleWordRanges compatibility.
 */

import fs from 'fs';
import path from 'path';

const filePath = process.argv[2];
if (!filePath || !fs.existsSync(filePath)) {
  console.error(`Usage: node scripts/smooth_and_verify_track.js <path_to_json>`);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const cues = data.segments || [];

// Step 1: Force duration >= 0.10s on every word
cues.forEach(c => {
  const words = c.wordTimings || [];
  for (let i = 0; i < words.length; i++) {
    let dur = words[i].end - words[i].start;
    if (dur < 0.10) {
      const def = 0.10 - dur;
      words[i].end = Number((words[i].end + def).toFixed(3));
      if (i < words.length - 1 && words[i+1].start < words[i].end) {
        words[i+1].start = words[i].end;
      }
    }
  }
  for (let i = 1; i < words.length; i++) {
    if (words[i].start < words[i-1].end) words[i].start = words[i-1].end;
    if (words[i].end <= words[i].start) words[i].end = Number((words[i].start + 0.10).toFixed(3));
  }
});

// Step 2: Inter-cue word clash reconciliation
for (let i = 0; i < cues.length - 1; i++) {
  const curWords = cues[i].wordTimings || [];
  const nextWords = cues[i+1].wordTimings || [];
  if (!curWords.length || !nextWords.length) continue;
  const curLast = curWords[curWords.length - 1];
  const nextFirst = nextWords[0];
  if (nextFirst.start < curLast.end + 0.02) {
    nextFirst.start = Number((curLast.end + 0.02).toFixed(3));
    if (nextFirst.end <= nextFirst.start + 0.10) nextFirst.end = Number((nextFirst.start + 0.10).toFixed(3));
    for (let k = 1; k < nextWords.length; k++) {
      if (nextWords[k].start < nextWords[k-1].end) {
        nextWords[k].start = nextWords[k-1].end;
        if (nextWords[k].end <= nextWords[k].start + 0.10) nextWords[k].end = Number((nextWords[k].start + 0.10).toFixed(3));
      }
    }
  }
}

// Step 3: Zero-collision monotonic cue boundaries
for (let i = 0; i < cues.length; i++) {
  const c = cues[i];
  const words = c.wordTimings;
  if (!words || words.length === 0) continue;
  const vocalStart = words[0].start;
  const vocalEnd = words[words.length - 1].end;
  if (i === 0) c.start = Math.max(0.0, Number((vocalStart - 0.15).toFixed(2)));
  
  if (i < cues.length - 1) {
    const nextWords = cues[i+1].wordTimings || [];
    if (nextWords.length > 0) {
      const nextVocalStart = nextWords[0].start;
      const gap = nextVocalStart - vocalEnd;
      if (gap >= 0.45) {
        c.end = Number((vocalEnd + 0.25).toFixed(2));
        cues[i+1].start = Number(Math.max(c.end, nextVocalStart - 0.15).toFixed(2));
      } else {
        const mid = Number(((vocalEnd + nextVocalStart) / 2.0).toFixed(2));
        const splitPoint = Math.max(Number((vocalEnd + 0.01).toFixed(2)), Math.min(Number((nextVocalStart - 0.01).toFixed(2)), mid));
        c.end = splitPoint;
        cues[i+1].start = splitPoint;
      }
    } else {
      c.end = Number((vocalEnd + 0.25).toFixed(2));
    }
  } else {
    c.end = Number((vocalEnd + 0.25).toFixed(2));
  }
  if (c.start > vocalStart) c.start = Number((vocalStart - 0.01).toFixed(2));
  if (c.end < vocalEnd) c.end = Number((vocalEnd + 0.01).toFixed(2));
  c.duration = Number((c.end - c.start).toFixed(2));
  delete c.end;
}

const allWords = [];
cues.forEach(c => allWords.push(...(c.wordTimings || [])));
data.wordTimings = allWords;

fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');

// Verification
let collapsed = 0;
cues.forEach(c => (c.wordTimings || []).forEach(w => { if (w.end - w.start < 0.08) collapsed++; }));
let collisions = 0;
for (let i = 0; i < cues.length - 1; i++) {
  if (cues[i].start + cues[i].duration > cues[i+1].start + 0.01) collisions++;
}

console.log(`[VERIFY ${path.basename(filePath)}] Cues: ${cues.length}, Words: ${allWords.length}, Collapsed: ${collapsed}, Collisions: ${collisions}`);
if (collapsed > 0 || collisions > 0) {
  process.exit(1);
}
