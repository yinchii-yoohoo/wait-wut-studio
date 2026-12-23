"""Sound design for the train-wheels clip (23 Dec 2026): every sound is tied to the picture.
The crash is driven by the physics run (src/train/derail.json): each bang is a wheel really hitting something, and the
stone and earth noise follow how many wheels are ploughing. Other cues sit on the spoken word their shot is timed to
(the same words src/train/TrainWheels.tsx uses). Sources: public/sfx/train/CREDITS.md (all CC0) + synthesis.
usage: python music/train_sfx.py timeline.json out.wav [--music music.wav]   (--music: also pulls the music down under the crash)"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, sosfilt, fftconvolve

SR = 44100
HOOK_GAIN = float(sys.argv[sys.argv.index("--hook") + 1]) if "--hook" in sys.argv else 1.4
D = "public/sfx/train/"
tl = json.load(open(sys.argv[1])); END = tl["seconds"]; N = int(np.ceil(END * SR))
L = {l["id"]: l for l in tl["lines"]}
clean = lambda s: "".join(c for c in s.lower() if c.isalpha())
def word(i, w, last=False):
    h = [x["start"] for x in L[i]["words"] if clean(x["text"]).startswith(w)]
    return h[-1] if last else h[0]
st = lambda i: L[i]["start"] - 0.12
# ---- the shots, as in TrainWheels.tsx
b = dict(cans=st("disaster"), roll=word("disaster", "so") - 0.06, lip=st("constraint"), outer=st("problem1"), climb=st("problem2"), cone=st("fix1"), cups=word("fix1", "like") - 0.08, slide=st("read"),
         fat=word("read", "one") - 0.06, thin=[x["start"] for x in L["read"]["words"] if x["text"] == "the"][-1] - 0.06, turn=st("fix2"), wobble=st("problem3"),
         sway=word("problem3", "make") - 0.05, damper=st("payoff"), swap=word("payoff", "but") - 0.08, loop=word("payoff", "tin") - 0.25)
rng = np.random.default_rng(24)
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

# ---------- 1. the crash (picture time t = simulation time - 0.5) ----------
sim = json.load(open("src/train/derail.json")); F = np.array(sim["frames"]); names = sim["names"]; fps = sim["fps"]; T0 = 0.5
CUT = b["cans"]
W = [i for i, n in enumerate(names) if n[-2] == "w"]; Z = F[:, W, 2]; tt = np.arange(len(F)) / fps - T0
acc = np.gradient(np.gradient(Z, 1 / fps, axis=0), 1 / fps, axis=0)
near = np.array([1.0, 0.8, 0.5, 0.32, 0.22])                       # the front carriage is the one beside the camera
k_ev = 0; HITS = [0.10, 0.81, 3.32]
for car in range(5):
    ix = [k for k, i in enumerate(W) if names[i][1] == str(car)]; a = np.maximum(acc[:, ix], 0).max(1); zc = Z[:, ix].min(1)
    for k in range(4, len(a) - 4):
        if a[k] < 85 or a[k] < a[max(0, k - 5):k + 6].max() or tt[k] > CUT: continue
        t = tt[k]; g = near[car] * min(1.0, (a[k] / 260) ** 0.8); pan = float(np.clip(0.25 - car * 0.22, -0.7, 0.4)); j = k_ev % 5; k_ev += 1
        if t < -1.2: continue
        if g > 0.45 and t >= 0: HITS.append(t)
        soil = zc[k] < -0.35
        def both(n, g, r):
            hit(n, t, g, r, pan)
            if t < 0: put(fade(pitch(norm(S(n)), r), 0.0005, 0.03), END + t, g, pan)
        if soil: both(f"soft-heavy-{j}", 0.6 * g, 0.6); both(f"punch-heavy-{j}", 0.34 * g, 0.7)
        else: both(f"metal-heavy-{j}", 0.55 * g, 0.5 + 0.06 * (k_ev % 3)); both(f"plate-heavy-{j}", 0.36 * g, 0.62 + 0.05 * (k_ev % 4)); both(f"wood-heavy-{j}", 0.3 * g, 0.6)
# how hard the train ploughs: stones first, then earth
gx = np.arange(0, CUT + 0.4, 1 / fps); kk = np.clip(((gx + T0) * fps).astype(int), 0, len(F) - 1); nw = np.repeat(near, 4)
off = np.clip((0.38 - Z) / 0.12, 0, 1); soilw = np.clip((-0.25 - Z) / 0.5, 0, 1)
stone = ((off * (1 - soilw)) * nw).sum(1)[kk]; earth = ((off * soilw) * nw).sum(1)[kk]; stone /= stone.max(); earth /= earth.max()
n = int((CUT + 0.4) * SR); ti = np.arange(n) / SR; stone, earth = np.interp(ti, gx, stone), np.interp(ti, gx, earth)
tail = np.interp(ti, [0, CUT - 0.02, CUT + 0.3], [1, 1, 0])
# spray: thousands of small grains cut from real gravel
g1 = np.concatenate([hp(S("gravel-1"), 300), hp(S("gravel-2"), 300)]); y = np.zeros(n + SR)
for _ in range(2600):
    t = rng.random() * (CUT + 0.2); i = int(t * SR); p = stone[min(i, n - 1)] + 0.45 * earth[min(i, n - 1)]
    if rng.random() > p: continue
    m = int((0.03 + 0.09 * rng.random()) * SR); s = rng.integers(0, len(g1) - 2 * m); q = fade(pitch(g1[s:s + 2 * m], 0.75 + 0.7 * rng.random())[:m], 0.002, 0.02); y[i:i + len(q)] += q / (np.abs(q).max() + 0.02) * (0.3 + 0.7 * rng.random()) ** 2
y = lp(y[:n], 6500) * tail
duck = np.ones(n)                                                     # the spray steps back for a moment under every big hit
for t in HITS: i = max(0, int(t * SR)); q = min(n - i, int(0.16 * SR)); duck[i:i + q] = np.minimum(duck[i:i + q], np.linspace(0.3, 1, int(0.16 * SR))[:q])
y *= duck; put(norm(y, 0.085), 0, 0.42, 0.15); put(norm(np.roll(y, 700), 0.085) * tail, 0, 0.22, -0.5)
put(norm(lp(noise(n), 190, 3) * (0.35 * stone + earth) * tail, 0.12), 0, 0.95)                        # the ground shaking
put(norm(bp(noise(n), 180, 900) * (0.3 * stone + earth) * tail, 0.05), 0, 0.45, 0.1)                   # earth tearing
gr = norm(lp(S("groan")[: int(2.0 * SR)], 5000)); x = fade(pitch(gr, 0.52), 0.25, 0.8); put(x, 0.75, 0.13, -0.2)  # steel bending
sq = norm(S("squeal")[int(0.78 * SR):int(1.8 * SR)]); put(fade(pitch(sq, 0.72), 0.04, 0.35), 0.12, 0.11, 0.25)     # wheels scraping off the rail
# the three big moments: off the rails, the lean, down the bank
bm = norm(S("boom")[int(0.74 * SR):int(2.6 * SR)]); bu = norm(S("burst")[int(0.76 * SR):int(1.9 * SR)])
for t, g in ((0.10, 0.55), (0.81, 0.7), (3.32, 1.0)):
    put(fade(bm, 0.002, 0.9), t, 0.42 * g); put(fade(lp(bu, 2600), 0.002, 0.5), t, 0.26 * g); thump(t, 0.62 * g)
hit("plate-heavy-0", 0.10, 0.4, 0.5); hit("plate-heavy-3", 0.81, 0.42, 0.45); hit("mining-1", 0.82, 0.14, 0.55)
# the train itself: running, then dying away as it digs in; and the same running train arriving at the very end (the loop)
run = lambda t0, t1, pts, g, s: (bed(S("bed-between-cars"), t0, t1, pts, g, 0, 1, s), bed(S("bed-joints"), t0, t1, pts, g * 0.9, 0.1, 1.06, s))
span = END - b["loop"]; run(b["loop"], END, [(b["loop"], 0.35), (END, 1.0)], 0.9, 2.0); run(0, 2.2, [(0, 1.0), (0.5, 0.75), (2.2, 0)], 0.9, 2.0 + span)
# the horn: a two-tone warning that starts just before frame 1, so the loop is one sound
def horn(dur):
    k = np.arange(int(dur * SR)) / SR; v = np.zeros(len(k)); dop = 1 + 0.012 * np.linspace(0, 1, len(k))
    for f, a in ((311, 1), (370, 0.9), (155.5, 0.35)):
        for h in range(1, 15): v += a * np.sin(2 * np.pi * np.cumsum(f * h * dop * (1 + 0.0015 * np.sin(2 * np.pi * 5.1 * k))) / SR + h * 1.7) * h ** -0.85 * np.exp(-((h * f - 1150) / 1500) ** 2)
    v = v * (1 + 0.05 * lp(noise(len(k)), 60)); e = np.minimum(1, k / 0.07) * np.minimum(1, (dur - k) / 0.16); return norm(np.tanh(1.3 * norm(v * e)))
def rev(x, d=0.9, m=0.25):
    q = int(d * SR); y = np.concatenate([x, np.zeros(q)]); w = fftconvolve(x, noise(q) * np.exp(-np.arange(q) / SR * 6 / d) * 0.02); y[: len(w)] += m * w; return y
h = rev(horn(0.95)); put(h, -0.62, 0.17, 0.1, wrap=True)

# ---------- 2. quiet steel: the plain wheelset, then tin cans ----------
def air(t0, t1, g=0.05):
    bed(hp(S("wind"), 120), t0, t1, [(t0, 0), (t0 + 0.12, 1), (t1 - 0.1, 1), (t1, 0)], g)
def rolling(t0, t1, v, g, pts=None, bright=1.0, joint=0.0):
    """steel wheel on rail: low rumble + a steel hiss, speed v m/s"""
    # a real train recording, slowed down for a slow wheel, with the top taken off (synthetic hiss sounded like static)
    n = int((t1 - t0) * SR); k = np.arange(n) / SR; rr = float(np.clip(0.42 + 0.1 * v, 0.45, 0.9)); src = S("bed-between-cars")
    y = loopnoise(np.roll(pitch(norm(src, 0.1), rr), -int((t0 * 0.37 % 3) * SR)), n); y = lp(y, 900 + 420 * v * bright, 2)
    ring = loopnoise(pitch(hp(S("bed-joints"), 900), rr), n) * (0.55 + 0.45 * np.sin(v / 0.43 * k)); y = y + norm(lp(ring, 1500 + 500 * v), 0.022) * bright
    e = env(t0, t1, pts or [(t0, 0), (t0 + 0.08, 1), (t1 - 0.06, 1), (t1, 0)])[:n]; m = min(len(e), len(y)); put(y[:m] * e[:m], t0, g)
    if joint:
        for j, t in enumerate(np.arange(t0 + 0.35, t1 - 0.1, joint)):
            for d, q in ((0, 1), (0.085, 0.8)): hit(f"metal-medium-{j % 5}", t + d, 0.12 * q, 0.62); hit(f"wood-heavy-{j % 5}", t + d, 0.16 * q, 0.7)
tin = word("disaster", "tin") - 0.1
air(b["cans"], b["lip"]); rolling(b["cans"], tin, 0.7, 0.75); hit("metal-medium-2", b["cans"] + 0.03, 0.16, 0.7)
c1 = norm(S("can-1")[int(0.76 * SR):int(1.5 * SR)]); c2 = norm(S("can-2")[int(0.8 * SR):int(1.12 * SR)])
put(fade(c2, 0.001, 0.05), tin - 0.02, 0.34, -0.2); put(fade(c1, 0.001, 0.2), tin + 0.02, 0.26, 0.2)
for d, j, p in ((0.0, 0, -0.4), (0.09, 2, 0.4), (0.21, 3, -0.2), (0.36, 1, 0.3)): hit(f"tin-medium-{j}", tin + d, 0.34 * (1 - d * 1.6), 0.9 + 0.08 * j, p)
nn = int((b["roll"] - tin) * SR); kk2 = np.arange(nn) / SR; tr = bp(noise(nn), 1700, 5200) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3.1 * kk2))) ; put(fade(norm(tr, 0.035), 0.05, 0.08), tin, 0.5)   # ribs rattling along the rail
# the cans roll straight on, the rails bend away, they drop onto the sleepers and rattle on
dr = L["disaster"]["words"][-1]["start"] + 0.12; ln = dr + 0.187; nn = int((ln - b["roll"]) * SR); kk2 = np.arange(nn) / SR
tr = bp(noise(nn), 1500, 5000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 4.4 * kk2))); put(fade(norm(tr, 0.05), 0.03, 0.03), b["roll"], 0.55); rolling(b["roll"], ln, 3.1, 0.7)
for d, g in ((0.0, 1.0), (0.21, 0.55), (0.42, 0.3)):
    for j, p in ((0, -0.4), (3, 0.4)): hit(f"tin-medium-{j}", ln + d, 0.5 * g, 0.72 + 0.05 * j, p); hit(f"plate-heavy-{j}", ln + d, 0.3 * g, 0.95, p)
    hit("soft-heavy-0", ln + d, 0.3 * g, 0.8)
for t in np.arange(ln + 0.08, b["lip"] - 0.05, 0.65 / 3.0): hit(f"tin-medium-{int(t * 7) % 5}", t, 0.16, 0.85, 0.2)
# ---------- 3. the lip ----------
whoosh(b["lip"], 0.2); air(b["lip"], b["outer"]); rolling(b["lip"], b["outer"], 0.6, 0.7)
lw = word("constraint", "lip"); LATER = lambda: (shing(lw - 0.12, 0.5, True, 0.16), hit("metal-medium-2", lw + 0.3, 0.3, 0.8, 0.2), hit("metal-light-1", lw + 0.3, 0.16, 0.8, 0.3))   # the lip slides out and clicks home
# ---------- 4. grinding round the tight bend ----------
t0, t1 = b["outer"], b["cone"]; whoosh(t0, 0.22, pan0=0.6, pan1=-0.6); air(t0, b["cone"]); rolling(t0, word("problem2", "climb") + 0.55, 2.2, 0.95)
TC = word("problem2", "climb") - 0.12; LAND = TC + 0.718   # the lip starts to climb; the wheels hit the stones (runOff in demo.tsx)
gs = t0 + 1.08; t1 = LAND - 0.12; n = int((t1 - gs) * SR); k = np.arange(n) / SR; u = np.clip(k / 1.3, 0, 1)
sput = np.interp(k, np.arange(0, k[-1] + 0.02, 0.012), 0.35 + 0.65 * rng.random(len(np.arange(0, k[-1] + 0.02, 0.012))))
put(fade(norm(bp(noise(n), 2600, 9500) * sput * u, 0.07), 0.05, 0.03), gs, 0.32, -0.35)                 # sparks
put(fade(norm(bp(noise(n), 420, 1500) * (0.6 + 0.4 * sput) * u, 0.06), 0.05, 0.03), gs, 0.42, -0.3)       # steel dragging
s = norm(S("squeal")[int(3.1 * SR):int(4.8 * SR)]); s = np.concatenate([fade(pitch(s, 0.8), 0.15, 0.3), np.zeros(SR * 4)]); s = s + np.roll(fade(pitch(s[: int(2.2 * SR)], 0.9), 0.2, 0.3).tolist() + [0] * (len(s) - len(pitch(s[: int(2.2 * SR)], 0.9))), int(1.55 * SR))
put(fade(s[:n], 0.02, 0.04) * u[: len(s[:n])], gs, 0.24, -0.4)
for _ in range(70):
    t = gs + 0.4 + rng.random() * (t1 - gs - 0.5); m = int(0.012 * SR); put(fade(hp(noise(m), 4000) * np.exp(-np.arange(m) / m * 5), 0.0003, 0.003), t, 0.05 * rng.random(), -0.5 + 0.3 * rng.random())
# the lip climbs: a rising scrape, a breath of near silence at the top, then both wheels drop into the stones and plough on
n = int(0.42 * SR); u = np.linspace(0, 1, n); put(fade(norm(bp(noise(n), 700, 3800) * (0.3 + 0.7 * u) * (0.7 + 0.3 * np.sin(2 * np.pi * 38 * u))), 0.03, 0.05), TC, 0.17, -0.1)
hit("metal-medium-4", TC + 0.3, 0.2, 0.7, -0.1)
for d, g, p in ((-0.06, 0.6, 0.35), (0.0, 1.0, -0.3), (0.24, 0.35, 0.1)):
    j = int(abs(d) * 50) % 5; hit(f"metal-heavy-{j}", LAND + d, 0.55 * g, 0.55, p); hit(f"plate-heavy-{j}", LAND + d, 0.34 * g, 0.62, p); hit(f"soft-heavy-{j}", LAND + d, 0.42 * g, 0.65, p)
thump(LAND, 0.6, 78, 36, 0.45); g2 = b["cone"] - LAND + 0.15
for _ in range(210):
    t = LAND + g2 * rng.random() ** 1.7; m = int((0.03 + 0.08 * rng.random()) * SR); q0 = rng.integers(0, len(g1) - 2 * m); q = fade(pitch(g1[q0:q0 + 2 * m], 0.7 + 0.6 * rng.random())[:m], 0.002, 0.02); put(q / (np.abs(q).max() + 0.02), t, 0.11 * (0.3 + 0.7 * rng.random()) ** 2 * (1 - 0.6 * (t - LAND) / g2), rng.random() * 1.2 - 0.6)
rolling(LAND, b["cone"], 1.0, 0.5)
# ---------- 5. the wheel grows its slope; paper cups ----------
def shing(t, dur=0.62, up=True, g=0.2):
    n = int(dur * SR); k = np.arange(n) / SR; u = k / dur; x = np.zeros(n); q = u if up else 1 - u
    for f in (520, 787, 1213, 1931, 2760): x += np.sin(2 * np.pi * np.cumsum(f * (0.8 + 0.4 * q)) / SR) * f ** -0.35
    x = norm(x * np.sin(np.pi * np.clip(u * 0.62, 0, 1)) ** 2) + 0.5 * norm(bp(noise(n), 2500, 8000) * u ** 2); put(fade(x, 0.02, 0.05), t, g * 0.42)
LATER(); sec = word("fix1", "secretly"); air(b["cone"], b["cups"]); rolling(b["cone"], b["cups"], 0.6, 0.6); shing(sec - 0.05); hit("metal-heavy-2", sec + 0.5, 0.34, 0.75); hit("metal-light-0", sec + 0.5, 0.14, 0.7); thump(sec + 0.5, 0.16, 90, 60, 0.25)
t0, t1 = b["cups"], b["slide"]; air(t0, t1, 0.06); n = int((t1 - t0) * SR); k = np.arange(n) / SR
put(fade(norm(bp(noise(n), 260, 1500) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.386 / (2 * np.pi * 0.0385) * k)), 0.05), 0.04, 0.06), t0, 0.62, 0.1)   # hollow paper rolling on sticks
hit("wood-light-1", t0 + 0.02, 0.3, 0.8); hit("soft-heavy-1", t0 + 0.02, 0.1, 1.6)
for j, t in enumerate(np.arange(t0 + 0.16, t1 - 0.08, 0.09 / 0.386)): hit(f"wood-light-{j % 5}", t, 0.15, 1.15 + 0.05 * (j % 3), 0.2)
# ---------- 6. sliding outwards: fat part, thin part ----------
sl = word("read", "slides"); whoosh(b["slide"], 0.2); air(b["slide"], b["turn"]); rolling(b["slide"], b["turn"], 3.4, 0.85)
n = int(0.95 * SR); u = np.linspace(0, 1, n); put(fade(norm(bp(noise(n), 900, 4200) * np.sin(np.pi * u) ** 1.2, 0.07), 0.03, 0.08), sl - 0.08, 0.5, -0.3); shing(sl - 0.05, 0.9, True, 0.12)
hit("metal-heavy-1", sl + 0.86, 0.26, 0.8, -0.3); hit("soft-heavy-2", sl + 0.86, 0.2, 0.9)
def note(t, f, g, pan):
    k = np.arange(int(0.7 * SR)) / SR; put(fade((np.sin(2 * np.pi * f * k) + 0.4 * np.sin(2 * np.pi * 2.01 * f * k) + 0.15 * np.sin(2 * np.pi * 5.4 * f * k) * np.exp(-k * 25)) * np.exp(-k * 7), 0.002, 0.05), t, g, pan)
fatw, thinw = word("read", "fat"), word("read", "thin")
hit("metal-medium-1", b["fat"] + 0.02, 0.14, 0.9); note(fatw, 220, 0.13, -0.3); note(fatw, 110, 0.12, -0.3); hit("metal-medium-3", b["thin"] + 0.02, 0.14, 1.1); note(thinw, 440, 0.11, 0.3)
# ---------- 7. it turns itself: clean, easy rolling ----------
whoosh(b["turn"], 0.22); air(b["turn"], b["wobble"]); rolling(b["turn"], b["wobble"], 4.6, 0.95, bright=0.8, joint=0.95); shing(word("fix2", "turns"), 0.55, True, 0.1); hit("metal-light-2", word("fix2", "itself") + 0.12, 0.13, 0.8)
# ---------- 8. wobble: the wheels bang left, right, left, right ----------
w0, sw, d0, sp = b["wobble"], b["sway"], b["damper"], b["swap"]; whoosh(w0, 0.28, pan0=0.6, pan1=-0.6)
bed(S("bed-joints"), w0, sp, [(w0, 0.2), (w0 + 0.15, 0.8), (d0, 1.0), (d0 + 0.3, 0.9), (word("payoff", "too"), 0.45), (sp - 0.05, 0.4), (sp, 0)], 1.0, 0, 1.12)
bed(S("bed-between-cars"), w0, sp, [(w0, 0.2), (w0 + 0.15, 0.8), (d0, 1), (sp - 0.05, 0.6), (sp, 0)], 0.8)
bed(S("bed-clanks"), w0, d0 + 0.8, [(w0, 0.1), (word("problem3", "fast"), 0.5), (d0, 1), (d0 + 0.8, 0)], 0.55, 0, 1.0, 0.4)
F_ = 2.5 * 2 * np.pi; ss = lambda a, z, t: (lambda q: q * q * (3 - 2 * q))(np.clip((t - a) / (z - a), 0, 1)); too = word("payoff", "too")
for q in range(-5, 400):
    for ph, a, z in ((1.1, w0 + 0.1, sw), (0.0, sw, d0), (1.1, d0, sp)):
        t = (np.pi / 2 + q * np.pi + ph) / F_
        if not a <= t < z: continue
        k_ = (0.35 + 0.65 * ss(w0, word("problem3", "wobble") + 0.1, t)) if t < d0 else 1 - ss(d0 + 0.25, too, t)
        if k_ < 0.06: continue
        side = 1 if q % 2 == 0 else -1; j = q % 5
        hit(f"metal-heavy-{j}", t, 0.62 * k_, 0.58, 0.65 * side); hit(f"plate-heavy-{j}", t, 0.36 * k_, 0.7, 0.65 * side); thump(t, 0.24 * k_, 85, 48, 0.18, 0.3 * side)
bed(S("pass-by"), sw, d0, [(sw, 0.25), (d0 - 0.05, 1.1), (d0, 0)], 0.75); gr2 = fade(pitch(gr, 0.7)[: int(1.7 * SR)], 0.2, 0.2); put(gr2, sw, 0.08)
# ---------- 9. the shock absorber calms it; then plain wheels again ----------
whoosh(d0, 0.24)
for q in range(4):
    t = d0 + 0.32 + q * 0.4; n = int(0.3 * SR); u = np.linspace(0, 1, n); put(norm(bp(noise(n), 700, 3400) * np.sin(np.pi * u) ** 1.5), t, 0.13 * (1 - q * 0.2), 0.1)   # oil pushed through the damper
hit("soft-heavy-3", too + 0.1, 0.4, 0.8); hit("metal-medium-0", too + 0.1, 0.12, 0.6)
sw2 = word("payoff", "swap"); air(sp, b["loop"]); rolling(sp, b["loop"], 0.6, 0.6); shing(sw2 + 0.16, 0.6, False, 0.18); hit("metal-heavy-3", sw2 + 0.7, 0.32, 0.6); hit("tin-medium-2", sw2 + 0.72, 0.2, 0.8); thump(sw2 + 0.7, 0.3, 70, 40, 0.35)

# ---------- mix: make room for the voice ----------
v = np.zeros(N)
for l in tl["lines"]:
    for w, nx in zip(l["words"], l["words"][1:] + [None]):
        a, z = int((w["start"] - 0.05) * SR), int(((nx["start"] if nx else l["end"]) + 0.05) * SR); v[max(0, a):min(N, z)] = 1
v = np.clip(sosfiltfilt(butter(1, 7 / (SR / 2), output="sos"), v), 0, 1)[:, None]
mid = sosfiltfilt(butter(2, [450 / (SR / 2), 5200 / (SR / 2)], "band", output="sos"), out, axis=0)
hook = np.interp(np.arange(N) / SR, [0, CUT, CUT + 0.2, END], [1, 1, 0, 0])[:, None]
out = (out - mid * v * (0.6 * hook + 0.72 * (1 - hook))) * (1 - v * (0.08 * hook + 0.22 * (1 - hook)))
out *= HOOK_GAIN * hook + 1.12 * (1 - hook); out = np.tanh(out / 0.82) * 0.82
wavfile.write(sys.argv[2], SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
if "--music" in sys.argv:                                             # the crash plays almost alone; the music comes in after it
    p = sys.argv[sys.argv.index("--music") + 1]; sr, m = wavfile.read(p); t = np.arange(len(m)) / sr
    e = np.interp(t, [0, CUT - 0.1, CUT + 0.6, b["wobble"], b["sway"] + 0.3, d0 + 0.4, too, b["loop"], END], [0.12, 0.12, 1, 1, 0.55, 0.55, 1, 0.9, 0.12]); wavfile.write(p, sr, (m * (e[:, None] if m.ndim == 2 else e)).astype(m.dtype))
print("train sfx", sys.argv[2], "events", k_ev, "peak %.2f" % np.abs(out).max(), {k: round(float(x), 2) for k, x in b.items()})
