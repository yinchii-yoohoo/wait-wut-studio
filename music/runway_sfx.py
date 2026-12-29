"""Sound design for the runway-lines clip (29 Dec 2026): every sound is tied to the picture (the times come from the same spoken words
as src/runway/RunwayGrooves.tsx). Sources: public/sfx/abs/CREDITS.md, public/sfx/train/CREDITS.md (all CC0) + synthesis.
usage: python music/runway_sfx.py timeline.json out.wav [--music music.wav]"""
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
KEYS = ["hook", "chase", "cockpit", "wheels", "still", "sock", "lift", "ride", "seat", "carpov", "cartop", "tower", "wall", "drop", "saw", "lines", "jets", "stop", "gauge", "track", "bite", "bare", "slip"]
LEVELS = dict(hook=0.92, sock=1.05, seat=1.05, carpov=1.1, tower=1.1, drop=1.4, saw=1.5, lines=1.5, stop=1.4, gauge=1.75, bare=1.05, slip=1.25)                       # louder or softer per shot, measured on the mix
# ---- the shots, as in RunwayGrooves.tsx
b = dict(hook=0, chase=word("hook", "it") - 0.05, cockpit=st("disaster"), wheels=st("constraint"), still=word("constraint", "they") + 0.35, sock=st("problem1"), lift=word("problem1", "water") + 0.2, ride=st("problem2"), seat=word("problem2", "the") - 0.05,
         carpov=st("problem3"), cartop=word("problem3", "and") - 0.25, tower=st("constraint2"), wall=word("constraint2", "the") - 0.05, drop=st("fix1"), saw=word("fix1", "thin") - 0.1, lines=word("fix1", "thousands") - 0.35, jets=st("fix2"), stop=word("fix2", "and") - 0.05,
         gauge=st("read"), track=word("read", "in") - 0.1, bite=word("read", "about") - 0.35, bare=st("payoff"), slip=word("payoff", "in") - 0.1)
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

frac = lambda x: x - np.floor(x)
def ss(x, a, z): u = np.clip((x - a) / (z - a), 0, 1); return u * u * (3 - 2 * u)
def road(t0, t1, pts, g, pan=0.0, r=1.0): bed(bp(S("wet-road"), 90, 5200), t0, t1, pts, g, pan, r)   # tyres on a wet street
sq = norm(S("squeal-steady"))
def skid(t0, t1, gain, g, pan=0.0, f=1.0):
    """rubber dragged over a wet road: a scrubbing hiss with a howl in it; `gain` = a function of clip time"""
    n = int((t1 - t0) * SR); t = np.arange(n) / SR + t0; e = np.interp(t, *(lambda q: (q, gain(q)))(np.arange(t0, t1 + 0.004, 0.002))); w = np.interp(np.arange(n) / SR, np.arange(0, n / SR + 0.2, 0.1), 1 + 0.04 * rng.standard_normal(len(np.arange(0, n / SR + 0.2, 0.1))))
    ph = 2 * np.pi * np.cumsum(690 * f * w * (0.90 + 0.10 * e)) / SR; howl = np.tanh(1.5 * (np.sin(ph) + 0.55 * np.sin(2.01 * ph) + 0.3 * np.sin(3.02 * ph))) * (0.7 + 0.3 * lp(noise(n), 60) / 0.04 * 0.5)
    x = norm(bp(noise(n), 500, 3400), 0.1) + 0.55 * norm(bp(noise(n), 2500, 8000), 0.1) + 0.62 * norm(bp(howl, 450, 3600), 0.1); put(fade(x * e, 0.004, 0.03), t0, g, pan)
def splash(t, g, pan=0.0, k=1): x = norm(S(f"splash-{k}")[: int(0.6 * SR)]); put(fade(x, 0.001, 0.2), t - np.argmax(np.abs(x)) / SR, g, pan)
def click(t, g, pan=0.0, r=1.0): hit("click-firm-1", t - 0.0, g, r, pan); hit("metal-light-1", t, 0.35 * g, 1.9 * r, pan); hit("tick-1", t, 0.4 * g, 1.2, pan)
def onset(n): x = np.abs(S(n)); return int(np.argmax(x > 0.35 * x.max())) / SR
def motor(t0, t1, pts, g, f0, f1, pan=0.0, h=7):
    """an electric pump: buzz of the brushes and gear whine"""
    n, e = shape(t0, t1, pts); k = np.arange(n) / SR; ph = np.cumsum(f0 + (f1 - f0) * np.linspace(0, 1, n)) / SR; x = sum(np.sin(2 * np.pi * ph * j + j * j) / j ** 0.8 for j in range(1, h + 1)); put(fade(norm(bp(x + 0.8 * noise(n) * (0.5 + 0.5 * np.sin(2 * np.pi * ph)), 90, 3800), 0.1) * e, 0.01, 0.04), t0, g, pan)
def fluid(t0, t1, pts, g, pan=0.0, r=0.6): bed(bp(S("pour")[int(1.0 * SR):], 250, 5200), t0, t1, pts, g, pan, r)
def rattle(t0, t1, hz, gain, g, name="metal-light", r=(0.7, 1.1), pan=0.0):
    t = t0
    while t < t1: hit(f"{name}-{rng.integers(5)}", t, g * gain(t) * (0.6 + 0.6 * rng.random()), r[0] + (r[1] - r[0]) * rng.random(), pan + 0.3 * (rng.random() - 0.5)); t += (0.75 + 0.5 * rng.random()) / hz
def engine(t0, t1, pts, g, f0=430, f1=430, pan=0.0):
    """a jet at take-off power: broad roar with the buzz of the fan in it"""
    n, e = shape(t0, t1, pts); u = np.linspace(0, 1, n); ph = np.cumsum(f0 + (f1 - f0) * u) / SR; x = norm(bp(noise(n), 90, 900), 0.1) + 0.5 * norm(bp(noise(n), 900, 4200), 0.1); buzz = sum(np.sin(2 * np.pi * ph * h + h) / h ** 1.1 for h in (1, 1.5, 2, 3, 4)); put(fade((x + 0.05 * buzz) * e, 0.01, 0.05), t0, g, pan)

rainrec, wetrec = S("puddle"), S("wet-road")
def rain(t0, t1, pts, g, lo=700, hi=9500, pan=0.0, r=1.0): bed(bp(rainrec, lo, hi), t0, t1, pts, g, pan, r, 0.4 * rng.random())   # rain on standing water
def spray(t0, t1, pts, g, lo=260, hi=6500, pan=0.0):
    """a wall of water thrown up by tyres: a wide rush that breathes"""
    n, e = shape(t0, t1, pts); fl = 1 + 0.16 * norm(lp(noise(n), 9), 1.0); put2(fade((norm(bp(noise(n), lo, hi), 0.1) + 0.7 * norm(bp(loopnoise(norm(wetrec, 0.1), n), 120, 5000), 0.1)) * e * np.clip(fl, 0.5, 1.6), 0.008, 0.03), t0, g, pan)
def glass(t0, t1, pts, g, pan=0.0):
    """drops hammering on glass: many tiny ticks over a soft patter"""
    n, e = shape(t0, t1, pts); x = np.zeros(n + 2000); k = np.arange(500) / SR
    for i in rng.integers(0, n, int((t1 - t0) * 150)): f = 1100 + 2600 * rng.random(); x[i:i + 500] += (0.15 + rng.random() ** 3) * np.sin(2 * np.pi * f * k) * np.exp(-k * (260 + 300 * rng.random()))
    put(fade((norm(x[:n], 0.1) * 0.8 + norm(bp(loopnoise(norm(rainrec, 0.1), n), 300, 3800), 0.1) * 0.7) * e, 0.01, 0.04), t0, g, pan)
def wiper(t0, t1, per, g, ph=0.0):
    """rubber on wet glass: a swish that is fastest in the middle, a soft knock at each end"""
    for m in range(int(np.floor((t0 + ph) / per)) - 1, int((t1 + ph) / per) + 1):
        a = m * per - ph
        if a + per > t0 and a < t1:
            i0, i1 = max(a, t0), min(a + per, t1); n = int((i1 - i0) * SR)
            if n > 400: u = (np.arange(n) / SR + i0 - a) / per; s = np.sin(np.pi * u) ** 1.5; x = norm(bp(noise(n), 700, 3400), 0.1) + 0.5 * norm(bp(np.sin(2 * np.pi * np.cumsum(330 + 90 * s) / SR) * (1 + 0.4 * noise(n)), 250, 1600), 0.1) * (0.4 if m % 2 else 0.8); put(fade(x * s, 0.004, 0.01), i0, g, -0.3 + 0.6 * (m % 2))
        if t0 <= a < t1 - 0.03: hit("soft-heavy-1", a, 0.55 * g, 1.2, -0.2 + 0.4 * (m % 2)); thump(a, 0.35 * g, 120, 70, 0.08)
def cabin(t0, t1, pts, g, f=420): n, e = shape(t0, t1, pts); put(fade(norm(lp(noise(n), f, 3), 0.1) * e, 0.01, 0.04), t0, g)      # the roar from inside: only the low end comes through
def flap(t0, t1, hz, g, pan=0.0):   # wet cloth snapping in a gale
    t = t0 + 0.05
    while t < t1 - 0.05: n = int(0.11 * SR); k = np.arange(n) / SR; x = norm(bp(noise(n), 180, 2600)) * np.exp(-k * 42) * np.minimum(1, k * 400); put(fade(x, 0.001, 0.03), t, g * (0.45 + 0.6 * rng.random()), pan); hit("soft-heavy-4", t, 0.35 * g, 1.3 + 0.3 * rng.random(), pan); t += (0.6 + 0.8 * rng.random()) / hz
def rail(t0, t1, pts, g, f=62, pan=0.0):   # a heavy tyre rolling on a hard surface
    n, e = shape(t0, t1, pts); k = np.arange(n) / SR; put2(fade((norm(lp(noise(n), 260, 3), 0.1) + 0.6 * norm(bp(noise(n), 300, 1500), 0.1) * (0.7 + 0.3 * np.sin(2 * np.pi * f * k))) * e, 0.01, 0.04), t0, g, pan)
W = word
# what the plane sounds like from outside at one speed of the clip: reverse roar + water
def jet(t0, t1, pts, g, f0=300, f1=280, pan=0.0): engine(t0, t1, pts, g, f0, f1, pan)

# ---------- 1. it comes at us through the water, then tears away ----------
t, z = 0.0, b["chase"]; rain(0, z, [(0, 1), (z, 1)], 0.42); spray(0, z, [(0, 0.85), (z - 0.1, 1.15), (z, 0.9)], 0.95); jet(0, z, [(0, 0.8), (z, 1.1)], 0.85, 330, 320, 0.1); rumble(0, z, [(0, 1), (z, 1.2)], 1.0, 120)
t, z = b["chase"], b["cockpit"]; whoosh(t + 0.06, 0.55, 0.40, pan0=0.7, pan1=-0.7); rain(t, z, E(t, z, 0.03, 0.03), 0.42); spray(t, z, [(t, 1.1), (z, 0.8)], 1.0, 180, 5200); jet(t, z, [(t, 1.0), (z, 0.8)], 0.85, 270, 235); rumble(t, z, E(t, z, 0.02, 0.04), 0.9, 110)
# ---------- 2. the cockpit: wipers flat out, the end rushing closer ----------
t, z = b["cockpit"], b["wheels"]; cabin(t, z, [(t, 0.7), (z - 0.3, 1.15), (z, 1.0)], 1.25); glass(t, z, [(t, 0.8), (z, 1.15)], 0.62); wiper(t, z, 0.42, 0.42); rattle(t, z, 11, lambda q: np.interp(q, [t, z], [0.5, 1.2]), 0.10, "tin-medium", (0.8, 1.1)); rattle(t, z, 7, lambda q: np.interp(q, [t, z], [0.4, 1.0]), 0.10, "plate-heavy", (1.2, 1.6))
hit("plate-heavy-2", W("disaster", "brakes") + 0.05, 0.35, 0.7); hit("soft-heavy-0", W("disaster", "brakes") + 0.05, 0.5, 0.7)
# ---------- 3. the wheels, almost still in the rush ----------
t, z = b["wheels"], b["still"]; whoosh(t, 0.3, 0.3); spray(t, z, E(t, z, 0.02, 0.03), 1.0); jet(t, z, E(t, z, 0.03, 0.03), 0.50, 260, 250); rumble(t, z, E(t, z, 0.02, 0.03), 0.9, 120)
t, z = b["still"], b["sock"]; spray(t, z, [(t, 0.9), (t + 0.25, 0.55), (z - 0.05, 0.6), (z, 0)], 0.9, 200, 3800); rumble(t, z, E(t, z, 0.02, 0.04), 0.9, 100); creak(t + 0.35, 0.9, 0.55, 0.42); creak(t + 1.15, 0.7, 0.40, 0.38)
# ---------- 4. a windsock in the storm ----------
t, z = b["sock"], b["lift"]; bed(bp(S("wind"), 90, 2400), t, z, E(t, z, 0.06, 0.05), 0.85); rain(t, z, E(t, z, 0.04, 0.04), 0.60); flap(t, z, 9, 0.55, 0.2); creak(t + 0.3, 0.5, 0.20, 1.1, 0.3)
# ---------- 5. under the tyre: the water takes it, and the rolling stops ----------
t, z, up = b["lift"], b["ride"], W("problem1", "lifts"); fluid(t, z, [(t, 0.4), (up, 1.0), (z - 0.05, 0.8), (z, 0)], 0.75, 0.0, 0.45); rail(t, up + 0.45, [(t, 1), (up, 0.8), (up + 0.45, 0)], 0.95); rumble(up - 0.3, z, [(up - 0.3, 0), (up + 0.2, 1), (z - 0.05, 0.7), (z, 0)], 1.1, 90); thump(up + 0.05, 0.75, 88, 30, 0.7); splash(up + 0.10, 0.35, 0.1, 1)
# ---------- 6. riding on water; from a window seat ----------
t, z = b["ride"], b["seat"]; whoosh(t + 0.02, 0.38, 0.4); spray(t, z, [(t, 0.9), (t + 0.8, 1.1), (z, 0.9)], 1.0); jet(t, z, E(t, z, 0.04, 0.03), 0.70, 290, 270); rain(t, z, E(t, z), 0.35); rumble(t, z, E(t, z, 0.02, 0.03), 0.8, 110)
t, z = b["seat"], b["carpov"]; cabin(t, z, E(t, z, 0.03, 0.05), 1.10, 380); glass(t, z, E(t, z, 0.03, 0.05), 0.42); spray(t, z, E(t, z, 0.03, 0.05), 0.30, 200, 1500); rattle(t, z, 12, lambda q: 1, 0.11, "wood-light", (0.8, 1.2)); rattle(t, z, 5, lambda q: 1, 0.08, "tin-medium", (0.8, 1.1))
# ---------- 7. the same in a car ----------
t, z, pr = b["carpov"], b["cartop"], W("problem3", "press"); road(t, z, E(t, z, 0.04, 0.03), 0.75); glass(t, z, E(t, z, 0.04, 0.03), 0.45); wiper(t, z, 0.55, 0.36); bed(lp(S("engine"), 700), t, z, [(t, 0.9), (pr, 0.8), (pr + 0.2, 0.35), (z, 0.3)], 0.45, 0, 0.75); hit("soft-heavy-0", pr + 0.03, 0.75, 0.7); hit("plate-heavy-1", pr + 0.05, 0.30, 0.8); rattle(pr + 0.05, z, 10, lambda q: 1, 0.22, "plate-heavy", (0.8, 0.95))
t, z = b["cartop"], b["tower"]; spray(t, z, E(t, z, 0.02, 0.05), 0.95, 300, 6000); road(t, z, E(t, z, 0.02, 0.05), 0.7); skid(t, z, lambda q: 0.35 + 0.35 * ss((q * 3.1) % 1, 0.1, 0.4) * (1 - ss((q * 3.1) % 1, 0.55, 0.7)), 0.55, 0.0, 0.9); hn = norm(S("horn-2")[int(1.0 * SR):int(1.75 * SR)]); put(fade(lp(hn, 2600), 0.01, 0.2), t + 0.35, 0.22, 0.4)
# ---------- 8. the tower: nothing they can do from up here ----------
t, z = b["tower"], b["wall"]; glass(t, z, E(t, z, 0.06, 0.05), 0.42); cabin(t, z, [(t, 0.3), (t + 0.9, 1.0), (z - 0.05, 0.8), (z, 0)], 0.90, 260); bed(bp(S("wind"), 120, 900), t, z, E(t, z, 0.06, 0.05), 0.35)
for q in (0.10, 0.22): k = np.arange(int(0.07 * SR)) / SR; put(fade(np.sin(2 * np.pi * 1480 * k), 0.004, 0.01), t + q, 0.05, 0.3)
t, z = b["wall"], b["drop"]; whoosh(t, 0.28, 0.3); spray(t, z, [(t, 0.8), (z, 1.1)], 0.85, 220, 5200); creak(t + 0.1, 0.8, 0.70, 0.36); rumble(t, z, E(t, z, 0.02, 0.03), 0.9, 110); fluid(t, z, E(t, z, 0.03, 0.03), 0.55, 0.1, 0.6)
# ---------- 9. down to the ground: the lines ----------
t, z = b["drop"], b["saw"]; whoosh(t + 0.45, 0.55, 0.9, 200, 2600); rain(t, z, E(t, z, 0.05, 0.04), 0.60); bed(bp(S("wind"), 100, 1600), t, z, E(t, z, 0.05, 0.05), 0.35); fluid(t + 0.5, z, [(t + 0.5, 0), (t + 1.0, 1), (z, 0.9)], 0.45, 0.2, 0.9)
t, z = b["saw"], b["lines"]; n, e = shape(t, z, E(t, z, 0.03, 0.03)); k = np.arange(n) / SR; bl = sum(np.sin(2 * np.pi * f * k * (1 + 0.002 * np.sin(2 * np.pi * 5.3 * k)) + f) * a for f, a in ((742, 0.5), (1484, 0.8), (2226, 0.7), (3710, 0.45), (5190, 0.3))) * (0.75 + 0.25 * lp(noise(n), 30) / 0.03)
put(fade((0.9 * norm(bp(noise(n), 1400, 8200), 0.1) + 0.55 * norm(bl, 0.1) + 0.5 * norm(bp(noise(n), 200, 900), 0.1)) * e, 0.01, 0.03), t, 0.80); motor(t, z, E(t, z, 0.03, 0.04), 0.60, 58, 58); fluid(t, z, E(t, z, 0.03, 0.03), 0.30)
t, z = b["lines"], b["jets"]; rain(t, z, E(t, z, 0.04, 0.05), 0.48); fluid(t, z, E(t, z, 0.05, 0.05), 0.65, 0.1, 1.05); bed(bp(S("wind"), 100, 1400), t, z, E(t, z, 0.05, 0.05), 0.30)
# ---------- 10. the water shoots out, the tyre comes down and rolls ----------
t, z, tc = b["jets"], b["stop"], W("fix2", "touches") + 0.05; gas(t + 0.12, [(t + 0.12, 0), (t + 0.5, 0.9), (tc, 1.0), (tc + 0.5, 0.35), (z, 0.25)], 0.42, 1500, 7500, 0.0, 0.8); fluid(t, z, [(t, 0.4), (t + 0.5, 1), (tc, 1), (tc + 0.5, 0.45), (z, 0.3)], 0.95, 0.0, 0.75); rumble(t, tc, [(t, 0.8), (tc, 0.4)], 0.8, 90)
hit("soft-heavy-0", tc, 1.0, 0.5); thump(tc, 0.95, 96, 40, 0.35); hit("gravel-1", tc + 0.02, 0.0); rail(tc, z, [(tc, 1), (z - 0.05, 0.9), (z, 0)], 1.15, 34); skid(tc, tc + 0.28, lambda q: 1 - ss(q, tc + 0.05, tc + 0.28), 0.35, 0.0, 0.7)
t, z = b["stop"], b["gauge"]; whoosh(t, 0.3, 0.35); jet(t, z, [(t, 1.0), (z - 0.6, 0.35), (z, 0.18)], 0.75, 300, 190); spray(t, z, [(t, 0.9), (t + 0.8, 0.35), (z - 0.2, 0.05), (z, 0)], 0.75); rail(t, z, [(t, 1), (z - 0.4, 0.2), (z - 0.15, 0)], 0.9, 40); rain(t, z, E(t, z, 0.04, 0.05), 0.34); creak(z - 0.62, 0.45, 0.50, 0.45)
# ---------- 11. six millimetres; NASA's test wheel ----------
t, z, dp = b["gauge"], b["track"], W("read", "six") + 0.25; rain(t, z, E(t, z, 0.04, 0.05), 0.40); fluid(t, z, E(t, z, 0.05, 0.05), 0.32, 0.2, 1.15); skid(t + 0.25, dp, lambda q: 0.0 * q + 0.35, 0.0); n = int((dp - t - 0.25) * SR); put(fade(norm(bp(noise(n), 1800, 6500), 0.08) * (0.6 + 0.4 * np.sin(2 * np.pi * 26 * np.arange(n) / SR)), 0.03, 0.02), t + 0.25, 0.30)
click(dp - onset("click-firm-1"), 0.9); hit("metal-light-1", dp, 0.35, 1.5); k = np.arange(int(0.12 * SR)) / SR; put(fade(np.sin(2 * np.pi * 1975 * k), 0.003, 0.03), dp + 0.12, 0.12)
t, z, on = b["track"], b["bite"], b["bite"]; whoosh(t, 0.4, 0.4); rail(t, z, E(t, z, 0.03, 0.02), 1.0, 28); spray(t, z, [(t, 0.6), (t + 0.5, 1), (z, 1.1)], 0.85); motor(t, z, E(t, z, 0.05, 0.03), 0.22, 74, 80); rattle(t, z, 13, lambda q: 1, 0.20, "metal-medium", (0.7, 1.0))
t, z, ten = b["bite"], b["bare"], W("read", "ten"); rail(t, z, [(t, 1.1), (ten + 0.8, 0.8), (z - 0.05, 0.4), (z, 0)], 1.1, 46); spray(t, z, [(t, 0.9), (ten, 0.6), (z - 0.05, 0.3), (z, 0)], 0.75); hit("metal-heavy-2", ten - 0.02, 0.50, 0.7); hit("plate-heavy-3", ten - 0.02, 0.55, 0.7); thump(ten - 0.02, 0.85, 90, 38, 0.4); skid(ten - 0.05, z, lambda q: np.interp(q, [ten - 0.05, ten + 0.12, ten + 1.2, z], [0, 1.0, 0.7, 0.1]), 0.62, 0.0, 0.72); rattle(ten, z, 16, lambda q: np.interp(q, [ten, z], [1.0, 0.3]), 0.24, "metal-medium", (0.65, 0.95))
# ---------- 12. no lines, rain like this: and here it comes again (the second before frame 1) ----------
t, z = b["bare"], b["slip"]; rain(t, z, E(t, z, 0.05, 0.02), 0.85, 350, 9500); bed(bp(S("wind"), 90, 1200), t, z, E(t, z, 0.05, 0.02), 0.45); put(fade(lp(norm(S("boom")), 420)[: int(1.8 * SR)], 0.02, 0.8), t + 0.10, 0.50); jet(t + 0.5, z, [(t + 0.5, 0), (z, 0.3)], 0.6, 330, 330)
t, z = b["slip"], END; rain(t, z, [(t, 1), (z, 1)], 0.42); spray(t, z, [(t, 0.25), (z, 0.85)], 0.95); jet(t, z, [(t, 0.3), (z, 0.8)], 0.85, 330, 330, 0.1); rumble(t, z, [(t, 0.4), (z, 1)], 1.0, 120)

# ---------- mix: make room for the voice ----------
v_ = np.zeros(N)
for l in tl["lines"]:
    for w, nx in zip(l["words"], l["words"][1:] + [None]):
        a, z = int((w["start"] - 0.05) * SR), int(((nx["start"] if nx else l["end"]) + 0.05) * SR); v_[max(0, a):min(N, z)] = 1
v_ = np.clip(sosfiltfilt(butter(1, 7 / (SR / 2), output="sos"), v_), 0, 1)[:, None]
mid = sosfiltfilt(butter(2, [450 / (SR / 2), 5200 / (SR / 2)], "band", output="sos"), out, axis=0)
T = np.arange(N) / SR; win = lambda a, z, r=0.02: np.clip((T - a) / r, 0, 1) * np.clip((z - T) / 0.06, 0, 1)
duck = 0.68 - 0.40 * np.maximum(win(dp - 0.01, dp + 0.12), win(tc - 0.01, tc + 0.18))   # the tyre landing and the gauge clicking are the point of their words
out = (out - mid * v_ * duck[:, None]) * (1 - v_ * 0.16)
LV = dict(zip(KEYS, [1.0] * len(KEYS))); LV.update(LEVELS)
pts, val = [], []
for k_, nx in zip(KEYS, KEYS[1:] + [None]): z = b[nx] if nx else END; pts += [b[k_] + 0.02, z - 0.02]; val += [LV[k_]] * 2
out = out - 0.62 * sosfiltfilt(butter(1, 5200 / (SR / 2), "high", output="sos"), out, axis=0)      # rain and spray without the hiss that tires the ear on a phone
out = np.tanh(out * np.interp(T, pts, val)[:, None] * 1.25 / 0.82) * 0.82
wavfile.write(sys.argv[2], SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
if "--music" in sys.argv:        # the music steps back for the storm and for the tyre coming down
    p = sys.argv[sys.argv.index("--music") + 1]; sr, m = wavfile.read(p); t = np.arange(len(m)) / sr
    e = np.interp(t, [0, b["cockpit"], b["wheels"], b["sock"], b["ride"], b["carpov"], b["drop"] - 0.2, b["drop"] + 0.6, b["jets"], tc - 0.15, tc, tc + 0.7, b["stop"], b["gauge"], b["bite"], b["bare"], b["slip"], END], [0.4, 0.5, 0.75, 0.9, 0.8, 0.9, 0.8, 1, 1, 0.8, 0.45, 0.9, 0.8, 1, 0.8, 0.7, 0.45, 0.4]); wavfile.write(p, sr, (m * (e[:, None] if m.ndim == 2 else e)).astype(m.dtype))
if __name__ == "__main__":
    for k_, nx in zip(KEYS, KEYS[1:] + [None]):
        a, z = int(b[k_] * SR), int((b[nx] if nx else END) * SR); s = out[a:z]; print(f"{k_:8s} {b[k_]:6.2f}  rms {20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-6):6.1f}  peak {np.abs(s).max():.2f}")
