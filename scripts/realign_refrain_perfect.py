#!/usr/bin/env python3
import sys
import os
import json
import re
import unicodedata
import soundfile as sf
import torch
from qwen_fa_ultra import LocalBoundaryAligner

VIDEO_ID = "ylLOn6KXzAc"
WAV_PATH = f"/tmp/{VIDEO_ID}_16k.wav"

RAW_CUES = [
  {"start": 6.58, "text": "Raining 夏の午後に 通り雨 傘の下"},
  {"start": 12.75, "text": "Kissing 濡れた頬に そっと口づけた"},
  {"start": 19.79, "text": "あの季節に まだ焦がれている"},
  {"start": 31.13, "text": "Miss you 窓の外に 遠ざかる景色たち"},
  {"start": 37.30, "text": "Breezing 虹が見えた すぐに消えそうで"},
  {"start": 44.37, "text": "明日は降らなければいい"},
  {"start": 54.68, "text": "何も手につかずに 上の空の日々"},
  {"start": 60.78, "text": "Nothing but you're the part of me"},
  {"start": 65.80, "text": "まだ 足りなくて"},
  {"start": 68.83, "text": "まだ 消えなくて"},
  {"start": 71.97, "text": "重ねた手のひらから幼さが"},
  {"start": 78.16, "text": "What a good thing we lose?"},
  {"start": 81.26, "text": "What a bad thing we knew"},
  {"start": 84.21, "text": "そんなフレーズに濡れてく 雨の中"},
  {"start": 90.44, "text": "ただ 足りなくて"},
  {"start": 93.52, "text": "まだ 言えなくて"},
  {"start": 96.57, "text": "数えた日の夢からさよならが"},
  {"start": 102.71, "text": "What a good thing we lose?"},
  {"start": 105.75, "text": "What a bad thing we knew"},
  {"start": 108.88, "text": "触れられずにいれたら 笑えたかな？"},
  {"start": 117.33, "text": "Calling 白い息が 舞いあがる 空の下"},
  {"start": 123.49, "text": "Freezing 強い風に 少しかじかんだ手と"},
  {"start": 131.96, "text": "弱さをポケットの中に"},
  {"start": 140.77, "text": "どこを見渡しても 通り過ぎた日々"},
  {"start": 146.91, "text": "Nothing but you're the part of me"},
  {"start": 151.98, "text": "また 触れたくて"},
  {"start": 155.07, "text": "ただ 眩しくて"},
  {"start": 158.19, "text": "思わず目をそらした優しさに"},
  {"start": 164.21, "text": "I wanna sleep in your feel"},
  {"start": 167.30, "text": "I wanna see you in the deep"},
  {"start": 170.32, "text": "そんなフレーズを並べた詩を 今"},
  {"start": 176.59, "text": "あの帰り道"},
  {"start": 179.66, "text": "バスに揺られて"},
  {"start": 182.82, "text": "叶うはずもない様な夢を見た"},
  {"start": 188.83, "text": "I wanna sleep in your feel"},
  {"start": 191.85, "text": "I wanna see you in the deep"},
  {"start": 195.00, "text": "繰りかえす季節に 慣れないまま"},
  {"start": 203.11, "text": "もう少しくらい大人でいれたら"},
  {"start": 209.54, "text": "何て言えただろう？"},
  {"start": 218.00, "text": "まだ 足りなくて"},
  {"start": 221.14, "text": "まだ 消えなくて"},
  {"start": 224.22, "text": "重ねた手のひらから幼さが"},
  {"start": 230.37, "text": "What a good thing we lose?"},
  {"start": 233.41, "text": "What a bad thing we knew"},
  {"start": 236.53, "text": "そんなフレーズに濡れてく 雨の中"},
  {"start": 242.72, "text": "ただ 足りなくて"},
  {"start": 245.73, "text": "まだ 言えなくて"},
  {"start": 248.81, "text": "数えた日の夢からさよならが"},
  {"start": 255.04, "text": "What a good thing we lose?"},
  {"start": 258.18, "text": "What a bad thing we knew"},
  {"start": 261.10, "text": "触れられずにいれたら 笑えたかな？"}
]

# 12 acoustically isolated continuous musical sections
SECTION_SLICES = [
    (0, 3, 4.5, 29.5),     # Cues 0..2 (Verse 1A)
    (3, 6, 29.5, 52.0),    # Cues 3..5 (Verse 1B)
    (6, 10, 52.0, 71.5),   # Cues 6..9 (Pre-Chorus 1)
    (10, 14, 71.0, 90.5),  # Cues 10..13 (Chorus 1)
    (14, 20, 90.0, 117.5), # Cues 14..19 (Post-Chorus 1)
    (20, 23, 117.0, 139.5),# Cues 20..22 (Verse 2)
    (23, 28, 139.5, 164.0),# Cues 23..27 (Pre-Chorus 2)
    (28, 34, 164.0, 188.0),# Cues 28..33 (Bridge A)
    (34, 39, 188.0, 217.5),# Cues 34..38 (Bridge B / Interlude)
    (39, 41, 217.5, 223.5),# Cues 39..40 (Build-up)
    (41, 45, 223.0, 243.5),# Cues 41..44 (Final Chorus)
    (45, 51, 243.0, 268.0) # Cues 45..50 (Outro Chorus)
]

def strip_chars(s):
    return "".join(c for c in s.lower() if not unicodedata.category(c).startswith("P") and not unicodedata.category(c).startswith("S") and not c.isspace())

def clean_for_align(text):
    return re.sub(r"[「」『』？?！!（）\(\)、。…~\-—]", "", text).strip()

def main():
    print(f"[{VIDEO_ID}] Running Precision 12-Section Alignment for Ref:rain (51 Cues)...")
    audio, sr = sf.read(WAV_PATH)
    aligner = LocalBoundaryAligner.from_pretrained(
        "17slever17/Qwen3-ForcedAligner-Ultra",
        device="mps",
        dtype=torch.float32
    )

    aligned_cues = []

    for s_idx, (c_start, c_end, t_start, t_end) in enumerate(SECTION_SLICES):
        cue_indices = list(range(c_start, c_end))
        sub = audio[int(t_start * sr): int(t_end * sr)]
        sec_texts = [clean_for_align(RAW_CUES[i]["text"]) for i in cue_indices]
        full_text = " ".join(sec_texts)

        print(f"Aligning section {s_idx+1}/12 [{t_start:.1f}s - {t_end:.1f}s]: {len(cue_indices)} cues")
        res = aligner.align((sub, sr), full_text, language="japanese")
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

        # Distribute into cues
        w_ptr = 0
        for c_idx in cue_indices:
            cue_text = clean_for_align(RAW_CUES[c_idx]["text"])
            cue_chars = strip_chars(cue_text)
            matched = []
            matched_chars = ""

            while w_ptr < len(abs_words):
                cand = abs_words[w_ptr]
                cand_clean = strip_chars(cand["text"])
                if not cand_clean:
                    w_ptr += 1
                    continue
                if cue_chars.startswith(matched_chars + cand_clean) or matched_chars + cand_clean in cue_chars:
                    matched.append(cand)
                    matched_chars += cand_clean
                    w_ptr += 1
                    if len(matched_chars) >= len(cue_chars):
                        break
                else:
                    if matched_chars:
                        break
                    else:
                        w_ptr += 1

            aligned_cues.append((c_idx, matched))

    # Assemble final segments
    final_segments = []
    all_final_words = []

    for c_idx, words in aligned_cues:
        raw_text = RAW_CUES[c_idx]["text"]
        baseline_start = RAW_CUES[c_idx]["start"]

        if words:
            c_start = words[0]["start"]
            c_end = words[-1]["end"]
        else:
            c_start = baseline_start
            c_end = baseline_start + 3.5

        final_segments.append({
            "start": round(c_start, 2),
            "duration": round(c_end - c_start, 2),
            "text": raw_text,
            "wordTimings": words
        })
        all_final_words.extend(words)

    ai_cache_path = os.path.join("server", "transcripts_cache", f"{VIDEO_ID}_ja.ai.json")
    ai_payload = {
        "videoId": VIDEO_ID,
        "language": "ja",
        "source": "ai",
        "provider": "qwen3_fa_ultra_localhead",
        "timestamp": int(os.path.getmtime(WAV_PATH) * 1000),
        "segments": final_segments,
        "wordTimings": all_final_words
    }
    with open(ai_cache_path, "w", encoding="utf-8") as f:
        json.dump(ai_payload, f, ensure_ascii=False, indent=2)

    print(f"\n[{VIDEO_ID}] Successfully generated {len(final_segments)} cues and {len(all_final_words)} words.")

if __name__ == "__main__":
    main()
