"""Storyboard sheet in the house format (docs/GUIDEBOOK.md section 11).

  python scripts/storyboard.py drafts/<id>-storyboard.json out/<id>-storyboard.jpg

Spec: {"composition": "FuelArrow2", "title": "Fuel-gauge arrow · storyboard v2",
       "tiles": [{"frame": 45, "beat": "1 · Hook (0-3 s)", "see": "...", "line": "..."}, ...]}
Renders each frame with the installed Chrome, then lays them out 3 per row on cream with the beat
title in orange, what we see, and the voice line in quotes.
"""
import json, os, subprocess, sys, textwrap
from PIL import Image, ImageDraw, ImageFont

spec = json.load(open(sys.argv[1])); out = sys.argv[2]
chrome = subprocess.run(["which", "google-chrome"], capture_output=True, text=True).stdout.strip()
os.makedirs("out/sb", exist_ok=True)
for t in spec["tiles"]:
    png = f"out/sb/{spec['composition']}-{t['frame']}.png"
    if not os.path.exists(png) or os.environ.get("FRESH"):
        subprocess.run(["npx", "remotion", "still", spec["composition"], png, f"--frame={t['frame']}",
                        f"--browser-executable={chrome}", "--gl=swangle", "--log=error"], check=True)
    t["png"] = png
F = lambda s, b=True: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)
W, IH, TH, cols = 360, 640, 250, 3
rows = (len(spec["tiles"]) + cols - 1) // cols
sheet = Image.new("RGB", (W * cols + 40, rows * (IH + TH) + 90), "#F4F1EC")
d = ImageDraw.Draw(sheet)
d.text((20, 22), spec["title"], fill="#0E1530", font=F(30))
for i, t in enumerate(spec["tiles"]):
    x = 20 + (i % cols) * W; y = 80 + (i // cols) * (IH + TH)
    im = Image.open(t["png"]).convert("RGB").resize((W - 14, int((W - 14) * 1920 / 1080))).crop((0, 0, W - 14, IH - 10))
    sheet.paste(im, (x, y))
    d.text((x, y + IH), t["beat"], fill="#D63A14", font=F(19))
    yy = y + IH + 28
    for ln in textwrap.wrap(t["see"], 36): d.text((x, yy), ln, fill="#0E1530", font=F(16, False)); yy += 21
    yy += 6
    for ln in textwrap.wrap('"' + t["line"] + '"', 34): d.text((x, yy), ln, fill="#0E1530", font=F(17)); yy += 22
sheet.save(out, quality=88)
print(out, sheet.size)
