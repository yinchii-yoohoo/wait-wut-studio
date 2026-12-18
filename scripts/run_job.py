"""
Render one job end to end: voice + timings -> music -> sound effects -> video -> loudness.

  python scripts/run_job.py jobs/plane-window.json
  python scripts/run_job.py jobs/plane-window.json --estimate   # no voice (preview in the cloud workspace)

Output: renders/<id>.mp4, renders/<id>-sources.md, voice samples (.m4a) if asked.
Set RENDER_FLAGS for extra Remotion flags, e.g. "--browser-executable=/usr/bin/google-chrome".
Set FRAMES (e.g. "60,300") to render stills instead of a video.

Split render (CI runs the pieces on several machines at once; same picture, just faster):
  python scripts/run_job.py jobs/x.json --stage prep                          # voice, music, sfx, props, meta
  python scripts/run_job.py jobs/x.json --stage chunk --part 0 --frames 0-249 # one muted video piece
  python scripts/run_job.py jobs/x.json --stage finish                        # join + audio, loudness, cover
"""

import glob
import json
import math
import os
import subprocess
import sys

job_path = sys.argv[1]
estimate = "--estimate" in sys.argv


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


stage = arg("--stage", "all")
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
props_path = f"out/{jid}-props.json"
meta_path = f"out/{jid}-meta.json"
flags = os.environ.get("RENDER_FLAGS", "").split()
CHUNK = int(os.environ.get("CHUNK_FRAMES", "250"))


def prep():
    """Voice, timeline, music, sound effects and the Remotion props. Returns the props."""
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
        if "at" in spec:
            return float(spec["at"])
        if "word" in spec:  # the start of a word in that line, e.g. {"beat": "exit", "word": "tail"}
            line = next(l for l in timeline["lines"] if l.get("id") == spec["beat"])
            for w in line.get("words", []):
                if "".join(ch for ch in w["text"].lower() if ch.isalnum() or ch == "-").startswith(spec["word"]):
                    return w["start"] + spec.get("offset", 0)
        return beats[spec["beat"]] + spec.get("offset", 0)

    # music, with the drop on the chosen beat
    m = job.get("music", {})
    drop = beat_time(m.get("drop", 0))
    extra = []
    if m.get("style") == "bright":  # 13 Dec: stop + riser into the payoff (default: the line before the cta)
        ids = [l["id"] for l in timeline["lines"] if not l.get("silent")]
        pay = m.get("payoff") or ({"beat": ids[-2]} if len(ids) > 1 and ids[-1] == "cta" else None)
        if pay:
            extra = ["--payoff", f"{beat_time(pay):.3f}"]
    run([sys.executable, "music/compose.py", "--seconds", str(seconds), "--drop", str(drop),
         "--seed", str(m.get("seed", 1)), "--style", m.get("style", "soft"), "--out", f"public/{music}"] + extra)

    # sound effects
    # a hit is a time ({"beat": id, "offset": s} or a number) with an optional "kind" (e.g. "thunder")
    raw_hits = job.get("sfx", {}).get("hits", [])
    hits = [f"{beat_time(h):.3f}" + (f":{h['kind']}" if isinstance(h, dict) and h.get("kind") else "") for h in raw_hits]
    if hits:
        run([sys.executable, "music/compose.py", "--sfx", "--hits", ",".join(hits),
             "--seconds", str(seconds), "--out", f"public/{sfx}"])

    props = {
        "timeline": timeline,
        "music": music,
        "musicVolume": m.get("volume", 0.35),
        "sfx": sfx if hits else None,
        "voice": None if estimate else voice,
        "style": job.get("style", "v1"),  # v2 look is opt-in per job (13 Dec); missing = the old v1 render
    }
    props.update(job.get("props", {}))
    json.dump(props, open(props_path, "w"))
    frames = math.ceil(seconds * 30)  # metadataFromTimeline
    chunks = [[a, min(a + CHUNK, frames) - 1] for a in range(0, frames, CHUNK)]
    json.dump({"id": jid, "frames": frames, "chunks": chunks}, open(meta_path, "w"))
    return props


def finish(raw):
    # loudness for social platforms (about -14 LUFS, peaks under -1.5 dB)
    final = f"renders/{jid}.mp4"
    post = job.get("postSfx", [])
    if not post:
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c:v", "copy",
             "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", final])
    else:
        # recorded hits laid on AFTER the loudness pass (13 Dec: inside the sfx bus the opening thunder
        # was capped and came out ~7 dB under the approved preview). {"at": s, "sample": wav, "gain": g}
        ins = ["-i", raw]
        for h in post:
            ins += ["-i", h["sample"]]
        chain = "[0:a]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo[a0];"
        for i, h in enumerate(post, 1):
            ms = int(round(h.get("at", 0) * 1000))
            chain += (f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,"
                      f"volume={h.get('gain', 1.0)},adelay={ms}:all=1[a{i}];")
        chain += "".join(f"[a{i}]" for i in range(len(post) + 1))
        chain += f"amix=inputs={len(post) + 1}:duration=first:normalize=0,alimiter=limit=0.84:attack=2:release=60:level=0[m]"
        run(["ffmpeg", "-y", "-loglevel", "error", *ins, "-filter_complex", chain, "-map", "0:v", "-map", "[m]",
             "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", final])

    # cover (one template for every video: src/common/Cover.tsx), rendered as a still
    if job.get("cover"):
        run(["npx", "remotion", "still", job["cover"], f"renders/{jid}-cover.png", "--gl=swangle", *flags])

    # sources travel with the video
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


if stage == "prep":
    prep()
    print("prep done:", open(meta_path).read())
    sys.exit(0)

if stage == "chunk":
    part = int(arg("--part"))
    run(["npx", "remotion", "render", job["composition"], f"out/{jid}-part-{part:02d}.mp4", f"--props={props_path}",
         f"--frames={arg('--frames')}", "--muted", "--gl=swangle", "--crf=20", "--concurrency=1",
         "--timeout=300000",  # the first frame of a chunk loads the big models, photo skies and terrain (over 30 s on CI)
         *flags])
    sys.exit(0)

if stage == "finish":
    parts = sorted(glob.glob(f"out/{jid}-part-*.mp4"))
    meta = json.load(open(meta_path))
    if len(parts) != len(meta["chunks"]):
        sys.exit(f"expected {len(meta['chunks'])} pieces, found {len(parts)}")
    with open(f"out/{jid}-parts.txt", "w") as f:
        for p in parts:
            f.write(f"file '{os.path.abspath(p)}'\n")
    video = f"out/{jid}-video.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"out/{jid}-parts.txt", "-c", "copy", video])
    # the mix (voice, ducked music, sfx) comes from Remotion itself, audio only
    audio = f"out/{jid}-audio.wav"
    # the audio-only pass still mounts the scenes (models, photo skies), so it gets the long timeout too
    run(["npx", "remotion", "render", job["composition"], audio, f"--props={props_path}", "--codec=wav", "--timeout=300000", *flags])
    raw = f"out/{jid}-raw.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-i", audio, "-map", "0:v", "-map", "1:a",
         "-c:v", "copy", "-c:a", "pcm_s16le", "-shortest", raw.replace(".mp4", ".mov")])
    finish(raw.replace(".mp4", ".mov"))
    sys.exit(0)

# all in one (local runs)
props = prep()
frames = os.environ.get("FRAMES")
if frames:
    run(["npx", "remotion", "render", job["composition"], f"out/{jid}-frames", f"--props={props_path}",
         f"--frames={frames}", "--image-format=jpeg", "--gl=swangle", *flags])
    sys.exit(0)
raw = f"out/{jid}-raw.mp4"
run(["npx", "remotion", "render", job["composition"], raw, f"--props={props_path}",
     "--gl=swangle", "--crf=20", *flags])
finish(raw)
