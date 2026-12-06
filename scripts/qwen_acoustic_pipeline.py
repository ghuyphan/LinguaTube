#!/usr/bin/env python3
"""
Qwen3 Acoustic Subtitle Pipeline for Voca
1. Downloads audio using yt-dlp & converts to 16kHz mono WAV via ffmpeg.
2. Runs Qwen3-ASR + Qwen3-ForcedAligner on Apple Silicon Metal GPU (mlx-qwen3-asr).
3. Applies fine-tuned timing rules:
   - Lead-in clamping: Cue start = max(0, first_word.start - 0.15s) (no early popping)
   - Silence clearing: Gaps >= 0.45s keep the screen clean (post_pad = 0.35s)
   - Preserves wordTimings for real-time word-level highlighting.
4. Outputs JSON cues compatible with enrich_and_upload.js.
"""

import sys
import os
import json
import argparse
import subprocess
import re

PUNCT_SPLIT = set(["。", "！", "？", "!", "?", "…", "\n", "；", ";", "."])

def download_audio(video_id, output_wav):
    if os.path.exists(output_wav) and os.path.getsize(output_wav) > 10000:
        print(f"[{video_id}] Reusing existing audio: {output_wav}")
        return output_wav
        
    temp_raw = f"/tmp/voca_{video_id}_raw.%(ext)s"
    print(f"[{video_id}] Downloading audio with yt-dlp...")
    cmd = [
        "/tmp/voca_whisper/bin/yt-dlp",
        "--extractor-args", "youtube:player_client=android",
        "-f", "18/bestaudio/best",
        "-x", "--audio-format", "wav",
        "--ffmpeg-location", "/Users/huyphan/.gemini/antigravity/bin/ffmpeg",
        "-o", temp_raw,
        f"https://www.youtube.com/watch?v={video_id}"
    ]
    try:
        subprocess.check_call(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        cmd_fb = [
            "/tmp/voca_whisper/bin/yt-dlp",
            "-x", "--audio-format", "wav",
            "--ffmpeg-location", "/Users/huyphan/.gemini/antigravity/bin/ffmpeg",
            "-o", temp_raw,
            f"https://www.youtube.com/watch?v={video_id}"
        ]
        subprocess.check_call(cmd_fb, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        
    raw_files = [f for f in os.listdir("/tmp") if f.startswith(f"voca_{video_id}_raw.")]
    if not raw_files:
        raise RuntimeError(f"Could not find downloaded audio file for {video_id}")
    raw_path = os.path.join("/tmp", raw_files[0])
    
    print(f"[{video_id}] Downsampling to 16kHz mono WAV...")
    subprocess.check_call([
        "/Users/huyphan/.gemini/antigravity/bin/ffmpeg", "-y",
        "-i", raw_path,
        "-ar", "16000", "-ac", "1",
        output_wav
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    
    try:
        os.remove(raw_path)
    except Exception:
        pass
        
    return output_wav

def chunk_words_to_tuned_cues(words, lead_in=0.15, post_pad=0.35, gap_clear=0.45, max_dur=4.5):
    """
    Groups word tokens into natural cues with:
    - Tight acoustic onset (lead_in = 0.15s max before vocal)
    - Clean silence clearing between distinct vocal phrases
    - wordTimings preservation
    """
    if not words:
        return []

    cues = []
    cur_words = []

    def flush(w_list):
        if not w_list:
            return
        
        # Word tokens
        token_texts = [w.get("text") or w.get("word") or "" for w in w_list]
        full_text = "".join(token_texts).strip()
        # For space-separated languages (en), format nicely with spaces if needed
        if " " not in full_text and any(w.get("text", "").isascii() and len(w.get("text", "")) > 1 for w in w_list):
            full_text = " ".join(t.strip() for t in token_texts if t.strip())

        if not full_text:
            return

        first_start = float(w_list[0].get("start", w_list[0].get("start_time", 0.0)))
        last_end = float(w_list[-1].get("end", w_list[-1].get("end_time", first_start + 0.6)))

        # Fine-tuned timing
        cue_start = max(0.0, round(first_start - lead_in, 2))
        cue_end = round(last_end + post_pad, 2)
        cue_dur = round(max(0.6, cue_end - cue_start), 2)

        word_timings = []
        for w in w_list:
            w_txt = (w.get("text") or w.get("word") or "").strip()
            if w_txt:
                w_s = float(w.get("start", w.get("start_time", 0.0)))
                w_e = float(w.get("end", w.get("end_time", w_s + 0.1)))
                word_timings.append({
                    "word": w_txt,
                    "start": round(w_s, 2),
                    "end": round(w_e, 2)
                })

        cues.append({
            "start": cue_start,
            "duration": cue_dur,
            "text": full_text,
            "wordTimings": word_timings
        })

    for w in words:
        t = (w.get("text") or w.get("word") or "").strip()
        if not t:
            continue
        w_start = float(w.get("start", w.get("start_time", 0.0)))
        w_end = float(w.get("end", w.get("end_time", w_start + 0.1)))

        if cur_words:
            prev_end = float(cur_words[-1].get("end", cur_words[-1].get("end_time", 0.0)))
            cur_dur = prev_end - float(cur_words[0].get("start", cur_words[0].get("start_time", 0.0)))
            gap = w_start - prev_end
            prev_text = cur_words[-1].get("text") or cur_words[-1].get("word") or ""

            has_punct = any(p in prev_text for p in PUNCT_SPLIT)
            pause_split = gap >= gap_clear
            dur_split = cur_dur >= max_dur or (cur_dur >= 3.2 and gap >= 0.25)

            if has_punct or pause_split or dur_split:
                flush(cur_words)
                cur_words = []

        cur_words.append(w)

    flush(cur_words)

    # Post-process: ensure non-overlapping cues and clean gaps
    clean_cues = []
    last_cue_end = 0.0

    for c in cues:
        start = c["start"]
        dur = c["duration"]
        # If overlapping with previous cue, truncate previous or push start
        if clean_cues and start < last_cue_end:
            prev_c = clean_cues[-1]
            # Truncate prev duration so it ends right before current cue
            prev_dur = round(max(0.5, start - 0.05 - prev_c["start"]), 2)
            prev_c["duration"] = prev_dur
            start = round(prev_c["start"] + prev_dur + 0.05, 2)

        clean_cues.append({
            "start": round(start, 2),
            "duration": round(dur, 2),
            "text": c["text"],
            "wordTimings": c["wordTimings"]
        })
        last_cue_end = round(start + dur, 2)

    return clean_cues

def main():
    parser = argparse.ArgumentParser(description="Qwen3-ASR Acoustic Pipeline for Voca")
    parser.add_argument("--video-id", required=True, help="YouTube video ID")
    parser.add_argument("--lang", default="ja", help="Target language (ja, zh, ko, en, vi)")
    parser.add_argument("--model", default="Qwen/Qwen3-ASR-1.7B", help="ASR Model name")
    parser.add_argument("--out-cues", required=True, help="Output JSON path")
    args = parser.parse_args()

    video_id = args.video_id
    lang = args.lang
    model_name = args.model
    out_cues = args.out_cues

    audio_wav = f"/tmp/voca_{video_id}.wav"
    download_audio(video_id, audio_wav)

    print(f"[{video_id}] Transcribing with {model_name} (Apple Silicon Metal GPU) return_timestamps=True...")
    import mlx_qwen3_asr
    res = mlx_qwen3_asr.transcribe(
        audio_wav,
        model=model_name,
        language=lang,
        return_timestamps=True
    )

    words = res.segments or []
    print(f"[{video_id}] Extracted {len(words)} acoustic aligned words")

    cues = chunk_words_to_tuned_cues(words)
    print(f"[{video_id}] Formed {len(cues)} fine-tuned cues with wordTimings")

    with open(out_cues, "w", encoding="utf-8") as f:
        json.dump(cues, f, ensure_ascii=False, indent=2)

    print(f"[{video_id}] Saved cues to {out_cues}")

    # Remove audio wav to save disk
    if os.path.exists(audio_wav):
        os.remove(audio_wav)

if __name__ == "__main__":
    main()
