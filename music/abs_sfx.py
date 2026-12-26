"""Sound design for the ABS clip (26 Dec 2026): every sound is tied to the picture (the times come from the same spoken words as
src/abs/AbsBrakes.tsx, the pulses from the same functions as the wheels, needle, pads and pedal). Sources: public/sfx/train/CREDITS.md,
public/sfx/abs/CREDITS.md (all CC0) + synthesis.
usage: python music/abs_sfx.py timeline.json out.wav [--music music.wav]"""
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
LEVELS = dict(hook=0.85, frozen=0.66, trolley=1.15, sensor=0.85, side=1.0, crawl=1.0, valve=1.35, ease=1.35, unit=1.6, sew=0.8, bite=0.62, sew2=0.85, pump=0.72, pedal=0.46, lift=0.52, press=0.52, line=1.35, slip=1.05)                       # louder or softer per shot, measured on the mix
# ---- the shots, as in AbsBrakes.tsx
hit_ = word("disaster", "sofa") + 0.12
b = dict(hook=0, stutter=word("hook", "yet") - 0.05, frozen=L["disaster"]["start"] - 0.08, crash=hit_ - 0.62, hit=hit_, trolley=st("constraint"), sensor=st("fix1"), side=st("problem1"), crawl=word("problem1", "slowing") - 0.1,
         valve=st("fix2"), click=word("fix2", "click"), ease=word("fix2", "the") - 0.05, go=word("fix2", "let"), roll=word("fix2", "and") - 0.05, unit=st("read"), sew=word("read", "bite") - 0.05, bite=word("read", "let") - 0.05, sew2=word("read", "as", 1) - 0.05,
         line=st("problem2"), pump=word("problem2", "each") - 0.05, pedal=word("problem2", "and") - 0.05, lift=st("problem3"), pov=word("problem3", "this") - 0.1, press=word("problem3", "not") - 0.05, swerve=st("payoff"), steer=word("payoff", "wheels") - 0.55, slip=word("payoff", "which") - 0.18)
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

# ---- the same pulse functions as the picture
frac = lambda x: x - np.floor(x)
def ss(x, a, z): u = np.clip((x - a) / (z - a), 0, 1); return u * u * (3 - 2 * u)
grip = lambda t, hz: np.where(frac(t * hz) < 0.55, 1.0, 1 - ss(frac(t * hz), 0.55, 0.62) + ss(frac(t * hz), 0.90, 1.0))
slide = lambda t, hz: ss(frac(t * hz), 0.10, 0.45) * (1 - ss(frac(t * hz), 0.56, 0.66))      # the tyre starts to slip just before the brake lets go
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
def needle(t0, t1, g, pan=0.0):  # HZ = 7.5, the needle is lowest at t * 7.5 = n + 0.5
    for n in range(int(np.ceil(t0 * 7.5 - 0.5)), int(t1 * 7.5 + 1)):
        t = (n + 0.5) / 7.5
        if t0 <= t < t1 - 0.01: hit("wood-light-2", t, 0.75 * g, 1.7 + 0.05 * (n % 2), pan); hit("metal-light-0", t + 0.004, 0.30 * g, 1.5, pan); hit("click-soft-1", t + 0.055, 0.45 * g, 0.9, pan); thump(t, 0.35 * g, 130, 80, 0.07, pan)
def pads(t0, t1, hz, ph0, g, pan=0.0):   # bite: a dry clamp and a short grind; let go: a small tick
    for n in range(int(np.floor(ph0 * hz)) - 1, int((t1 - t0 + ph0) * hz) + 2):
        c, o = t0 + (n + 0.97) / hz - ph0, t0 + (n + 0.57) / hz - ph0
        if t0 <= c < t1: hit("plate-heavy-1", c, 0.34 * g, 1.15, pan); hit("soft-heavy-3", c, 0.5 * g, 1.0, pan); thump(c, 0.45 * g, 105, 60, 0.12, pan)
        if t0 <= o < t1: hit("metal-light-2", o, 0.25 * g, 1.25, pan)

# ---------- 1. a stamped brake, a tumbling sofa; the tyres chirp every time the wheel is let go ----------
t, z = 0.0, b["frozen"]; road(0, z, [(0, 1), (1.5, 0.8), (z, 0.5)], 0.75); skid(0, z, lambda q: slide(q, 3.2) * np.interp(q, [0, 0.3, z], [1, 0.9, 0.85]), 0.95, -0.1); skid(0, z, lambda q: slide(q + 0.21, 2.9) * 0.5, 0.45, 0.3, 0.86)
for q, g in ((0.17, 1.0), (0.54, 0.62), (0.72, 0.25), (1.14, 0.42), (1.28, 0.2)): sofa(q, g, 0.15)
hit("soft-heavy-0", 0.0, 0.6, 0.5); thump(0.0, 0.5, 70, 36, 0.35); hn = norm(S("horn-2")[int(1.0 * SR):int(1.62 * SR)]); put(fade(lp(hn, 2200), 0.01, 0.12), 0.62, 0.16, 0.6)
for n in range(12):              # the caliper letting go, close to the wheel in the second shot
    q = (n + 0.57) / 3.2
    if b["stutter"] < q < z: hit("plate-heavy-1", q, 0.42, 1.25, -0.1); hit("metal-light-2", q, 0.22, 1.2, -0.1); splash(q + 0.10, 0.16, -0.2, 1)
# ---------- 2. what would have happened: locked wheels, one long howl, the sofa ----------
t, h = b["frozen"], b["hit"]; skid(t, h, lambda q: np.interp(q, [t, t + 0.05, h - 0.1, h], [0, 0.85, 1.0, 1.0]), 0.95, 0.0, 0.94); road(t, h, E(t, h, 0.02, 0.02), 0.5); skid(h, b["trolley"], lambda q: np.interp(q, [h, h + 0.5, h + 1.3, h + 1.6], [0.8, 0.7, 0.2, 0]), 0.60, 0.2, 0.80)
hit("punch-heavy-1", h, 0.9, 0.7); hit("plate-heavy-3", h, 0.8, 0.62); hit("metal-heavy-2", h + 0.005, 0.45, 0.7); hit("wood-heavy-3", h, 0.9, 0.7); hit("wood-heavy-0", h + 0.05, 0.6, 0.85); thump(h, 1.0, 92, 34, 0.55); hit("tin-medium-2", h + 0.03, 0.35, 0.8); put(fade(lp(norm(S("glass")), 7000), 0.001, 0.2), h + 0.02, 0.10, 0.2) if os.path.exists("public/sfx/abs/glass.wav") else None
for q, g, p in ((0.16, 0.5, 0.2), (0.34, 0.36, -0.2), (0.62, 0.42, 0.4), (0.95, 0.30, 0.0), (1.2, 0.2, 0.3)): hit("soft-heavy-4", h + q, g, 0.75, p); hit("wood-light-1", h + q + 0.02, 0.4 * g, 0.9, p)
whoosh(h - 0.04, 0.22, 0.24)
# ---------- 3. a trolley with locked wheels ----------
t, z = b["trolley"], b["sensor"]; whoosh(t, 0.34, pan0=0.6, pan1=-0.6); road(t, z, E(t, z, 0.1, 0.06), 0.20); dy = lambda q: np.interp(q, [t, t + 0.15, z - 0.4, z], [0, 1, 0.65, 0.5]); rattle(t, z, 26, dy, 0.24, "metal-light", (0.75, 1.15)); rattle(t, z, 9, dy, 0.17, "tin-medium", (1.1, 1.5))
n = int((z - t) * SR); u = np.arange(n) / SR; put(fade(norm(bp(loopnoise(pitch(sq, 1.12), n), 500, 5200), 0.07) * dy(t + u) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.7 * u) ** 2), 0.05, 0.06), t, 0.40, 0.1); put(fade(norm(bp(noise(n), 300, 2600), 0.08) * dy(t + u), 0.04, 0.05), t, 0.35)
# ---------- 4. the sensor counts the teeth: a run of ticks ----------
def teeth(rate, t0, t1, g, pan=0.0):   # rate(t) = teeth a second
    a, t = 0.0, t0
    while t < t1:
        a += rate(t) * 0.0005; t += 0.0005
        if a >= 1: a -= 1; x = np.arange(int(0.012 * SR)) / SR; put(np.sin(2 * np.pi * 2350 * x) * np.exp(-x * 520) + 0.5 * np.sin(2 * np.pi * 1180 * x) * np.exp(-x * 300), t, g, pan)
t, z = b["sensor"], b["side"]; whoosh(t, 0.32, pan0=0.6, pan1=-0.6); road(t, z, E(t, z, 0.08, 0.05), 0.42, 0, 0.8); teeth(lambda q: 26, t, z, 0.22); rumble(t, z, E(t, z), 0.8, 110)
t, z = b["side"], b["crawl"]; road(t, z, E(t, z, 0.03, 0.04), 0.85); q0 = t + 0.55; skid(q0 - 0.05, z, lambda q: np.interp(q, [q0 - 0.05, q0 + 0.2, z], [0, 0.9, 1.0]), 0.62, -0.1, 1.04); hit("plate-heavy-1", q0, 0.4, 1.0)
t, z = b["crawl"], b["valve"]; road(t, z, E(t, z, 0.02, 0.04), 0.35, 0, 0.8); skid(t, z, lambda q: np.interp(q, [t, z], [0.8, 0.9]), 0.36, 0.0, 1.0); teeth(lambda q: 3 + 23 * np.exp(-(q - t) * 1.6), t, z, 0.40); rumble(t, z, E(t, z), 0.7, 110)
# ---------- 5. click: the valve; fluid out; pads off; the wheel rolls ----------
t, k = b["valve"], b["click"]; whoosh(t, 0.12, 0.2); click(k - onset("click-firm-1"), 1.0); thump(k, 0.35, 150, 80, 0.10); fluid(k + 0.04, b["ease"], [(k + 0.04, 0), (k + 0.12, 1), (b["ease"] - 0.1, 0.7), (b["ease"], 0)], 0.75); motor(t, b["ease"], E(t, b["ease"], 0.05, 0.08), 0.10, 100, 100)
t, g_ = b["ease"], b["go"]; road(t, b["roll"], E(t, b["roll"], 0.04, 0.04), 0.35, 0, 0.8); hit("plate-heavy-1", g_, 0.55, 1.1); hit("metal-medium-1", g_ + 0.01, 0.30, 1.3); gas(g_, [(g_, 0.8), (g_ + 0.08, 0.35), (g_ + 0.35, 0)], 0.30, 1800, 7000)
t, z = b["roll"], b["unit"]; road(t, z, E(t, z, 0.05, 0.06), 0.95)
for j, q in enumerate(np.arange(t + 0.1, z, 0.14)): thump(q, 0.13, 84, 54, 0.09); hit("puddle", q, 0.0)
splash(t + 0.25, 0.22, -0.2, 1); splash(t + 0.8, 0.16, 0.3, 2)
# ---------- 6. the box closes, "ABS" ----------
t, z = b["unit"], b["sew"]; whoosh(t + 0.75, 0.26, 0.7); s = t + 1.02; hit("metal-heavy-1", s, 0.42, 1.2); hit("plate-heavy-2", s, 0.40, 1.1); thump(s, 0.35, 96, 52, 0.18); motor(t, z, [(t, 0), (t + 0.15, 0.6), (s, 1), (z - 0.05, 0.9), (z, 0)], 0.17, 92, 108)
for q in np.arange(s + 0.15, z - 0.05, 0.111): hit("click-soft-2", q, 0.12, 1.0)
# ---------- 7. bite, let go, bite again = a sewing machine ----------
t, z = b["sew"], b["bite"]; needle(t, z, 0.72); motor(t, z, E(t, z, 0.02, 0.02), 0.16, 72, 72)
t, z = b["bite"], b["sew2"]; road(t, z, E(t, z, 0.02, 0.02), 0.28, 0, 0.8); pads(t, z, 5, 0.2, 1.0); skid(t, z, lambda q: slide(q - t + 0.2, 5), 0.34)
t, z = b["sew2"], b["line"]; needle(t, z, 0.62); motor(t, z, E(t, z, 0.02, 0.06), 0.16, 72, 72)
# ---------- 8. the pump shoves fluid back, the pedal shudders ----------
t, z = b["line"], b["pump"]; W2 = lambda w, n=0: word("problem2", w, n); p0, a0, b1 = W2("pushes"), W2("fluid"), W2("brakes"); whoosh(t, 0.3, pan0=-0.6, pan1=0.6)
hit("soft-heavy-0", p0 + 0.05, 0.55, 0.7); hit("plate-heavy-1", p0 + 0.07, 0.26, 0.8); fluid(a0 - 0.05, b1 + 0.05, [(a0 - 0.05, 0), (a0 + 0.2, 1), (b1 - 0.1, 0.9), (b1 + 0.05, 0)], 0.55, 0.1, 0.55); hit("plate-heavy-2", b1, 0.42, 0.9); hit("soft-heavy-3", b1, 0.55, 0.9); thump(b1, 0.55, 105, 58, 0.14); creak(b1 + 0.03, 0.45, 0.25, 0.8)
t, z = b["pump"], b["pedal"]; g0, pm = W2("let"), W2("pump"); hit("plate-heavy-1", g0, 0.45, 1.15); gas(g0, [(g0, 0.7), (g0 + 0.08, 0.3), (g0 + 0.35, 0)], 0.20, 1800, 7000); fluid(g0, pm, [(g0, 0), (g0 + 0.1, 0.8), (pm - 0.05, 0.6), (pm, 0)], 0.75, 0.1, 0.65); motor(t, z, [(t, 0), (pm - 0.12, 0), (pm, 1), (z, 1)], 0.40, 96, 112); q0 = pm + 0.02
for n in range(int((z - q0) * 1.9) + 1):   # each shove: out of the box, up the pipe, a kick at the pedal (as in the picture)
    q = q0 + n / 1.9; k = q + 0.62 / 1.9
    if q < z: hit("soft-heavy-4", q, 0.34, 1.3); thump(q, 0.34, 118, 64, 0.10); fluid(q, min(z, q + 0.32), [(q, 0), (q + 0.05, 1), (q + 0.27, 0.8), (q + 0.32, 0)], 0.75, -0.2, 0.85)
    if k < z: hit("plate-heavy-1", k, 0.42, 0.85, 0.2); hit("soft-heavy-3", k, 0.70, 0.8, 0.2); thump(k, 0.70, 92, 50, 0.13, 0.2)
def shudder(t0, t1, gain, g):    # sin(t * 62): about ten kicks a second under the shoe
    for n in range(int(t0 * 62 / (2 * np.pi)), int(t1 * 62 / (2 * np.pi)) + 1):
        q = (n + 0.25) * 2 * np.pi / 62
        if t0 <= q < t1: w = g * gain(q); hit("plate-heavy-1", q, 0.34 * w, 0.85 + 0.06 * (n % 2)); hit("soft-heavy-3", q, 0.55 * w, 0.8); thump(q, 0.6 * w, 92, 52, 0.09); hit("metal-light-3", q + 0.02, 0.10 * w, 0.8, 0.2)
t, z = b["pedal"], b["lift"]; whoosh(t, 0.22); road(t, z, E(t, z, 0.05, 0.05), 0.24, 0, 0.7); shudder(t, z, lambda q: 1.0, 0.95); motor(t, z, E(t, z, 0.03, 0.05), 0.14, 100, 108)
# ---------- 9. it feels broken; the foot comes up; the sofa in the windscreen; foot down ----------
t, z = b["lift"], b["pov"]; road(t, z, E(t, z, 0.05, 0.05), 0.26, 0, 0.7); shudder(t, t + 1.2, lambda q: 1 - ss(q, t + 0.7, t + 1.2), 0.95); creak(t + 0.85, 0.7, 0.20, 1.3); hit("soft-heavy-4", t + 0.95, 0.25, 1.2)
t, z = b["pov"], b["press"]; road(t, z, [(t, 0.6), (z, 1), (z + 0.001, 0)], 0.95); bed(bp(S("wind"), 120, 1400), t, z, [(t, 0.4), (z, 1)], 0.45); put(fade(lp(hn, 3000), 0.01, 0.1), t + 0.38, 0.17, 0.3)
t, z = b["press"], b["swerve"]; road(t, z, E(t, z, 0.03, 0.05), 0.26, 0, 0.7); hit("soft-heavy-0", t + 0.22, 0.85, 0.7); hit("plate-heavy-1", t + 0.24, 0.40, 0.8); thump(t + 0.22, 0.75, 84, 42, 0.25); shudder(t + 0.32, z, lambda q: ss(q, t + 0.3, t + 0.45), 0.95)
# ---------- 10. round the sofa, and to a stop ----------
t, z = b["swerve"], b["steer"]; dur = z - t + 0.1; v = lambda q: np.clip(1 - (q - t) / dur, 0, 1); road(t, z, [(t, 1), (t + 0.6 * dur, 0.6), (t + dur, 0.02), (z, 0)], 0.90); skid(t, z, lambda q: slide(q, 5.0) * v(q) ** 0.6, 0.62, -0.1, 0.96); skid(t, t + 1.3, lambda q: 0.5 * np.sin(np.pi * np.clip((q - t) / 1.3, 0, 1)), 0.32, 0.2, 0.8)
splash(t + 0.55, 0.30, 0.2, 1); s = t + dur; creak(s - 0.18, 0.35, 0.22, 0.7); hit("soft-heavy-2", s, 0.35, 0.6); thump(s, 0.3, 58, 34, 0.3)
# ---------- 11. "just like...": the sofa slides off the lorry (= the start of the clip) ----------
t, z = b["steer"], b["slip"]; road(t, z, E(t, z, 0.04, 0.05), 0.95); splash(t + 0.2, 0.22, -0.2, 1); splash(t + 0.9, 0.18, 0.2, 2); skid(t, z, lambda q: 0.25 * np.ones_like(q), 0.22, 0.1, 0.82)
# the second before frame 1: the lorry comes at the camera and rushes past on the left, the sofa slides off its tail
t = b["slip"]; n = int((END - t) * SR); u = np.linspace(0, 1, n); x = loopnoise(norm(S("diesel"), 0.1), n); put(fade(lp(x, 2400) * (0.35 + 0.65 * u ** 2), 0.02, 0.03), t, 0.75, -0.2); put(fade(norm(bp(noise(n), 180, 2600), 0.08) * (0.25 + 0.75 * u ** 2.5), 0.02, 0.02), t, 0.85, -0.4); whoosh(END - 0.12, 0.55, 0.5, pan0=0.0, pan1=-0.8); creak(t + 0.15, 0.5, 0.30, 0.6); hit("wood-heavy-2", END - 0.62, 0.50, 0.7); hit("wood-light-1", END - 0.45, 0.30, 0.9); rattle(t, END, 14, lambda q: 1, 0.14, "wood-light", (0.7, 1.0)); road(t, END, E(t, END, 0.03, 0.02), 0.6)

# ---------- mix: make room for the voice ----------
v_ = np.zeros(N)
for l in tl["lines"]:
    for w, nx in zip(l["words"], l["words"][1:] + [None]):
        a, z = int((w["start"] - 0.05) * SR), int(((nx["start"] if nx else l["end"]) + 0.05) * SR); v_[max(0, a):min(N, z)] = 1
v_ = np.clip(sosfiltfilt(butter(1, 7 / (SR / 2), output="sos"), v_), 0, 1)[:, None]
mid = sosfiltfilt(butter(2, [450 / (SR / 2), 5200 / (SR / 2)], "band", output="sos"), out, axis=0)
T = np.arange(N) / SR; win = lambda a, z, r=0.02: np.clip((T - a) / r, 0, 1) * np.clip((z - T) / 0.06, 0, 1)
duck = 0.66 - 0.45 * np.maximum(win(b["click"] - 0.01, b["click"] + 0.10), win(b["hit"], b["hit"] + 0.35))   # the click and the crash are the point of their words
out = (out - mid * v_ * duck[:, None]) * (1 - v_ * 0.16)
KEYS = ["hook", "frozen", "crash", "trolley", "sensor", "side", "crawl", "valve", "ease", "roll", "unit", "sew", "bite", "sew2", "line", "pump", "pedal", "lift", "pov", "press", "swerve", "steer", "slip"]
LV = dict(zip(KEYS, [1.0] * len(KEYS))); LV.update(LEVELS)
pts, val = [], []
for k_, nx in zip(KEYS, KEYS[1:] + [None]): z = b[nx] if nx else END; pts += [b[k_] + 0.02, z - 0.02]; val += [LV[k_]] * 2
out = np.tanh(out * np.interp(T, pts, val)[:, None] * 1.25 / 0.82) * 0.82
wavfile.write(sys.argv[2], SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
if "--music" in sys.argv:        # the music steps back for the skids and the crash, and for the click
    p = sys.argv[sys.argv.index("--music") + 1]; sr, m = wavfile.read(p); t = np.arange(len(m)) / sr
    e = np.interp(t, [0, b["stutter"], b["frozen"], b["crash"], b["hit"], b["hit"] + 0.8, b["trolley"], b["valve"] - 0.2, b["valve"], b["click"] + 0.4, b["ease"], b["pov"] - 0.3, b["pov"], b["swerve"], b["slip"], END], [0.4, 0.5, 0.4, 0.5, 0.15, 0.4, 0.9, 0.9, 0.4, 0.5, 1, 1, 0.6, 0.8, 0.8, 0.35]); wavfile.write(p, sr, (m * (e[:, None] if m.ndim == 2 else e)).astype(m.dtype))
if __name__ == "__main__":
    for k_, nx in zip(KEYS, KEYS[1:] + [None]):
        a, z = int(b[k_] * SR), int((b[nx] if nx else END) * SR); s = out[a:z]; print(f"{k_:8s} {b[k_]:6.2f}  rms {20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-6):6.1f}  peak {np.abs(s).max():.2f}")
