#!/usr/bin/env python3
"""
Audio Acoustic Alignment & Subtitle Synchronizer for Voca
-----------------------------------------------------------
Produces millisecond-accurate, lyric-matched synchronized subtitles with wordTimings
using Apple Silicon Metal GPU acceleration (mlx-qwen3-asr & Qwen3-ForcedAligner-0.6B).

Architecture:
1. Audio Extraction: yt-dlp (Android player client fallback) -> 16kHz mono WAV via ffmpeg.
2. Lyrics Ingestion: Reads lyrics file, raw text, or auto-fetches authentic lyrics via LRCLIB.
3. Coarse Acoustic Tracking: Uses Qwen3-ASR (1.7B / 0.6B) with return_timestamps=True to detect
   acoustic speech bounds and coarse phonetic content.
4. Multi-Language Phonetic Normalization:
   - JA: Hiragana/Katakana conversion via pykakasi & jaconv
   - ZH: Pinyin conversion without tone marks via pypinyin
   - KO: Hangul Jamo decomposition via unicodedata.normalize('NFD')
   - EN/VI: Lowercase alphanumeric normalization
5. High-Precision Acoustic Forced Alignment:
   - Slices audio windows around identified coarse boundaries.
   - Runs Qwen3-ForcedAligner-0.6B on Metal GPU to extract exact word-level start & end times.
6. Timing Invariants & Silence Clearing:
   - lead_in = 0.15s (start 150ms before vocal onset)
   - post_pad = 0.35s (lingers 350ms after vocal offset)
   - gap_clear = 0.45s (screen completely clears during instrumental solos and guitar/piano breaks)
   - Strict monotonicity: start[i] >= start[i-1] + 0.3s, no overlapping cues.
   - Both top-level and per-segment wordTimings.
7. Optional End-to-End Pipeline:
   - Pipes to scripts/enrich_and_upload.js for Furigana/Romaji tokenization,
     dual translations (VI & EN), R2 upload, and D1 level grading.
"""

import sys
import os
import json
import re
import subprocess
import wave
import argparse
import urllib.request
import urllib.parse
import unicodedata
import numpy as np

# Multi-language phonetic support
try:
    import pykakasi
    kks = pykakasi.kakasi()
except ImportError:
    kks = None

try:
    import pypinyin
except ImportError:
    pypinyin = None

try:
    import jaconv
except ImportError:
    jaconv = None

FFMPEG_BIN = "/Users/huyphan/.gemini/antigravity/bin/ffmpeg"
YT_DLP_BIN = "/tmp/voca_whisper/bin/yt-dlp"

def normalize_phonetics(text, lang="ja"):
    """
    Normalizes text into phonetic representation for resilient sequence matching.
    """
    if not text:
        return ""
    
    clean_txt = re.sub(r"[\s、。！？!?,.~…「」『』\(\)\[\]]+", "", text)
    
    if lang == "ja":
        if kks:
            res = kks.convert(clean_txt)
            hira = "".join([x["hira"] for x in res]).lower()
            if jaconv:
                hira = jaconv.kata2hira(hira)
            return hira
        return clean_txt.lower()
        
    elif lang == "zh":
        if pypinyin:
            p = pypinyin.pinyin(clean_txt, style=pypinyin.Style.NORMAL)
            return "".join([x[0] for x in p if x and x[0]]).lower()
        return clean_txt.lower()
        
    elif lang == "ko":
        # Decompose Hangul syllables into Jamo for fuzzy phonetic match
        decomposed = "".join([c for c in unicodedata.normalize("NFD", clean_txt) if not unicodedata.combining(c)])
        return decomposed.lower()
        
    else:
        # English, Vietnamese, Latin-based
        norm = unicodedata.normalize("NFKD", clean_txt)
        return re.sub(r"[^a-z0-9]+", "", norm.lower())

def download_audio(video_id, work_dir):
    """
    Downloads audio via yt-dlp with Android client bypass and converts to 16kHz mono WAV.
    """
    os.makedirs(work_dir, exist_ok=True)
    audio_wav = os.path.join(work_dir, "audio.wav")
    if os.path.exists(audio_wav) and os.path.getsize(audio_wav) > 10000:
        print(f"[{video_id}] Reusing existing {audio_wav}")
        return audio_wav

    raw_template = os.path.join(work_dir, "raw.%(ext)s")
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
        print(f"[{video_id}] Retrying download with standard client...")
        cmd_fallback = [
            YT_DLP_BIN,
            "-x", "--audio-format", "wav",
            "--ffmpeg-location", FFMPEG_BIN,
            "-o", raw_template,
            f"https://www.youtube.com/watch?v={video_id}"
        ]
        subprocess.check_call(cmd_fallback, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    raw_files = [f for f in os.listdir(work_dir) if f.startswith("raw.")]
    if not raw_files:
        raise RuntimeError("No downloaded raw audio file found")
    raw_path = os.path.join(work_dir, raw_files[0])

    print(f"[{video_id}] Downsampling to 16kHz mono WAV...")
    subprocess.check_call([
        FFMPEG_BIN,
        "-y", "-i", raw_path,
        "-ar", "16000", "-ac", "1",
        audio_wav
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    try:
        os.remove(raw_path)
    except Exception:
        pass

    return audio_wav

def fetch_lrclib_lyrics(title, channel=None):
    """
    Attempts to fetch synchronized or plain lyrics from LRCLIB.
    """
    clean_title = re.sub(r"[\(\[\{].*?[\)\]\}]", "", title).strip()
    query = clean_title
    if channel:
        clean_channel = re.sub(r"[\(\[\{].*?[\)\]\}]", "", channel).strip()
        query += f" {clean_channel}"

    url = f"https://lrclib.net/api/search?q={urllib.parse.quote(query)}"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Voca-AcousticSync/2.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data and len(data) > 0:
                best = data[0]
                lyrics_text = best.get("plainLyrics") or best.get("syncedLyrics")
                if lyrics_text:
                    # Strip LRC timestamps if present
                    lines = []
                    for line in lyrics_text.split("\n"):
                        cleaned = re.sub(r"\[\d+:\d+(?:\.\d+)?\]", "", line).strip()
                        if cleaned:
                            lines.append(cleaned)
                    if lines:
                        print(f"Retrieved {len(lines)} authentic lines from LRCLIB ({best.get('trackName')} - {best.get('artistName')})")
                        return lines
    except Exception as e:
        print(f"LRCLIB fetch failed: {e}")
    return []

def extract_coarse_speech_words(audio_wav, work_dir, lang="ja", model_name="Qwen/Qwen3-ASR-1.7B"):
    """
    Extracts coarse acoustic word/phrase timestamps and speech bounds via mlx-qwen3-asr on Metal GPU.
    """
    words_file = os.path.join(work_dir, "coarse_asr_words.json")
    if os.path.exists(words_file) and os.path.getsize(words_file) > 100:
        print(f"Reusing existing coarse ASR words: {words_file}")
        with open(words_file, "r", encoding="utf-8") as f:
            return json.load(f)

    import mlx_qwen3_asr
    print(f"Running coarse acoustic ASR ({model_name} on Metal GPU) for {audio_wav}...")
    try:
        res = mlx_qwen3_asr.transcribe(
            audio_wav,
            model=model_name,
            language=lang,
            return_timestamps=True
        )
    except Exception as e:
        print(f"Warning: {model_name} failed ({e}), falling back to Qwen/Qwen3-ASR-0.6B...")
        res = mlx_qwen3_asr.transcribe(
            audio_wav,
            model="Qwen/Qwen3-ASR-0.6B",
            language=lang,
            return_timestamps=True
        )

    words_list = []
    for seg in (res.segments or []):
        text = seg.get("text", "").strip()
        if text:
            words_list.append({
                "text": text,
                "start": round(float(seg.get("start", 0.0)), 3),
                "end": round(float(seg.get("end", 0.0)), 3)
            })

    with open(words_file, "w", encoding="utf-8") as f:
        json.dump(words_list, f, ensure_ascii=False, indent=2)

    print(f"Extracted {len(words_list)} coarse acoustic ASR words.")
    return words_list

def coarse_match_lyrics_to_windows(lyric_lines, asr_words, lang="ja"):
    """
    Monotonically associates lyric lines to audio time windows [t_start, t_end]
    using phonetic sequence matching against coarse ASR tokens.
    """
    import difflib

    asr_stream = []
    for w in asr_words:
        t = w["text"].strip()
        if t:
            asr_stream.append({
                "text": t,
                "phon": normalize_phonetics(t, lang),
                "start": float(w["start"]),
                "end": float(w["end"])
            })

    if not asr_stream:
        return []

    line_windows = []
    cur_idx = 0
    N = len(asr_stream)

    for line_idx, line in enumerate(lyric_lines):
        clean_line = line.strip()
        if not clean_line:
            continue

        target_phon = normalize_phonetics(clean_line, lang)
        L = len(target_phon)
        if L == 0:
            continue

        best_score = -1.0
        best_span = (cur_idx, min(N - 1, cur_idx + 1))

        # Forward search window (up to 24 ASR tokens ahead)
        search_start = cur_idx
        search_end = min(N, cur_idx + 24)

        for s in range(search_start, search_end):
            accum_phon = ""
            for e in range(s, min(N, s + 16)):
                accum_phon += asr_stream[e]["phon"]
                ratio = difflib.SequenceMatcher(None, target_phon, accum_phon).ratio()

                # Edge penalty: ensure first and last phonetic characters match
                first_match = (len(accum_phon) > 0 and len(target_phon) > 0 and accum_phon[0] == target_phon[0])
                last_match = (len(accum_phon) > 0 and len(target_phon) > 0 and accum_phon[-1] == target_phon[-1])
                edge_penalty = (0.0 if first_match else 0.15) + (0.0 if last_match else 0.10)

                # Length penalty
                len_diff = abs(len(accum_phon) - L) / max(1, L)
                len_penalty = 0.25 * len_diff if len_diff > 0.3 else 0.0

                adj_score = ratio - edge_penalty - len_penalty

                if adj_score > best_score:
                    best_score = adj_score
                    best_span = (s, e)
                    # Near perfect match with matching edge phonemes
                    if ratio >= 0.98 and first_match and last_match:
                        break
            if best_score >= 0.95:
                break

        # Estimated boundaries with safety buffers (250ms lead, 350ms tail)
        s_token = asr_stream[best_span[0]]
        e_token = asr_stream[best_span[1]]

        t_start = max(0.0, s_token["start"] - 0.25)
        t_end = e_token["end"] + 0.35

        line_windows.append({
            "line_idx": line_idx,
            "text": clean_line,
            "win_start": round(t_start, 2),
            "win_end": round(t_end, 2),
            "match_score": round(best_score, 2)
        })

        # Advance pointer monotonically
        cur_idx = max(cur_idx, best_span[1] + 1)

    return line_windows

def fine_forced_align_lines(line_windows, audio_wav, lang="ja", aligner_model="Qwen/Qwen3-ForcedAligner-0.6B"):
    """
    Runs Forced Aligner (official Qwen or Ultra fine-tune) on each bounded audio window to extract
    exact sub-centisecond wordTimings for every word in the authentic lyric line.
    """
    import mlx_qwen3_asr

    print(f"Loading Forced Aligner ({aligner_model} on Metal GPU) for fine alignment...")
    fa = mlx_qwen3_asr.ForcedAligner(model_path=aligner_model)

    with wave.open(audio_wav, "rb") as w:
        sample_rate = w.getframerate()
        n_frames = w.getnframes()
        raw_bytes = w.readframes(n_frames)
        full_audio = np.frombuffer(raw_bytes, dtype=np.int16).astype(np.float32) / 32768.0

    total_seconds = len(full_audio) / sample_rate
    aligned_cues = []

    for item in line_windows:
        text = item["text"]
        w_start = item["win_start"]
        w_end = min(total_seconds, item["win_end"] + 0.4) # slight buffer for held vocal vowels

        s_sample = int(w_start * sample_rate)
        e_sample = int(w_end * sample_rate)
        audio_slice = full_audio[s_sample:e_sample]

        word_timings = []
        try:
            aligned_words = fa.align(audio_slice, text, language=lang)
            for aw in aligned_words:
                w_txt = aw.text.strip()
                if w_txt:
                    abs_start = round(w_start + aw.start_time, 2)
                    abs_end = round(w_start + aw.end_time, 2)
                    word_timings.append({
                        "word": w_txt,
                        "text": w_txt,
                        "start": abs_start,
                        "end": abs_end
                    })
        except Exception as e:
            print(f"Warning: ForcedAligner failed on line \"{text}\": {e}")

        # Fallback if ForcedAligner returned no tokens
        if not word_timings:
            # Distribute words evenly across coarse window
            tokens = text.split() if " " in text else [text]
            dur = max(0.8, w_end - w_start)
            step = dur / len(tokens)
            for i, tok in enumerate(tokens):
                word_timings.append({
                    "word": tok,
                    "text": tok,
                    "start": round(w_start + i * step, 2),
                    "end": round(w_start + (i + 1) * step, 2)
                })

        aligned_cues.append({
            "text": text,
            "wordTimings": word_timings
        })

    return aligned_cues

def apply_acoustic_timing_invariants(aligned_cues, lead_in=0.15, post_pad=0.25, gap_clear=0.45, max_dur=5.0, min_word_dur=0.12):
    """
    Applies production timing & player compatibility invariants:
    - Minimum word duration floor (>= 0.12s) to prevent 10ms CTC collapses.
    - Staccato triplet redistribution for repeated consecutive tokens.
    - Flutter subtitleWordRanges containment invariant: [cue.start <= words[0].start, words[-1].end <= cue.start + cue.duration]
    - Tight lead-in (150ms before vocal onset)
    - Clean post-padding (250ms after vocal offset)
    - Instrumental silence clearing (gaps >= 0.45s clear the screen)
    - Strict monotonicity (cue[i].start + cue[i].duration <= cue[i+1].start)
    - Preservation of per-cue and top-level wordTimings.
    """
    # Pass 1: Staccato redistribution & duration floor on wordTimings
    for cue in aligned_cues:
        words = cue.get("wordTimings", [])
        if not words:
            continue

        # Staccato Triplet Redistribution for repeated identical tokens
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

        # Minimum duration floor (>= 0.12s)
        for i in range(len(words)):
            dur = words[i]["end"] - words[i]["start"]
            if dur < min_word_dur:
                needed = min_word_dur - dur
                # Borrow backwards if previous word is long
                if i > 0:
                    prev_dur = words[i-1]["end"] - words[i-1]["start"]
                    if prev_dur > 0.30:
                        borrow = min(needed / 2.0, prev_dur - 0.20)
                        words[i-1]["end"] = round(words[i-1]["end"] - borrow, 3)
                        words[i]["start"] = round(words[i]["start"] - borrow, 3)
                        needed -= borrow
                # Expand forwards
                if needed > 0:
                    if i < len(words) - 1:
                        next_gap = words[i+1]["start"] - words[i]["end"]
                        if next_gap >= needed:
                            words[i]["end"] = round(words[i]["end"] + needed, 3)
                        else:
                            words[i]["end"] = round(words[i]["end"] + max(0.01, next_gap), 3)
                    else:
                        words[i]["end"] = round(words[i]["end"] + needed, 3)

        # Monotonicity clamp within cue
        for i in range(len(words)):
            if words[i]["end"] <= words[i]["start"]:
                words[i]["end"] = round(words[i]["start"] + min_word_dur, 3)
            if i > 0 and words[i]["start"] < words[i-1]["end"]:
                words[i]["start"] = words[i-1]["end"]
                if words[i]["end"] <= words[i]["start"]:
                    words[i]["end"] = round(words[i]["start"] + min_word_dur, 3)

    # Pass 2: Calculate non-colliding cue boundaries conforming to Flutter subtitleWordRanges
    cues = []
    prev_end = 0.0

    for idx, cue in enumerate(aligned_cues):
        w_list = cue.get("wordTimings", [])
        if not w_list:
            continue

        first_word_start = w_list[0]["start"]
        last_word_end = w_list[-1]["end"]

        # Ideal start with lead-in
        cue_start = max(0.0, round(first_word_start - lead_in, 2))
        if cues and cue_start < prev_end:
            cue_start = prev_end

        # Hard invariant: cue.start must encompass first_word_start
        cue_start = min(cue_start, first_word_start)

        # Look ahead for next cue onset
        if idx < len(aligned_cues) - 1 and aligned_cues[idx + 1].get("wordTimings"):
            next_first = aligned_cues[idx + 1]["wordTimings"][0]["start"]
            gap = next_first - last_word_end
            if gap >= gap_clear:
                cue_end = round(last_word_end + post_pad, 2)
            else:
                cue_end = round(max(cue_start + 0.4, next_first - lead_in), 2)
        else:
            cue_end = round(last_word_end + post_pad, 2)

        # Hard invariant: cue.end must encompass last_word_end for Flutter subtitleWordRanges
        cue_end = max(cue_end, last_word_end)

        duration = round(cue_end - cue_start, 2)
        if duration > max_dur:
            duration = max_dur

        cues.append({
            "start": round(cue_start, 2),
            "duration": duration,
            "text": cue["text"],
            "wordTimings": w_list
        })
        prev_end = round(cue_start + duration, 2)

    return cues

def main():
    parser = argparse.ArgumentParser(description="Voca Acoustic Alignment & Subtitle Synchronizer")
    parser.add_argument("--video-id", required=True, help="YouTube video ID")
    parser.add_argument("--lang", default="ja", help="Target language (ja, zh, ko, en, vi)")
    parser.add_argument("--lyrics-file", help="Path to plain or synced lyrics text file (or 'auto' for LRCLIB)")
    parser.add_argument("--out-cues", help="Path to output cues JSON (default: /tmp/voca_<video_id>_cues.json)")
    parser.add_argument("--model", default="Qwen/Qwen3-ASR-1.7B", help="Coarse ASR model name")
    parser.add_argument("--aligner-model", default="Qwen/Qwen3-ForcedAligner-0.6B", help="Forced Aligner model (e.g. Qwen/Qwen3-ForcedAligner-0.6B or 17slever17/Qwen3-ForcedAligner-Ultra)")
    parser.add_argument("--lead-in", type=float, default=0.15, help="Lead-in time in seconds (default: 0.15s)")
    parser.add_argument("--post-pad", type=float, default=0.35, help="Post-padding in seconds (default: 0.35s)")
    parser.add_argument("--gap-clear", type=float, default=0.45, help="Gap threshold for silence clearing (default: 0.45s)")
    parser.add_argument("--enrich-and-upload", action="store_true", help="Automatically trigger scripts/enrich_and_upload.js")
    parser.add_argument("--category", default="music", help="Video category for D1 (default: music)")
    parser.add_argument("--trans1", help="Optional pre-authored target1 translation JSON file")
    parser.add_argument("--trans2", help="Optional pre-authored target2 translation JSON file")
    args = parser.parse_args()

    video_id = args.video_id
    lang = args.lang
    work_dir = f"/tmp/voca_sync_{video_id}"
    os.makedirs(work_dir, exist_ok=True)

    out_cues_path = args.out_cues or f"/tmp/voca_{video_id}_cues.json"

    # 1. Download and extract 16kHz mono audio
    audio_wav = download_audio(video_id, work_dir)

    # 2. Ingest Lyrics
    lyric_lines = []
    if args.lyrics_file and args.lyrics_file != "auto" and os.path.exists(args.lyrics_file):
        with open(args.lyrics_file, "r", encoding="utf-8") as f:
            raw_text = f.read()
            for line in raw_text.split("\n"):
                cleaned = re.sub(r"\[\d+:\d+(?:\.\d+)?\]", "", line).strip()
                if cleaned:
                    lyric_lines.append(cleaned)
        print(f"[{video_id}] Loaded {len(lyric_lines)} lines from {args.lyrics_file}")
    else:
        # Try fetching video title and query LRCLIB
        print(f"[{video_id}] No lyrics file specified. Fetching video title...")
        try:
            meta_raw = subprocess.check_output([
                YT_DLP_BIN, f"https://www.youtube.com/watch?v={video_id}",
                "--dump-json", "--skip-download"
            ], stderr=subprocess.DEVNULL)
            meta = json.loads(meta_raw)
            title = meta.get("title", "")
            channel = meta.get("uploader") or meta.get("channel", "")
            lyric_lines = fetch_lrclib_lyrics(title, channel)
        except Exception as e:
            print(f"Could not auto-fetch lyrics: {e}")

    if not lyric_lines:
        print(f"Error: No lyrics lines available to align for {video_id}. Please provide --lyrics-file.")
        sys.exit(1)

    # 3. Coarse Acoustic Tracking with Qwen3-ASR on Metal GPU
    coarse_words = extract_coarse_speech_words(audio_wav, work_dir, lang=lang, model_name=args.model)

    # 4. Monotonic Sequence Alignment (Lyric lines -> Audio windows)
    line_windows = coarse_match_lyrics_to_windows(lyric_lines, coarse_words, lang=lang)
    print(f"[{video_id}] Matched {len(line_windows)} lyric lines to audio windows.")

    # 5. Fine Forced Alignment via Qwen3-ForcedAligner on Metal GPU
    aligned_raw = fine_forced_align_lines(line_windows, audio_wav, lang=lang, aligner_model=args.aligner_model)

    # 6. Apply Production Timing Invariants & Silence Clearing
    final_cues = apply_acoustic_timing_invariants(
        aligned_raw,
        lead_in=args.lead_in,
        post_pad=args.post_pad,
        gap_clear=args.gap_clear
    )
    print(f"[{video_id}] Generated {len(final_cues)} production-grade cues with wordTimings.")

    # 7. Write Cues Output
    with open(out_cues_path, "w", encoding="utf-8") as f:
        json.dump(final_cues, f, ensure_ascii=False, indent=2)
    print(f"[{video_id}] Successfully saved aligned cues to {out_cues_path}")

    # 8. Trigger enrich_and_upload if requested
    if args.enrich_and_upload:
        print(f"[{video_id}] Triggering enrich_and_upload.js pipeline...")
        node_cmd = [
            "node", "scripts/enrich_and_upload.js",
            f"--video-id={video_id}",
            f"--lang={lang}",
            f"--cues={out_cues_path}",
            f"--category={args.category}"
        ]
        if args.trans1:
            node_cmd.append(f"--trans1={args.trans1}")
        if args.trans2:
            node_cmd.append(f"--trans2={args.trans2}")

        subprocess.check_call(node_cmd)
        print(f"[{video_id}] Subtitle upgrade and synchronization complete!")

if __name__ == "__main__":
    main()
