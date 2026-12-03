#!/usr/bin/env python3
"""Generate Voca's Warm Rose Scrapbook social cards and browser icons."""

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


PUBLIC = Path(__file__).resolve().parents[1] / "public"
SIZE = (1200, 630)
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


def font_display(size):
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


def draw_footer(draw):
    draw.line((92, 502, 1108, 502), fill=OUTLINE, width=2)
    draw.text(
        (92, 540),
        "Japanese  ·  Chinese  ·  Korean  ·  English  ·  Vietnamese",
        font=font_body(22),
        fill=INK_MUTED,
        anchor="lm",
    )
    draw.text(
        (1108, 540),
        "voca.study",
        font=font_display(26),
        fill=ROSE,
        anchor="rm",
    )


def draw_pill(draw, x, y, text, bg, border, fg, icon="diamond"):
    f = font_body(22, bold=True)
    bbox = draw.textbbox((0, 0), text, font=f)
    tw = bbox[2] - bbox[0]
    pad_l = 52 if icon else 22
    pad_r = 24
    pw = pad_l + tw + pad_r
    ph = 50
    draw.rounded_rectangle((x, y, x + pw, y + ph), radius=25, fill=bg, outline=border, width=2)
    cy = y + ph // 2
    if icon == "diamond":
        draw.polygon(
            [(x + 22, cy - 9), (x + 34, cy - 9), (x + 39, cy - 2), (x + 28, cy + 11), (x + 17, cy - 2)],
            fill=fg,
        )
    elif icon == "person":
        draw.ellipse((x + 22, cy - 11, x + 34, cy + 1), fill=fg)
        draw.pieslice((x + 15, cy + 2, x + 41, cy + 22), start=180, end=360, fill=fg)
    elif icon == "play":
        draw.polygon([(x + 23, cy - 9), (x + 38, cy), (x + 23, cy + 9)], fill=fg)
    draw.text((x + pad_l, cy), text, font=f, fill=fg, anchor="lm")


def compose_card(
    art_img,
    *,
    pill_text,
    pill_style,
    pill_icon,
    headline_top,
    headline_accent,
    subtitle_lines,
    stamp_left,
    stamp_right,
    postmark_top="VOCA",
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

    # Top pill badge
    bg, border, fg = pill_style
    draw_pill(draw, 92, 92, pill_text, bg, border, fg, icon=pill_icon)

    # Headline (top line dark espresso + accent line in Voca Rose with squiggle)
    h_font = font_display(70)
    draw.text((92, 178), headline_top, font=h_font, fill=INK)
    draw.text((92, 258), headline_accent, font=h_font, fill=ROSE)
    accent_bbox = draw.textbbox((92, 258), headline_accent, font=h_font)
    squiggle_w = min(accent_bbox[2] - accent_bbox[0], 460)
    draw_squiggle(draw, 94, accent_bbox[3] + 10, squiggle_w, color=ROSE, stroke=5)

    # Subtitle
    sub_font = font_body(24)
    y_sub = 378
    for line in subtitle_lines:
        draw.text((94, y_sub), line, font=sub_font, fill=INK_MUTED)
        y_sub += 36

    draw_footer(draw)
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
        pill_text="YouTube Language Immersion",
        pill_style=(ROSE_SOFT, ROSE_BORDER, ROSE_DARK),
        pill_icon="play",
        headline_top="Learn languages",
        headline_accent="with YouTube",
        subtitle_lines=[
            "Interactive dual subtitles, instant dictionary,",
            "and spaced repetition flashcards on Web & Mobile.",
        ],
        stamp_left="VOCA · TOKYO",
        stamp_right="JLPT N4",
        postmark_top="VOCA",
        postmark_bottom="TOKYO",
    )
    main_card.save(PUBLIC / "og-image.png", optimize=True)

    # 2. Referral invite fallback card (og-referral.png)
    ref_card = compose_card(
        saigon_art,
        pill_text="+5 Bonus Diamonds",
        pill_style=(TEAL_SOFT, TEAL_BORDER, TEAL_INK),
        pill_icon="diamond",
        headline_top="You\u2019re invited",
        headline_accent="to Voca",
        subtitle_lines=[
            "Watch YouTube with interactive subtitles.",
            "Save 3 words to unlock +5 diamonds for both of you.",
        ],
        stamp_left="INVITE PASS",
        stamp_right="+5 💎" if False else "+5 GEMS",
        postmark_top="INVITE",
        postmark_bottom="+5",
    )
    ref_card.save(PUBLIC / "og-referral.png", optimize=True)

    # 3. Learner profile fallback card (og-profile.png)
    prof_card = compose_card(
        sakura_art,
        pill_text="Learner Passport",
        pill_style=(ROSE_SOFT, ROSE_BORDER, ROSE),
        pill_icon="person",
        headline_top="Study together",
        headline_accent="on Voca",
        subtitle_lines=[
            "Explore streaks, mastered vocabulary,",
            "and souvenir stamps from real YouTube immersion.",
        ],
        stamp_left="VOCA · STAMP",
        stamp_right="PASSPORT",
        postmark_top="VOCA",
        postmark_bottom="STUDY",
    )
    prof_card.save(PUBLIC / "og-profile.png", optimize=True)


if __name__ == "__main__":
    main()
