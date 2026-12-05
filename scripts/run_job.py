"""
Render one job end to end: voice + timings -> music -> sound effects -> video -> loudness.

  python scripts/run_job.py jobs/plane-window.json
  python scripts/run_job.py jobs/plane-window.json --estimate   # no voice (preview in the cloud workspace)

Output: renders/<id>.mp4, renders/<id>-sources.md, voice samples (.m4a) if asked.
Set RENDER_FLAGS for extra Remotion flags, e.g. "--browser-executable=/usr/bin/google-chrome".
Set FRAMES (e.g. "60,300") to render stills instead of a video.
"""

import json
import os
import subprocess
import sys

job_path = sys.argv[1]
estimate = "--estimate" in sys.argv
job = json.load(open(job_path))
jid = job["id"]
os.makedirs("public/audio", exist_ok=True)
os.makedirs("renders", exist_ok=True)
os.makedirs("out", exist_ok=True)


def run(cmd):
    print("+", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True)


voice = f"audio/{jid}-voice.wav"
music = f"audio/{jid}-music.wav"
sfx = f"audio/{jid}-sfx.wav"
timeline_path = f"public/audio/{jid}-timeline.json"

# 1. voice + timeline
run([sys.executable, "voice/tts.py", job_path, f"public/{voice}", timeline_path] + (["--estimate"] if estimate else []))
timeline = json.load(open(timeline_path))
if job.get("audioOnly"):
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"public/{voice}", "-c:a", "aac", "-b:a", "160k",
         f"renders/{jid}.m4a"])
    print("done (audio only)")
    sys.exit(0)
beats = {l["id"]: l["start"] for l in timeline["lines"] if l.get("id")}
seconds = timeline["seconds"]


def beat_time(spec):
    """A time is a number, or {"beat": id, "offset": s}."""
    if isinstance(spec, (int, float)):
        return float(spec)
    return beats[spec["beat"]] + spec.get("offset", 0)


# 2. music, with the drop on the chosen beat
m = job.get("music", {})
drop = beat_time(m.get("drop", 0))
run([sys.executable, "music/compose.py", "--seconds", str(seconds), "--drop", str(drop),
     "--seed", str(m.get("seed", 1)), "--style", m.get("style", "soft"), "--out", f"public/{music}"])

# 3. sound effects
hits = [beat_time(h) for h in job.get("sfx", {}).get("hits", [])]
if hits:
    run([sys.executable, "music/compose.py", "--sfx", "--hits", ",".join(f"{h:.3f}" for h in hits),
         "--seconds", str(seconds), "--out", f"public/{sfx}"])

# 4. video
props = {
    "timeline": timeline,
    "music": music,
    "musicVolume": m.get("volume", 0.35),
    "sfx": sfx if hits else None,
    "voice": None if estimate else voice,
}
props.update(job.get("props", {}))
props_path = f"out/{jid}-props.json"
json.dump(props, open(props_path, "w"))
flags = os.environ.get("RENDER_FLAGS", "").split()
frames = os.environ.get("FRAMES")
if frames:
    run(["npx", "remotion", "render", job["composition"], f"out/{jid}-frames", f"--props={props_path}",
         f"--frames={frames}", "--image-format=jpeg", "--gl=swangle", *flags])
    sys.exit(0)

raw = f"out/{jid}-raw.mp4"
run(["npx", "remotion", "render", job["composition"], raw, f"--props={props_path}",
     "--gl=swangle", "--crf=20", *flags])

# 5. loudness for social platforms (about -14 LUFS, peaks under -1.5 dB)
final = f"renders/{jid}.mp4"
run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c:v", "copy",
     "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", final])

# 6. cover (one template for every video: src/common/Cover.tsx), rendered as a still
if job.get("cover"):
    run(["npx", "remotion", "still", job["cover"], f"renders/{jid}-cover.png", "--gl=swangle", *flags])

# 7. sources travel with the video
if job.get("sources"):
    with open(f"renders/{jid}-sources.md", "w") as f:
        f.write(f"# Sources for {jid}\n\n")
        for s in job["sources"]:
            f.write(f"- {s}\n")

for v in job.get("voiceSamples", []):
    src = f"public/audio/{jid}-voice-{v}.wav"
    if os.path.exists(src):
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-c:a", "aac", "-b:a", "128k",
             f"renders/{jid}-voice-{v}.m4a"])
print("done:", final)
