"""Splice re-rendered pieces (new/*.mp4) into the old picture (old-video.mp4) and leave one piece for run_job --stage finish.
usage: patch_join.py <job id>"""
import glob, json, subprocess, sys
jid = sys.argv[1]
p = json.load(open("out/patch.json"))
segs, at = [], 0
for i, (a, b) in enumerate(p["pieces"]):
    if a > at:
        segs.append((0, at, a))
    segs.append((i + 1, 0, b - a + 1))
    at = b + 1
if at < p["frames"]:
    segs.append((0, at, p["frames"]))
cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", "old-video.mp4"]
for i in range(len(p["pieces"])):
    cmd += ["-i", f"new/{jid}-part-{i:02d}.mp4"]
olds = [k for k, s in enumerate(segs) if s[0] == 0]
f = f"[0:v]split={len(olds)}" + "".join(f"[o{k}]" for k in olds) + ";" if olds else ""
for k, (src, a, b) in enumerate(segs):
    f += (f"[o{k}]" if src == 0 else f"[{src}:v]") + f"trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS,fps=30,format=yuv420p[v{k}];"
f += "".join(f"[v{k}]" for k in range(len(segs))) + f"concat=n={len(segs)}:v=1:a=0[v]"
out = f"out/{jid}-part-00.mp4"
subprocess.run(cmd + ["-filter_complex", f, "-map", "[v]", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", "30", out], check=True)
n = int(subprocess.check_output(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", out]).decode().strip().strip(","))
print("frames", n, "expected", p["frames"])
if n != p["frames"]:
    sys.exit("frame count is wrong")
m = json.load(open(f"out/{jid}-meta.json"))
m["chunks"] = [[0, n - 1]]
json.dump(m, open(f"out/{jid}-meta.json", "w"))
