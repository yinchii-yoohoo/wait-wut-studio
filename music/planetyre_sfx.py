"""Sound design for the plane tyres clip (25 Dec 2026): every sound is tied to the picture (the times come from the same spoken words
as src/planetyre/PlaneTyresFlat.tsx). Sources: public/sfx/train/CREDITS.md (all CC0) + synthesis.
usage: python music/planetyre_sfx.py timeline.json out.wav [--music music.wav]"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, sosfilt

SR = 44100
D = "public/sfx/train/"
tl = json.load(open(sys.argv[1])); END = tl["seconds"]; N = int(np.ceil(END * SR))
L = {l["id"]: l for l in tl["lines"]}
clean = lambda s: "".join(c for c in s.lower() if c.isalpha())
word = lambda i, w: next(x["start"] for x in L[i]["words"] if clean(x["text"]).startswith(w))
st = lambda i: L[i]["start"] - 0.05
# ---- the shots, as in PlaneTyresFlat.tsx
b = dict(burst=st("disaster"), bang=word("disaster", "burst") + 0.05, scatter=word("disaster", "thrown") - 0.06, cabin=st("constraint"), bite=word("constraint", "cancel") - 0.05, bright=word("constraint", "almost") + 0.3, stack=st("fix1"), thermal=L["problem1"]["start"] + 0.25,
         gauges=st("read"), find=st("fix2"), melt=word("fix2", "with") + 0.1, candle=word("fix2", "like") - 0.06, hiss=word("fix2", "the") + 0.30, pop=word("fix2", "hisses"), sink=word("fix2", "and") - 0.05, stuck=st("problem2"), gate=st("payoff"), stop=word("payoff", "because") - 0.1)
rng = np.random.default_rng(28)
out = np.zeros((N, 2))
def load(n):
    _, x = wavfile.read(D + n + ".wav"); return x.astype(float) / 32768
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
def engine(t0, t1, pts, g, f0=430, f1=430, pan=0.0):
    """a jet at take-off power: broad roar with the buzz of the fan in it"""
    n, e = shape(t0, t1, pts); u = np.linspace(0, 1, n); ph = np.cumsum(f0 + (f1 - f0) * u) / SR; x = norm(bp(noise(n), 90, 900), 0.1) + 0.5 * norm(bp(noise(n), 900, 4200), 0.1); buzz = sum(np.sin(2 * np.pi * ph * h + h) / h ** 1.1 for h in (1, 1.5, 2, 3, 4)); put(fade((x + 0.05 * buzz) * e, 0.01, 0.05), t0, g, pan)
def ticks_cool(t0, t1, rate, g, r=(1.5, 2.3), pan=0.1): # hot metal cooling
    t = t0 + rng.random() / rate
    while t < t1: hit(f"metal-light-{rng.integers(5)}", t, g * (0.4 + 0.8 * rng.random()), r[0] + (r[1] - r[0]) * rng.random(), pan + 0.4 * (rng.random() - 0.5)); t += rng.exponential(1 / rate)
def creak(t, dur, g, r=0.62, pan=0.0):
    x = norm(lp(S("squeal")[int(3.1 * SR):int(4.8 * SR)], 2400)); x = pitch(x, r)[: int(dur * SR)]; put2(fade(x, dur * 0.35, dur * 0.4), t, g * 0.5, pan)
def rubber(t, g, pan=0.0): # a heavy tyre giving way onto its rim
    hit("soft-heavy-1", t, 0.9 * g, 0.5, pan); hit("soft-heavy-3", t + 0.03, 0.6 * g, 0.42, pan); thump(t, 0.8 * g, 62, 30, 0.6, pan); hit("plate-heavy-1", t + 0.02, 0.18 * g, 0.5, pan)
def sizzle(t0, t1, pts, g, pan=0.0):
    n, e = shape(t0, t1, pts); y = np.zeros(n)
    for q in rng.random(int(170 * (t1 - t0))): i = int(q * (n - 300)); y[i:i + 260] += noise(260) * np.exp(-np.arange(260) / (12 + 60 * rng.random())) * rng.random() ** 2
    put(fade((norm(bp(y, 1500, 9000), 0.05) + 0.3 * norm(bp(noise(n), 3000, 9000), 0.05)) * e, 0.02, 0.05), t0, g, pan)
def siren(t0, t1, pts, g, pan=0.0): # far away
    n, e = shape(t0, t1, pts); k = np.arange(n) / SR; f = np.where((k * 1.1) % 1 < 0.5, 435, 580); f = lp(f - 500, 12) + 500; x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.4 + np.sin(2 * np.pi * np.cumsum(f) / SR); put(fade(norm(bp(x, 350, 1500), 0.05) * e, 0.1, 0.1), t0, g, pan)
def outside(t0, t1, g=0.05): bed(lp(S("wind"), 1200), t0, t1, E(t0, t1, 0.1, 0.08), g)
bm = norm(S("boom")[int(0.74 * SR):int(2.6 * SR)]); bu = norm(S("burst")[int(0.76 * SR):int(1.9 * SR)]); gr = norm(lp(S("groan")[: int(2.0 * SR)], 4000)); sq = norm(S("squeal-steady"))

# ---------- 1. the hiss, and two legs sinking one after the other ----------
outside(0, b["burst"], 0.06); gas(-0.12, [(-0.12, 0), (0.0, 1), (0.9, 0.9), (1.9, 0.35), (2.9, 0.05), (3.3, 0)], 0.80, pan=0.15); gas(1.05, [(1.05, 0), (1.12, 0.8), (2.2, 0.6), (3.0, 0.2), (3.38, 0)], 0.42, 2200, 7500, -0.5)
creak(0.45, 1.1, 0.30, 0.42, 0.15); creak(1.6, 0.9, 0.16, 0.46, -0.4); rubber(1.42, 0.62, 0.15); rubber(2.42, 0.40, -0.45); ticks_cool(0.2, b["burst"], 5, 0.11)
# ---------- 2. what would have happened: strain, bang, metal everywhere ----------
B = b["bang"]; n = int((B - b["burst"]) * SR); u = np.linspace(0, 1, n); put(fade(norm(bp(noise(n), 200, 1600) * u ** 2, 0.07), 0.03, 0.004), b["burst"], 0.5); creak(b["burst"] + 0.35, 1.0, 0.5, 0.75, 0.1); creak(B - 0.55, 0.6, 0.55, 1.05, 0.1)
put(fade(bm, 0.0008, 0.9), B, 0.55); put(fade(bu, 0.0008, 0.5), B, 0.62); thump(B, 1.0, 92, 30, 0.8); hit("punch-heavy-1", B, 0.7, 0.8); hit("metal-heavy-2", B, 0.5, 0.7); hit("plate-heavy-3", B, 0.5, 0.75)
put(fade(pitch(bm, 0.5)[: int(2.2 * SR)], 0.05, 1.4), B + 0.05, 0.22); n = int((b["scatter"] - B) * SR); u = np.linspace(0, 1, n); put(fade(norm(bp(noise(n), 300, 3000) * np.exp(-u * 2.5), 0.08), 0.01, 0.05), B + 0.02, 0.5)
t = b["scatter"]; put(fade(bu, 0.001, 0.4), t, 0.26)
for j in range(26): q = rng.random() ** 1.3 * 1.35; k = ("metal-medium", "metal-heavy", "plate-heavy", "tin-medium", "metal-light")[j % 5]; hit(f"{k}-{rng.integers(5)}", t + 0.05 + q, 0.30 * (1 - 0.45 * q) * (0.5 + rng.random()), 0.7 + 0.7 * rng.random(), 1.6 * (rng.random() - 0.5))
for q, p in ((0.12, -0.7), (0.55, 0.7), (0.95, -0.2)): whoosh(t + q, 0.28, 0.30, 700, 6500, p, -p)
# ---------- 3. a few minutes earlier: in the cabin at full speed ----------
t = b["cabin"]; whoosh(t, 0.34, pan0=0.6, pan1=-0.6); z = b["bite"]; rumble(t, z, E(t, z, 0.05, 0.03), 1.5, 150); bed(bp(S("wind"), 120, 1300), t, z, E(t, z, 0.05, 0.03), 0.62)
for q in np.arange(t + 0.06, z, 0.181): thump(q, 0.20, 74, 44, 0.13); hit("soft-heavy-4", q, 0.12, 0.7)
for q in (0.21, 0.5, 0.71, 1.02): hit(f"tin-medium-{int(q * 9) % 5}", t + q, 0.10, 1.35, 0.5)
# ---------- 4. brakes: panels up, tyres howling ----------
t, z = b["bite"], b["stack"]; engine(t - 0.02, b["bright"] + 0.5, [(t - 0.02, 1), (t + 0.25, 0.9), (t + 1.1, 0.5), (b["bright"] + 0.5, 0.2)], 0.95, 470, 260, -0.2); hit("plate-heavy-2", t + 0.10, 0.6, 0.6, 0.2); hit("metal-heavy-0", t + 0.12, 0.4, 0.6, 0.2); thump(t + 0.1, 0.6, 66, 34, 0.4)
sk = pitch(sq, 0.8); n = int((z - t) * SR); sk = loopnoise(sk, n); e = env(t, z, [(t, 0), (t + 0.12, 1), (b["bright"], 0.75), (z - 0.5, 0.55), (z, 0.4)])[:n]; put(fade(bp(sk, 300, 3600) * e, 0.02, 0.05), t, 0.20, 0.1); put(fade(norm(bp(noise(n), 400, 2400), 0.1) * e, 0.02, 0.05), t, 0.50, 0.1)
rumble(b["bright"], z, [(b["bright"], 0.8), (z, 0.7)], 1.3, 130)
for q in np.arange(b["bright"], z, 0.2): thump(q, 0.16, 70, 42, 0.12)
# ---------- 5. inside: the pistons squeeze, the discs grind and light up ----------
t, z = b["stack"], b["thermal"]; whoosh(t, 0.22); hit("metal-heavy-1", t + 0.16, 0.5, 0.7); hit("soft-heavy-1", t + 0.16, 0.4, 0.8); n = int((z - t) * SR); u = np.linspace(0, 1, n); f = np.cumsum(210 * (1 - 0.75 * u) + 26) / SR
put(fade((norm(bp(noise(n), 250, 1500), 0.1) * (0.65 + 0.35 * np.sin(2 * np.pi * f / 5)) + 0.25 * np.sin(2 * np.pi * f) * 0.1) * (1 - 0.75 * u), 0.03, 0.08), t, 0.75, -0.1); rumble(t, z, [(t, 0.2), (t + 2.2, 0.9), (z, 0.4)], 0.9, 95); sizzle(t + 0.8, z, [(t + 0.8, 0), (t + 2.4, 1), (z, 0.8)], 0.55)
# ---------- 6. stopped and silent: only heat ----------
t, z = b["thermal"], b["gauges"]; put(fade(np.sign(np.sin(2 * np.pi * 62 * np.arange(int(0.09 * SR)) / SR)) * 0.5 * noise(int(0.09 * SR)) * 0.4, 0.002, 0.02), t - 0.04, 0.22); n = int((z - t) * SR); k = np.arange(n) / SR; put(fade((np.sin(2 * np.pi * 55 * k) + 0.5 * np.sin(2 * np.pi * 82.6 * k)) * np.linspace(0.3, 1, n), 0.2, 0.1), t, 0.10); ticks_cool(t + 0.1, z, 7, 0.18); sizzle(t, z, [(t, 0.8), (z, 0.5)], 0.32)
# ---------- 7. two gauges ----------
t, z = b["gauges"], b["find"]; whoosh(t, 0.34, pan0=0.6, pan1=-0.6); outside(t, z, 0.07); six = word("read", "six")
gas(t + 0.15, [(t + 0.15, 0), (t + 0.2, 1), (six - 0.2, 0.7), (six - 0.1, 0)], 0.20, 2600, 8000, -0.5); gas(six - 0.35, [(six - 0.35, 0), (six - 0.2, 0.8), (six + 0.8, 1), (six + 0.95, 0)], 0.52, 1800, 8500, 0.4); hit("metal-light-2", six - 0.1, 0.22, 1.6, -0.5)
for j, q in enumerate(np.linspace(six - 0.2, six + 0.85, 15)): hit(f"metal-light-{j % 5}", q, 0.10 + 0.008 * j, 1.2 + 0.05 * j, 0.4)
creak(six + 0.35, 0.9, 0.34, 0.6, 0.4); hit("metal-medium-1", six + 0.95, 0.34, 1.0, 0.4); thump(six + 0.95, 0.3, 60, 36, 0.3)
# ---------- 8. the plug, the metal softening, a candle, the metal again ----------
t = b["find"]; whoosh(t, 0.3); outside(t, b["melt"], 0.05); ticks_cool(t + 0.2, b["melt"], 5, 0.14); hit("metal-medium-2", b["melt"] - 0.25, 0.22, 1.4); whoosh(b["melt"], 0.2)
t, z = b["melt"], b["candle"]; n = int((z - t) * SR); k = np.arange(n) / SR; rumble(t, z, E(t, z), 0.5, 110); sizzle(t, z, [(t, 0.3), (z, 1)], 0.5)
def drop(t, g, f0=420, f1=980, pan=0.0): k = np.arange(int(0.09 * SR)) / SR; put(fade(np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * (k / k[-1]) ** 1.6) / SR) * np.exp(-k * 42), 0.002, 0.02), t, g, pan)
t, z = b["candle"], b["hiss"]; n = int((z - t) * SR); fl = norm(lp(noise(n), 240, 2) * (0.6 + 0.4 * np.interp(np.arange(n), np.linspace(0, n, 14), rng.random(14))), 0.06); put(fade(fl, 0.03, 0.04), t, 0.55); sizzle(t, z, [(t, 0.25), (z, 0.25)], 0.25); drop(t + 0.55, 0.16, 300, 620)
t, z = b["hiss"], b["pop"]; rumble(t, z, [(t, 0.4), (z, 1)], 0.6, 110); sizzle(t, z, [(t, 0.9), (z, 1)], 0.5); creak(z - 0.7, 0.7, 0.22, 1.2); drop(t + 0.3, 0.14, 260, 520)
# ---------- 9. it lets go: pop, a sharp jet, and the tyre sits down ----------
P = b["pop"]; put(fade(bp(bu, 300, 9000)[: int(0.28 * SR)], 0.0005, 0.2), P, 0.50); hit("punch-heavy-3", P, 0.45, 1.5); hit("metal-light-3", P + 0.01, 0.3, 1.8); z = b["stuck"]
gas(P, [(P, 1), (P + 0.25, 0.85), (b["sink"], 0.75), (z - 0.5, 0.4), (z + 0.3, 0.1), (z + 0.9, 0)], 0.85, 2800, 11000, 0.2, 0.25); outside(b["sink"], z, 0.05); G = b["sink"] - 0.35; creak(G + 0.5, 1.1, 0.30, 0.42); rubber(G + 1.52, 0.55)
# ---------- 10. the tow truck pulls, nothing moves; the fire crew arrives ----------
t, z = b["stuck"], b["gate"]; whoosh(t, 0.3, pan0=0.6, pan1=-0.6); n = int((z - t) * SR); k = np.arange(n) / SR; rv = 26 + 13 * np.interp(k, [0.15, 0.8, 3], [0, 1, 0.9]); ph = np.cumsum(rv) / SR; d_ = sum(np.sin(2 * np.pi * ph * h + h * h) / h ** 0.7 for h in range(1, 9)); put(fade(norm(lp(d_, 700), 0.1) * np.interp(k, [0, 0.15, 0.8, 3], [0.5, 0.5, 1, 0.9]), 0.05, 0.08), t, 0.55, 0.35)
hit("metal-heavy-3", t + 0.42, 0.42, 0.8, 0.3); hit("plate-heavy-0", t + 0.44, 0.25, 0.8, 0.3); creak(t + 0.5, 1.0, 0.34, 0.5, 0.1); creak(t + 1.6, 1.0, 0.32, 0.46, 0.0); siren(t, z, [(t, 0.35), (t + 1.6, 1), (z, 0.7)], 0.20, 0.1)
sk2 = loopnoise(pitch(sq, 0.55), n); put(fade(norm(bp(sk2, 200, 1500), 0.06) * np.interp(k, [0.4, 0.7, 2.6, 3], [0, 1, 0.8, 0.4]), 0.02, 0.06), t, 0.22, 0.4)
# ---------- 11. at the gate: a calm hall, the chime, "Delayed" ----------
t, z = b["gate"], b["stop"]; whoosh(t, 0.24); bed(bp(S("wind"), 90, 600), t, z, E(t, z, 0.12, 0.05), 0.07); FL = t + 0.95
def bell(t, f, g): k = np.arange(int(1.6 * SR)) / SR; put(fade(sum(a * np.sin(2 * np.pi * f * h * k) * np.exp(-k * d) for h, a, d in ((1, 1, 3.0), (2, .28, 5), (3, .10, 8))), 0.004, 0.2), t, g, 0.1)
[hit(f"wood-light-{j % 5}", FL - 0.10 + 0.035 * j, 0.16, 1.7) for j in range(6)]; bell(FL + 0.16, 659.3, 0.075); bell(FL + 0.52, 523.3, 0.075)
# ---------- 12. rolling to a stop: the start of the clip ----------
t = b["stop"]; n = int((END - t) * SR); u = np.linspace(0, 1, n); rumble(t, END, [(t, 0.9), (END - 0.25, 0.1), (END, 0)], 1.0, 140); put(fade(norm(bp(loopnoise(pitch(sq, 0.62), n), 250, 1900), 0.08) * np.sin(np.pi * np.clip(u * 1.05, 0, 1)) * (0.4 + 0.6 * u), 0.03, 0.05), t, 0.20); hit("soft-heavy-2", END - 0.14, 0.3, 0.6); ticks_cool(t + 0.4, END, 5, 0.1); outside(t, END, 0.05)

# ---------- mix: make room for the voice ----------
v = np.zeros(N)
for l in tl["lines"]:
    for w, nx in zip(l["words"], l["words"][1:] + [None]):
        a, z = int((w["start"] - 0.05) * SR), int(((nx["start"] if nx else l["end"]) + 0.05) * SR); v[max(0, a):min(N, z)] = 1
v = np.clip(sosfiltfilt(butter(1, 7 / (SR / 2), output="sos"), v), 0, 1)[:, None]
mid = sosfiltfilt(butter(2, [450 / (SR / 2), 5200 / (SR / 2)], "band", output="sos"), out, axis=0)
T = np.arange(N) / SR; win = lambda a, z, r=0.02: np.clip((T - a) / r, 0, 1) * np.clip((z - T) / 0.06, 0, 1)
duck = 0.66 - 0.40 * np.maximum(win(B + 0.12, B + 0.5), win(P - 0.02, P + 0.14)) # the bang lands after its word; the pop is the point of its line
out = (out - mid * v * duck[:, None]) * (1 - v * 0.16); lift = np.interp(T, [0, b["burst"], b["burst"] + 0.1, b["stack"], b["stack"] + 0.2, b["thermal"], b["thermal"] + 0.2, b["gauges"], b["gauges"] + 0.2, b["find"], b["find"] + 0.2, b["gate"], b["gate"] + 0.2, END], [1.7, 1.7, 1.15, 1.12, 1.4, 1.4, 1.8, 1.8, 1.45, 1.45, 1.55, 1.5, 1.8, 1.7]) # louder where the voice has room (measured 25 Dec)
out = np.tanh(out * lift[:, None] * 1.25 / 0.82) * 0.82
wavfile.write(sys.argv[2], SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
if "--music" in sys.argv:                                             # the music steps back for the hiss, the bang and the silence after the stop
    p = sys.argv[sys.argv.index("--music") + 1]; sr, m = wavfile.read(p); t = np.arange(len(m)) / sr
    e = np.interp(t, [0, 2.6, 3.4, B - 0.2, B, b["cabin"] - 0.3, b["cabin"] + 0.6, P - 0.15, P, P + 0.8, b["stuck"], END - 0.6, END], [0.35, 0.4, 0.8, 0.6, 0.12, 0.2, 1, 1, 0.3, 0.6, 0.95, 0.9, 0.35]); wavfile.write(p, sr, (m * (e[:, None] if m.ndim == 2 else e)).astype(m.dtype))
print("planetyre sfx", sys.argv[2], "peak %.2f" % np.abs(out).max(), {k: round(float(x), 2) for k, x in b.items()})
