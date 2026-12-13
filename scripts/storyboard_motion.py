"""Motion storyboard (13 Dec 2026, owner: "show the transitions; shorts with still pictures don't perform").

  python scripts/storyboard_motion.py drafts/<id>-storyboard.json <preview.mp4> out/<id>-storyboard

Frames come from a preview render (any size). One row per shot: start / middle / end frame with the
camera move, the transition INTO the shot, and the voice line. Then a transitions section: each kind of
cut as a strip of 5 frames across the cut. Writes <out>-1.jpg, <out>-2.jpg, ... (about 6 shots a page).

Spec: {"title": "...", "fps": 30,
       "shots": [{"n": 1, "name": "Cold open", "from": 0, "to": 1.2, "tr": "frame 1 (moving)",
                  "move": "macro track ...", "line": "..."}],
       "transitions": [{"name": "Whip", "at": 1.19, "note": "..."}]}
"""
import json, os, subprocess, sys, textwrap, tempfile
from PIL import Image, ImageDraw, ImageFont

spec = json.load(open(sys.argv[1]))
video, out = sys.argv[2], sys.argv[3]
fps = spec.get("fps", 30)
tmp = tempfile.mkdtemp()
cache = {}


def frame(t):
    t = max(0.0, t)
    key = round(t * fps)
    if key not in cache:
        p = os.path.join(tmp, f"{key}.png")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{key / fps:.3f}", "-i", video, "-frames:v", "1", p], check=True)
        cache[key] = Image.open(p).convert("RGB")
    return cache[key]


F = lambda s, b=True: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)
NAVY, ORANGE_TXT, CREAM, SKY = "#0E1530", "#D63A14", "#F4F1EC", "#DCEFFB"
TW, TH = 230, 409  # thumbnail 9:16
TEXT_W = 520
ROW_H = TH + 40
PAGE_W = 40 + TEXT_W + 3 * TW + 2 * 46 + 40


def wrap(d, xy, text, font, width_chars, fill, gap=6):
    x, y = xy
    for line in textwrap.wrap(text, width_chars):
        d.text((x, y), line, font=font, fill=fill)
        y += font.size + gap
    return y


def thumb(img):
    return img.resize((TW, TH))


def arrow(d, x, y):
    d.line([(x + 8, y), (x + 36, y)], fill=NAVY, width=4)
    d.polygon([(x + 36, y - 9), (x + 46, y), (x + 36, y + 9)], fill=NAVY)


def shot_page(shots, page):
    H = 110 + len(shots) * ROW_H + 20
    im = Image.new("RGB", (PAGE_W, H), CREAM)
    d = ImageDraw.Draw(im)
    d.text((40, 30), f"{spec['title']}  ·  page {page}", font=F(32), fill=NAVY)
    d.text((40, 72), "Each row: the transition INTO the shot, then start → middle → end of the shot.", font=F(20, False), fill=NAVY)
    y = 110
    for s in shots:
        d.rounded_rectangle([20, y, PAGE_W - 20, y + ROW_H - 14], radius=18, fill="#FFFFFF")
        x0 = 40
        d.text((x0, y + 16), f"{s['n']}", font=F(44), fill=ORANGE_TXT)
        d.text((x0 + 70, y + 18), s["name"], font=F(28), fill=NAVY)
        d.text((x0 + 70, y + 54), f"{s['from']:.1f}–{s['to']:.1f} s  ({s['to'] - s['from']:.1f} s)", font=F(20, False), fill=NAVY)
        # transition badge
        tw = d.textlength("IN: " + s["tr"], font=F(20))
        d.rounded_rectangle([x0, y + 92, x0 + tw + 24, y + 126], radius=16, fill=SKY)
        d.text((x0 + 12, y + 97), "IN: " + s["tr"], font=F(20), fill=NAVY)
        yy = wrap(d, (x0, y + 142), "Camera: " + s["move"], F(20, False), 46, NAVY)
        wrap(d, (x0, yy + 10), "“" + s["line"] + "”", F(21), 44, ORANGE_TXT)
        # three frames
        a, b = s["from"], s["to"]
        times = [a + min(0.18, (b - a) * 0.12), (a + b) / 2, b - min(0.15, (b - a) * 0.1)]
        times = s.get("times", times)
        x = 40 + TEXT_W
        for i, t in enumerate(times):
            im.paste(thumb(frame(t)), (x, y + 18))
            d.text((x + 8, y + 24), f"{t:.1f} s", font=F(18), fill="#FFFFFF", stroke_width=3, stroke_fill=NAVY)
            if i < 2:
                arrow(d, x + TW, y + 18 + TH // 2)
            x += TW + 46
        y += ROW_H
    return im


def transitions_page(trs, page):
    TW2, TH2 = 190, 338
    rowh = TH2 + 110
    W = 40 + 5 * (TW2 + 12) + 40
    W = max(W, 1000)
    im = Image.new("RGB", (W, 120 + len(trs) * rowh), CREAM)
    d = ImageDraw.Draw(im)
    d.text((40, 30), f"Page {page}: the transitions, frame by frame", font=F(30), fill=NAVY)
    d.text((40, 72), "5 frames across each kind of cut (1/15 s apart unless noted). No soft cross-fades left.", font=F(20, False), fill=NAVY)
    y = 120
    for tr in trs:
        d.text((40, y), f"{tr['name']}  ·  {tr['at']:.2f} s", font=F(26), fill=ORANGE_TXT)
        wrap(d, (40, y + 36), tr["note"], F(19, False), 88, NAVY)
        step = tr.get("step", 2 / fps * 1.0)
        x = 40
        for k in range(5):
            t = tr["at"] + (k - 2) * step
            im.paste(frame(t).resize((TW2, TH2)), (x, y + 92))
            d.text((x + 6, y + 98), f"{t:.2f}", font=F(16), fill="#FFFFFF", stroke_width=3, stroke_fill=NAVY)
            x += TW2 + 12
        y += rowh
    return im


shots = spec["shots"]
per = spec.get("perPage", 5)
pages = [shots[i:i + per] for i in range(0, len(shots), per)]
n = 0
for i, p in enumerate(pages):
    n += 1
    shot_page(p, n).save(f"{out}-{n}.jpg", quality=88)
if spec.get("transitions"):
    n += 1
    transitions_page(spec["transitions"], n).save(f"{out}-{n}.jpg", quality=88)
print(f"{n} pages -> {out}-*.jpg")
