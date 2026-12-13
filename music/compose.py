"""
Wait Wut?! original background music + sound effects, made entirely in code.

Everything here is synthesized from math (no samples, no loops from libraries),
so the output is original audio the channel owns: no licence to track and
nothing for Content ID to match.

Usage:
  python music/compose.py --seconds 10 --drop 4.0 --seed 7 --out public/audio/music.wav
  python music/compose.py --sfx --hits 4.0,5.73 --seconds 10 --out public/audio/sfx.wav

--seed changes key, chord progression, tempo and melody, so every video can
get its own track.
"""

import argparse
import json
import os
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100


# ---------------------------------------------------------------- utils
def midi_hz(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def lowpass(x, hz, order=2):
    sos = butter(order, hz, btype="low", fs=SR, output="sos")
    return sosfilt(sos, x)


def highpass(x, hz, order=2):
    sos = butter(order, hz, btype="high", fs=SR, output="sos")
    return sosfilt(sos, x)


def bandpass(x, lo, hi, order=2):
    sos = butter(order, [lo, hi], btype="band", fs=SR, output="sos")
    return sosfilt(sos, x)


def env_adsr(n, a, d, s, r):
    a, d, r = int(a * SR), int(d * SR), int(r * SR)
    sus = max(n - a - d - r, 0)
    e = np.concatenate(
        [
            np.linspace(0, 1, a, endpoint=False),
            np.linspace(1, s, d, endpoint=False),
            np.full(sus, s),
            np.linspace(s, 0, r),
        ]
    )
    return np.pad(e, (0, max(0, n - len(e))))[:n]


def place(buf, sig, t):
    i = int(t * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i]


def write_wav(path, stereo):
    stereo = np.clip(stereo, -1, 1)
    data = (stereo * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


# ---------------------------------------------------------------- instruments
def pluck(freq, dur, bright=0.6, rng=None):
    """Karplus-Strong plucked string: warm, guitar/harp-like."""
    n = int(dur * SR)
    period = int(SR / freq)
    noise = (rng.random(period) * 2 - 1) if rng is not None else np.random.uniform(-1, 1, period)
    buf = lowpass(noise, 2000 + 6000 * bright).tolist()
    out = np.zeros(n)
    decay = 0.996
    for i in range(n):
        k = i % period
        cur = buf[k]
        out[i] = cur
        buf[k] = decay * 0.5 * (cur + buf[(k + 1) % period])
    out = out / (np.max(np.abs(out)) + 1e-9)
    return out * env_adsr(n, 0.002, 0.05, 0.7, min(0.3, dur * 0.5))


def pad(freqs, dur):
    """Soft detuned saw pad, low-passed."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.12):
            ff = f * 2 ** (det / 12)
            sig += 2 * ((t * ff) % 1) - 1
    sig /= len(freqs) * 3
    sig = lowpass(sig, 1400)
    return sig * env_adsr(n, 0.35, 0.3, 0.8, 0.5)


def bass(freq, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t)
    return sig * env_adsr(n, 0.005, 0.12, 0.6, 0.08)


def kick():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9)


def hat(rng, open_=False):
    n = int((0.18 if open_ else 0.05) * SR)
    t = np.arange(n) / SR
    s = highpass(rng.uniform(-1, 1, n), 7000)
    return s * np.exp(-t * (18 if open_ else 70))


def clap(rng):
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    s = bandpass(rng.uniform(-1, 1, n), 900, 3500)
    e = np.exp(-t * 22) + 0.6 * np.exp(-((t - 0.012) ** 2) / 1e-5)
    return s * e


# ---------------------------------------------------------------- music
SCALES = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "minor": [0, 2, 3, 5, 7, 8, 10],
}
PROGS = {
    "major": [[0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 0, 5], [0, 3, 5, 4]],
    "minor": [[0, 5, 2, 6], [0, 3, 6, 5], [5, 6, 0, 0], [0, 6, 5, 6]],
}


def chord(scale, root_midi, degree, octave=0):
    notes = []
    for k in (0, 2, 4):
        idx = degree + k
        notes.append(root_midi + 12 * octave + scale[idx % 7] + 12 * (idx // 7))
    return notes


def compose(seconds, drop, seed, style="soft"):
    rng = np.random.default_rng(seed)
    mode = ["major", "minor"][seed % 2]
    scale = SCALES[mode]
    key = 57 + int(rng.integers(0, 7))  # A3..D#4
    prog = PROGS[mode][int(rng.integers(0, 4))]
    bpm = float(rng.choice([96, 100, 104, 108]))
    beat = 60 / bpm
    bar = beat * 4

    n = int((seconds + 1.5) * SR)
    L = {k: np.zeros(n) for k in ("pad", "pluck", "bass", "kick", "hat", "clap")}

    bars = int(np.ceil((seconds + 1) / bar))
    arp_pat = [0, 1, 2, 1, 0, 2, 1, 2]  # which chord tone each 8th note plays
    for b in range(bars):
        t0 = b * bar
        deg = prog[b % len(prog)]
        ch = chord(scale, key, deg)
        place(L["pad"], pad([midi_hz(x) for x in ch], bar + 0.4), t0)
        # pluck arpeggio, an octave up, with a little variation per bar
        for i in range(8):
            tone = ch[arp_pat[(i + b) % 8]] + 12
            if rng.random() < 0.12:
                tone += 12
            place(L["pluck"], pluck(midi_hz(tone), beat * 0.9, rng=rng), t0 + i * beat / 2)
        # beat section only after the drop
        for q in range(4):
            tq = t0 + q * beat
            if tq >= drop:
                if q in (0, 2) or (q == 3 and rng.random() < 0.3):
                    place(L["kick"], kick(), tq)
                if q in (1, 3):
                    place(L["clap"], clap(rng), tq)
                place(L["bass"], bass(midi_hz(ch[0] - 24), beat * 0.9), tq)
            # hats everywhere (quiet before the drop)
            for h in (0, 0.5):
                place(L["hat"], hat(rng, open_=(h == 0.5 and q == 3)) * (1 if tq >= drop else 0.45), tq + h * beat)

    # sidechain: duck the pad/pluck/bass under each kick for that "pumping" feel
    duck = np.ones(n)
    kick_env = np.abs(L["kick"])
    kick_env = lowpass(kick_env, 20)
    duck -= np.clip(kick_env * 3, 0, 0.55)

    if style == "soft":
        # subtle bed (owner, 5 Dec): warm pad + pluck carry it, a light pulse after the drop
        g = dict(pad=0.40, pluck=0.40, bass=0.38, kick=0.40, hat=0.09, clap=0.07)
        duck = 1 - (1 - duck) * 0.4
    else:
        g = dict(pad=0.32, pluck=0.42, bass=0.55, kick=0.85, hat=0.16, clap=0.22)
    mix = sum(g[k] * L[k] * (duck if k in ("pad", "pluck", "bass") else 1) for k in g)
    # pre-drop filter: softer before, opens up at the drop
    pre = lowpass(mix, 1800 if style == "soft" else 900)
    t = np.arange(n) / SR
    open_amt = np.clip((t - (drop - 0.25)) / 0.25, 0, 1)
    mix = pre * (1 - open_amt) + mix * open_amt

    # gentle stereo: delay pluck slightly to one side
    d = int(0.012 * SR)
    left = mix + 0.1 * np.roll(L["pluck"], d) * duck
    right = mix + 0.1 * np.roll(L["pluck"], -d) * duck
    st = np.stack([left, right], axis=1)[: int(seconds * SR)]

    # soft clip + level to roughly -16 dBFS RMS (sits under a voiceover)
    st = np.tanh(st * 1.4)
    rms = np.sqrt(np.mean(st**2))
    st *= 10 ** (-16 / 20) / max(rms, 1e-6)
    # fade in/out
    f_in, f_out = int(0.05 * SR), int(0.8 * SR)
    st[:f_in] *= np.linspace(0, 1, f_in)[:, None]
    st[-f_out:] *= np.linspace(1, 0, f_out)[:, None]
    meta = dict(mode=mode, key=key, bpm=bpm, prog=prog)
    return st, meta


# ---------------------------------------------------------------- "bright" style (13 Dec 2026)
# Owner: the soft bed is a bit boring. "bright" is a curious, bouncy explainer groove: a mallet hook
# that comes back with variations, a plucky bass that moves, snaps and a shaker, a riser and a short stop
# before the payoff, and a little button at the end. Opt-in: job "music": {"style": "bright"}.
def mallet(freq, dur, rng):
    """Marimba-like: wooden partials (1, 3.93, 9.2) with fast decay and a soft knock."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = (np.sin(2 * np.pi * freq * t) * np.exp(-t * 7)
           + 0.35 * np.sin(2 * np.pi * freq * 3.93 * t) * np.exp(-t * 22)
           + 0.12 * np.sin(2 * np.pi * freq * 9.2 * t) * np.exp(-t * 45))
    knock = lowpass(rng.uniform(-1, 1, n), 2500) * np.exp(-t * 300) * 0.15
    return (sig + knock) * env_adsr(n, 0.002, 0.0, 1.0, min(0.06, dur * 0.3))


def bell(freq, dur):
    """Glockenspiel sparkle for answers and the button."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t * 3)
            + 0.2 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-t * 6)) * np.exp(-t * 2.2)


def pizz(freq, dur):
    """Short plucked bass: round body, quick decay."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * freq * t) + 0.5 * np.sin(4 * np.pi * freq * t) * np.exp(-t * 14)
    return lowpass(sig, 900) * np.exp(-t * 6) * env_adsr(n, 0.004, 0.0, 1.0, 0.04)


def snap(rng):
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    return bandpass(rng.uniform(-1, 1, n), 1800, 6000) * np.exp(-t * 60)


def shaker(rng, accent=False):
    n = int(0.07 * SR)
    t = np.arange(n) / SR
    e = np.minimum(1, t / 0.012) * np.exp(-t * 55)
    return highpass(rng.uniform(-1, 1, n), 6000) * e * (1 if accent else 0.55)


def riser(dur, rng):
    """Noise sweep that opens up into the hit."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.uniform(-1, 1, n)
    out = np.zeros(n)
    steps = 12
    for k in range(steps):
        a, b = k * n // steps, (k + 1) * n // steps
        lo = 400 + 5000 * (k / steps) ** 2
        out[a:b] = bandpass(noise[a:b], lo, lo * 2.2)
    return out * (t / dur) ** 2


def compose_bright(seconds, drop, seed, payoff=None):
    rng = np.random.default_rng(seed)
    mode = "major" if seed % 3 else "minor"
    scale = SCALES[mode]
    key = 60 + int(rng.integers(0, 7))  # C4..F#4
    prog = PROGS[mode][int(rng.integers(0, 4))]
    bpm = float(rng.choice([112, 116, 120]))
    beat = 60 / bpm
    bar = beat * 4
    step = beat / 4  # 16th
    n = int((seconds + 2) * SR)
    L = {k: np.zeros(n) for k in ("mallet", "bell", "bass", "kick", "snap", "shaker", "fx", "pad")}
    bars = int(np.ceil((seconds + 1) / bar))
    stop_a = stop_b = None
    if payoff is not None:
        # a half-bar stop right before the payoff (everything but the riser drops out), then back in
        stop_b = payoff
        stop_a = payoff - bar / 2

    # the hook: a 2-bar rhythm of 16th steps with scale-degree moves, reused with a twist every 4 bars
    rhythm = [0, 3, 6, 8, 10, 14, 16, 19, 22, 24, 27]
    shape = [int(x) for x in rng.choice([0, 1, 2, 4, 2, 1, 0, -1, 0, 2, 4], size=len(rhythm), replace=False)]

    def in_stop(tt):
        return stop_a is not None and stop_a <= tt < stop_b

    for b in range(bars):
        t0 = b * bar
        deg = prog[b % len(prog)]
        ch = chord(scale, key, deg)
        after = t0 >= drop
        # pad, quiet, for warmth under everything
        place(L["pad"], pad([midi_hz(x - 12) for x in ch], bar + 0.3), t0)
        # mallet hook: the 2-bar phrase; bars 3-4 of every 4 answer it a step higher (call and response)
        phrase_bar = b % 2
        lift = 2 if (b // 2) % 2 else 0
        for i, s16 in enumerate(rhythm):
            if (s16 >= 16) != bool(phrase_bar):
                continue
            tt = t0 + (s16 - 16 * phrase_bar) * step
            if in_stop(tt) or (not after and i % 2):  # thinner before the drop
                continue
            d = shape[i] + lift + deg
            note = key + 12 + scale[d % 7] + 12 * (d // 7)
            place(L["mallet"], mallet(midi_hz(note), step * 3, rng), tt)
        # bass: root on 1, octave on the "and" of 2, fifth on 3, walk-up into the next bar
        if after:
            pattern = [(0, 0), (6, 12), (8, 7), (12, 0), (14, 2 if rng.random() < 0.5 else 4)]
            for s16, iv in pattern:
                tt = t0 + s16 * step
                if not in_stop(tt):
                    place(L["bass"], pizz(midi_hz(ch[0] - 24 + iv), step * 2.5), tt)
        for q in range(4):
            tq = t0 + q * beat
            if after and not in_stop(tq):
                if q in (0, 2) or (q == 1 and rng.random() < 0.35):
                    place(L["kick"], kick(), tq + (step * 2 if q == 1 else 0))
                if q in (1, 3):
                    place(L["snap"], snap(rng), tq)
            for s in range(4):
                ts = tq + s * step
                if not in_stop(ts):
                    place(L["shaker"], shaker(rng, accent=(s == 2)) * (1 if after else 0.5), ts)

    # sparkle on the drop and on the payoff, riser into the payoff, a button at the end
    place(L["bell"], bell(midi_hz(key + 24 + scale[4]), 1.5), drop)
    if payoff is not None:
        r = riser(bar / 2 + 0.2, rng)
        place(L["fx"], r, payoff - bar / 2 - 0.2)
        place(L["kick"], kick() * 1.2, payoff)
        for k, d in enumerate((0, 2, 4)):
            place(L["bell"], bell(midi_hz(key + 24 + scale[d]), 1.6) * 0.7, payoff + k * step)
    end = seconds - 0.6
    for d in (0, 4, 7):
        place(L["bell"], bell(midi_hz(key + 12 + d), 1.2) * 0.5, end)

    g = dict(mallet=0.55, bell=0.22, bass=0.6, kick=0.55, snap=0.22, shaker=0.12, fx=0.18, pad=0.18)
    duck = 1 - np.clip(lowpass(np.abs(L["kick"]), 20) * 3, 0, 0.5) * 0.5
    mix = sum(g[k] * L[k] * (duck if k in ("pad", "bass", "mallet") else 1) for k in g)
    pre = lowpass(mix, 2200)
    t = np.arange(n) / SR
    open_amt = np.clip((t - (drop - 0.25)) / 0.25, 0, 1)
    mix = pre * (1 - open_amt) + mix * open_amt
    d = int(0.011 * SR)
    left = mix + 0.12 * np.roll(L["mallet"], d) + 0.08 * L["shaker"]
    right = mix + 0.12 * np.roll(L["mallet"], -d) - 0.04 * L["shaker"]
    st = np.stack([left, right], axis=1)[: int(seconds * SR)]
    st = np.tanh(st * 1.3)
    rms = np.sqrt(np.mean(st**2))
    st *= 10 ** (-16 / 20) / max(rms, 1e-6)
    f_in, f_out = int(0.03 * SR), int(0.5 * SR)
    st[:f_in] *= np.linspace(0, 1, f_in)[:, None]
    st[-f_out:] *= np.linspace(1, 0, f_out)[:, None]
    return st, dict(mode=mode, key=key, bpm=bpm, prog=prog, style="bright")


# ---------------------------------------------------------------- sfx
def whoosh(rng, dur=0.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.uniform(-1, 1, n)
    out = np.zeros(n)
    # sweep a band-pass upward by processing in short blocks
    blk = 512
    for i in range(0, n, blk):
        p = i / n
        lo = 300 + 3000 * p
        seg = bandpass(noise[max(0, i - 2048) : i + blk], lo, lo * 2.2)[-min(blk, n - i) :]
        out[i : i + len(seg)] = seg
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return out * e


def impact():
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    f = 38 + 70 * np.exp(-t * 12)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 4.5)


def thunder(rng, dur=3.6, near=1.0):
    """A close lightning strike made in code (owned, no samples): a sharp bright crack with crackles,
    a low boom, then a rolling rumble that swells and fades. near=1 is a close strike, lower is farther."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    white = rng.uniform(-1, 1, n)
    # crack: bright noise, very fast attack, ~80 ms decay, plus a burst of crackles in the first 0.35 s
    crack = highpass(white, 1800) * np.exp(-t * 28) * near
    pops = np.zeros(n)
    for _ in range(int(40 * near)):
        a = int(rng.uniform(0, 0.35) * SR)
        m = int(rng.uniform(0.002, 0.008) * SR)
        if a + m < n:
            pops[a : a + m] += rng.uniform(-1, 1, m) * np.exp(-np.arange(m) / (m / 3)) * rng.uniform(0.4, 1.0)
    pops = highpass(pops, 900) * np.exp(-t * 6)
    # boom: low sine sweep under the crack
    f = 34 + 55 * np.exp(-t * 9)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2) * (0.8 + 0.2 * near)
    # rumble: brown noise through a low-pass, with slow random swells, rising then rolling away
    brown = np.cumsum(white)
    brown = brown - lowpass(brown, 8)
    brown /= np.max(np.abs(brown)) + 1e-9
    rum = lowpass(brown, 180) + 0.35 * bandpass(white, 120, 420)
    swell = np.ones(n)
    for _ in range(5):
        c = rng.uniform(0.25, dur * 0.7)
        w = rng.uniform(0.25, 0.7)
        swell += rng.uniform(0.3, 0.9) * np.exp(-((t - c) / w) ** 2)
    rum_env = (1 - np.exp(-t * 7)) * np.exp(-t * 0.9) * swell
    rumble = rum / (np.max(np.abs(rum)) + 1e-9) * rum_env
    out = 0.9 * crack + 0.6 * pops + 0.8 * boom + 0.75 * rumble
    fade = np.clip((dur - t) / 0.6, 0, 1)
    return out * fade / (np.max(np.abs(out)) + 1e-9)


LIB_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "sfx")
WHOOSH_ROLES = ("whoosh", "open")
_lib = None


def _library():
    global _lib
    if _lib is None:
        p = os.path.join(LIB_DIR, "library.json")
        _lib = json.load(open(p)) if os.path.exists(p) else {"roles": {}, "aliases": {}}
    return _lib


def lib_role(kind):
    """role name for a hit kind ('drop*0.6' -> 'drop'; aliases like 'explode' -> 'whoosh'), or None"""
    name = kind.split("*")[0]
    lib = _library()
    name = lib.get("aliases", {}).get(name, name)
    return name if name in lib["roles"] else None


def lib_pick(kind, k):
    """(mono signal, peak seconds, gain): variants rotate so repeats never sound identical"""
    role = _library()["roles"][lib_role(kind)]
    v = role["variants"][k % len(role["variants"])]
    w = wave.open(os.path.join(LIB_DIR, v["file"]))
    assert w.getframerate() == SR, f"{v['file']}: resample to {SR} Hz"
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, w.getnchannels()).mean(axis=1) / 32768.0
    gain = role.get("gain", 1.0) * (float(kind.split("*")[1]) if "*" in kind else 1.0)
    return a, v.get("peakMs", 0) / 1000.0, gain


def make_sfx(seconds, hits, seed):
    """hits: floats (a whoosh into the time; the first also gets an impact) or (time, kind) pairs.
    kind 'thunder' = a close lightning strike starting at that time, 'thunder-far' = a softer one."""
    rng = np.random.default_rng(seed + 1000)
    n = int(seconds * SR)
    buf = np.zeros(n)
    k = 0
    used = {}  # library role -> times used, to rotate variants
    for h in hits:
        kind = None
        if isinstance(h, tuple):
            h, kind = h
        if kind and kind.startswith("sample="):
            # a recorded sound (CC0, see public/sfx/CREDITS.md), already trimmed and levelled; 16-bit wav at SR
            # optional gain suffix "sample=x.wav*1.6": louder through a soft saturator, peaks stay under 1
            path = kind.split("=", 1)[1]
            g = 1.0
            if "*" in path:
                path, g = path.rsplit("*", 1)
                g = float(g)
            w = wave.open(path)
            assert w.getframerate() == SR, f"{path}: resample to {SR} Hz"
            a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, w.getnchannels()).mean(axis=1) / 32768.0
            if g > 1:
                a = np.tanh(g * a) / np.tanh(g)
            elif g < 1:
                a = g * a
            place(buf, a, max(0, h))
            continue
        if kind and lib_role(kind):
            # a role from the CC0 library in public/sfx (13 Dec): "whoosh", "click-firm", "drop", "explode"...
            # optional gain suffix: "drop*0.6"
            role = lib_role(kind)
            sig, peak, gain = lib_pick(kind, used.get(role, 0))
            used[role] = used.get(role, 0) + 1
            start = h - peak - 0.15 if role in WHOOSH_ROLES else h
            place(buf, gain * sig, max(0, start))
            continue
        if kind in ("thunder", "thunder-far"):
            near = 1.0 if kind == "thunder" else 0.55
            place(buf, (1.25 if near == 1.0 else 0.7) * thunder(rng, 3.6 if near == 1.0 else 3.0, near), max(0, h))
            continue
        w = whoosh(rng, 0.55)
        place(buf, 0.9 * w, max(0, h - 0.5))
        if k == 0:
            place(buf, 1.0 * impact(), h)
        k += 1
    buf = np.tanh(buf * 1.2) * 0.6
    return np.stack([buf, buf], axis=1)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seconds", type=float, default=10)
    ap.add_argument("--drop", type=float, default=4.0)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--sfx", action="store_true")
    ap.add_argument("--hits", type=str, default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--style", default="soft", choices=["soft", "punchy", "bright"])
    ap.add_argument("--payoff", type=float, default=None, help="bright style: stop + riser into this time")
    a = ap.parse_args()
    if a.sfx:
        hits = []
        for x in a.hits.split(","):
            if not x:
                continue
            if ":" in x:  # "time:kind", e.g. 0.000:thunder
                tm, kind = x.split(":", 1)
                hits.append((float(tm), kind))
            else:
                hits.append(float(x))
        write_wav(a.out, make_sfx(a.seconds, hits, a.seed))
        print("sfx", a.out, hits)
    else:
        if a.style == "bright":
            st, meta = compose_bright(a.seconds, a.drop, a.seed, a.payoff)
        else:
            st, meta = compose(a.seconds, a.drop, a.seed, a.style)
        write_wav(a.out, st)
        print("music", a.out, meta)
