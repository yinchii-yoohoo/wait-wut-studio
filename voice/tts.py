"""
AI voiceover with Kokoro (open model, Apache-2.0 licence: free for commercial use)
plus word timings for captions.

Two ways to time lines:
  - "at": fixed start time in seconds (used by short fixed-timeline jobs)
  - no "at": lines follow each other, with "gap" seconds after each line
    (default 0.3) and optional "pre" seconds before it.

  python voice/tts.py jobs/x.json public/audio/x-voice.wav public/audio/x-timeline.json
  python voice/tts.py jobs/x.json - public/audio/x-timeline.json --estimate   # no audio, for previews

Word timings come from faster-whisper (run on GitHub). The script text is the
source of truth for the words; whisper only supplies when each word is said.
If whisper is missing or disagrees, word times are spread across the line.
"""

import json
import re
import sys
import wave

import numpy as np

SR_OUT = 44100
LEAD = 0.2  # silence before the first line
TAIL = 1.2  # room after the last line (older jobs that end on the `outro` card)
LOOP_TAIL = 0.3  # new jobs end on a spoken `cta` line and loop to frame 1: keep only a breath (owner, 11 Dec)
STAMP = 0.5  # default length of a silent stamp line (the "Wait... Wut?!" sting, owner 11 Dec)
END_HOLD = 4.0  # silent end card hold, pulsing "Follow / Subscribe for more" (owner, 5 Dec: longer)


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


def words_of(text):
    return [w for w in re.findall(r"\S+", text)]


def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower())


def spread_words(text, start, end):
    """Spread word times across a line, weighted by word length."""
    ws = words_of(text)
    weights = np.array([max(2, len(norm(w))) + (3 if re.search(r"[.,!?…]$", w) else 0) for w in ws], float)
    edges = start + (end - start) * np.concatenate([[0], np.cumsum(weights) / weights.sum()])
    return [{"text": w, "start": round(edges[i], 3), "end": round(edges[i + 1], 3)} for i, w in enumerate(ws)]


def layout(job, durations):
    """Start/end for every line.
    A line with "silent": true (the "Wait... Wut?!" stamp) has no voice: it starts at the previous
    line's end plus its "offset" (or at "at"), lasts "dur" seconds (default STAMP) and does not push
    the next line back, so the narration never pauses for it."""
    out = []
    t = LEAD
    prev_end = LEAD
    for line, dur in zip(job["lines"], durations):
        if line.get("silent"):
            start = line["at"] if "at" in line else prev_end + line.get("offset", 0)
            out.append((start, start + line.get("dur", STAMP)))
            continue
        if "at" in line:
            start = line["at"]
        else:
            start = t + line.get("pre", 0)
        end = start + dur
        out.append((start, end))
        prev_end = end
        t = end + line.get("gap", job.get("gap", 0.3))
    voiced = [o for o, l in zip(out, job["lines"]) if not l.get("silent")]
    stamps = [e for (_, e), l in zip(out, job["lines"]) if l.get("silent")]
    last_end = max(([voiced[-1][1]] if voiced else []) + stamps + [0])
    tail = TAIL + END_HOLD if job.get("lines", [{}])[-1].get("id") == "outro" else job.get("tail", LOOP_TAIL)  # "tail": shorter when the last line runs into line 1
    total = job.get("seconds") or round(last_end + tail, 2)
    return out, total


def whisper_words(mono44k):
    """Word times from faster-whisper. Takes the voice as a 44.1 kHz array
    (passed as 16 kHz float32, so no audio-file decoding is needed).
    Any problem here falls back to evenly spread word times."""
    try:
        from faster_whisper import WhisperModel

        audio16 = resample(mono44k, SR_OUT, 16000).astype(np.float32)
        model = WhisperModel("base.en", device="cpu", compute_type="int8")
        segs, _ = model.transcribe(audio16, word_timestamps=True, language="en", vad_filter=False)
        res = []
        for s in segs:
            for w in s.words:
                res.append({"text": w.word.strip(), "start": w.start, "end": w.end})
        print(f"whisper heard {len(res)} words")
        return res
    except Exception as e:  # noqa: BLE001
        print("whisper unavailable, spreading word times evenly:", repr(e))
        return None


def align(line_text, start, end, heard):
    """Use whisper times for the script's own words when they line up."""
    script = words_of(line_text)
    if heard is None:
        return spread_words(line_text, start, end)
    inside = [w for w in heard if w["start"] >= start - 0.25 and w["end"] <= end + 0.35]
    if len(inside) == len(script):
        return [
            {"text": s, "start": round(h["start"], 3), "end": round(h["end"], 3)}
            for s, h in zip(script, inside)
        ]
    print(f"  whisper heard {len(inside)} words, script has {len(script)}: spreading -> {line_text!r}")
    return spread_words(line_text, start, end)


def split_at_pause(a, min_gap=0.03):
    """Index in the middle of the longest quiet run inside the line
    (between "Wait..." and "what?!"). Looks only in the middle 15-85%."""
    win = int(0.01 * SR_OUT)
    n = len(a) // win
    if n < 5:
        return None
    env = np.array([np.sqrt(np.mean(a[i * win:(i + 1) * win] ** 2)) for i in range(n)])
    quiet = env < max(env) * 0.08
    lo, hi = int(n * 0.15), int(n * 0.85)
    best, cur, start, best_start = 0, 0, 0, 0
    for i in range(lo, hi):
        if quiet[i]:
            if cur == 0:
                start = i
            cur += 1
            if cur > best:
                best, best_start = cur, start
        else:
            cur = 0
    if best * 0.01 < min_gap:
        print("  no pause found to split the line")
        return None
    print(f"  split at {(best_start + best // 2) * 0.01:.2f}s (pause {best * 10} ms)")
    return (best_start + best // 2) * win


def apply_fx(a, line):
    # raise only the part after the first pause ("what?!"), keeping "Wait..." as is
    st2 = line.get("pitchAfterPause", 0)
    if st2:
        k = split_at_pause(a)
        if k is not None:
            head, tail = a[:k], a[k:]
            f = 2 ** (st2 / 12)
            tail = np.interp(np.arange(0, len(tail) - 1, f), np.arange(len(tail)), tail)
            if line.get("tailGain"):
                tail = tail * 10 ** (line["tailGain"] / 20)
            a = np.concatenate([head, tail])
    """Per-line delivery tweaks, mainly for the excited "Wait... what?!" beat.
    pitch: semitones up (raises pitch and quickens it, like an excited voice)
    gain: dB louder than the other lines
    echo: short slap-back echo for drama"""
    st = line.get("pitch", 0)
    if st:
        f = 2 ** (st / 12)
        a = np.interp(np.arange(0, len(a) - 1, f), np.arange(len(a)), a)
    if line.get("gain"):
        a = a * 10 ** (line["gain"] / 20)
    if line.get("echo"):
        out = np.concatenate([a, np.zeros(int(0.5 * SR_OUT))])
        for delay, level in ((0.11, 0.32), (0.22, 0.16)):
            d = int(delay * SR_OUT)
            out[d : d + len(a)] += a * level
        a = out
    return a


def main():
    job_path, wav_out, timeline_out = sys.argv[1], sys.argv[2], sys.argv[3]
    estimate = "--estimate" in sys.argv
    job = json.load(open(job_path))
    lines = job["lines"]

    if estimate:
        audios = None
        durations = [0 if l.get("silent") else len(words_of(l["say"])) / 2.7 + 0.25 for l in lines]
    else:
        from kokoro_onnx import Kokoro

        kokoro = Kokoro("models/kokoro-v1.0.onnx", "models/voices-v1.0.bin")
        voice, speed = job["voice"], job.get("speed", 1.0)
        expressive = job.get("delivery") == "expressive"  # opt-in (13 Dec): voice/delivery.py
        if expressive:
            import os

            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            import delivery

            voice = delivery.voice_style(kokoro, voice)
            line_roles = delivery.roles(lines)
        audios = []
        for n, l in enumerate(lines):
            if l.get("silent"):
                audios.append(np.zeros(0))
                continue
            if expressive:
                audios.append(apply_fx(delivery.say(kokoro, l, line_roles[n], voice, speed, SR_OUT, resample), l))
                continue
            samples, sr = kokoro.create(l["say"], voice=voice, speed=l.get("speed", speed), lang="en-us")
            audios.append(apply_fx(resample(np.asarray(samples, dtype=np.float64), sr, SR_OUT), l))
        durations = [len(a) / SR_OUT - (0.5 if l.get("echo") else 0) for a, l in zip(audios, lines)]

    spans, total = layout(job, durations)

    heard = None
    if audios is not None:
        buf = np.zeros(int(total * SR_OUT))
        for a, (start, _) in zip(audios, spans):
            i = int(start * SR_OUT)
            j = min(len(buf), i + len(a))
            buf[i:j] += a[: j - i]
        if job.get("delivery") == "expressive":
            buf = delivery.presence(buf, SR_OUT)
        speech = buf[np.abs(buf) > 1e-4]
        rms = np.sqrt(np.mean(speech**2)) if len(speech) else 1
        buf *= 10 ** (-16 / 20) / max(rms, 1e-6)
        buf = np.tanh(buf * 1.1) / np.tanh(1.1)
        write_wav(wav_out, buf)
        heard = whisper_words(buf)

    timeline = {"seconds": total, "lines": []}
    for l, (start, end) in zip(lines, spans):
        timeline["lines"].append(
            {
                "id": l.get("id", ""),
                "say": l.get("say", ""),
                "start": round(start, 3),
                "end": round(end, 3),
                "pos": l.get("pos", "top"),
                "captions": False if l.get("silent") else l.get("captions", True),
                "emph": l.get("emph", []),
                "words": [] if l.get("silent") else align(l["say"], start, end, heard),
                **({"silent": True} if l.get("silent") else {}),
            }
        )
    json.dump(timeline, open(timeline_out, "w"), indent=1)
    for tl in timeline["lines"]:
        print(f"{tl['start']:6.2f}-{tl['end']:6.2f}  {tl['id']:<10} {tl['say']}")
    print("total", total)

    # optional: same lines in other voices, to choose by ear
    if audios is not None:
        from kokoro_onnx import Kokoro  # noqa

        for v in job.get("voiceSamples", []):
            sample = []
            for l in lines:
                if l.get("silent"):
                    continue
                s, sr = kokoro.create(l["say"], voice=v, speed=job.get("speed", 1.0), lang="en-us")
                sample.append(resample(np.asarray(s, dtype=np.float64), sr, SR_OUT))
                sample.append(np.zeros(int(0.3 * SR_OUT)))
            mono = np.concatenate(sample)
            mono *= 10 ** (-16 / 20) / max(np.sqrt(np.mean(mono[np.abs(mono) > 1e-4] ** 2)), 1e-6)
            write_wav(wav_out.replace(".wav", f"-{v}.wav"), np.clip(mono, -1, 1))
            print("sample", v)


if __name__ == "__main__":
    main()
