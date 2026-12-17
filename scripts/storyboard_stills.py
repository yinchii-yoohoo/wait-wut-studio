"""Stills-only storyboard pages: per shot, 3 frames (start / middle / end) beside its timing, line,
what moves, the cut into it, and notes. Usage: python scripts/storyboard_stills.py <spec.json> <stills dir> <comp> <out prefix>
spec: {"title": str, "shots": [{"name", "a", "b", "frames": [f1, f2, f3], "tr", "say", "moves", "note"}], "footer": [str]}"""
import json, sys, textwrap
from PIL import Image, ImageDraw, ImageFont

spec = json.load(open(sys.argv[1]))
stills, comp, out = sys.argv[2], sys.argv[3], sys.argv[4]
F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f_t, f_h, f_b, f_s = ImageFont.truetype(FB, 34), ImageFont.truetype(FB, 25), ImageFont.truetype(F, 21), ImageFont.truetype(F, 17)
NAVY, CREAM, ORANGE, GREY = (14, 21, 48), (250, 246, 238), (214, 58, 20), (95, 100, 115)
W, TW, TH = 1080, 190, 338
ROW = TH + 40
PER = 4


def wrap(d, xy, text, font, fill, width, gap=4):
    x, y = xy
    for para in text.split("\n"):
        for line in textwrap.wrap(para, width) or [""]:
            d.text((x, y), line, font=font, fill=fill)
            y += font.size + gap
    return y


shots = spec["shots"]
pages = [shots[i:i + PER] for i in range(0, len(shots), PER)]
for pi, group in enumerate(pages):
    extra = 60 * len(spec.get("footer", [])) + 40 if pi == len(pages) - 1 else 0
    img = Image.new("RGB", (W, 90 + ROW * len(group) + extra), CREAM)
    d = ImageDraw.Draw(img)
    # the title shrinks until it fits the page width
    head, ft = f'{spec["title"]}  ·  page {pi + 1}/{len(pages)}', f_t
    while d.textlength(head, font=ft) > W - 48 and ft.size > 18:
        ft = ImageFont.truetype(FB, ft.size - 2)
    d.text((24, 24), head, font=ft, fill=NAVY)
    for ri, s in enumerate(group):
        y0 = 90 + ri * ROW
        for k, f in enumerate(s["frames"]):
            im = Image.open(f"{stills}/{comp}-{f}.png").convert("RGB").resize((TW, TH), Image.LANCZOS)
            x = 20 + k * (TW + 8)
            img.paste(im, (x, y0))
            d.text((x + 6, y0 + TH - 24), f"{f / 30:.1f}s", font=f_s, fill=(255, 255, 255), stroke_width=2, stroke_fill=NAVY)
        tx = 20 + 3 * (TW + 8) + 14
        n = shots.index(s) + 1
        # shot names wrap instead of running off the page
        yh = wrap(d, (tx, y0), f'{n}. {s["name"]}', f_h, NAVY, 28, 2)
        d.text((tx, yh + 2), f'{s["a"]:.1f}–{s["b"]:.1f} s  ({s["b"] - s["a"]:.1f} s)  ·  in: {s["tr"]}', font=f_s, fill=ORANGE)
        y = wrap(d, (tx, yh + 30), f'“{s["say"]}”', f_b, NAVY, 40)
        y = wrap(d, (tx, y + 6), s["moves"], f_s, GREY, 50, 3)
        if s.get("note"):
            wrap(d, (tx, y + 6), "✓ " + s["note"], f_s, (30, 110, 60), 50, 3)
        d.line((20, y0 + ROW - 14, W - 20, y0 + ROW - 14), fill=(220, 214, 204), width=2)
    if pi == len(pages) - 1:
        y = 90 + ROW * len(group)
        for line in spec.get("footer", []):
            y = wrap(d, (24, y), line, f_s, NAVY, 105, 3) + 8
    img.save(f"{out}-{pi + 1}.png")
    print(f"{out}-{pi + 1}.png")
