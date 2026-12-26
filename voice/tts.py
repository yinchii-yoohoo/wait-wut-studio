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


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


UNITS = ("(?:kilo|centi|milli)?(?:met(?:re|er)s?|grams?)|feet|foot|inch(?:es)?|miles?|tonn?es?|tons?|pounds?|lit(?:re|er)s?|"
         "degrees|horsepower|volts|watts|dollars|euros|people|passengers|cars|planes|ships|trains|times|hours|days|years|km|mm|kg|hp")


def spoken(line):
    """What the voice reads. The captions keep the script's own text.
    Kokoro reads 2023 as "two thousand twenty three" and 1975 as "nineteen hundred seventy five"; people say "twenty
    twenty-three" and "nineteen seventy-five" (owner, 22 Dec 2026), so years are written out (1100-1999 and 2010-2099;
    2001-2009 already read right). A number followed by a unit is a quantity and is left alone.
    A line's "speak" key overrides the reading of the whole line."""
    if line.get("speak"):
        return line["speak"]
    two = lambda n: ONES[n] if n < 20 else TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")

    def year(m):
        c, n = int(m.group(1)), int(m.group(2))
        if c == 20 and n < 10:
            return m.group(0)
        return two(c) + (" hundred" if n == 0 else " oh " + ONES[n] if n < 10 else " " + two(n))

    return re.sub(r"(?<![\d,.])(1[1-9]|20)(\d\d)(?![\d,.]\d|\d|s\b)(?!\s+(?:%s)\b)" % UNITS, year, line["say"])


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


def whisper_words(mono44k, model_name="small.en"):
    """Word times from faster-whisper. Takes the voice as a 44.1 kHz array
    (passed as 16 kHz float32, so no audio-file decoding is needed).
    Any problem here falls back to evenly spread word times."""
    try:
        from faster_whisper import WhisperModel

        audio16 = resample(mono44k, SR_OUT, 16000).astype(np.float32)
        model = WhisperModel(model_name, device="cpu", compute_type="int8")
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


def out_of_silence(words, mono, min_pause=0.10):
    """whisper often starts the first word after a pause inside (or before) that pause (26 Dec 2026: "Bite" 0.58 s early). Every word
    that follows a comma, a full stop or the start of the line is moved to where the voice really starts again, and the words up to the
    next pause are stretched to fit, so captions, picture and sound effects land on the word. A "p" or "t" closes the mouth for up to
    80 ms: that is not a pause ("keep pressing, and" was 0.35 s early), so a pause is at least `min_pause`."""
    if not words:
        return words
    x = np.asarray(mono, dtype=np.float64); x = x.mean(1) if x.ndim > 1 else x
    h = int(0.01 * SR_OUT); quiet = [np.sqrt((x[i:i + h] ** 2).mean()) < 0.008 for i in range(0, len(x) - h, h)]
    gaps, a = [], None
    for i, q in enumerate(quiet + [False]):
        if q and a is None: a = i
        elif not q and a is not None:
            if i - a >= round(min_pause * 100): gaps.append((a / 100, i / 100))
            a = None
    first = [0] + [k for k in range(1, len(words)) if words[k - 1]["text"][-1] in ",.:;!?…"]
    old = [w["start"] for w in words]; end = words[-1]["end"]; cut, last = {}, -1.0
    for k in first:
        near = [g for g in gaps if g[1] > last + 0.12 and old[k] - 0.15 <= g[1] <= old[k] + 0.65]
        if not near and k:
            continue                          # no real pause here: the word stays part of the run before it
        g = min(near, key=lambda g: abs(g[1] - old[k])) if near else (old[k], old[k])
        cut[k] = g; last = g[1]
    first = sorted(cut)
    for n, k in enumerate(first):
        nx = first[n + 1] if n + 1 < len(first) else None; stop = nx if nx is not None else len(words)
        o0, o1 = old[k], old[nx] if nx is not None else end; n0, n1 = cut[k][1], max(cut[k][1] + 0.12, cut[nx][0]) if nx is not None else max(end, cut[k][1] + 0.12)
        for m in range(k, stop): words[m]["start"] = round(n0 + (old[m] - o0) / max(o1 - o0, 1e-3) * (n1 - n0), 3)
        for m in range(k, stop): words[m]["end"] = round(words[m + 1]["start"] if m + 1 < stop else n1, 3)
    return words


def match_words(script, inside, start, end):
    """Times for the script's words when whisper wrote some of them differently (a year as three words):
    matching words keep their heard times, the words between them share the gap."""
    import difflib

    a, b = [norm(w) for w in script], [norm(w["text"]) for w in inside]
    hit = {}
    for i, j, n in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(n):
            hit[i + k] = inside[j + k]
    if len(hit) < 0.6 * len(script):
        return None
    out, i = [None] * len(script), 0
    while i < len(script):
        if i in hit:
            out[i] = {"text": script[i], "start": round(hit[i]["start"], 3), "end": round(hit[i]["end"], 3)}
            i += 1
            continue
        j = i
        while j < len(script) and j not in hit:
            j += 1
        s = hit[i - 1]["end"] if i - 1 in hit else start
        e = hit[j]["start"] if j in hit else end
        out[i:j] = spread_words(" ".join(script[i:j]), s, max(e, s + 0.1))
        i = j
    return out


def align(line_text, start, end, heard, respelled=False):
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
    if respelled:
        m = match_words(script, inside, start, end)
        if m:
            print(f"  matched by word -> {line_text!r}")
            return m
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
                audios.append(apply_fx(delivery.say(kokoro, {**l, "say": spoken(l)}, line_roles[n], voice, speed, SR_OUT, resample), l))
                continue
            samples, sr = kokoro.create(spoken(l), voice=voice, speed=l.get("speed", speed), lang="en-us")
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
        old = job.get("timing") == 1  # finished before 26 Dec evening: keep the word times its picture was rendered with
        heard = whisper_words(buf, "base.en" if old else "small.en")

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
                "words": [] if l.get("silent") else align(l["say"], start, end, heard, spoken(l) != l["say"]) if estimate else out_of_silence(align(l["say"], start, end, heard, spoken(l) != l["say"]), buf, 0.07 if job.get("timing") == 1 else 0.10),
                **({"silent": True} if l.get("silent") else {}),
                **({"captionAt": l["captionAt"]} if l.get("captionAt") else {}),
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
                s, sr = kokoro.create(spoken(l), voice=v, speed=job.get("speed", 1.0), lang="en-us")
                sample.append(resample(np.asarray(s, dtype=np.float64), sr, SR_OUT))
                sample.append(np.zeros(int(0.3 * SR_OUT)))
            mono = np.concatenate(sample)
            mono *= 10 ** (-16 / 20) / max(np.sqrt(np.mean(mono[np.abs(mono) > 1e-4] ** 2)), 1e-6)
            write_wav(wav_out.replace(".wav", f"-{v}.wav"), np.clip(mono, -1, 1))
            print("sample", v)


if __name__ == "__main__":
    main()
