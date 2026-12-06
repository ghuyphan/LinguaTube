#!/usr/bin/env python3
import sys, json, re

def parse_time(ts):
    parts = ts.split(":")
    if len(parts) == 3:
        h, m, s = parts
        return int(h) * 3600 + int(m) * 60 + float(s)
    elif len(parts) == 2:
        m, s = parts
        return int(m) * 60 + float(s)
    return 0.0

def convert_vtt(vtt_file):
    with open(vtt_file, "r", encoding="utf-8") as f:
        content = f.read()

    blocks = re.split(r"\n\s*\n", content)
    cues = []
    
    for block in blocks:
        lines = [l.strip() for l in block.split("\n") if l.strip()]
        if not lines:
            continue
        time_line_idx = -1
        for idx, line in enumerate(lines):
            if "-->" in line:
                time_line_idx = idx
                break
        if time_line_idx == -1:
            continue

        time_line = lines[time_line_idx]
        parts = time_line.split("-->")
        start = parse_time(parts[0].strip().split()[0])
        end = parse_time(parts[1].strip().split()[0])

        text_lines = lines[time_line_idx + 1:]
        text = " ".join(text_lines)
        text = re.sub(r"<[^>]+>", "", text)
        text = re.sub(r"^[♪♫#\s]+|[♪♫#\s]+$", "", text).strip()
        if text:
            cues.append({
                "start": round(start, 3),
                "duration": round(max(0.5, end - start), 3),
                "text": text
            })

    return cues

if __name__ == "__main__":
    vtt_in = sys.argv[1]
    cues_out = sys.argv[2]
    cues = convert_vtt(vtt_in)
    with open(cues_out, "w", encoding="utf-8") as f:
        json.dump(cues, f, ensure_ascii=False, indent=2)
    print(f"Converted {len(cues)} cues to {cues_out}")
