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

v3 jobs are rendered as two layers (22 Dec): the pieces are picture only, and `finish` lays the text (title, captions,
labels, follow button) and the sound on top. The clean picture and the props are published as <id>-picture.mp4 and
<id>-props.json, so a text-only change takes minutes on any machine: scripts/retext.py.
"""

import glob
import json
import math
import os
import shutil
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
LAYERS = job.get("style") == "v3"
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

    # a clip can have its own sound design (23 Dec, train-wheels): the script writes the whole sfx track and may shape the music
    if job.get("sfx", {}).get("script"):
        run([sys.executable, job["sfx"]["script"], timeline_path, f"public/{sfx}", "--music", f"public/{music}"])
        hits = hits or [0]
        # headroom: voice + crash together pass full scale and would clip in the mix; `finish` brings the level back
        for w in (voice, music, sfx):
            if os.path.exists(f"public/{w}"):
                run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"public/{w}", "-af", "volume=0.6", "public/audio/_tmp.wav"])
                os.replace("public/audio/_tmp.wav", f"public/{w}")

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


def add_text(picture, props_file, out):
    """Render the text layer (transparent) with the sound, and lay it over the clean picture."""
    p = json.load(open(props_file))
    p["textOnly"] = True
    text_props = f"out/{jid}-text-props.json"
    json.dump(p, open(text_props, "w"))
    layer = f"out/{jid}-text.mov"
    run(["npx", "remotion", "render", job["composition"], layer, f"--props={text_props}", "--codec=prores",
         "--prores-profile=4444", "--pixel-format=yuva444p10le", "--image-format=png", "--timeout=300000",
         "--gl=swangle", *flags])
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", picture, "-i", layer, "-filter_complex",
         "[0:v][1:v]overlay=format=yuv420:eof_action=pass,format=yuv420p[v]", "-map", "[v]", "-map", "1:a?",
         "-c:v", "libx264", "-crf", "18", "-maxrate", "14M", "-bufsize", "28M", "-preset", "medium", "-r", "30", "-c:a", "pcm_s16le", out])  # capped: grass and gravel once made a 143 MB file, over GitHub's 100 MB limit (23 Dec)


def finish(raw):
    # loudness for social platforms (about -14 LUFS, peaks under -1.5 dB)
    final = f"renders/{jid}.mp4"
    post = job.get("postSfx", [])
    if job.get("sfx", {}).get("script"):
        # keep the dynamics (23 Dec): one fixed gain to -14 LUFS and a peak limiter. `loudnorm` in one pass rides the level and
        # made a train crash no louder than the quiet shots.
        r = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-i", raw, "-af", "ebur128=framelog=quiet", "-f", "null", "-"], capture_output=True, text=True).stderr
        lufs = float(next(l for l in reversed(r.splitlines()) if l.strip().startswith("I:")).split()[1])
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c:v", "copy", "-af",
             f"volume={-14 - lufs:.2f}dB,aresample=192000,alimiter=limit=0.8:attack=1:release=60:level=0,aresample=48000", "-c:a", "aac", "-b:a", "256k", final])
    elif not post:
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
    if LAYERS:  # picture only; the text goes on in `finish`
        p = json.load(open(props_path))
        p["bare"] = True
        props_path = f"out/{jid}-picture-props.json"
        json.dump(p, open(props_path, "w"))
    run(["npx", "remotion", "render", job["composition"], f"out/{jid}-part-{part:02d}.mp4", f"--props={props_path}",
         f"--frames={arg('--frames')}", "--muted", "--gl=swangle", "--crf=17" if LAYERS else "--crf=20", "--concurrency=1",
         "--timeout=300000",  # the first frame of a chunk loads the big models, photo skies and terrain (over 30 s on CI)
         *flags])
    sys.exit(0)

if stage == "finish":
    parts = sorted(glob.glob(f"out/{jid}-part-*.mp4"))
    meta = json.load(open(meta_path))
    cut = job.get("cutPicture", [])  # frames of an older, longer picture to leave out (28 Dec: a shorter hook without new 3D)
    if len(parts) != len(meta["chunks"]) and not cut:
        sys.exit(f"expected {len(meta['chunks'])} pieces, found {len(parts)}")
    with open(f"out/{jid}-parts.txt", "w") as f:
        for p in parts:
            f.write(f"file '{os.path.abspath(p)}'\n")
    video = f"out/{jid}-video.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"out/{jid}-parts.txt", "-c", "copy", video])
    if cut:
        count = lambda f: int(subprocess.check_output(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", f]).decode().strip().strip(","))
        if count(video) == meta["frames"] + sum(b - a + 1 for a, b in cut):  # a fresh full render is already the right length
            keep = "*".join(f"not(between(n,{a},{b}))" for a, b in cut)
            run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-vf", f"select='{keep}',setpts=N/30/TB", "-r", "30", "-c:v", "libx264", "-crf", "14", "-preset", "medium", "-pix_fmt", "yuv420p", "-an", video.replace("-video", "-cut")])
            os.replace(video.replace("-video", "-cut"), video)
        if count(video) != meta["frames"]:
            sys.exit(f"the picture has {count(video)} frames, expected {meta['frames']}")
    if LAYERS:
        if os.path.getsize(video) < 90e6:
            shutil.copy(video, f"renders/{jid}-picture.mp4")
        else:
            run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-c:v", "libx264", "-crf", "18", "-maxrate", "17M", "-bufsize", "34M",
                 "-preset", "medium", "-an", f"renders/{jid}-picture.mp4"])
        shutil.copy(props_path, f"renders/{jid}-props.json")
        add_text(video, props_path, f"out/{jid}-raw.mov")
        finish(f"out/{jid}-raw.mov")
        sys.exit(0)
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
