#!/usr/bin/env python3
"""
High-Precision Acoustic Alignment for YOASOBI - Idol (ZRtdQ81jPUQ)
Preserves all 76 canonical Japanese lines and exact 1-to-1 translations.
Adds millisecond-accurate wordTimings with Apple Silicon Metal GPU (Qwen3-ForcedAligner-0.6B).
"""

import wave
import json
import numpy as np
import mlx_qwen3_asr

def align_idol():
    with open('server/transcripts_cache/ZRtdQ81jPUQ_ja.json', 'r', encoding='utf-8') as f:
        orig = json.load(f)
    segments = orig['segments']
    assert len(segments) == 76, f"Expected 76 segments, got {len(segments)}"

    with wave.open('/tmp/idol_16k.wav', 'rb') as w:
        sr = w.getframerate()
        frames = w.readframes(w.getnframes())
        audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0

    total_seconds = len(audio) / sr
    fa = mlx_qwen3_asr.ForcedAligner()

    lead_in = 0.15
    post_pad = 0.35
    gap_clear = 0.45

    aligned_cues = []

    for i, s in enumerate(segments):
        text = s['text']
        clean_text = text.replace('「', '').replace('」', '').replace('？', '').replace('?', '').replace('(', '').replace(')', '').replace('（', '').replace('）', '').strip()
        
        orig_start = s['start']
        orig_end = s['start'] + s['duration']
        
        prev_s = segments[i-1] if i > 0 else None
        next_s = segments[i+1] if i < len(segments)-1 else None
        
        # Audio windowing
        w_start = max(0.0, orig_start - 0.25)
        if prev_s:
            prev_orig_end = prev_s['start'] + prev_s['duration']
            if orig_start > prev_orig_end:
                w_start = max(w_start, (prev_orig_end + orig_start) / 2.0)
            else:
                w_start = max(w_start, prev_s['start'] + 0.25)
                
        w_end = min(total_seconds, orig_end + 0.35)
        if next_s:
            next_orig_start = next_s['start']
            if next_orig_start > orig_end:
                w_end = min(w_end, (orig_end + next_orig_start) / 2.0 + 0.2)
            else:
                w_end = min(w_end, next_orig_start + next_s['duration'] * 0.4)
                
        # Special case guardrails
        if i == 5:
            # Cue 5: (You're my savior, you're my saving grace) must end before Cue 6 (17.10)
            w_start = 14.50
            w_end = 17.00
        elif i == 6:
            # Cue 6: 今日何食べた？
            w_start = 17.05
            w_end = 18.90
        elif i == 74:
            # Cue 74: 愛してる
            w_start = 192.90
            w_end = 194.50
        elif i == 75:
            # Cue 75: (You're my savior, my true savior, my saving grace)
            w_start = 205.40
            w_end = 210.50

        s_idx = int(w_start * sr)
        e_idx = int(w_end * sr)
        slice_audio = audio[s_idx:e_idx]
        
        lang = 'en' if 'savior' in text.lower() else 'ja'
        aligned = fa.align(slice_audio, clean_text, language=lang)
        
        raw_words = []
        for w in aligned:
            wt = w.text.strip()
            if wt:
                raw_words.append({
                    'word': wt,
                    'text': wt,
                    'start': round(w_start + w.start_time, 2),
                    'end': round(w_start + w.end_time, 2)
                })
                
        # Fix/spread wordTimings so every word has a realistic, strictly monotonic positive acoustic duration
        fixed_words = []
        N_words = len(raw_words)
        for idx, rw in enumerate(raw_words):
            w_st = rw['start']
            w_et = rw['end']
            min_dur = max(0.08, 0.04 * len(rw['word']))
            
            # If start is pinned too close to or after next words, or end <= start
            if w_et <= w_st:
                w_et = round(w_st + min_dur, 2)
                
            if fixed_words:
                prev_w = fixed_words[-1]
                if w_st < prev_w['end']:
                    # Adjust either previous end or current start
                    if w_st <= prev_w['start']:
                        w_st = round(prev_w['start'] + 0.08, 2)
                    prev_w['end'] = min(prev_w['end'], w_st)
                    if prev_w['end'] <= prev_w['start']:
                        prev_w['end'] = round(prev_w['start'] + 0.06, 2)
                        w_st = max(w_st, prev_w['end'])
                    w_et = max(w_et, round(w_st + min_dur, 2))
                    
            fixed_words.append({'word': rw['word'], 'text': rw['text'], 'start': w_st, 'end': w_et})
            
        aligned_cues.append({
            'idx': i,
            'text': text,
            'tokens': s.get('tokens', []),
            'orig_start': orig_start,
            'orig_duration': s['duration'],
            'wordTimings': fixed_words
        })

    # Pass 2: Calculate cue start and duration using lead_in, post_pad, and monotonicity
    for i in range(len(aligned_cues)):
        c = aligned_cues[i]
        words = c['wordTimings']
        first_vocal = words[0]['start'] if words else c['orig_start']
        last_vocal = words[-1]['end'] if words else c['orig_start'] + c['orig_duration']
        
        cue_start = max(0.0, round(first_vocal - lead_in, 2))
        cue_end = round(last_vocal + post_pad, 2)
        
        if i > 0:
            prev_c = aligned_cues[i-1]
            prev_start = prev_c['start']
            min_start = round(prev_start + 0.3, 2)
            if cue_start < min_start:
                cue_start = min_start
                
            # Clamp previous cue duration if it overlaps with current cue_start
            if prev_c['start'] + prev_c['duration'] > cue_start:
                prev_c['duration'] = round(max(0.4, cue_start - 0.05 - prev_c['start']), 2)
                
        c['start'] = cue_start
        c['duration'] = round(max(0.5, cue_end - cue_start), 2)
        c['vocal_start'] = first_vocal
        c['vocal_end'] = last_vocal

    # Pass 3: Instrumental silence clearing for gaps >= gap_clear (0.45s)
    for i in range(len(aligned_cues) - 1):
        c = aligned_cues[i]
        next_c = aligned_cues[i+1]
        gap = next_c['start'] - (c['vocal_end'] + post_pad)
        if gap >= gap_clear:
            tight_dur = round(max(0.5, (c['vocal_end'] + post_pad) - c['start']), 2)
            if tight_dur < c['duration']:
                c['duration'] = tight_dur
                
        # Secondary safety clamp against next_c['start']
        if c['start'] + c['duration'] >= next_c['start']:
            c['duration'] = round(max(0.4, next_c['start'] - 0.05 - c['start']), 2)

    # Validate output cues
    for i in range(len(aligned_cues)):
        c = aligned_cues[i]
        assert c['duration'] >= 0.4, f"Cue {i} duration too short: {c['duration']}"
        if i > 0:
            prev_c = aligned_cues[i-1]
            assert c['start'] >= prev_c['start'] + 0.25, f"Cue {i} not monotonic with cue {i-1}"
            assert prev_c['start'] + prev_c['duration'] <= c['start'], f"Cue {i-1} overlaps with cue {i}: {prev_c['start'] + prev_c['duration']} > {c['start']}"
            
        for k in range(len(c['wordTimings'])):
            w = c['wordTimings'][k]
            assert w['end'] > w['start'], f"Cue {i} word {k} non-positive duration: {w}"
            if k > 0:
                assert w['start'] >= c['wordTimings'][k-1]['start'], f"Cue {i} word {k} reversed start: {w}"

    print(f"Validation passed for all {len(aligned_cues)} cues!")
    return aligned_cues

if __name__ == '__main__':
    cues = align_idol()
    with open('/tmp/idol_aligned_production.json', 'w', encoding='utf-8') as f:
        json.dump(cues, f, ensure_ascii=False, indent=2)
    print("Saved /tmp/idol_aligned_production.json")
