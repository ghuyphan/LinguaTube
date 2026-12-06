#!/usr/bin/env node
/**
 * Authoritative Embed Playability Auditor for Voca
 * 
 * Fetches the actual YouTube embed page (https://www.youtube.com/embed/${videoId})
 * with Referer: https://voca.study/ and extracts embedded_player_response.previewPlayabilityStatus.
 * 
 * Accurately detects:
 * - Playback disabled on other websites (Error 150 / 101, playableInEmbed = false)
 * - Video deleted / private / terminated (Error 100, status = ERROR)
 * - Country/Region blocks
 */

import fs from 'fs';
import path from 'path';

const catalogFile = '/tmp/d1_catalog_videos.json';
if (!fs.existsSync(catalogFile)) {
  console.error("Missing /tmp/d1_catalog_videos.json");
  process.exit(1);
}

const rawData = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const videos = rawData[0].results;
console.log(`Starting authoritative embed audit for ${videos.length} videos...\n`);

async function checkVideoEmbed(v) {
  const videoId = v.video_id;
  const url = `https://www.youtube.com/embed/${videoId}`;
  
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://voca.study/"
      },
      signal: AbortSignal.timeout(8000)
    });

    if (res.status === 404) {
      return {
        ...v,
        isPlayable: false,
        status: "NOT_FOUND",
        reason: "HTTP 404 from YouTube embed"
      };
    }

    const html = await res.text();
    const matches = html.matchAll(/ytcfg\.set\((\{.+?\})\);/g);
    
    for (const m of matches) {
      try {
        const cfg = JSON.parse(m[1]);
        if (cfg.PLAYER_VARS && cfg.PLAYER_VARS.embedded_player_response) {
          const resp = JSON.parse(cfg.PLAYER_VARS.embedded_player_response);
          const ps = resp.previewPlayabilityStatus;
          
          if (!ps) {
            return {
              ...v,
              isPlayable: false,
              status: "NO_PLAYABILITY_STATUS",
              reason: "Missing previewPlayabilityStatus in embedded player response"
            };
          }

          if (ps.status === "OK" && ps.playableInEmbed !== false) {
            return {
              ...v,
              isPlayable: true,
              status: "OK",
              reason: null
            };
          }

          // Otherwise, it is blocked or unplayable!
          const reason = ps.reason || ps.errorScreen?.playerInterstitialRenderer?.reason || (ps.playableInEmbed === false ? "Embedding disabled by owner" : "Unplayable in embed");
          return {
            ...v,
            isPlayable: false,
            status: ps.status || "UNPLAYABLE",
            playableInEmbed: ps.playableInEmbed,
            reason: reason,
            errorCode: ps.errorCode || null
          };
        }
      } catch (e) {
        // Continue search
      }
    }

    // If no ytcfg config was matched, check fallback markers in HTML
    if (html.includes("Playback on other websites has been disabled")) {
      return {
        ...v,
        isPlayable: false,
        status: "UNPLAYABLE",
        reason: "Playback on other websites has been disabled by the video owner"
      };
    }
    if (html.includes("Video unavailable") || html.includes("This video is unavailable")) {
      return {
        ...v,
        isPlayable: false,
        status: "UNAVAILABLE",
        reason: "Video unavailable"
      };
    }

    return {
      ...v,
      isPlayable: true,
      status: "ASSUMED_OK",
      reason: "No block markers detected"
    };

  } catch (err) {
    return {
      ...v,
      isPlayable: false,
      status: "NETWORK_ERROR",
      reason: err.message
    };
  }
}

async function runPool(items, concurrency = 10) {
  const results = [];
  let currentIndex = 0;

  async function worker(workerId) {
    while (currentIndex < items.length) {
      const idx = currentIndex++;
      const item = items[idx];
      const res = await checkVideoEmbed(item);
      results.push(res);
      
      const progress = `[${results.length}/${items.length}]`;
      if (!res.isPlayable) {
        console.log(`${progress} ❌ BLOCKED/UNAVAILABLE: ${res.video_id} - "${res.title}" | Status: ${res.status} | Reason: ${res.reason}`);
      } else {
        if (results.length % 25 === 0 || results.length === items.length) {
          console.log(`${progress} Checked... (OK: ${results.filter(r => r.isPlayable).length})`);
        }
      }
    }
  }

  const workers = Array.from({ length: concurrency }, (_, i) => worker(i));
  await Promise.all(workers);
  return results;
}

async function main() {
  const t0 = Date.now();
  const results = await runPool(videos, 12);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  const blocked = results.filter(r => !r.isPlayable);
  const playable = results.filter(r => r.isPlayable);

  console.log(`\n==============================================`);
  console.log(`Audit Finished in ${elapsed}s!`);
  console.log(`Total Videos: ${videos.length}`);
  console.log(`Playable in Embed: ${playable.length}`);
  console.log(`Blocked / Unavailable: ${blocked.length}`);
  console.log(`==============================================\n`);

  fs.writeFileSync('/tmp/blocked_embed_videos.json', JSON.stringify(blocked, null, 2), 'utf8');
  console.log(`Saved blocked videos to /tmp/blocked_embed_videos.json`);
}

main().catch(console.error);
