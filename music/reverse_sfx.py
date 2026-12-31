"""Sound design for the reverse-thrust clip (31 Dec 2026): every sound is tied to the picture (same spoken words as src/reverse/ReverseThrust.tsx).
Jet roar, fan whine and rushing air are synthesised; clunks, wind and rubber from public/sfx/train and public/sfx/abs (all CC0, see CREDITS.md there).
usage: python music/reverse_sfx.py timeline.json out.wav [--music music.wav]"""
import json, os, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, sosfilt

SR = 44100
D = "public/sfx/train/"
tl = json.load(open(sys.argv[1])); END = tl["seconds"]; N = int(np.ceil(END * SR))
L = {l["id"]: l for l in tl["lines"]}
clean = lambda s: "".join(c for c in s.lower() if c.isalpha() or c == "'")
word = lambda i, w, n=0: [x["start"] for x in L[i]["words"] if clean(x["text"]).startswith(w)][n]
st = lambda i: L[i]["start"] - 0.05
KEYS = ["hook", "out", "pop", "fall", "lock", "touch", "pilot", "fast", "hot", "strong", "wrong", "fan", "doors", "turn", "gap", "hold", "both", "cup", "seat"]
LEVELS = dict(hook=1.15, out=1.0, pop=0.72, fall=0.85, lock=1.05, touch=0.95, pilot=1.2, fast=0.85, hot=1.25, strong=1.0, wrong=0.85, fan=1.0, doors=1.05, turn=0.85, gap=0.85, hold=0.8, both=1.0, cup=1.25, seat=1.2)
W = lambda i, w, n=0: word(i, w, n) - 0.05
# ---- the shots, as in ReverseThrust.tsx
b = dict(hook=0, out=W("hook", "your"), pop=st("disaster"), fall=W("disaster", "that"), lock=st("constraint"), touch=st("problem1"), pilot=W("problem1", "and"), fast=st("problem2"), hot=st("problem3"), strong=st("problem4"), wrong=W("problem4", "they"),
         fan=st("problem5"), doors=st("fix1"), turn=st("fix2"), gap=W("fix2", "towards"), hold=st("fix3"), both=st("read"), cup=st("payoff"), seat=W("payoff", "look"))
POP, CLICK, TD, REV, REVG = b["pop"] + 0.42, word("constraint", "keep") - 0.02, b["touch"] + 0.42, b["pilot"] + 0.55, word("problem1", "opened")
DROP, SHUT, PASS = word("fix1", "drop") - 0.15, word("fix1", "out") - 0.2, b["fast"] + 0.79
rng = np.random.default_rng(28)
out = np.zeros((N, 2))
def load(n):
    p = D + n + ".wav"; p = p if os.path.exists(p) else f"public/sfx/abs/{n}.wav" if os.path.exists(f"public/sfx/abs/{n}.wav") else f"public/sfx/{n}.wav"; sr, x = wavfile.read(p); x = x.astype(float) / 32768; x = x.mean(1) if x.ndim > 1 else x; return x if sr == SR else np.interp(np.arange(0, len(x), sr / SR), np.arange(len(x)), x)
C = {}
def S(n):
    if n not in C: C[n] = load(n)
    return C[n]
def bp(x, lo, hi, o=2):
    s = butter(o, [lo / (SR / 2), min(hi, SR * 0.49) / (SR / 2)], "band", output="sos"); return sosfilt(s, x, axis=0)
lp = lambda x, f, o=2: sosfilt(butter(o, f / (SR / 2), output="sos"), x, axis=0)
hp = lambda x, f, o=2: sosfilt(butter(o, f / (SR / 2), "high", output="sos"), x, axis=0)
def pitch(x, r):
    i = np.arange(0, len(x) - 1, r); return np.interp(i, np.arange(len(x)), x)
def norm(x, rms=None):
    return x / (np.abs(x).max() + 1e-9) if rms is None else x * rms / (np.sqrt((x ** 2).mean()) + 1e-9)
def fade(x, a=0.005, z=0.02):
    x = x.copy(); n = min(len(x) // 2, int(a * SR)); m = min(len(x) // 2, int(z * SR)); x[:n] *= np.linspace(0, 1, n); x[len(x) - m:] *= np.linspace(1, 0, m); return x
def put(x, t, g=1.0, pan=0.0, wrap=False):
    i = int(round(t * SR)); y = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * g * 1.2
    a, z = max(0, i), min(N, i + len(x))
    if a < z: out[a:z] += y[a - i:z - i]
    if wrap and i < 0: out[N + i:] += y[:-i][:N]                 # what happens before frame 1 plays at the end: the loop
def env(t0, t1, pts):
    """a gain curve over t0..t1 from (time, gain) points"""
    t = np.arange(int((t1 - t0) * SR)) / SR + t0; return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def loopnoise(x, n, cross=0.35):
    """stretch a recording over n samples with cross-faded repeats"""
    c = int(cross * SR); y = np.zeros(n + len(x)); w = np.ones(len(x)); w[:c] = np.sin(np.linspace(0, np.pi / 2, c)); w[-c:] = np.cos(np.linspace(0, np.pi / 2, c)); i = 0
    while i < n: y[i:i + len(x)] += x * w; i += len(x) - c
    return y[c:n + c] if n + c <= len(y) else y[:n]
def bed(x, t0, t1, pts, g, pan=0.0, r=1.0, start=0.0):
    x = pitch(x, r) if r != 1 else x; x = norm(x, 0.1); n = int((t1 - t0) * SR); y = loopnoise(np.roll(x, -int(start * SR)), n); put(y * env(t0, t1, pts)[:n], t0, g, pan)
def noise(n): return rng.standard_normal(n)
def hit(name, t, g, r=1.0, pan=0.0, tail=None):
    x = norm(S(name)); x = pitch(x, r) if r != 1 else x; put(fade(x, 0.0005, 0.03), t, g, pan)
def thump(t, g, f0=70, f1=34, dur=0.55, pan=0):
    k = np.arange(int(dur * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-k * 14); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k * 6.5); put(fade(np.tanh(1.8 * x), 0.002, 0.05), t, g, pan)
def whoosh(t, g=0.35, dur=0.42, lo=350, hi=4200, pan0=-0.6, pan1=0.6):
    n = int(dur * SR); u = np.linspace(0, 1, n); x = noise(n); a, c = lp(x, 900), bp(x, lo, hi); m = np.sin(np.pi * u ** 0.8); y = (a * (1 - m) * 0.5 + c * m) * np.sin(np.pi * u) ** 2
    y = norm(y); i = int((t - dur * 0.62) * SR)
    for q, p in ((0, pan0), (1, pan1)): put(y * (1 - u if q == 0 else u), i / SR, g, p)


E = lambda t0, t1, a=0.04, z=0.05: [(t0, 0), (t0 + a, 1), (t1 - z, 1), (t1, 0)]
def put2(x, t, g, pan=0.0):      # also plays what falls before frame 1 at the end of the clip (the loop)
    put(x, t, g, pan)
    if t < 0: put(x, END + t, g, pan)
def shape(t0, t1, pts): n = int((t1 - t0) * SR); return n, env(t0, t1, pts)[:n] if len(env(t0, t1, pts)) >= n else np.pad(env(t0, t1, pts), (0, n))
def gas(t0, pts, g, lo=2600, hi=10500, pan=0.0, body=0.35):
    """high-pressure air leaving a small hole: bright hiss, a throaty body, a slight flutter"""
    t1 = pts[-1][0]; n, e = shape(t0, t1, pts); k = np.arange(n) / SR; x = norm(bp(noise(n), lo, hi), 0.1) + body * norm(bp(noise(n), 700, 2200), 0.1); fl = 1 + 0.10 * lp(noise(n), 18) / 0.02 * 0.02; put2(fade(x * e * fl, 0.004, 0.04), t0, g, pan)
def rumble(t0, t1, pts, g, f=180, pan=0.0): n, e = shape(t0, t1, pts); put2(fade(norm(lp(noise(n), f, 3), 0.1) * e, 0.01, 0.04), t0, g, pan)
def creak(t, dur, g, r=0.62, pan=0.0):
    x = norm(lp(S("squeal")[int(3.1 * SR):int(4.8 * SR)], 2400)); x = pitch(x, r)[: int(dur * SR)]; put2(fade(x, dur * 0.35, dur * 0.4), t, g * 0.5, pan)
def outside(t0, t1, g=0.05): bed(lp(S("wind"), 1200), t0, t1, E(t0, t1, 0.1, 0.08), g)

def road(t0, t1, pts, g, pan=0.0, r=1.0): bed(bp(S("wet-road"), 90, 5200), t0, t1, pts, g, pan, r)   # tyres on a wet street
sq = norm(S("squeal-steady"))
def skid(t0, t1, gain, g, pan=0.0, f=1.0):
    """rubber dragged over a wet road: a scrubbing hiss with a howl in it; `gain` = a function of clip time"""
    n = int((t1 - t0) * SR); t = np.arange(n) / SR + t0; e = np.interp(t, *(lambda q: (q, gain(q)))(np.arange(t0, t1 + 0.004, 0.002))); w = np.interp(np.arange(n) / SR, np.arange(0, n / SR + 0.2, 0.1), 1 + 0.04 * rng.standard_normal(len(np.arange(0, n / SR + 0.2, 0.1))))
    ph = 2 * np.pi * np.cumsum(690 * f * w * (0.90 + 0.10 * e)) / SR; howl = np.tanh(1.5 * (np.sin(ph) + 0.55 * np.sin(2.01 * ph) + 0.3 * np.sin(3.02 * ph))) * (0.7 + 0.3 * lp(noise(n), 60) / 0.04 * 0.5)
    x = norm(bp(noise(n), 500, 3400), 0.1) + 0.55 * norm(bp(noise(n), 2500, 8000), 0.1) + 0.62 * norm(bp(howl, 450, 3600), 0.1); put(fade(x * e, 0.004, 0.03), t0, g, pan)
def splash(t, g, pan=0.0, k=1): x = norm(S(f"splash-{k}")[: int(0.6 * SR)]); put(fade(x, 0.001, 0.2), t - np.argmax(np.abs(x)) / SR, g, pan)
def sofa(t, g, pan=0.0):         # wood frame, springs and stuffing landing on tarmac
    hit("wood-heavy-1", t, 0.75 * g, 0.62, pan); hit("soft-heavy-2", t + 0.004, 0.95 * g, 0.55, pan); hit("wood-light-3", t + 0.03, 0.3 * g, 0.8, pan); thump(t, 0.75 * g, 88, 42, 0.32, pan); splash(t + 0.03, 0.30 * g, pan, 2)
    k = np.arange(int(0.5 * SR)) / SR; put(fade(sum(np.sin(2 * np.pi * f * k + f) * np.exp(-k * 9) for f in (211, 287, 402, 533)) * 0.25 * (1 + 0.5 * np.sin(2 * np.pi * 13 * k)), 0.004, 0.1), t + 0.01, 0.16 * g, pan)
def click(t, g, pan=0.0, r=1.0): hit("click-firm-1", t - 0.0, g, r, pan); hit("metal-light-1", t, 0.35 * g, 1.9 * r, pan); hit("tick-1", t, 0.4 * g, 1.2, pan)
def onset(n): x = np.abs(S(n)); return int(np.argmax(x > 0.35 * x.max())) / SR
def motor(t0, t1, pts, g, f0, f1, pan=0.0, h=7):
    """an electric pump: buzz of the brushes and gear whine"""
    n, e = shape(t0, t1, pts); k = np.arange(n) / SR; ph = np.cumsum(f0 + (f1 - f0) * np.linspace(0, 1, n)) / SR; x = sum(np.sin(2 * np.pi * ph * j + j * j) / j ** 0.8 for j in range(1, h + 1)); put(fade(norm(bp(x + 0.8 * noise(n) * (0.5 + 0.5 * np.sin(2 * np.pi * ph)), 90, 3800), 0.1) * e, 0.01, 0.04), t0, g, pan)
def fluid(t0, t1, pts, g, pan=0.0, r=0.6): bed(bp(S("pour")[int(1.0 * SR):], 250, 5200), t0, t1, pts, g, pan, r)
def rattle(t0, t1, hz, gain, g, name="metal-light", r=(0.7, 1.1), pan=0.0):
    t = t0
    while t < t1: hit(f"{name}-{rng.integers(5)}", t, g * gain(t) * (0.6 + 0.6 * rng.random()), r[0] + (r[1] - r[0]) * rng.random(), pan + 0.3 * (rng.random() - 0.5)); t += (0.75 + 0.5 * rng.random()) / hz

def ss(x, a, z): u = np.clip((x - a) / (z - a), 0, 1); return u * u * (3 - 2 * u)
def when(t0, t1, v): return t0 + (t1 - t0) * float(np.interp(v, ss(np.linspace(0, 1, 400), 0, 1), np.linspace(0, 1, 400)))
def tinkle(t0, t1, n, g, rev=False, pan=0.0):
    """safety glass: hundreds of tiny bright pieces, thick at first and thinning out"""
    m = int((t1 - t0) * SR); x = np.zeros(m + 3000); k = np.arange(2600) / SR
    for _ in range(n): f = 2300 + 5200 * rng.random(); i = int(m * rng.random() ** 2.6); x[i:i + 2600] += (0.12 + rng.random() ** 3) * np.exp(-k * (90 + 160 * rng.random())) * (np.sin(2 * np.pi * f * k) + 0.5 * np.sin(2 * np.pi * f * 1.51 * k + 1))
    x = x[:m]; x = fade(norm(x)); put(x[::-1] if rev else x, t0, g, pan)
def crack(g): n = int(0.16 * SR); k = np.arange(n) / SR; return g * norm(bp(noise(n), 900, 9000)) * np.exp(-k * 38)
def street(t0, t1, g=0.3, r=0.8): bed(lp(bp(S("wet-road"), 90, 3000), 900), t0, t1, E(t0, t1, 0.05, 0.05), g, 0, r)   # a town in the daytime, far off
def birds(t0, t1, g=0.05):
    t = t0 + 0.12
    while t < t1 - 0.25:
        f0, m = 3100 + 1300 * rng.random(), rng.integers(2, 5)
        for q in range(m): n = int(0.055 * SR); u = np.linspace(0, 1, n); put(np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.16 * np.sin(np.pi * u + q))) / SR) * np.sin(np.pi * u) ** 1.5, t + q * 0.085, g * (0.5 + 0.5 * rng.random()), 0.5 * np.sign(rng.random() - 0.5))
        t += 0.55 + 0.9 * rng.random()
def car(t0, t1, pts, g, r0=0.9, r1=1.2, pan=0.0):
    """a petrol car coming nearer: engine note plus tyres"""
    n, e = shape(t0, t1, pts); x = norm(S("engine"), 0.1); x = np.tile(x, int(np.ceil(n * 1.6 / len(x))) + 1); ph = np.cumsum(np.linspace(r0, r1, n)); y = np.interp(ph, np.arange(len(x)), x); put2(fade((norm(bp(y, 60, 2600), 0.1) + 0.8 * norm(bp(noise(n), 220, 2400), 0.1)) * e, 0.01, 0.02), t0, g, pan)
def slowmo(t, z, g=1.0):
    """the push, slowed down: a deep blow and the air going out of the picture"""
    thump(t, 0.95 * g, 62, 27, 1.0); hit("soft-heavy-1", t, 0.5 * g, 0.42); rumble(t, z, [(t, 0), (t + 0.10, 1), (z - 0.1, 0.35), (z, 0)], 0.75 * g, 95)
def leather(t, d, g, r=0.45): creak(t, d, g, r)
def thud(t, g): hit("soft-heavy-0", t, 1.0 * g, 0.82); hit("punch-heavy-2", t, 0.35 * g, 0.6); thump(t, 0.75 * g, 105, 50, 0.22)      # a head landing in a firm cushion
def snap(t, g): click(t, g); hit("metal-medium-2", t + 0.004, 0.30 * g, 1.5); thump(t, 0.35 * g, 170, 90, 0.07)

def curve(t0, t1, pts): return shape(t0, t1, pts)
def jet(t0, t1, pts, g, bright=0.5, body=1.0, pan=0.0, muffle=None):
    """a jet at work: a deep roar that flutters, a harder middle and tearing air on top"""
    n, e = curve(t0, t1, pts); fl = 1 + 0.22 * lp(noise(n), 9) / (np.std(lp(noise(n), 9)) + 1e-9) * 0.5
    x = body * norm(lp(noise(n), 170, 3), 0.1) + 0.85 * norm(bp(noise(n), 170, 800), 0.1) + bright * norm(bp(noise(n), 800, 4200), 0.1) + 0.35 * bright * norm(bp(noise(n), 4200, 10000), 0.1)
    if muffle: x = norm(lp(x, muffle, 3), 0.12)
    put2(fade(x * e * fl, 0.006, 0.02), t0, g, pan)
def whine(t0, t1, f, pts, g, pan=0.0):
    """the fan: a buzz whose pitch follows f = [(time, Hz)]"""
    n, e = curve(t0, t1, pts); t = np.arange(n) / SR + t0; fr = np.interp(t, [q[0] for q in f], [q[1] for q in f]) * (1 + 0.004 * lp(noise(n), 5) / 0.02 * 0.3); ph = 2 * np.pi * np.cumsum(fr) / SR
    x = np.sin(ph) + 0.45 * np.sin(2.003 * ph + 1) + 0.30 * np.sin(0.5 * ph) + 0.22 * np.sin(3.01 * ph) + 0.35 * np.sin(0.25 * ph); put2(fade(norm(x, 0.1) * e, 0.01, 0.02), t0, g, pan)
def rush(t0, t1, pts, g, lo=500, hi=5200, pan=0.0):
    """moving air, no engine in it"""
    n, e = curve(t0, t1, pts); x = norm(bp(noise(n), lo, hi), 0.1) + 0.5 * norm(bp(noise(n), 200, lo), 0.1); put2(fade(x * e * (1 + 0.15 * lp(noise(n), 7) / 0.02 * 0.3), 0.01, 0.03), t0, g, pan)
def slide(t0, t1, g, pan=0.0):
    """the cover running back on its rails, then a heavy stop"""
    motor(t0, t1, [(t0, 0), (t0 + 0.04, 1), (t1 - 0.02, 0.9), (t1, 0)], 0.50 * g, 95, 150, pan, 9); n, e = curve(t0, t1, [(t0, 0.3), (t1 - 0.05, 1), (t1, 0.4)]); put2(fade(norm(bp(noise(n), 1200, 4600), 0.1) * e * (1 + 0.4 * np.sin(2 * np.pi * 41 * np.arange(n) / SR)), 0.005, 0.01), t0, 0.35 * g, pan)
def stop(t, g, pan=0.0): hit("metal-heavy-1", t, 0.85 * g, 0.66, pan); hit("plate-heavy-1", t, 0.55 * g, 0.7, pan); thump(t, 0.95 * g, 85, 36, 0.40, pan)

# ---------- 1. from the seat: it slides open and the roar comes in; then outside ----------
t, z = 0.0, b["out"]; jet(t, z, [(0, 0.55), (0.32, 1.0), (z, 1.15)], 0.80, 0.25, 1.2, 0, 1100); slide(-0.22, 0.33, 0.85, -0.2); stop(0.33, 0.95, -0.2); rattle(0.3, z, 17, lambda q: 0.7, 0.16, "wood-light", (0.9, 1.4))
t, z = b["out"], b["pop"]; jet(t, z, [(t, 1.25), (t + 0.3, 1.0), (z, 0.95)], 1.05, 0.75, 1.1); whine(t, z, [(t, 1250), (z, 1450)], E(t, z), 0.10); rush(t, z, E(t, z), 0.35, 900, 7000, 0.3)
# ---------- 2. up there: it springs open, and the plane drops ----------
t, z = b["pop"], b["fall"]; whoosh(t + 0.02, 0.5); jet(t, z, [(t, 0.5), (POP, 0.5), (POP + 0.05, 1.3), (z, 1.1)], 0.75, 0.45); bed(S("wind"), t, z, E(t, z), 0.35); put(fade(norm(S("burst"))[: int(0.6 * SR)], 0.001, 0.2), POP - 0.01, 0.85); stop(POP, 1.0); hit("groan", POP + 0.10, 0.45, 1.1)
t, z = b["fall"], b["lock"]; n, e = shape(t, z, [(t, 0.55), (z - 0.06, 1.35), (z, 0)]); x = S("wind"); x = np.tile(x, int(np.ceil(2.2 * n / len(x))) + 1); y = np.interp(np.cumsum(np.linspace(0.9, 1.9, n)), np.arange(len(x)), x); put(fade(norm(y, 0.12) * e, 0.01, 0.02), t, 1.25)
jet(t, z, [(t, 0.9), (z - 0.05, 0.75), (z, 0)], 0.75, 0.5); whine(t, z, [(t, 1500), (z, 620)], [(t, 0.6), (z - 0.05, 1), (z, 0)], 0.30); hit("groan", t + 0.15, 0.55, 0.8); thump(t + 0.03, 0.8, 70, 28, 0.9)
# ---------- 3. the hooks ----------
t, z = b["lock"], b["touch"]; bed(lp(S("wind"), 1400), t, z, E(t, z), 0.22); jet(t, z, E(t, z), 0.22, 0.2, 1, 0, 900); slide(t + 0.05, CLICK - 0.22, 0.75); stop(CLICK - 0.21, 0.55); snap(CLICK, 1.15); hit("metal-heavy-2", CLICK, 0.7, 1.1); hit("metal-medium-1", CLICK + 0.05, 0.35, 0.9, 0.3); hit("metal-medium-3", CLICK + 0.09, 0.28, 1.0, -0.3)
# ---------- 4. touchdown; the cockpit ----------
t, z = b["touch"], b["pilot"]; jet(t, z, [(t, 0.55), (TD, 0.7), (z, 0.75)], 0.55, 0.45); whine(t, z, [(t, 900), (z, 820)], E(t, z), 0.10); skid(TD, TD + 0.42, lambda q: 1.0 - 0.95 * ss(q, TD + 0.03, TD + 0.42), 0.95, 0.1, 1.25); thump(TD, 1.0, 80, 34, 0.45); hit("soft-heavy-2", TD, 0.8, 0.6); rumble(TD, z, [(TD, 0), (TD + 0.1, 1), (z, 0.8)], 0.7, 150)
t, z = b["pilot"], b["fast"]; rumble(t, z, E(t, z), 0.75, 130); jet(t, z, [(t, 0.35), (REVG, 0.4), (REVG + 0.5, 1.1), (z, 1.2)], 0.55, 0.15, 1.2, 0, 650); rattle(t + 0.1, z, 9, lambda q: 0.6, 0.10, "metal-light", (0.8, 1.2)); click(REV - 0.12, 0.8, 0.2, 0.85); click(REV, 0.95, 0.2, 0.7); hit("toggle-on", REVG, 0.45, 1.0, 0.1)
# ---------- 5. it races past; the brakes ----------
t, z = b["fast"], b["hot"]; birds(t, t + 0.4, 0.06); jet(t, z, [(t, 0.10), (PASS - 0.35, 0.55), (PASS + 0.08, 1.75), (PASS + 0.6, 0.9), (z, 0.30)], 1.0, 0.8); whine(t, z, [(t, 1750), (PASS - 0.2, 1700), (PASS + 0.25, 1050), (z, 980)], [(t, 0.2), (PASS, 1.2), (z, 0.15)], 0.16); rumble(t, z, [(t, 0.1), (PASS, 1.3), (z, 0.2)], 0.8, 110); bed(S("wind"), PASS, z, [(PASS, 0), (PASS + 0.25, 1), (z, 0.2)], 0.45)
t, z = b["hot"], b["strong"]; road(t, z, E(t, z), 0.35, 0, 0.9); rumble(t, z, E(t, z), 0.55, 140); jet(t, z, E(t, z), 0.25, 0.2, 1, 0, 1200); creak(t + 0.2, 1.3, 0.42, 0.8); creak(t + 1.6, 1.3, 0.34, 0.7); gas(t + 0.8, [(t + 0.8, 0), (z - 0.3, 0.9), (z, 0.6)], 0.20, 3200, 9500, 0.2, 0.2)
# ---------- 6. two strong engines, pushing the wrong way; the fan ----------
t, z = b["strong"], b["wrong"]; whine(t, z, [(t, 420), (z, 1650)], [(t, 0.4), (z, 1.2)], 0.30); jet(t, z, [(t, 0.35), (z, 1.0)], 0.85, 0.5)
t, z = b["wrong"], b["fan"]; jet(t, z, [(t, 1.2), (z, 1.1)], 1.0, 0.65, 1.2); rush(t, z, [(t, 0.6), (t + 0.3, 1.1), (z, 0.9)], 0.45, 700, 6000, -0.2); bed(S("gravel-1"), t, z, E(t, z), 0.12)
t, z = b["fan"], b["doors"]; whine(t, z, [(t, 700), (z, 980)], E(t, z), 0.34); jet(t, z, [(t, 0.5), (z, 0.95)], 0.60, 0.4); n, e = shape(t, z, E(t, z)); put(fade(norm(bp(noise(n), 300, 1700), 0.1) * e * (0.55 + 0.45 * np.sin(2 * np.pi * 27 * np.arange(n) / SR)), 0.01, 0.02), t, 0.50)
# ---------- 7. the doors drop, one long rattle and a heavy shut ----------
t, z = b["doors"], b["turn"]; rush(t, z, [(t, 0.9), (DROP, 0.9), (SHUT, 0.25), (z, 0.2)], 0.45, 500, 4200); jet(t, z, [(t, 0.6), (SHUT, 0.45), (z, 0.45)], 0.45, 0.3); slide(DROP - 0.45, SHUT, 0.8)
for i in range(12): q = DROP + 0.18 + (SHUT - DROP - 0.22) * i / 11; hit(f"metal-medium-{i % 5}", q, 0.36 + 0.02 * i, 0.85 + 0.05 * (i % 3), 0.5 * np.sin(i * 2.1)); hit("click-firm-2", q, 0.30, 0.8, 0.5 * np.sin(i * 2.1))
stop(SHUT, 1.0)
# ---------- 8. the air turns round and comes out forwards ----------
t, z = b["turn"], b["gap"]; rush(t, z, [(t, 0.5), (t + 0.55, 0.8), (t + 1.35, 1.35), (z, 1.0)], 0.75, 450, 5200); jet(t, z, [(t, 0.4), (z, 0.9)], 0.55, 0.4); whoosh(t + 0.85, 0.8, 0.9, 260, 3600, 0.4, -0.6)
t, z = b["gap"], b["hold"]; jet(t, z, [(t, 1.35), (z, 1.05)], 1.0, 0.8, 1.1); rush(t, z, [(t, 1.2), (z, 0.9)], 0.55, 700, 7000, -0.3); whoosh(t + 0.1, 0.8, 0.6, 300, 4200, 0.5, -0.7)
t, z = b["hold"], b["both"]; jet(t, z, [(t, 1.1), (z - 0.2, 0.75), (z, 0.7)], 0.95, 0.6, 1.2); whine(t, z, [(t, 1350), (z, 900)], E(t, z), 0.13); rumble(t, z, [(t, 1), (z, 0.7)], 0.7, 110); creak(t + 0.5, 1.2, 0.16, 0.6)
t, z = b["both"], b["cup"]; jet(t, z, [(t, 0.9), (z, 0.9)], 0.75, 0.6, 1.0, -0.55); jet(t, z, [(t, 0.7), (z, 0.9)], 0.65, 0.4, 1.3, 0.55); whine(t, z, [(t, 1150), (z, 1080)], E(t, z), 0.08, -0.5); whine(t, z, [(t, 760), (z, 720)], E(t, z), 0.08, 0.5)
# ---------- 9. in the cabin; and round again ----------
t, z = b["cup"], b["seat"]; ro = W("payoff", "roar") if any(clean(x["text"]).startswith("roar") for x in L["payoff"]["words"]) else t + 1.6; jet(t, z, [(t, 0.75), (ro - 0.2, 0.9), (ro + 0.1, 1.5), (z, 0.8)], 0.95, 0.25, 1.3, 0, 1000); rattle(t, z, 21, lambda q: 0.8, 0.22, "click-soft" if False else "wood-light", (1.5, 2.1), 0.2); rattle(t, z, 8, lambda q: 0.6, 0.10, "metal-light", (1.0, 1.5), -0.3)
for q in np.arange(t + 0.05, z, 0.083): hit("tick-1", q, 0.20 + 0.12 * rng.random(), 1.5 + 0.4 * rng.random(), 0.2)
t, z = b["seat"], END; jet(t, z, [(t, 0.6), (t + 0.4, 0.40), (z - 0.2, 0.42), (z, 0.55)], 0.80, 0.2, 1.2, 0, 850); rumble(t, z, E(t, z, 0.03, 0.01), 0.45, 120)

# ---------- mix: make room for the voice ----------
v_ = np.zeros(N)
for l in tl["lines"]:
    for w, nx in zip(l["words"], l["words"][1:] + [None]):
        a, z = int((w["start"] - 0.05) * SR), int(((nx["start"] if nx else l["end"]) + 0.05) * SR); v_[max(0, a):min(N, z)] = 1
v_ = np.clip(sosfiltfilt(butter(1, 7 / (SR / 2), output="sos"), v_), 0, 1)[:, None]
mid = sosfiltfilt(butter(2, [450 / (SR / 2), 5200 / (SR / 2)], "band", output="sos"), out, axis=0)
T = np.arange(N) / SR; win = lambda a, z, r=0.02: np.clip((T - a) / r, 0, 1) * np.clip((z - T) / 0.06, 0, 1)
duck = 0.84 - 0.34 * np.max([win(0.31, 0.60), win(POP - 0.01, POP + 0.25), win(CLICK - 0.01, CLICK + 0.14), win(TD - 0.01, TD + 0.2), win(SHUT - 0.01, SHUT + 0.2)], 0)
out = (out - mid * v_ * duck[:, None]) * (1 - v_ * 0.16)
LV = dict(zip(KEYS, [1.0] * len(KEYS))); LV.update(LEVELS)
pts, val = [], []
for k_, nx in zip(KEYS, KEYS[1:] + [None]): z = b[nx] if nx else END; pts += [b[k_] + 0.02, z - 0.02]; val += [LV[k_]] * 2
out = np.tanh(out * np.interp(T, pts, val)[:, None] * 1.25 / 0.82) * 0.82
wavfile.write(sys.argv[2], SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
if "--music" in sys.argv:        # the music steps back for the roar and the fall
    p = sys.argv[sys.argv.index("--music") + 1]; sr, m = wavfile.read(p); t = np.arange(len(m)) / sr
    e = np.interp(t, [0, b["out"], b["pop"], POP, b["fall"], b["lock"] - 0.1, b["lock"], b["touch"], b["fast"], b["hot"], b["strong"], b["doors"], SHUT, b["turn"], b["gap"], b["hold"], b["cup"], END], [0.35, 0.3, 0.5, 0.25, 0.25, 0.3, 0.8, 0.8, 0.5, 0.8, 0.6, 0.8, 0.6, 0.8, 0.5, 0.6, 0.7, 0.35]); wavfile.write(p, sr, (m * (e[:, None] if m.ndim == 2 else e)).astype(m.dtype))
if __name__ == "__main__":
    for k_, nx in zip(KEYS, KEYS[1:] + [None]):
        a, z = int(b[k_] * SR), int((b[nx] if nx else END) * SR); s = out[a:z]; print(f"{k_:8s} {b[k_]:6.2f}  rms {20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-6):6.1f}  peak {np.abs(s).max():.2f}")
