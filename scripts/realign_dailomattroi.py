#!/usr/bin/env python3
"""
Precision Acoustic Alignment for Đại Lộ Mặt Trời (BZRT37f8zZY)
Uses Heather's authentic official Kanji lyrics matching her vocal delivery.
"""

import sys
import os
import json
import re
import unicodedata
import soundfile as sf
import torch
from qwen_fa_ultra import LocalBoundaryAligner

def strip_chars(s):
    return "".join(c for c in s.lower() if not unicodedata.category(c).startswith("P") and not unicodedata.category(c).startswith("S") and not c.isspace())

def clean_for_align(text):
    return re.sub(r"[「」『』？?！!（）\(\)、。…~\-—]", "", text).strip()

def main():
    video_id = "BZRT37f8zZY"
    wav_path = f"/tmp/{video_id}_16k.wav"
    audio, sr = sf.read(wav_path)
    total_sec = len(audio) / sr
    print(f"[{video_id}] Loaded audio: {total_sec:.2f}s ({sr}Hz)")

    with open("/tmp/BZRT37f8zZY_authentic_lyrics.txt", "r", encoding="utf-8") as f:
        lyric_lines = [l.strip() for l in f if l.strip()]

    print(f"[{video_id}] Loaded {len(lyric_lines)} authentic lyric lines.")

    # 5 natural musical sections:
    # S1: Verse 1 + Pre-chorus 1 (lines 0..9): 18.0s - 64.0s
    # S2: Chorus 1 (lines 10..17): 64.0s - 101.0s
    # S3: Verse 2 + Pre-chorus 2 (lines 18..23): 117.0s - 145.0s
    # S4: Chorus 2 (lines 24..31): 145.0s - 185.0s
    # S5: Chorus 3 + Outro (lines 32..36): 190.0s - 248.0s
    sections = [
        (0, 10, 18.0, 64.0),
        (10, 18, 64.0, 101.0),
        (18, 24, 117.0, 145.0),
        (24, 32, 145.0, 185.0),
        (32, 41, 190.0, 248.0)
    ]

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    aligner = LocalBoundaryAligner.from_pretrained(
        "17slever17/Qwen3-ForcedAligner-Ultra",
        device=device,
        dtype=torch.float32,
    )

    raw_cue_words = {}
    for s_idx, (start_c, end_c, t_start, t_end) in enumerate(sections):
        c_lines = lyric_lines[start_c:end_c]
        clean_lines = [clean_for_align(l) for l in c_lines]
        sec_text = " ".join([l for l in clean_lines if l.strip()])

        a_s = int(t_start * sr)
        a_e = min(len(audio), int(t_end * sr))
        slice_audio = audio[a_s:a_e]

        print(f"Aligning Section {s_idx+1}/5 (Cues {start_c+1}..{end_c}): [{t_start}s - {t_end}s]...")
        res = aligner.align((slice_audio, sr), sec_text, language="Japanese")
        aligned_items = res[0]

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
            first_s = matched[0]["start"] if matched else 0
            last_e = matched[-1]["end"] if matched else 0
            print(f"  Cue {c_idx+1} ('{lyric_lines[c_idx]}'): {len(matched)} words [{first_s:.2f}s - {last_e:.2f}s]")

    # Build initial segments
    segments = []
    all_words = []
    for i in range(len(lyric_lines)):
        wts = raw_cue_words.get(i, [])
        v_s = wts[0]["start"] if wts else 0.0
        v_e = wts[-1]["end"] if wts else 0.0
        segments.append({
            "start": round(max(0.0, v_s - 0.15), 2),
            "duration": round(max(0.5, v_e - v_s + 0.35), 2),
            "text": lyric_lines[i],
            "wordTimings": wts,
            "tokens": []
        })
        all_words.extend(wts)

    ai_payload = {
        "videoId": video_id,
        "language": "ja",
        "source": "ai",
        "provider": "qwen3_fa_ultra_localhead",
        "timestamp": 1795447950897,
        "segments": segments,
        "wordTimings": all_words
    }

    ai_cache_path = f"server/transcripts_cache/{video_id}_ja.ai.json"
    with open(ai_cache_path, "w", encoding="utf-8") as f:
        json.dump(ai_payload, f, ensure_ascii=False, indent=2)

    print(f"[{video_id}] Successfully generated {len(segments)} authentic cues. Now smoothing & tokenizing...")

if __name__ == "__main__":
    main()
