"""Change only the text (captions, title, labels, follow button) of a finished v3 video, without the 3D (minutes, runs locally).
usage: python3 scripts/retext.py jobs/<id>.json out/final/<id>-new.mp4
Needs out/layers/<id>-picture.mp4, <id>-props.json and <id>.mp4 from the `renders` branch (<id>/ folder). The sound is copied
from the finished video, so the spoken words and their timing stay the same; emphasis words and positions come from the job."""
import json, os, subprocess, sys
job = json.load(open(sys.argv[1])); out = sys.argv[2]; jid = job["id"]; d = "out/layers"
p = json.load(open(f"{d}/{jid}-props.json"))
by = {l["id"]: l for l in job["lines"]}
for l in p["timeline"]["lines"]:
    j = by.get(l["id"], {})
    l["emph"] = j.get("emph", []); l["pos"] = j.get("pos", l["pos"])
    if j.get("captionAt"): l["captionAt"] = j["captionAt"]
p.update(textOnly=True, music=None, sfx=None, voice=None, style=job.get("style", "v3"))
json.dump(p, open(f"{d}/{jid}-text-props.json", "w"))
chrome = subprocess.check_output(["which", "google-chrome"]).decode().strip()
run = lambda c: (print("+", " ".join(c), flush=True), subprocess.run(c, check=True))
run(["npx", "remotion", "render", job["composition"], f"{d}/{jid}-text.mov", f"--props={d}/{jid}-text-props.json", "--codec=prores",
     "--prores-profile=4444", "--pixel-format=yuva444p10le", "--image-format=png", "--muted", "--gl=swangle",
     f"--browser-executable={chrome}", "--is-production=false", "--timeout=300000", "--log=error"])
run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{d}/{jid}-picture.mp4", "-i", f"{d}/{jid}-text.mov", "-i", f"{d}/{jid}.mp4",
     "-filter_complex", "[0:v][1:v]overlay=format=yuv420:eof_action=pass,format=yuv420p[v]", "-map", "[v]", "-map", "2:a",
     "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-r", "30", "-c:a", "copy", "-movflags", "+faststart", out])
