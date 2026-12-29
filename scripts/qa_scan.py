#!/usr/bin/env python3
"""Check a finished video before it goes to the owner (rule from 20 Dec 2026: GUIDEBOOK section 24).

    python3 scripts/qa_scan.py out/final/<id>.mp4 [outdir]

1. Every frame is scanned: a frame that differs a lot from BOTH neighbours while the neighbours match each other
   is a flash (a one-off broken frame). Any flash = FAIL, with its frame number and time.
   Flicker = big areas swinging bright-dark-bright-dark within 1.2 s: LOOK at those seconds at full speed.
2. Frames that are nearly one flat colour, or very dark/bright, are listed.
3. Contact sheets, one frame every 0.5 s with its time, go to <outdir>/sheet-N.png. They must be looked at,
   every one, at phone size, before the video is sent: sky and ground complete, nothing cut in half, people and
   objects not passing through each other, text readable.
Exit code 1 on FAIL.
"""
import subprocess, sys, os
import numpy as np
from PIL import Image, ImageDraw

src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join("out", "qa", os.path.splitext(os.path.basename(src))[0])
os.makedirs(out, exist_ok=True)

probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate",
                        "-of", "csv=p=0", src], capture_output=True, text=True).stdout.strip()
num, den = probe.split("/")
fps = float(num) / float(den)
W, H = 54, 96
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"scale={W}:{H},format=rgb24", "-f", "rawvideo", "-"],
                     capture_output=True).stdout
a = np.frombuffer(raw, dtype=np.uint8).reshape(-1, H, W, 3).astype(np.float32)
n = len(a)

flashes = []
for i in range(1, n - 1):
    dp = np.abs(a[i] - a[i - 1]).mean()
    dn = np.abs(a[i] - a[i + 1]).mean()
    dpn = np.abs(a[i - 1] - a[i + 1]).mean()
    if min(dp, dn) > 12 and min(dp, dn) > 2.2 * dpn:
        flashes.append(i)
# two-frame flashes: frames i, i+1 both odd, i-1 and i+2 alike
for i in range(1, n - 2):
    d_in = np.abs(a[i] - a[i - 1]).mean()
    d_out = np.abs(a[i + 1] - a[i + 2]).mean()
    d_span = np.abs(a[i - 1] - a[i + 2]).mean()
    if min(d_in, d_out) > 12 and min(d_in, d_out) > 2.2 * d_span and i not in flashes and i + 1 not in flashes:
        flashes += [i, i + 1]
flashes = sorted(set(flashes))

# flicker (30 Dec, runway paint at 23 s): big areas (18 x 16 px blocks, a sixth of the height) going bright-dark-bright-dark
# within 1.2 s. Block averages, so moving detail does not count.
blk = ((a / 255) ** 2.2).mean(3).reshape(n, 6, 16, 3, 18).mean((2, 4))
turns = np.zeros((n, 6, 3), bool)
ext, way = blk[0].copy(), np.zeros((6, 3), np.int8)
for i in range(1, n):
    up, down = blk[i] - ext > 0.07, ext - blk[i] > 0.07
    turns[i] = (up & (way != 1)) | (down & (way != -1))
    way = np.where(up, 1, np.where(down, -1, way)).astype(np.int8)
    ext = np.where(up | down | ((way == 1) & (blk[i] > ext)) | ((way == -1) & (blk[i] < ext)), blk[i], ext)
win = int(1.2 * fps)
flicker = [(i, float((turns[i:i + win].sum(0) >= 4).mean())) for i in range(0, max(1, n - win), 3)]
flicker = [(i, share) for i, share in flicker if share >= 0.15]

flat = [i for i in range(n) if a[i].std() < 6]
dark = [i for i in range(n) if a[i].mean() < 20]

print(f"{src}: {n} frames, {n / fps:.2f} s")
print(f"flash frames: {len(flashes)}", [f"{i} ({i / fps:.2f}s)" for i in flashes][:60])
print(f"flicker: {len(flicker)}", [f"{i / fps:.1f}-{i / fps + 1.2:.1f}s ({share:.0%} of the picture)" for i, share in flicker][:12])
print(f"flat frames: {len(flat)}", [f"{i / fps:.2f}s" for i in flat][:20])
print(f"dark frames: {len(dark)}", [f"{i / fps:.2f}s" for i in dark][:20])

# contact sheets: every 0.5 s, 8 x 2 per sheet at 270 x 480
times = np.arange(0.25, n / fps, 0.5)
cols, rows, tw, th = 8, 2, 270, 480
sheets = []
for s0 in range(0, len(times), cols * rows):
    sheet = Image.new("RGB", (cols * tw, rows * th), "black")
    for k, t in enumerate(times[s0:s0 + cols * rows]):
        png = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1", "-vf",
                              f"scale={tw}:{th}", "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
        if not png:
            continue
        from io import BytesIO
        im = Image.open(BytesIO(png)).convert("RGB")
        ImageDraw.Draw(im).text((6, 6), f"{t:.2f}s", fill=(255, 40, 40))
        sheet.paste(im, ((k % cols) * tw, (k // cols) * th))
    p = os.path.join(out, f"sheet-{len(sheets) + 1}.png")
    sheet.save(p)
    sheets.append(p)
for i in flashes[:16]:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", f"select=eq(n\\,{i}),scale=270:480", "-frames:v", "1",
                    os.path.join(out, f"flash-{i}.png")])
print("sheets:", " ".join(sheets))
if flicker:
    print("LOOK: flicker? Watch these seconds frame by frame; fix it unless it is the story (e.g. a blinking lamp)")
if flashes:
    print("FAIL: broken frames (see flash-*.png)")
    sys.exit(1)
print("PASS (frame scan). Now look at every sheet.")
