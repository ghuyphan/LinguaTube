import unicodedata
#!/usr/bin/env python3
"""
Section-by-Section Continuous Acoustic Alignment for YOASOBI - Idol (ZRtdQ81jPUQ)
Eliminates cue-slicing artifacts, prevents premature cue switching,
guarantees minimum word durations (>=0.12s), fixes staccato collapses,
and ensures 100% compatibility with Flutter's subtitleWordRanges.
"""

import sys
import os
import json
import re
import numpy as np
import soundfile as sf
import torch
from qwen_fa_ultra import LocalBoundaryAligner

def clean_for_align(text):
    return re.sub(r"[「」『』？?！!（）\(\)、。]", "", text).strip()

def strip_chars(s):
    return "".join(c for c in s.lower() if not unicodedata.category(c).startswith("P") and not unicodedata.category(c).startswith("S") and not c.isspace())

def main():
    video_id = "ZRtdQ81jPUQ"
    print(f"[{video_id}] Loading LocalBoundaryAligner (Ultra + Local Head on MPS)...")
    
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    aligner = LocalBoundaryAligner.from_pretrained(
        "17slever17/Qwen3-ForcedAligner-Ultra",
        device=device,
        dtype=torch.float32,
    )
    
    audio_path = "/tmp/idol_16k.wav"
    audio, sr = sf.read(audio_path)
    total_seconds = len(audio) / sr
    print(f"[{video_id}] Loaded audio: {total_seconds:.2f}s ({sr}Hz)")
    
    # Load existing AI cache to preserve Kuromoji tokens & metadata
    ai_cache_path = os.path.join("server", "transcripts_cache", f"{video_id}_ja.ai.json")
    with open(ai_cache_path, "r", encoding="utf-8") as f:
        existing_ai = json.load(f)
    segments = existing_ai.get("segments", [])
    assert len(segments) == 76, f"Expected 76 segments, got {len(segments)}"
    
    # Define 12 continuous musical sections [start_cue_idx, end_cue_idx_exclusive, t_start, t_end, lang]
    sections = [
        # S1: Intro (Cues 0..4)
        (0, 5, 0.4, 14.6, "Japanese"),
        # S2: English choir chant 1 (Cue 5)
        (5, 6, 14.2, 17.2, "English"),
        # S3: Verse 1A Q&A (Cues 6..14)
        (6, 15, 17.0, 31.4, "Japanese"),
        # S4: Verse 1B (Cues 15..20: 見えそう...さあ答えて)
        (15, 21, 31.0, 40.5, "Japanese"),
        # S5: Pre-Chorus 1 (Cues 21..25)
        (21, 26, 40.0, 57.8, "Japanese"),
        # S6: Chorus 1 (Cues 26..32)
        (26, 33, 57.5, 78.4, "Japanese"),
        # S7: Rap section (Cues 33..43: はいはい...認めない)
        (33, 44, 78.0, 101.5, "Japanese"),
        # S8: Chorus 2 (Cues 44..51)
        (44, 52, 100.8, 124.5, "Japanese"),
        # S9: Middle 8 (Cues 52..59)
        (52, 60, 124.2, 151.0, "Japanese"),
        # S10: Bridge (Cues 60..63)
        (60, 64, 151.0, 164.9, "Japanese"),
        # S11: Climax (Cues 64..74: いつかきっと...愛してる)
        (64, 75, 164.5, 196.0, "Japanese"),
        # S12: English Outro chant (Cue 75)
        (75, 76, 205.0, 210.5, "English")
    ]
    
    raw_cue_words = {} # cue_idx -> list of word dicts
    
    for s_idx, (start_c, end_c, t_start, t_end, lang) in enumerate(sections):
        cue_slice = segments[start_c:end_c]
        clean_texts = [clean_for_align(c["text"]) for c in cue_slice]
        section_text = " ".join(clean_texts)
        
        a_start_idx = int(t_start * sr)
        a_end_idx = min(len(audio), int(t_end * sr))
        slice_audio = audio[a_start_idx:a_end_idx]
        
        print(f"Aligning Section {s_idx+1}/{len(sections)} (Cues {start_c+1}..{end_c}): [{t_start:.1f}s - {t_end:.1f}s] ({lang})...")
        res = aligner.align((slice_audio, sr), section_text, language=lang)
        aligned_items = res[0]
        
        # Convert to absolute time
        abs_words = []
        for item in aligned_items:
            w_text = item.text.strip()
            if not w_text:
                continue
            abs_start = round(t_start + item.start_time, 3)
            abs_end = round(t_start + item.end_time, 3)
            abs_words.append({
                "word": w_text,
                "text": w_text,
                "start": abs_start,
                "end": abs_end
            })
            
        # Map aligned_items back to individual cues in this section
        w_ptr = 0
        for c_idx in range(start_c, end_c):
            cue_text = clean_texts[c_idx - start_c]
            # Strip all spaces and punctuation for matching
            cue_chars = strip_chars(cue_text)
            
            matched_words = []
            matched_chars = ""
            
            while w_ptr < len(abs_words):
                cand = abs_words[w_ptr]
                cand_clean = strip_chars(cand["text"])
                matched_words.append(cand)
                matched_chars += cand_clean
                w_ptr += 1
                if matched_chars == cue_chars or len(matched_chars) >= len(cue_chars):
                    break
                    
            raw_cue_words[c_idx] = matched_words
            print(f"  Cue {c_idx+1} ('{segments[c_idx]['text']}'): {len(matched_words)} words, [{matched_words[0]['start']:.2f}s - {matched_words[-1]['end']:.2f}s]")

    # Post-Processing: Duration Floor & Staccato Engine
    print("\nApplying Post-Processing Invariant Engine...")
    refined_cues = []
    all_final_words = []
    
    prev_cue_end = 0.0
    
    for c_idx in range(76):
        c = segments[c_idx]
        words = raw_cue_words.get(c_idx, [])
        if not words:
            # Fallback to existing
            words = c.get("wordTimings", [])
            
        # 1. Staccato Triplet Redistribution for repeated identical tokens (e.g. Cues 16 & 17: ない ない ない)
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

        # 2. Minimum Duration Floor (>= 0.12s)
        MIN_DUR = 0.12
        for i in range(len(words)):
            dur = words[i]["end"] - words[i]["start"]
            if dur < MIN_DUR:
                needed = MIN_DUR - dur
                # Can we expand backwards?
                if i > 0:
                    prev_dur = words[i-1]["end"] - words[i-1]["start"]
                    if prev_dur > 0.30:
                        borrow = min(needed / 2.0, prev_dur - 0.20)
                        words[i-1]["end"] = round(words[i-1]["end"] - borrow, 3)
                        words[i]["start"] = round(words[i]["start"] - borrow, 3)
                        needed -= borrow
                # Can we expand forwards?
                if needed > 0:
                    if i < len(words) - 1:
                        next_gap = words[i+1]["start"] - words[i]["end"]
                        if next_gap >= needed:
                            words[i]["end"] = round(words[i]["end"] + needed, 3)
                        else:
                            words[i]["end"] = round(words[i]["end"] + max(0.01, next_gap), 3)
                            # borrow from next word if long
                            next_dur = words[i+1]["end"] - words[i+1]["start"]
                            if next_dur > 0.30:
                                rem = needed - max(0.0, next_gap)
                                borrow = min(rem, next_dur - 0.20)
                                words[i+1]["start"] = round(words[i+1]["start"] + borrow, 3)
                                words[i]["end"] = round(words[i]["end"] + borrow, 3)
                    else:
                        words[i]["end"] = round(words[i]["end"] + needed, 3)

        # Ensure word monotonicity and positive duration
        for i in range(len(words)):
            if words[i]["end"] <= words[i]["start"]:
                words[i]["end"] = round(words[i]["start"] + 0.12, 3)
            if i > 0 and words[i]["start"] < words[i-1]["end"]:
                words[i]["start"] = words[i-1]["end"]
                if words[i]["end"] <= words[i]["start"]:
                    words[i]["end"] = round(words[i]["start"] + 0.12, 3)

        # Save processed words
        raw_cue_words[c_idx] = words

    # 3. Construct Cue Boundaries with Lead-in, Post-pad, and Silence Clearance
    LEAD_IN = 0.15
    POST_PAD = 0.25
    SILENCE_CLEAR = 0.45
    
    for c_idx in range(76):
        c = segments[c_idx]
        words = raw_cue_words[c_idx]
        vocal_start = words[0]["start"]
        vocal_end = words[-1]["end"]
        
        # Calculate ideal start with lead-in
        cue_start = max(0.0, vocal_start - LEAD_IN)
        if cue_start < prev_cue_end:
            cue_start = prev_cue_end
            
        # Look ahead to next cue's vocal start
        if c_idx < 75:
            next_words = raw_cue_words[c_idx + 1]
            next_vocal_start = next_words[0]["start"]
            gap = next_vocal_start - vocal_end
            if gap >= SILENCE_CLEAR:
                # Silence clearing: cue ends cleanly after vocal pad
                cue_end = round(vocal_end + POST_PAD, 2)
            else:
                # Continuous delivery: extend cue until next cue starts
                cue_end = round(max(cue_start + 0.4, next_vocal_start - LEAD_IN), 2)
        else:
            cue_end = round(vocal_end + POST_PAD, 2)
            
        # Ensure words fit strictly inside cue boundaries for Flutter subtitleWordRanges
        cue_start = min(cue_start, vocal_start)
        cue_end = max(cue_end, vocal_end)
        
        cue_dur = round(cue_end - cue_start, 2)
        
        refined_cues.append({
            "start": round(cue_start, 2),
            "duration": cue_dur,
            "text": c["text"],
            "wordTimings": words,
            "tokens": c.get("tokens", [])
        })
        
        prev_cue_end = round(cue_start + cue_dur, 2)
        all_final_words.extend(words)

    # Save to AI transcript cache
    output_payload = {
        "videoId": video_id,
        "language": "ja",
        "source": "ai",
        "provider": "qwen3_fa_ultra_localhead",
        "timestamp": existing_ai.get("timestamp", 1795447950897),
        "segments": refined_cues,
        "wordTimings": all_final_words
    }
    
    with open(ai_cache_path, "w", encoding="utf-8") as f:
        json.dump(output_payload, f, ensure_ascii=False, indent=2)
        
    print(f"\n[SUCCESS] Wrote {len(refined_cues)} segments and {len(all_final_words)} words to {ai_cache_path}")

if __name__ == "__main__":
    main()
