"""
Render one job end to end: voice -> music -> sound effects -> video -> loudness.

  python scripts/run_job.py jobs/test-voice.json

Output: renders/<id>.mp4 (+ voice samples as .m4a if the job asks for them)
Set RENDER_FLAGS for local runs, e.g. "--browser-executable=/usr/bin/google-chrome".
"""

import json
import os
import subprocess
import sys

job_path = sys.argv[1]
job = json.load(open(job_path))
jid = job["id"]
os.makedirs("public/audio", exist_ok=True)
os.makedirs("renders", exist_ok=True)


def run(cmd):
    print("+", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True)


voice = f"audio/{jid}-voice.wav"
music = f"audio/{jid}-music.wav"
sfx = f"audio/{jid}-sfx.wav"

if job.get("lines"):
    run([sys.executable, "voice/tts.py", job_path, f"public/{voice}"])
m = job.get("music", {})
run([sys.executable, "music/compose.py", "--seconds", str(job["seconds"]), "--drop", str(m.get("drop", 0)),
     "--seed", str(m.get("seed", 1)), "--out", f"public/{music}"])
hits = ",".join(str(h) for h in job.get("sfx", {}).get("hits", []))
if hits:
    run([sys.executable, "music/compose.py", "--sfx", "--hits", hits, "--seconds", str(job["seconds"]),
         "--out", f"public/{sfx}"])

props = {
    "music": music,
    "musicVolume": m.get("volume", 0.9),
    "sfx": sfx if hits else None,
    "voice": voice if job.get("lines") else None,
}
props.update(job.get("props", {}))
raw = f"out/{jid}-raw.mp4"
flags = os.environ.get("RENDER_FLAGS", "").split()
run(["npx", "remotion", "render", job["composition"], raw, f"--props={json.dumps(props)}",
     "--gl=swangle", "--crf=20", *flags])

# final loudness for social platforms (about -14 LUFS, peaks under -1.5 dB)
final = f"renders/{jid}.mp4"
run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c:v", "copy",
     "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", final])

for v in job.get("voiceSamples", []):
    src = f"public/audio/{jid}-voice-{v}.wav"
    if os.path.exists(src):
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-c:a", "aac", "-b:a", "128k",
             f"renders/{jid}-voice-{v}.m4a"])
print("done:", final)
