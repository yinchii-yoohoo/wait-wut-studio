"""Expressive delivery for the Kokoro voice (13 Dec 2026, owner: "the voice should have more emotion").

Opt-in per job: "delivery": "expressive". Without it voice/tts.py renders exactly as before.

Kokoro has no emotion setting, so the feeling comes from how each line is said:
  - speed by role: the hook and the hint run a little quicker (curious, leaning in), the payoff slows
    down slightly so the answer lands, the call to action is light and quick
  - pitch by role: hook and questions a touch higher (excited, asking), the payoff a touch lower
    (settled, sure). Pitch is shifted by resampling, and Kokoro is asked to speak slower by the same
    factor, so the length of each line does not change.
  - a little more level on the hook
  - "presence" on the whole voice: low rumble removed, a lift around 3 kHz and gentle compression,
    so it sounds close and awake on phone speakers
  - optional voice blend: "voice": "af_heart+af_bella:0.3" mixes 30 % of af_bella's style into af_heart

Per-line "speed" / "pitch" in the job still win over the role values.
"""

import numpy as np
from scipy.signal import butter, sosfilt

# role -> (speed factor on top of the job speed, pitch in semitones, gain dB)
ROLES = {
    "hook": (1.06, 0.8, 1.5),
    "hint": (1.04, 0.4, 0.5),
    "explain": (1.0, 0.0, 0.0),
    "question": (1.02, 0.6, 0.5),  # any other line that ends with "?"
    "payoff": (0.95, -0.3, 1.0),
    "cta": (1.06, 0.5, 0.0),
}


def roles(lines):
    """role name for each line, from ids and position"""
    voiced = [i for i, l in enumerate(lines) if not l.get("silent")]
    out = ["explain"] * len(lines)
    for n, i in enumerate(voiced):
        lid = lines[i].get("id", "")
        if lid == "hook":
            out[i] = "hook"
        elif lid == "cta":
            out[i] = "cta"
        elif n == 1 and lines[voiced[0]].get("id") == "hook":
            out[i] = "hint"
        elif lines[i].get("say", "").rstrip().endswith("?"):
            out[i] = "question"
    # the payoff is the last voiced line before the cta
    if len(voiced) >= 2 and lines[voiced[-1]].get("id") == "cta":
        out[voiced[-2]] = "payoff"
    return out


def voice_style(kokoro, spec):
    """'af_heart' -> 'af_heart'; 'af_heart+af_bella:0.3' -> blended style array"""
    if "+" not in spec:
        return spec
    base, other = spec.split("+", 1)
    name, _, w = other.partition(":")
    w = float(w or 0.5)
    return (1 - w) * kokoro.get_voice_style(base) + w * kokoro.get_voice_style(name)


def say(kokoro, line, role, voice, base_speed, sr_out, resample):
    """one line, spoken with its role's speed and pitch; returns mono float at sr_out"""
    rs, rp, rg = ROLES[role]
    speed = line.get("speed", base_speed * rs)
    st = line.get("pitch", rp)
    f = 2 ** (st / 12)
    samples, sr = kokoro.create(line["say"], voice=voice, speed=speed / f, lang="en-us")
    a = resample(np.asarray(samples, dtype=np.float64), sr, sr_out)
    if st:
        # play it back f times faster: pitch up by st, length back to what `speed` gives
        a = np.interp(np.arange(0, len(a) - 1, f), np.arange(len(a)), a)
    return a * 10 ** (line.get("gain", rg) / 20)


def presence(buf, sr):
    """close, awake voice for phone speakers: high-pass, 3 kHz lift, gentle compression"""
    buf = sosfilt(butter(2, 85, "highpass", fs=sr, output="sos"), buf)
    lift = sosfilt(butter(2, [2200, 4800], "bandpass", fs=sr, output="sos"), buf)
    buf = buf + 0.35 * lift  # about +3 dB around 3 kHz
    # compression: follow the level (10 ms attack, 120 ms release), 2.5:1 above -22 dB
    env = np.abs(buf)
    a_att, a_rel = np.exp(-1 / (0.010 * sr)), np.exp(-1 / (0.120 * sr))
    lvl = np.empty_like(env)
    e = 0.0
    for i, x in enumerate(env):  # simple one-pole follower
        c = a_att if x > e else a_rel
        e = c * e + (1 - c) * x
        lvl[i] = e
    db = 20 * np.log10(np.maximum(lvl, 1e-6))
    over = np.maximum(db - (-22), 0)
    gain = 10 ** (-(over - over / 2.5) / 20)
    return buf * gain
