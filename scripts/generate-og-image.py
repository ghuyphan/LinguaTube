#!/usr/bin/env python3
"""Generate Voca's Warm Rose Scrapbook social cards and browser icons."""

import math
import subprocess
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


PUBLIC = Path(__file__).resolve().parents[1] / "public"
SIZE = (1200, 630)
NUNITO_FONT = (
    Path(__file__).resolve().parents[2]
    / "voca_flutter"
    / "store-studio"
    / "scrapbook"
    / "assets"
    / "Nunito.ttf"
)
ROUNDED_FONT = "/System/Library/Fonts/SFNSRounded.ttf"
AVENIR_FONT = "/System/Library/Fonts/Avenir Next.ttc"

# Exact Warm Voca Rose M3 + Scrapbook palette from landing-page.component.scss
BG_OUTER = "#F4E8EC"
PAPER_BG = "#FAF4F6"
PAPER_CARD = "#FFFFFF"
OUTLINE = "#E9DCE1"
DOT_COLOR = "#E7D5DC"
INK = "#291A20"
INK_MUTED = "#69545C"
ROSE = "#BD4262"
ROSE_SOFT = "#FFE1E8"
ROSE_BORDER = "#F6B8C8"
ROSE_DARK = "#5C162B"
TEAL_SOFT = "#E6F7F5"
TEAL_BORDER = "#B6E6E1"
TEAL_INK = "#00504B"


def _load_nunito(size, weight):
    if NUNITO_FONT.exists():
        try:
            f = ImageFont.truetype(str(NUNITO_FONT), size)
            try:
                f.set_variation_by_axes([weight])
            except Exception:
                pass
            return f
        except OSError:
            pass
    return None


def font_display(size, weight=900):
    nunito = _load_nunito(size, weight)
    if nunito is not None:
        return nunito
    try:
        f = ImageFont.truetype(ROUNDED_FONT, size)
        try:
            f.set_variation_by_axes([760])
        except Exception:
            pass
        return f
    except OSError:
        return ImageFont.truetype(AVENIR_FONT, size, index=0)


def font_body(size, bold=False):
    nunito = _load_nunito(size, 800 if bold else 600)
    if nunito is not None:
        return nunito
    # Avenir Next.ttc: index 0=Bold, 5=Medium, 7=Regular
    return ImageFont.truetype(AVENIR_FONT, size, index=0 if bold else 5)


def draw_dot_grid(canvas):
    overlay = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    for x in range(56, 1145, 28):
        for y in range(56, 575, 28):
            d.ellipse((x - 1, y - 1, x + 1, y + 1), fill=(189, 66, 98, 22))
    # Subtle warm rose ambient blush in upper-right behind stamp cluster
    # Use rose-tinted transparent (255, 205, 220, 0) to prevent dark premultiplied fringes.
    glow = Image.new("RGBA", SIZE, (255, 210, 224, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((660, -60, 1240, 520), fill=(255, 205, 220, 110))
    gd.ellipse((-80, 380, 420, 740), fill=(255, 220, 232, 80))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=75))
    canvas.alpha_composite(glow)
    canvas.alpha_composite(overlay)


def draw_squiggle(draw, x0, y0, width, color=ROSE, stroke=5):
    pts = []
    steps = 40
    for i in range(steps + 1):
        t = i / steps
        x = x0 + t * width
        y = y0 + math.sin(t * math.pi * 3.0) * 3.8
        pts.append((x, y))
    draw.line(pts, fill=color, width=stroke, joint="curve")


def draw_sparkle(draw, cx, cy, r, fill):
    pts = [
        (cx, cy - r),
        (cx + r * 0.28, cy - r * 0.28),
        (cx + r, cy),
        (cx + r * 0.28, cy + r * 0.28),
        (cx, cy + r),
        (cx - r * 0.28, cy + r * 0.28),
        (cx - r, cy),
        (cx - r * 0.28, cy - r * 0.28),
    ]
    draw.polygon(pts, fill=fill)


def make_postmark(label_top="VOCA", label_bottom="TOKYO"):
    """Create a dashed circular postmark seal with wavy cancel lines."""
    pm = Image.new("RGBA", (220, 170), (0, 0, 0, 0))
    d = ImageDraw.Draw(pm)
    cx, cy = 82, 85
    seal_col = (189, 66, 98, 88)

    # Outer dashed circle
    r_out = 64
    for deg in range(0, 360, 14):
        d.arc(
            (cx - r_out, cy - r_out, cx + r_out, cy + r_out),
            start=deg,
            end=deg + 8,
            fill=seal_col,
            width=3,
        )
    # Inner ring
    r_in = 48
    d.ellipse(
        (cx - r_in, cy - r_in, cx + r_in, cy + r_in),
        outline=seal_col,
        width=2,
    )
    d.text((cx, cy - 11), label_top, font=font_body(16, bold=True), fill=seal_col, anchor="mm")
    d.text((cx, cy + 12), label_bottom, font=font_body(13, bold=True), fill=seal_col, anchor="mm")

    # Three wavy postmark cancellation lines extending right
    for dy in (-18, 0, 18):
        pts = []
        for i in range(25):
            t = i / 24
            x = cx + 52 + t * 76
            y = cy + dy + math.sin(t * math.pi * 3.0) * 3.2
            pts.append((x, y))
        d.line(pts, fill=seal_col, width=2)

    return pm.rotate(-10, resample=Image.Resampling.BICUBIC, expand=True)


def make_postage_stamp(art_img, caption_left="VOCA · TOKYO", caption_right="STUDY"):
    """Render a tilted perforated postage stamp with translucent washi tape."""
    w, h = 330, 382
    pad = 40
    layer = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))

    # Soft drop shadow
    shadow = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle(
        (pad + 6, pad + 12, pad + w + 6, pad + h + 12),
        radius=12,
        fill=(41, 26, 32, 34),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=14))
    layer.alpha_composite(shadow)

    # White stamp cardstock with perforated notches
    stamp = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    mask = Image.new("L", (w, h), 255)
    md = ImageDraw.Draw(mask)
    notch_r = 7
    step = 24
    for x in range(step, w - step + 1, step):
        md.ellipse((x - notch_r, -notch_r, x + notch_r, notch_r), fill=0)
        md.ellipse((x - notch_r, h - notch_r, x + notch_r, h + notch_r), fill=0)
    for y in range(step, h - step + 1, step):
        md.ellipse((-notch_r, y - notch_r, notch_r, y + notch_r), fill=0)
        md.ellipse((w - notch_r, y - notch_r, w + notch_r, y + notch_r), fill=0)
    stamp.putalpha(mask)

    sd2 = ImageDraw.Draw(stamp)
    # Inner framed artwork
    inner_margin = 22
    art_w = w - inner_margin * 2
    art_h = 286
    art_resized = art_img.convert("RGBA").resize((art_w, art_h), Image.Resampling.LANCZOS)

    # Rounded clip for artwork
    art_mask = Image.new("L", (art_w, art_h), 0)
    ImageDraw.Draw(art_mask).rounded_rectangle((0, 0, art_w - 1, art_h - 1), radius=10, fill=255)
    stamp.paste(art_resized, (inner_margin, inner_margin), art_mask)

    # Hairline inner frame
    sd2.rounded_rectangle(
        (inner_margin, inner_margin, inner_margin + art_w - 1, inner_margin + art_h - 1),
        radius=10,
        outline=(233, 220, 225, 255),
        width=2,
    )

    # Stamp footer typography
    sd2.text(
        (inner_margin + 4, h - 38),
        caption_left,
        font=font_body(15, bold=True),
        fill=INK_MUTED,
        anchor="lm",
    )
    sd2.text(
        (w - inner_margin - 4, h - 38),
        caption_right,
        font=font_body(15, bold=True),
        fill=ROSE,
        anchor="rm",
    )

    layer.alpha_composite(stamp, (pad, pad))

    # Translucent rose washi tape strip across top edge
    tape = Image.new("RGBA", (156, 38), (0, 0, 0, 0))
    td = ImageDraw.Draw(tape)
    td.rectangle((4, 2, 152, 36), fill=(255, 200, 214, 185))
    # Subtle diagonal stripe texture on washi tape
    for sx in range(-30, 180, 14):
        td.line((sx, 36, sx + 20, 2), fill=(255, 255, 255, 72), width=4)
    # Slightly torn serrated ends
    for ty in range(4, 35, 6):
        td.polygon([(0, ty), (5, ty + 3), (0, ty + 6)], fill=(0, 0, 0, 0))
        td.polygon([(156, ty), (151, ty + 3), (156, ty + 6)], fill=(0, 0, 0, 0))
    tape = tape.rotate(7, resample=Image.Resampling.BICUBIC, expand=True)
    layer.alpha_composite(tape, (pad + (w - tape.width) // 2 + 8, pad - 16))

    return layer.rotate(-3.2, resample=Image.Resampling.BICUBIC, expand=True)


def make_base_postcard():
    img = Image.new("RGBA", SIZE, BG_OUTER)
    # Build cream postcard layer with subtle dot grid & soft rose blush inside
    postcard = Image.new("RGBA", SIZE, PAPER_BG)
    draw_dot_grid(postcard)

    # Mask postcard to rounded rectangle and composite onto outer blush border
    clip = Image.new("L", SIZE, 0)
    ImageDraw.Draw(clip).rounded_rectangle((24, 24, 1175, 605), radius=36, fill=255)
    postcard.putalpha(clip)
    img.alpha_composite(postcard)

    # Crisp hairline postcard border
    bd = ImageDraw.Draw(img)
    bd.rounded_rectangle(
        (24, 24, 1175, 605),
        radius=36,
        outline=OUTLINE,
        width=2,
    )
    return img


def draw_footer(canvas, draw):
    draw.line((92, 502, 1108, 502), fill=OUTLINE, width=2)
    flag_codes = ("jp", "cn", "kr", "us", "vn")
    cx = 92
    flag_sz = 30
    overlap = 6
    cy = 540 - (flag_sz + 4) // 2
    for code in flag_codes:
        flag = rasterize_flag(code, size=flag_sz)
        if flag is None:
            continue
        canvas.alpha_composite(flag, (cx, cy))
        cx += flag.width - overlap

    draw.text(
        (1108, 540),
        "Web & Mobile",
        font=font_body(21, bold=True),
        fill=INK_MUTED,
        anchor="rm",
    )


def rasterize_flag(code, size=34):
    """Rasterize a circular flag SVG from public/flags/ using sharp (or qlmanage)."""
    svg_path = PUBLIC / "flags" / f"{code}.svg"
    if not svg_path.exists():
        return None
    sharp_dir = Path(__file__).resolve().parents[2] / "voca_flutter" / "store-studio" / "node_modules"
    render_px = size * 2
    node_script = (
        "const sharp = require('sharp');"
        f"sharp({str(svg_path)!r}).resize({render_px}, {render_px}, {{fit:'cover'}}).png().toBuffer()"
        ".then(b => process.stdout.write(b));"
    )
    try:
        res = subprocess.run(
            ["node", "-e", node_script],
            env={"NODE_PATH": str(sharp_dir), "PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"},
            capture_output=True,
            check=True,
        )
        raw = Image.open(BytesIO(res.stdout)).convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    except Exception:
        return None

    # Circular crop + crisp 2px white ring matching voca.study hero-flag-row
    pad = 2
    out_sz = size + pad * 2
    out = Image.new("RGBA", (out_sz, out_sz), (0, 0, 0, 0))
    od = ImageDraw.Draw(out)
    od.ellipse((0, 0, out_sz - 1, out_sz - 1), fill="#FFFFFF")
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    out.paste(raw, (pad, pad), mask)
    return out


def draw_eyebrow(canvas, draw, x, y, *, brand_mark, label=None, label_color=ROSE):
    """Draw a single clean Voca brand lockup with an optional context label."""
    icon_sz = 36
    badge = brand_mark.resize((icon_sz, icon_sz), Image.Resampling.LANCZOS).convert("RGBA")
    mask = Image.new("L", (icon_sz, icon_sz), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, icon_sz - 1, icon_sz - 1), radius=10, fill=255)
    canvas.paste(badge, (x, y), mask)

    mid_y = y + icon_sz // 2
    wm_font = font_display(30, weight=900)
    wm_x = x + icon_sz + 12
    draw.text((wm_x, mid_y), "Voca", font=wm_font, fill=INK, anchor="lm")

    if label:
        wm_bbox = draw.textbbox((wm_x, mid_y), "Voca", font=wm_font, anchor="lm")
        dot_x = int(round(wm_bbox[2] + 16))
        draw.ellipse((dot_x - 2, mid_y - 2, dot_x + 2, mid_y + 2), fill=OUTLINE)
        draw.text(
            (dot_x + 14, mid_y),
            label,
            font=font_body(22, bold=True),
            fill=label_color,
            anchor="lm",
        )


def compose_card(
    art_img,
    *,
    brand_mark,
    eyebrow_label=None,
    eyebrow_color=ROSE,
    headline_top,
    headline_accent,
    subtitle_lines,
    stamp_left,
    stamp_right,
    postmark_top="AIRMAIL",
    postmark_bottom="TOKYO",
):
    img = make_base_postcard()
    draw = ImageDraw.Draw(img)

    # Stamp cluster on the right
    postmark = make_postmark(postmark_top, postmark_bottom)
    img.alpha_composite(postmark, (648, 42))

    stamp = make_postage_stamp(art_img, caption_left=stamp_left, caption_right=stamp_right)
    img.alpha_composite(stamp, (728, 52))

    # Playful scrapbook sparkles near the stamp
    draw = ImageDraw.Draw(img)
    draw_sparkle(draw, 1112, 118, 14, ROSE)
    draw_sparkle(draw, 718, 426, 10, "#E598AE")

    # Top-left Voca lockup (appears once, no duplication)
    draw_eyebrow(img, draw, 92, 98, brand_mark=brand_mark, label=eyebrow_label, label_color=eyebrow_color)

    # Headline (top line dark espresso + accent line in Voca Rose, clean without squiggle)
    h_font = font_display(70)
    draw.text((92, 180), headline_top, font=h_font, fill=INK)
    draw.text((92, 260), headline_accent, font=h_font, fill=ROSE)

    # Subtitle
    sub_font = font_body(24)
    y_sub = 372
    for line in subtitle_lines:
        draw.text((94, y_sub), line, font=sub_font, fill=INK_MUTED)
        y_sub += 36

    draw_footer(img, draw)
    return img.convert("RGB")


def main():
    with Image.open(PUBLIC / "icons" / "brand-fox.png") as source:
        mark = source.convert("RGB")

    mark.resize((48, 48), Image.Resampling.LANCZOS).save(PUBLIC / "favicon.png")
    mark.save(
        PUBLIC / "favicon.ico",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )

    sakura_path = PUBLIC / "landing" / "sakura.webp"
    saigon_path = PUBLIC / "landing" / "saigon.webp"
    sakura_art = Image.open(sakura_path) if sakura_path.exists() else mark
    saigon_art = Image.open(saigon_path) if saigon_path.exists() else sakura_art

    # 1. Main landing card (og-image.png)
    main_card = compose_card(
        sakura_art,
        brand_mark=mark,
        headline_top="Learn languages",
        headline_accent="with YouTube",
        subtitle_lines=[
            "Dual subtitles, instant dictionary,",
            "and smart flashcards from real videos.",
        ],
        stamp_left="TOKYO",
        stamp_right="JLPT N4",
        postmark_top="AIRMAIL",
        postmark_bottom="TOKYO",
    )
    main_card.save(PUBLIC / "og-image.png", optimize=True)

    # 2. Referral invite fallback card (og-referral.png)
    ref_card = compose_card(
        saigon_art,
        brand_mark=mark,
        eyebrow_label="Invite",
        eyebrow_color=TEAL_INK,
        headline_top="Learn together",
        headline_accent="from real videos",
        subtitle_lines=[
            "Save 3 words on YouTube to unlock",
            "+5 bonus diamonds for both of you.",
        ],
        stamp_left="SAIGON",
        stamp_right="+5 GEMS",
        postmark_top="WELCOME",
        postmark_bottom="GIFT",
    )
    ref_card.save(PUBLIC / "og-referral.png", optimize=True)

    # 3. Learner profile fallback card (og-profile.png)
    prof_card = compose_card(
        sakura_art,
        brand_mark=mark,
        eyebrow_label="Learner Passport",
        eyebrow_color=ROSE,
        headline_top="Study together",
        headline_accent="every day",
        subtitle_lines=[
            "Streaks, mastered vocabulary,",
            "and souvenir stamps from real videos.",
        ],
        stamp_left="TOKYO",
        stamp_right="JLPT N4",
        postmark_top="AIRMAIL",
        postmark_bottom="JAPAN",
    )
    prof_card.save(PUBLIC / "og-profile.png", optimize=True)


if __name__ == "__main__":
    main()
