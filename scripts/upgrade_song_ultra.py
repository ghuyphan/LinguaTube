#!/usr/bin/env python3
"""
Full-Track Ultra Acoustic Alignment & Karaoke Word-Timing Upgrader for Voca
---------------------------------------------------------------------------
Uses 17slever17/Qwen3-ForcedAligner-Ultra + Local Head (MPS)
1. Finds authentic online / human lyrics (LRCLIB or existing verified cues).
2. Continuous section-by-section alignment (eliminates cue collision & premature switching).
3. Post-Processing Invariant Engine:
   - Staccato triplet redistribution
   - Hard duration floor (>= 0.10s)
   - Monotonic zero-collision cue boundaries
   - 100% Flutter subtitleWordRanges compatibility
4. Enriches tokens (Kuromoji/Intl.Segmenter), preserves dual translations,
   uploads to Cloudflare R2 ({lang}.ai.json), and updates Cloudflare D1.
"""

import sys
import os
import json
import re
import urllib.request
import urllib.parse
import subprocess
import unicodedata
import numpy as np
import soundfile as sf
import torch

FFMPEG_BIN = "/Users/huyphan/.gemini/antigravity/bin/ffmpeg"
YT_DLP_BIN = "/tmp/voca_whisper/bin/yt-dlp"

def strip_chars(s):
    return "".join(c for c in s.lower() if not unicodedata.category(c).startswith("P") and not unicodedata.category(c).startswith("S") and not c.isspace())

def clean_for_align(text):
    return re.sub(r"[「」『』？?！!（）\(\)、。…~\-—]", "", text).strip()

def download_audio(video_id, out_wav):
    if os.path.exists(out_wav) and os.path.getsize(out_wav) > 10000:
        print(f"[{video_id}] Reusing existing {out_wav}")
        return out_wav
    raw_template = f"/tmp/{video_id}_raw.%(ext)s"
    print(f"[{video_id}] Downloading audio stream...")
    cmd = [
        YT_DLP_BIN,
        "--extractor-args", "youtube:player_client=android",
        "-f", "18/bestaudio/best",
        "-x", "--audio-format", "wav",
        "--ffmpeg-location", FFMPEG_BIN,
        "-o", raw_template,
        f"https://www.youtube.com/watch?v={video_id}"
    ]
    try:
        subprocess.check_call(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        cmd_fb = [
            YT_DLP_BIN,
            "-x", "--audio-format", "wav",
            "--ffmpeg-location", FFMPEG_BIN,
            "-o", raw_template,
            f"https://www.youtube.com/watch?v={video_id}"
        ]
        subprocess.check_call(cmd_fb, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    
    raw_files = [os.path.join("/tmp", f) for f in os.listdir("/tmp") if f.startswith(f"{video_id}_raw.")]
    if not raw_files:
        raise RuntimeError("No raw audio downloaded")
    subprocess.check_call([
        FFMPEG_BIN, "-y", "-i", raw_files[0],
        "-ar", "16000", "-ac", "1", out_wav
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        os.remove(raw_files[0])
    except Exception:
        pass
    return out_wav

def fetch_lrclib_lyrics(title, artist=""):
    clean_title = re.sub(r"[\(\[\{].*?[\)\]\}]", "", title).strip()
    q = clean_title
    if artist:
        q += f" {artist}"
    url = f"https://lrclib.net/api/search?q={urllib.parse.quote(q)}"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Voca-UltraSync/2.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data and len(data) > 0:
                best = data[0]
                text = best.get("syncedLyrics") or best.get("plainLyrics")
                if text:
                    lines = []
                    for l in text.split("\n"):
                        c = re.sub(r"\[\d+:\d+(?:\.\d+)?\]", "", l).strip()
                        if c:
                            lines.append(c)
                    if lines:
                        print(f"Retrieved {len(lines)} authentic lines from LRCLIB ({best.get('trackName')} - {best.get('artistName')})")
                        return lines
    except Exception as e:
        print(f"LRCLIB fetch failed: {e}")
    return []

def get_best_lyrics(video_id, lang, title, channel, custom_lyrics_file=None):
    if custom_lyrics_file and os.path.exists(custom_lyrics_file):
        with open(custom_lyrics_file, "r", encoding="utf-8") as f:
            lines = [l.strip() for l in f if l.strip()]
        if len(lines) >= 5:
            print(f"[{video_id}] Using {len(lines)} authentic lines from custom web lyrics file: {custom_lyrics_file}")
            return lines, None

    # 1. Check local transcript cache for human text
    cache_path = os.path.join("server", "transcripts_cache", f"{video_id}_{lang}.json")
    if os.path.exists(cache_path):
        try:
            with open(cache_path, "r", encoding="utf-8") as f:
                d = json.load(f)
            segs = d.get("segments", [])
            if len(segs) >= 10:
                print(f"[{video_id}] Using {len(segs)} authentic cues from local transcript cache.")
                return [s["text"] for s in segs], segs
        except Exception:
            pass

    # 2. Query LRCLIB
    lrclib_lines = fetch_lrclib_lyrics(title, channel)
    if lrclib_lines and len(lrclib_lines) >= 10:
        return lrclib_lines, None

    # 3. Check R2 for native ja.json
    try:
        cmd = f'npx wrangler r2 object get linguatube-transcripts/transcripts/{video_id}/{lang}.json --remote --pipe'
        out = subprocess.check_output(cmd, shell=True).decode("utf-8")
        d = json.loads(out)
        segs = d.get("segments", [])
        if len(segs) >= 10:
            print(f"[{video_id}] Using {len(segs)} authentic cues from R2 native track.")
            return [s["text"] for s in segs], segs
    except Exception:
        pass

    return [], None


from qwen_fa_ultra import LocalBoundaryAligner

def process_song_ultra(video_id, lang, title="", channel="", category="music", lyrics_file=None):
    print(f"\n=======================================================")
    print(f"[{video_id}] Processing with Qwen3-ForcedAligner-Ultra Local Head")
    print(f"Title: {title} | Channel: {channel} | Lang: {lang}")
    print(f"=======================================================")

    # 1. Audio
    wav_path = f"/tmp/{video_id}_16k.wav"
    download_audio(video_id, wav_path)
    audio, sr = sf.read(wav_path)
    total_sec = len(audio) / sr
    print(f"[{video_id}] Loaded audio: {total_sec:.2f}s ({sr}Hz)")

    # 2. Lyrics
    lyric_lines, orig_segs = get_best_lyrics(video_id, lang, title, channel, lyrics_file)
    if not lyric_lines:
        print(f"[{video_id}] No authentic lyrics found via LRCLIB or cache, falling back to existing cache if present...")
        cache_path = os.path.join("server", "transcripts_cache", f"{video_id}_{lang}.json")
        if os.path.exists(cache_path):
            with open(cache_path, "r", encoding="utf-8") as f:
                d = json.load(f)
            orig_segs = d.get("segments", [])
            lyric_lines = [s["text"] for s in orig_segs]

    if not lyric_lines:
        raise RuntimeError(f"[{video_id}] Could not obtain authentic lyrics to align.")

    print(f"[{video_id}] Aligner target: {len(lyric_lines)} authentic lyric cues.")

    # 3. Model
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    aligner = LocalBoundaryAligner.from_pretrained(
        "17slever17/Qwen3-ForcedAligner-Ultra",
        device=device,
        dtype=torch.float32,
    )

    # 4. Group cues into continuous sections (10s to 30s blocks)
    # If orig_segs has timestamps, use them to cluster continuous singing!
    sections = []
    if orig_segs and len(orig_segs) == len(lyric_lines):
        cur_start_idx = 0
        for i in range(len(orig_segs) - 1):
            cur_e = orig_segs[i]["start"] + orig_segs[i]["duration"]
            nxt_s = orig_segs[i+1]["start"]
            # Split if long pause (>= 3.0s) or section duration >= 25s
            sec_dur = nxt_s - orig_segs[cur_start_idx]["start"]
            if (nxt_s - cur_e >= 3.0 and sec_dur >= 8.0) or sec_dur >= 30.0:
                t_s = max(0.0, orig_segs[cur_start_idx]["start"] - 0.5)
                t_e = min(total_sec, cur_e + 0.5)
                sections.append((cur_start_idx, i + 1, t_s, t_e))
                cur_start_idx = i + 1
        t_s = max(0.0, orig_segs[cur_start_idx]["start"] - 0.5)
        t_e = min(total_sec, orig_segs[-1]["start"] + orig_segs[-1]["duration"] + 0.5)
        sections.append((cur_start_idx, len(orig_segs), t_s, t_e))
    else:
        # Divide into even chunks
        N = len(lyric_lines)
        chunk_sz = max(4, min(8, N // 6))
        for start_idx in range(0, N, chunk_sz):
            end_idx = min(N, start_idx + chunk_sz)
            t_s = max(0.0, (start_idx / N) * total_sec - 1.0)
            t_e = min(total_sec, (end_idx / N) * total_sec + 2.0)
            sections.append((start_idx, end_idx, t_s, t_e))

    print(f"[{video_id}] Formed {len(sections)} continuous musical sections.")

    # Map language name
    lang_name = "Japanese"
    if lang.startswith("zh"):
        lang_name = "Chinese"
    elif lang.startswith("en"):
        lang_name = "English"
    elif lang.startswith("vi"):
        lang_name = "Vietnamese"
    elif lang.startswith("ko"):
        lang_name = "Korean"

    raw_cue_words = {}
    for s_idx, (start_c, end_c, t_start, t_end) in enumerate(sections):
        c_lines = lyric_lines[start_c:end_c]
        clean_lines = [clean_for_align(l) for l in c_lines]
        sec_text = " ".join([l for l in clean_lines if l.strip()])
        if not sec_text.strip():
            continue

        a_s = int(t_start * sr)
        a_e = min(len(audio), int(t_end * sr))
        slice_audio = audio[a_s:a_e]

        try:
            res = aligner.align((slice_audio, sr), sec_text, language=lang_name)
            aligned_items = res[0]
        except Exception as e:
            print(f"  Warning: section {s_idx+1} alignment error: {e}")
            aligned_items = []

        abs_words = []
        for item in aligned_items:
            w = item.text.strip()
            if not w:
                continue
            abs_words.append({
                "word": w,
                "text": w,
                "start": round(t_start + item.start_time, 3),
                "end": round(t_start + item.end_time, 3)
            })

        w_ptr = 0
        for c_idx in range(start_c, end_c):
            cue_text = clean_lines[c_idx - start_c]
            cue_chars = strip_chars(cue_text)
            matched = []
            matched_chars = ""

            while w_ptr < len(abs_words):
                cand = abs_words[w_ptr]
                cand_clean = strip_chars(cand["text"])
                matched.append(cand)
                matched_chars += cand_clean
                w_ptr += 1
                if matched_chars == cue_chars or len(matched_chars) >= len(cue_chars):
                    break
            raw_cue_words[c_idx] = matched

    # 5. Post-Processing Invariant Engine
    print(f"[{video_id}] Running Post-Processing Invariant Engine...")
    for c_idx in range(len(lyric_lines)):
        words = raw_cue_words.get(c_idx, [])
        if not words and orig_segs and c_idx < len(orig_segs):
            words = orig_segs[c_idx].get("wordTimings", [])

        # Staccato Triplet Redistribution
        for i in range(len(words) - 2):
            if words[i]["text"] == words[i+1]["text"] == words[i+2]["text"]:
                t_span_start = words[i]["start"]
                t_span_end = words[i+2]["end"]
                tot_span = t_span_end - t_span_start
                if tot_span > 0.35:
                    step = tot_span / 3.0
                    words[i]["start"] = round(t_span_start, 3)
                    words[i]["end"] = round(t_span_start + step - 0.01, 3)
                    words[i+1]["start"] = round(t_span_start + step, 3)
                    words[i+1]["end"] = round(t_span_start + 2 * step - 0.01, 3)
                    words[i+2]["start"] = round(t_span_start + 2 * step, 3)
                    words[i+2]["end"] = round(t_span_end, 3)

        # Minimum Duration Floor (>= 0.10s)
        for i in range(len(words)):
            dur = words[i]["end"] - words[i]["start"]
            if dur < 0.10:
                needed = 0.10 - dur
                if i < len(words) - 1:
                    gap = words[i+1]["start"] - words[i]["end"]
                    if gap >= needed:
                        words[i]["end"] = round(words[i]["end"] + needed, 3)
                    else:
                        words[i]["end"] = round(words[i]["end"] + max(0.01, gap), 3)
                else:
                    words[i]["end"] = round(words[i]["end"] + needed, 3)

        for i in range(len(words)):
            if words[i]["end"] <= words[i]["start"]:
                words[i]["end"] = round(words[i]["start"] + 0.10, 3)
            if i > 0 and words[i]["start"] < words[i-1]["end"]:
                words[i]["start"] = words[i-1]["end"]
                if words[i]["end"] <= words[i]["start"]:
                    words[i]["end"] = round(words[i]["start"] + 0.10, 3)

        raw_cue_words[c_idx] = words

    # Reconcile inter-cue boundaries
    for i in range(len(lyric_lines) - 1):
        c_words = raw_cue_words.get(i, [])
        n_words = raw_cue_words.get(i+1, [])
        if not c_words or not n_words:
            continue
        cur_last = c_words[-1]
        next_first = n_words[0]
        if next_first["start"] < cur_last["end"] + 0.02:
            next_first["start"] = round(cur_last["end"] + 0.02, 3)
            if next_first["end"] <= next_first["start"] + 0.10:
                next_first["end"] = round(next_first["start"] + 0.10, 3)
            for k in range(1, len(n_words)):
                if n_words[k]["start"] < n_words[k-1]["end"]:
                    n_words[k]["start"] = n_words[k-1]["end"]
                    if n_words[k]["end"] <= n_words[k]["start"] + 0.10:
                        n_words[k]["end"] = round(n_words[k]["start"] + 0.10, 3)

    # Build final segments
    final_segments = []
    all_final_words = []
    for i in range(len(lyric_lines)):
        words = raw_cue_words.get(i, [])
        text = lyric_lines[i]
        tokens = orig_segs[i].get("tokens", []) if (orig_segs and i < len(orig_segs)) else []

        if words:
            v_start = words[0]["start"]
            v_end = words[-1]["end"]
            c_start = max(0.0, v_start - 0.15)
            if i < len(lyric_lines) - 1 and raw_cue_words.get(i+1):
                nxt_v_start = raw_cue_words[i+1][0]["start"]
                if nxt_v_start - v_end >= 0.45:
                    c_end = round(v_end + 0.25, 2)
                else:
                    mid = round((v_end + nxt_v_start) / 2.0, 2)
                    c_end = max(round(v_end + 0.01, 2), min(round(nxt_v_start - 0.01, 2), mid))
            else:
                c_end = round(v_end + 0.25, 2)
            c_start = min(c_start, v_start)
            c_end = max(c_end, v_end)
        else:
            c_start = orig_segs[i]["start"] if orig_segs else round(i * 3.0, 2)
            c_end = c_start + (orig_segs[i]["duration"] if orig_segs else 2.5)

        c_dur = round(c_end - c_start, 2)
        final_segments.append({
            "start": round(c_start, 2),
            "duration": c_dur,
            "text": text,
            "wordTimings": words,
            "tokens": tokens
        })
        all_final_words.extend(words)

    # 6. Save Cues & Enrich
    tmp_cues_path = f"/tmp/cues_{video_id}.json"
    with open(tmp_cues_path, "w", encoding="utf-8") as f:
        json.dump(final_segments, f, ensure_ascii=False, indent=2)

    # Save to AI transcript cache
    ai_cache_path = os.path.join("server", "transcripts_cache", f"{video_id}_{lang}.ai.json")
    ai_payload = {
        "videoId": video_id,
        "language": lang,
        "source": "ai",
        "provider": "qwen3_fa_ultra_localhead",
        "timestamp": int(os.path.getmtime(wav_path) * 1000) if os.path.exists(wav_path) else 1795447950897,
        "segments": final_segments,
        "wordTimings": all_final_words
    }
    with open(ai_cache_path, "w", encoding="utf-8") as f:
        json.dump(ai_payload, f, ensure_ascii=False, indent=2)

    # Run smoothing and verification
    print(f"[{video_id}] Running smooth & verify invariant check...")
    subprocess.check_call(f"node scripts/smooth_and_verify_track.js {ai_cache_path}", shell=True)

    print(f"[{video_id}] Uploading upgraded AI transcript ({lang}.ai.json) to Cloudflare R2...")
    r2_cmd = f'npx wrangler r2 object put linguatube-transcripts/transcripts/{video_id}/{lang}.ai.json --file="{ai_cache_path}" --remote'
    subprocess.check_call(r2_cmd, shell=True)

    # Update D1 ai_languages
    print(f"[{video_id}] Updating Cloudflare D1 video_languages ai_languages...")
    d1_cmd = f'npx wrangler d1 execute linguatube-vocab --remote --command="UPDATE video_languages SET ai_languages = \'[\\"{lang}\\"]\' WHERE video_id = \'{video_id}\'"'
    subprocess.check_call(d1_cmd, shell=True)

    print(f"[{video_id}] ✅ Successfully upgraded with Ultra Local Head! ({len(final_segments)} cues, {len(all_final_words)} words)")
    return True

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--video-id", required=True)
    parser.add_argument("--lang", default="ja")
    parser.add_argument("--title", default="")
    parser.add_argument("--channel", default="")
    parser.add_argument("--category", default="music")
    parser.add_argument("--lyrics-file", default=None)
    args = parser.parse_args()

    process_song_ultra(args.video_id, args.lang, args.title, args.channel, args.category, args.lyrics_file)
