#!/usr/bin/env python3
"""
Qwen3-ASR Video Transcription & Chunking Pipeline for Voca
1. Downloads audio using yt-dlp & converts to 16kHz mono WAV via ffmpeg
2. Transcribes & acoustic aligns using Qwen3-ASR on Apple Silicon Metal GPU (mlx-qwen3-asr)
3. Chunks word-level tokens into natural, readable subtitle cues (2-5s, no backward jumps)
4. Saves cues to a JSON file ready for enrich_and_upload.js
"""

import sys
import os
import json
import argparse
import subprocess

PUNCT_SPLIT = set(["。", "！", "？", "!", "?", "…", "\n"])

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
        # Fallback to standard client
        cmd_fb = [
            "/tmp/voca_whisper/bin/yt-dlp",
            "-x", "--audio-format", "wav",
            "--ffmpeg-location", "/Users/huyphan/.gemini/antigravity/bin/ffmpeg",
            "-o", temp_raw,
            f"https://www.youtube.com/watch?v={video_id}"
        ]
        subprocess.check_call(cmd_fb, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        
    # Locate raw file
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

def chunk_segments(words):
    cues = []
    cur_words = []
    
    def flush(w_list):
        if not w_list:
            return
        text = "".join(w["text"] for w in w_list).strip()
        if not text:
            return
        start = round(float(w_list[0]["start"]), 2)
        end = round(float(w_list[-1]["end"]), 2)
        dur = round(max(0.6, end - start), 2)
        cues.append({
            "start": start,
            "duration": dur,
            "text": text
        })
        
    for w in words:
        t = w.get("text", "").strip()
        if not t:
            continue
        w_start = float(w["start"])
        w_end = float(w["end"])
        
        if cur_words:
            prev_end = float(cur_words[-1]["end"])
            gap = w_start - prev_end
            cur_dur = prev_end - float(cur_words[0]["start"])
            prev_text = cur_words[-1]["text"]
            
            has_punct = any(p in prev_text for p in PUNCT_SPLIT)
            pause_split = gap >= 0.55
            max_dur_split = (cur_dur >= 3.8 and gap >= 0.2) or cur_dur >= 5.0
            
            if has_punct or pause_split or max_dur_split:
                flush(cur_words)
                cur_words = []
                
        cur_words.append(w)
        
    flush(cur_words)
    
    # Ensure monotonic timing and non-overlapping cues
    clean_cues = []
    last_end = 0.0
    for c in cues:
        start = max(last_end, c["start"])
        dur = c["duration"]
        if start >= c["start"] + dur:
            dur = 0.6
        clean_cues.append({
            "start": round(start, 2),
            "duration": round(dur, 2),
            "text": c["text"]
        })
        last_end = round(start + dur, 2)
        
    return clean_cues

def main():
    parser = argparse.ArgumentParser(description="Qwen3-ASR Video Transcription")
    parser.add_argument("--video-id", required=True, help="YouTube video ID")
    parser.add_argument("--lang", default="ja", help="Target language (ja, zh, ko, en, vi)")
    parser.add_argument("--model", default="Qwen/Qwen3-ASR-1.7B", help="Model name (e.g. Qwen/Qwen3-ASR-1.7B)")
    parser.add_argument("--out-cues", required=True, help="Output JSON path for cues")
    args = parser.parse_args()
    
    video_id = args.video_id
    lang = args.lang
    model_name = args.model
    out_cues = args.out_cues
    
    audio_wav = f"/tmp/voca_{video_id}.wav"
    download_audio(video_id, audio_wav)
    
    print(f"[{video_id}] Transcribing with {model_name} (Apple Silicon Metal GPU)...")
    import mlx_qwen3_asr
    res = mlx_qwen3_asr.transcribe(
        audio_wav,
        model=model_name,
        language=lang,
        return_timestamps=True
    )
    
    words = res.segments or []
    print(f"[{video_id}] Extracted {len(words)} word tokens")
    
    cues = chunk_segments(words)
    print(f"[{video_id}] Formed {len(cues)} clean subtitle cues")
    
    with open(out_cues, "w", encoding="utf-8") as f:
        json.dump(cues, f, ensure_ascii=False, indent=2)
        
    print(f"[{video_id}] Saved cues to {out_cues}")
    
    # Clean up audio
    if os.path.exists(audio_wav):
        os.remove(audio_wav)

if __name__ == "__main__":
    main()
