#!/usr/bin/env python3
"""
Audit all videos in Cloudflare D1 video_languages for:
1. Playable in embed (playable_in_embed == True)
2. Availability (public / unlisted / private / deleted / region blocked)
3. Embedding disabled ("Playback on other websites has been disabled by the video owner")
"""

import sys
import os
import json
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
import yt_dlp

def check_video(item):
    video_id = item["video_id"]
    title = item.get("title", "")
    channel = item.get("channel", "")

    ydl_opts = {
        "skip_download": True,
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,
        "socket_timeout": 10,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False)
            
            playable_in_embed = info.get("playable_in_embed")
            availability = info.get("availability")
            
            # If playable_in_embed is explicitly False
            if playable_in_embed is False:
                return {
                    "video_id": video_id,
                    "title": title,
                    "channel": channel,
                    "status": "BLOCKED_EMBED",
                    "reason": "playable_in_embed is False",
                    "details": info.get("playability_status", "Embedding disabled")
                }
                
            if availability in ["private", "subscriber_only", "needs_auth"]:
                return {
                    "video_id": video_id,
                    "title": title,
                    "channel": channel,
                    "status": "UNAVAILABLE",
                    "reason": f"Availability: {availability}",
                    "details": availability
                }
                
            return {
                "video_id": video_id,
                "title": title,
                "channel": channel,
                "status": "OK",
                "playable_in_embed": playable_in_embed,
                "availability": availability
            }
    except Exception as e:
        err_msg = str(e)
        if "Playback on other websites has been disabled" in err_msg:
            return {
                "video_id": video_id,
                "title": title,
                "channel": channel,
                "status": "BLOCKED_EMBED",
                "reason": "Playback on other websites has been disabled by the video owner",
                "details": err_msg
            }
        elif "Video unavailable" in err_msg or "Private video" in err_msg or "This video has been removed" in err_msg:
            return {
                "video_id": video_id,
                "title": title,
                "channel": channel,
                "status": "UNAVAILABLE",
                "reason": "Video unavailable or removed",
                "details": err_msg
            }
        else:
            return {
                "video_id": video_id,
                "title": title,
                "channel": channel,
                "status": "ERROR",
                "reason": err_msg,
                "details": err_msg
            }

def main():
    catalog_file = "/tmp/d1_catalog_videos.json"
    if not os.path.exists(catalog_file):
        print(f"Error: {catalog_file} not found")
        sys.exit(1)
        
    with open(catalog_file, "r", encoding="utf-8") as f:
        data = json.load(f)
        videos = data[0]["results"]
        
    total = len(videos)
    print(f"Auditing {total} videos for embed availability using 12 concurrent workers...\n")
    
    start_time = time.time()
    results = []
    blocked_or_unavailable = []
    
    with ThreadPoolExecutor(max_workers=12) as executor:
        future_to_video = {executor.submit(check_video, v): v for v in videos}
        
        count = 0
        for future in as_completed(future_to_video):
            res = future.result()
            results.append(res)
            count += 1
            
            if res["status"] in ["BLOCKED_EMBED", "UNAVAILABLE"]:
                blocked_or_unavailable.append(res)
                print(f"[{count}/{total}] ❌ {res['status']}: {res['video_id']} - {res['title'][:40]} ({res['reason']})")
            elif res["status"] == "ERROR":
                print(f"[{count}/{total}] ⚠️ ERROR: {res['video_id']} - {res['title'][:40]} ({res['reason'][:60]})")
            else:
                if count % 25 == 0 or count == total:
                    print(f"[{count}/{total}] Checked... (OK: {count - len(blocked_or_unavailable)})")
                    
    elapsed = time.time() - start_time
    print(f"\nAudit completed in {elapsed:.1f} seconds!")
    print(f"Total videos audited: {total}")
    print(f"Playable: {total - len(blocked_or_unavailable)}")
    print(f"Blocked or Unavailable: {len(blocked_or_unavailable)}")
    
    out_file = "/tmp/blocked_embed_videos.json"
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(blocked_or_unavailable, f, ensure_ascii=False, indent=2)
        
    print(f"Saved {len(blocked_or_unavailable)} blocked/unavailable videos to {out_file}")

if __name__ == "__main__":
    main()
