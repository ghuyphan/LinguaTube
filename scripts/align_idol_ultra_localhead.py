#!/usr/bin/env python3
"""
Align YOASOBI - Idol (ZRtdQ81jPUQ) with Qwen3-ForcedAligner-Ultra + Local Head
Uses PyTorch Metal (MPS) to compute 10ms local boundary refined wordTimings.
"""

import sys
import os
import json
import wave
import torch
import soundfile as sf
import numpy as np
from qwen_fa_ultra import LocalBoundaryAligner

def main():
    video_id = "ZRtdQ81jPUQ"
    print(f"[{video_id}] Loading LocalBoundaryAligner (Ultra + Local Head on MPS)...")
    
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    aligner = LocalBoundaryAligner.from_pretrained(
        "17slever17/Qwen3-ForcedAligner-Ultra",
        device=device,
        dtype=torch.float32,
        head_batch_size=64,
    )
    
    audio_path = "/tmp/idol_16k.wav"
    audio, sr = sf.read(audio_path)
    total_seconds = len(audio) / sr
    print(f"[{video_id}] Loaded audio: {total_seconds:.2f}s ({sr}Hz)")
    
    # Load canonical cues
    with open("/tmp/refined_cues.json", "r", encoding="utf-8") as f:
        cues_meta = json.load(f)
    print(f"[{video_id}] Loaded {len(cues_meta)} canonical cues.")
    
    # Load existing AI cache to preserve Kuromoji tokens
    ai_cache_path = os.path.join("server", "transcripts_cache", f"{video_id}_ja.ai.json")
    with open(ai_cache_path, "r", encoding="utf-8") as f:
        existing_ai = json.load(f)
    existing_segments = existing_ai.get("segments", [])
    
    lead_in = 0.15
    post_pad = 0.35
    gap_clear = 0.45
    
    aligned_segments = []
    all_word_timings = []
    prev_cue_end = 0.0
    
    for i, cm in enumerate(cues_meta):
        text = cm["text"]
        clean_text = text.replace("「", "").replace("」", "").replace("？", "").replace("?", "").replace("(", "").replace(")", "").replace("（", "").replace("）", "").strip()
        
        orig_s = cm["orig_start"]
        orig_d = cm["orig_duration"]
        orig_e = orig_s + orig_d
        
        # Audio slicing bounds with guardrails
        prev_s = cues_meta[i - 1] if i > 0 else None
        next_s = cues_meta[i + 1] if i < len(cues_meta) - 1 else None
        
        w_start = max(0.0, orig_s - 0.25)
        if prev_s:
            prev_orig_e = prev_s["orig_start"] + prev_s["orig_duration"]
            if orig_s > prev_orig_e:
                w_start = max(w_start, (prev_orig_e + orig_s) / 2.0)
            else:
                w_start = max(w_start, prev_s["orig_start"] + 0.3)
                
        w_end = min(total_seconds, orig_e + 0.35)
        if next_s:
            next_orig_s = next_s["orig_start"]
            if next_orig_s > orig_e:
                w_end = min(w_end, (orig_e + next_orig_s) / 2.0 + 0.2)
            else:
                w_end = min(w_end, next_orig_s + next_s["orig_duration"] * 0.4)
                
        s_idx = int(w_start * sr)
        e_idx = int(w_end * sr)
        slice_audio = audio[s_idx:e_idx]
        
        lang = "English" if "savior" in text.lower() else "Japanese"
        
        word_timings = []
        try:
            results = aligner.align((slice_audio, sr), clean_text, language=lang)
            for item in results[0]:
                wt = item.text.strip()
                if wt:
                    abs_start = round(w_start + item.start_time, 3)
                    abs_end = round(w_start + item.end_time, 3)
                    word_timings.append({
                        "word": wt,
                        "text": wt,
                        "start": abs_start,
                        "end": abs_end
                    })
        except Exception as e:
            print(f"Warning: LocalBoundaryAligner failed on line {i} ('{text}'): {e}")
            # Fallback to existing wordTimings if available
            word_timings = cm.get("wordTimings", [])
            
        if not word_timings:
            # Fallback
            word_timings = cm.get("wordTimings", [])
            
        first_w = word_timings[0]["start"] if word_timings else orig_s
        last_w = word_timings[-1]["end"] if word_timings else orig_e
        
        # Timing rules
        cue_start = max(0.0, round(first_w - lead_in, 2))
        cue_end = round(last_w + post_pad, 2)
        
        # Monotonicity against preceding cue
        if aligned_segments:
            if cue_start <= prev_cue_end:
                if cue_start < aligned_segments[-1]["start"] + 0.25:
                    cue_start = round(aligned_segments[-1]["start"] + 0.25, 2)
                aligned_segments[-1]["duration"] = round(max(0.4, cue_start - 0.05 - aligned_segments[-1]["start"]), 2)
                prev_cue_end = round(aligned_segments[-1]["start"] + aligned_segments[-1]["duration"], 2)
                
        cue_dur = round(max(0.5, cue_end - cue_start), 2)
        
        tokens = existing_segments[i].get("tokens", []) if i < len(existing_segments) else []
        
        aligned_segments.append({
            "start": cue_start,
            "duration": cue_dur,
            "text": text,
            "wordTimings": word_timings,
            "tokens": tokens
        })
        prev_cue_end = round(cue_start + cue_dur, 2)
        all_word_timings.extend(word_timings)

    # Secondary pass: silence clearing during long instrumental breaks
    for i in range(len(aligned_segments) - 1):
        cur = aligned_segments[i]
        nxt = aligned_segments[i + 1]
        vocal_e = cur["wordTimings"][-1]["end"] if cur["wordTimings"] else cur["start"] + cur["duration"]
        gap = nxt["start"] - vocal_e
        if gap >= gap_clear:
            tight_dur = round(max(0.5, (vocal_e + post_pad) - cur["start"]), 2)
            if tight_dur < cur["duration"]:
                cur["duration"] = tight_dur

    ai_payload = {
        "videoId": video_id,
        "language": "ja",
        "source": "ai",
        "provider": "qwen3_fa_ultra_localhead",
        "timestamp": existing_ai.get("timestamp", 1795447950897),
        "segments": aligned_segments,
        "wordTimings": all_word_timings
    }
    
    # Save to local cache
    with open(ai_cache_path, "w", encoding="utf-8") as f:
        json.dump(ai_payload, f, ensure_ascii=False, indent=2)
    print(f"[{video_id}] Successfully saved {len(aligned_segments)} segments with {len(all_word_timings)} Local Head wordTimings to {ai_cache_path}")
    
    # Upload to Cloudflare R2: transcripts/ZRtdQ81jPUQ/ja.ai.json
    print(f"[{video_id}] Uploading upgraded AI transcript to Cloudflare R2...")
    import subprocess
    cmd = f'npx wrangler r2 object put linguatube-transcripts/transcripts/{video_id}/ja.ai.json --file="{ai_cache_path}" --remote'
    subprocess.check_call(cmd, shell=True)
    print(f"[{video_id}] Upload complete! ja.ai.json updated with Ultra + Local Head.")

if __name__ == "__main__":
    main()
