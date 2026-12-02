"""
AI voiceover with Kokoro (open model, Apache-2.0 licence: free for commercial use).

Reads a job file and writes one voice track where each line starts at its
"at" time (seconds), so the voice lines up with the animation.

  python voice/tts.py jobs/test-voice.json public/audio/voice.wav

Needs the model files (downloaded by the GitHub workflow):
  models/kokoro-v1.0.onnx, models/voices-v1.0.bin
"""

import json
import sys
import wave

import numpy as np
from kokoro_onnx import Kokoro

SR_OUT = 44100


def resample(x, sr_in, sr_out):
    if sr_in == sr_out:
        return x
    n = int(len(x) * sr_out / sr_in)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)


def write_wav(path, mono):
    st = np.stack([mono, mono], axis=1)
    data = (np.clip(st, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR_OUT)
        w.writeframes(data.tobytes())


def speak(kokoro, text, voice, speed):
    samples, sr = kokoro.create(text, voice=voice, speed=speed, lang="en-us")
    return resample(np.asarray(samples, dtype=np.float64), sr, SR_OUT)


def build_track(job, kokoro, voice=None):
    voice = voice or job["voice"]
    speed = job.get("speed", 1.0)
    total = job["seconds"]
    buf = np.zeros(int(total * SR_OUT))
    report = []
    lines = job["lines"]
    for i, line in enumerate(lines):
        audio = speak(kokoro, line["say"], voice, speed)
        start = int(line["at"] * SR_OUT)
        dur = len(audio) / SR_OUT
        nxt = lines[i + 1]["at"] if i + 1 < len(lines) else total
        overrun = line["at"] + dur - nxt
        report.append({"say": line["say"], "at": line["at"], "seconds": round(dur, 2), "overrun": round(max(0, overrun), 2)})
        end = min(len(buf), start + len(audio))
        buf[start:end] += audio[: end - start]
    # level: about -16 dBFS RMS on the speech parts
    speech = buf[np.abs(buf) > 1e-4]
    rms = np.sqrt(np.mean(speech**2)) if len(speech) else 1
    buf *= 10 ** (-16 / 20) / max(rms, 1e-6)
    buf = np.tanh(buf * 1.1) / np.tanh(1.1)
    return buf, report


if __name__ == "__main__":
    job_path, out_path = sys.argv[1], sys.argv[2]
    job = json.load(open(job_path))
    kokoro = Kokoro("models/kokoro-v1.0.onnx", "models/voices-v1.0.bin")
    track, report = build_track(job, kokoro)
    write_wav(out_path, track)
    print(json.dumps(report, indent=2))
    bad = [r for r in report if r["overrun"] > 0.05]
    if bad:
        print("WARNING: these lines run into the next one:", bad)

    # optional: same lines in other voices, so the voice can be chosen by ear
    for v in job.get("voiceSamples", []):
        t, _ = build_track(job, kokoro, voice=v)
        write_wav(out_path.replace(".wav", f"-{v}.wav"), t)
        print("sample", v)
