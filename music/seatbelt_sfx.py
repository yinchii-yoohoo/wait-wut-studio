"""Sound design for the seatbelt-lock clip (24 Dec 2026): every sound is tied to the picture (the times come from the same spoken
words and the same movements as src/belt/SeatbeltLock.tsx). Sources: public/sfx/train/CREDITS.md (all CC0) + synthesis.
usage: python music/seatbelt_sfx.py timeline.json out.wav [--music music.wav]"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, sosfilt, fftconvolve

SR = 44100
D = "public/sfx/train/"
tl = json.load(open(sys.argv[1])); END = tl["seconds"]; N = int(np.ceil(END * SR))
L = {l["id"]: l for l in tl["lines"]}
clean = lambda s: "".join(c for c in s.lower() if c.isalpha())
word = lambda i, w: next(x["start"] for x in L[i]["words"] if clean(x["text"]).startswith(w))
st = lambda i: L[i]["start"] - 0.12
# ---- the shots, as in SeatbeltLock.tsx
b = dict(crash=st("disaster"), throw=word("disaster", "throw") - 0.05, radio=st("constraint"), pillar=st("fix1"), reel=word("fix1", "belt") - 0.1, gentle=st("read"), yank=word("read", "yank") - 0.1, nose=st("problem1"), ball=st("fix2"),
         loose=st("problem2"), bang=st("fix3"), snap=word("fix3", "snaps") - 0.3, ribs=st("problem3"), give=st("fix4"), soft=word("fix4", "you") - 0.1, test=st("payoff"))
rng = np.random.default_rng(26)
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
def cabin(t0, t1, g=0.05): bed(lp(S("wind"), 900), t0, t1, E(t0, t1, 0.1, 0.08), g * 1.9)
def hollow(t0, t1, g=0.075): bed(bp(S("wind"), 70, 420), t0, t1, E(t0, t1, 0.08, 0.06), g)   # inside the pillar
def webbing(t0, t1, speed, g, bright=1.0, pan=-0.2):
    """belt running through the ring: a soft zip whose pitch and loudness follow its speed (0..1 function of 0..1)"""
    n = int((t1 - t0) * SR); u = np.linspace(0, 1, n); v = np.clip(np.array([speed(q) for q in u[::200]]), 0, 1); v = np.interp(u, u[::200], v)
    ph = np.cumsum(60 + 260 * v) / SR; rib = 0.55 + 0.45 * np.sin(2 * np.pi * ph) ; a = bp(noise(n), 500, 2400) * (1 - v) * 0.8 + bp(noise(n), 1100, 6500) * v * bright
    put2(fade(norm(a * rib * v ** 1.2, 0.08), 0.01, 0.012), t0, g, pan)
def clunk(t, g=1.0, pan=0.0, r=1.0):
    """the reel locking: a steel pawl dropping into teeth inside a hollow pillar"""
    for n, a, q in (("metal-heavy-1", .55, .82), ("plate-heavy-2", .34, .9), ("metal-medium-0", .30, 1.0), ("soft-heavy-1", .42, .85), ("wood-heavy-2", .3, .7)):
        x = pitch(norm(S(n)), q * r); put2(fade(x, 0.0004, 0.03), t, a * g, pan)
    k = np.arange(int(0.16 * SR)) / SR; x = np.sin(2 * np.pi * np.cumsum(62 + 60 * np.exp(-k * 40)) / SR) * np.exp(-k * 24); put2(fade(x, 0.001, 0.02), t, 0.5 * g, pan)
def twang(t, g=0.2, pan=-0.2):   # the belt gone tight
    k = np.arange(int(0.34 * SR)) / SR; x = (np.sin(2 * np.pi * 96 * k) + 0.6 * np.sin(2 * np.pi * 193 * k + 1) + 0.3 * np.sin(2 * np.pi * 291 * k)) * np.exp(-k * 13); put2(fade(x + 0.25 * bp(noise(len(k)), 300, 1500) * np.exp(-k * 40), 0.001, 0.03), t, g, pan)
def creak(t, dur, g, r=0.62, pan=0.0):
    x = norm(lp(S("squeal")[int(3.1 * SR):int(4.8 * SR)], 2400)); x = pitch(x, r)[: int(dur * SR)]; put(fade(x, dur * 0.35, dur * 0.4), t, g * 0.5, pan)
    n = int(dur * SR); y = np.zeros(n)               # fibres giving, one by one
    for q in np.sort(rng.random(int(26 * dur))): i = int(q * (n - 400)); y[i:i + 300] += noise(300) * np.exp(-np.arange(300) / 45) * rng.random()
    put(fade(norm(bp(y, 500, 3200)), 0.03, 0.05), t, g * 0.4, pan)
def rustle(t, dur, g, pan=0.0):  # nylon jacket
    n = int(dur * SR); u = np.linspace(0, 1, n); m = np.interp(u, np.linspace(0, 1, 26), rng.random(26)) ** 1.6; put(fade(norm(bp(noise(n), 1500, 7500) * m * np.sin(np.pi * u) ** 0.8, 0.06), 0.02, 0.05), t, g, pan)
def ticks(times, g, r=1.0, pan=0.1, kind="metal-light"):
    for j, t in enumerate(times): hit(f"{kind}-{j % 5}", t, g * (0.8 + 0.4 * rng.random()), r * (0.96 + 0.08 * rng.random()), pan)
def spin(t0, t1, rate, g, r=1.5):
    """the free reel: little light ticks and a soft bearing whirr; rate(u) = ticks a second"""
    t, out_ = t0, []
    while t < t1: q = max(2.0, rate((t - t0) / (t1 - t0))); out_.append(t); t += 1 / q
    ticks(out_, g, r, 0.05); n = int((t1 - t0) * SR); u = np.linspace(0, 1, n); v = np.array([rate(q) for q in u[::400]]); v = np.interp(u, u[::400], v) / max(v.max(), 1e-6); put(fade(norm(bp(noise(n), 260, 1500) * (0.3 + 0.7 * v), 0.03), 0.06, 0.08), t0, g * 2.2, 0.0)

# ---------- 1. the yank: it runs, it stops dead, and again ----------
LOCK = 0.5; cabin(0, b["crash"], 0.06)
webbing(LOCK - 0.62, LOCK, lambda u: u ** 1.1, 0.75, 1.0); clunk(LOCK, 1.0, -0.15); twang(LOCK + 0.004, 0.32)
for a, w, g in ((.26, .46, .95), (1.22, .50, .7), (2.0, .52, .75)):
    t = LOCK + a; webbing(t + 0.02, t + w * 0.45, lambda u: 0.55 * np.sin(np.pi * u), 0.24, 0.7); webbing(t + w * 0.5, t + w, lambda u: u, 0.5); clunk(t + w, g, -0.15, 1.02); twang(t + w + 0.004, 0.26 * g)
# ---------- 2. the crash, then slow motion through the windscreen ----------
HIT = word("disaster", "crash") + 0.1; n = int((HIT - b["crash"]) * SR); u = np.linspace(0, 1, n); whoosh(b["crash"], 0.25)
put(fade(norm(lp(noise(n), 260, 3) * u ** 1.4, 0.1), 0.05, 0.004), b["crash"], 0.85, -0.4); put(fade(norm(bp(noise(n), 500, 3600) * u ** 2.2, 0.06), 0.05, 0.004), b["crash"], 0.6, -0.3)
bm = norm(S("boom")[int(0.74 * SR):int(2.6 * SR)]); bu = norm(S("burst")[int(0.76 * SR):int(1.9 * SR)])
put(fade(bm, 0.001, 0.9), HIT, 0.5); put(fade(lp(bu, 3200), 0.001, 0.5), HIT, 0.42); thump(HIT, 0.9, 82, 32, 0.7)
for d, g in ((0, 1), (0.05, .7), (0.12, .6), (0.21, .4), (0.33, .25)):
    j = int(d * 40) % 5; hit(f"metal-heavy-{j}", HIT + d, 0.6 * g, 0.55 + d, 0.3); hit(f"plate-heavy-{j}", HIT + d, 0.55 * g, 0.62 + d, -0.2); hit(f"tin-medium-{j}", HIT + d, 0.3 * g, 0.6, 0.1)
hit("mining-1", HIT + 0.02, 0.3, 0.7); gr = norm(lp(S("groan")[: int(2.0 * SR)], 4000)); put(fade(pitch(gr, 1.1)[: int(0.6 * SR)], 0.01, 0.3), HIT + 0.04, 0.2)
def glass(t, g, big=1.0):
    y = np.zeros(int(1.5 * SR))
    for _ in range(int(130 * big)):
        q = rng.random() ** 2.6 * 1.1; i = int(q * SR); m = int((0.02 + 0.09 * rng.random()) * SR); k = np.arange(m) / SR; f = 2300 + 5600 * rng.random(); y[i:i + m] += (np.sin(2 * np.pi * f * k) + 0.5 * np.sin(2 * np.pi * f * 1.51 * k)) * np.exp(-k * (45 + 60 * rng.random())) * rng.random() * (1 - q / 1.4)
    k = np.arange(int(0.05 * SR)) / SR; c = bp(noise(len(k)), 1400, 9000) * np.exp(-k * 90); y[: len(c)] += c / np.abs(c).max() * 6; put(fade(norm(y), 0.0003, 0.2), t, g, 0.05)
SCREEN = word("disaster", "windscreen") + 0.12; t0 = b["throw"]; n = int((SCREEN - t0) * SR); u = np.linspace(0, 1, n)
put(fade(norm(lp(noise(int((b["radio"] - t0) * SR)), 120, 3), 0.1), 0.05, 0.2), t0, 0.6); put(fade(norm(bp(noise(n), 200, 1300) * u ** 1.8, 0.07), 0.05, 0.01), t0, 0.7); put(fade(pitch(gr, 0.42)[: int(1.7 * SR)], 0.1, 0.4), t0, 0.12)
webbing(t0, SCREEN, lambda q: 0.35 + 0.3 * q, 0.35, 0.5)
glass(SCREEN, 0.55); hit("punch-heavy-1", SCREEN, 0.7, 0.62); hit("soft-heavy-0", SCREEN, 0.6, 0.6); thump(SCREEN, 0.7, 74, 34, 0.5); [hit(f"wood-heavy-{j}", SCREEN + 0.01 * j, 0.25, 0.8) for j in (0, 3)]
# ---------- 3. stuck, reaching for the radio ----------
whoosh(b["radio"], 0.22, pan0=0.6, pan1=-0.6); cabin(b["radio"], b["pillar"], 0.07)
clunk(b["radio"] + 0.42, 0.7, 0.3); rustle(b["radio"] + 0.15, 0.45, 0.16, -0.2)
for q in (0.874, 1.62, 2.37): t = b["radio"] + (q - 0.3) / 0.8; creak(t - 0.22, 0.55, 0.34, 0.6, 0.35)
# ---------- 4. into the pillar: the reel turns freely ----------
def shing(t, dur=0.6, g=0.2):
    n = int(dur * SR); k = np.arange(n) / SR; q = k / dur; x = np.zeros(n)
    for f in (520, 787, 1213, 1931, 2760): x += np.sin(2 * np.pi * np.cumsum(f * (0.8 + 0.4 * q)) / SR) * f ** -0.35
    put(fade(norm(x * np.sin(np.pi * np.clip(q * 0.62, 0, 1)) ** 2), 0.02, 0.05), t, g * 0.42)
cabin(b["pillar"], b["reel"], 0.05); shing(b["pillar"] + 0.15, 0.9, 0.24); whoosh(b["reel"], 0.16)
spin(b["pillar"] + 0.5, b["gentle"], lambda u: 7 + 15 * np.sin(np.pi * min(1, u * 1.05)) ** 0.8, 0.17); spin(b["gentle"], b["yank"], lambda u: 5 + 13 * np.sin(np.pi * u), 0.19)
hollow(b["reel"], b["nose"], 0.11); spin(b["yank"], Y0 := word("read", "swings") - 0.12, lambda u: 5.0, 0.1)
# ---------- 5. the yank inside: the hook flies out and bites ----------
Y = word("read", "swings") - 0.12; JAM = Y + 0.16
webbing(Y - 0.02, JAM, lambda u: u, 0.55, 1.0, 0.1); hit("metal-medium-2", Y + 0.05, 0.22, 1.3, 0.1); clunk(JAM, 1.05, 0.0, 0.95); twang(JAM + 0.01, 0.2, 0.0)
# ---------- 6. the nose folds in slow motion; the ball rolls ----------
whoosh(b["nose"], 0.25); H2 = b["nose"] + 0.6; n = int((H2 - b["nose"]) * SR); u = np.linspace(0, 1, n); put(fade(norm(lp(noise(n), 200, 3) * u, 0.09), 0.04, 0.01), b["nose"], 0.7)
put(fade(pitch(bm, 0.55)[: int(2.4 * SR)], 0.004, 1.2), H2, 0.4); thump(H2, 0.8, 60, 26, 1.0); put(fade(pitch(gr, 0.5)[: int((b["ball"] - H2) * SR)], 0.05, 0.4), H2 + 0.05, 0.2)
for d, g in ((0.0, .6), (0.35, .35), (0.8, .3), (1.3, .22), (1.75, .16)): hit(f"plate-heavy-{int(d * 5) % 5}", H2 + d, 0.5 * g, 0.4, 0.2); hit(f"metal-heavy-{int(d * 3) % 5}", H2 + d, 0.5 * g, 0.38, -0.1)
hollow(b["ball"], b["loose"], 0.11); STOP, ROLL, LK = word("fix2", "stops"), word("fix2", "rolls") - 0.08, word("fix2", "locks")
hit("soft-heavy-2", STOP, 0.5, 0.6); thump(STOP, 0.4, 70, 38, 0.4)
n = int(0.32 * SR); k = np.arange(n) / SR; u = k / k[-1]; put(fade(norm(bp(noise(n), 380, 2600) * (0.7 + 0.3 * np.sin(2 * np.pi * np.cumsum(14 + 40 * u) / SR)) * np.sin(np.pi * u) ** 0.6, 0.08), 0.01, 0.02), ROLL, 0.85, 0.1); hit("metal-medium-3", ROLL + 0.27, 0.55, 1.15, 0.1); hit("metal-light-1", ROLL + 0.2, 0.2, 0.9)
clunk(LK, 0.95, 0.0, 1.0)
# ---------- 7. loose over a jacket ----------
whoosh(b["loose"], 0.2, pan0=0.6, pan1=-0.6); cabin(b["loose"], b["bang"], 0.06)
for t0, d, g in ((0.35, 0.6, .34), (0.98, 0.55, .28), (1.65, 0.6, .34), (2.3, 0.5, .26)): rustle(b["loose"] + t0, d, g, -0.1)
for t in (1.58, 2.86): hit("soft-heavy-4", b["loose"] + t, 0.3, 1.25)
# ---------- 8. the tiny bang: charge, balls, wheel, belt ----------
hollow(b["bang"], b["snap"], 0.11); hollow(b["give"], b["soft"], 0.11); B = word("fix3", "bang"); FE = b["snap"] + 0.1; n = int((B - b["bang"]) * SR); u = np.linspace(0, 1, n); put(fade(norm(bp(noise(n), 300, 1500) * u ** 2.5, 0.03), 0.02, 0.06), b["bang"], 0.4)
put(fade(bp(bu, 160, 7000)[: int(0.5 * SR)], 0.0005, 0.3), B, 0.75); hit("punch-heavy-3", B, 0.7, 0.95); hit("metal-heavy-2", B, 0.34, 0.9); thump(B, 0.62, 120, 48, 0.3); put(fade(bm, 0.001, 0.8), B, 0.16)
n = int((FE - B) * SR); u = np.linspace(0, 1, n); put(fade(norm(bp(noise(n), 1800, 8500) * np.exp(-u * 3.2), 0.05), 0.01, 0.1), B + 0.04, 0.34, -0.3)      # gas
fk = lambda t: (lambda q: 0.75 * q + 0.25 * (1 - (1 - q) ** 3))(np.clip((t - B - 0.04) / (FE - B), 0, 1)); tt = np.arange(B, FE, 0.002); cnt = np.floor(fk(tt) * 118 / 8.82); bt = [tt[i] for i in range(1, len(tt)) if cnt[i] != cnt[i - 1]]
for j, t in enumerate(bt): hit(f"metal-medium-{j % 5}", t, 0.36, 1.25, 0.15); hit(f"metal-light-{j % 5}", t + 0.012, 0.22, 1.0, 0.25); hit("wood-light-1", t, 0.2, 0.9)   # a ball lands on every tooth
for i in range(len(bt) - 1): m = bt[i] + (bt[i + 1] - bt[i]) / 2; hit(f"metal-light-{i % 5}", m, 0.13, 1.4, -0.3)
webbing(B + 0.15, FE, lambda q: 0.35 + 0.35 * q, 0.42, 0.6, 0.2)
# ---------- 9. the belt snaps tight, the airbag opens ----------
SN = word("fix3", "snaps"); cabin(b["snap"], b["ribs"], 0.05); webbing(SN - 0.02, SN + 0.09, lambda u: 0.6 + 0.4 * u, 0.7, 1.0, 0.0); hit("punch-heavy-2", SN + 0.09, 0.55, 1.05); hit("soft-heavy-3", SN + 0.09, 0.6, 0.95); twang(SN + 0.09, 0.34, 0.0); thump(SN + 0.09, 0.4, 95, 50, 0.25)
n = int(0.9 * SR); k = np.arange(n) / SR; put(fade(norm(lp(noise(n), 1400) * np.exp(-k * 5) * np.minimum(1, k / 0.03), 0.1), 0.005, 0.2), SN + 0.18, 0.6, -0.5); hit("soft-heavy-0", SN + 0.2, 0.5, 0.55, -0.4)
# ---------- 10. too tight: the ribs bend ----------
CR = word("problem3", "crack"); shing(b["ribs"] + 0.45, 0.7, 0.2); n = int((b["give"] - b["ribs"]) * SR); u = np.linspace(0, 1, n); put(fade(norm(lp(noise(n), 90, 3) * (0.2 + 0.8 * u), 0.1), 0.1, 0.05), b["ribs"], 0.7)
creak(b["ribs"] + 0.3, 1.1, 0.42, 0.55, -0.2); creak(CR - 0.75, 1.3, 0.62, 0.48, 0.1); put(fade(pitch(gr, 0.75)[: int(1.5 * SR)], 0.3, 0.3), CR - 0.7, 0.15)
for d, g in ((0.0, .5), (0.17, .3), (0.42, .36)): hit("metal-medium-4", CR + d, 0.42 * g, 0.6); hit("wood-light-2", CR + d, 0.5 * g, 0.75)
# ---------- 11. the bar twists, the belt eases out, a soft stop ----------
whoosh(b["give"], 0.18); G0 = word("fix4", "lets") - 0.1; put(fade(pitch(gr, 0.6)[: int(2.2 * SR)], 0.25, 0.6), G0, 0.2); webbing(G0, b["soft"] + 0.3, lambda u: 0.32 * np.sin(np.pi * u) + 0.05, 0.4, 0.4, 0.0)
cabin(b["soft"], b["test"], 0.05); n = int(1.3 * SR); k = np.arange(n) / SR; u = k / k[-1]; put(fade(norm(bp(noise(n), 250, 2600) * np.sin(np.pi * u ** 0.6), 0.06), 0.1, 0.4), b["soft"] + 0.1, 0.5, -0.3)
hit("soft-heavy-1", b["soft"] + 0.42, 0.55, 0.55, -0.2); rustle(b["soft"] + 0.3, 0.8, 0.2, 0.1); thump(b["soft"] + 0.42, 0.3, 58, 36, 0.4)
# ---------- 12. test yours: slow, slow... and the yank that starts the clip again ----------
whoosh(b["test"], 0.2, pan0=0.6, pan1=-0.6); cabin(b["test"], END, 0.06); Q = END + LOCK
webbing(Q - 4.02, Q - 3.33, lambda u: 0.32 * np.sin(np.pi * u) ** 0.7, 0.42, 0.5); webbing(Q - 3.25, Q - 2.58, lambda u: 0.28 * np.sin(np.pi * u) ** 0.7, 0.32, 0.4); ticks([Q - 4.0 + 0.08 * i for i in range(9)], 0.09, 1.5)
webbing(Q - 2.5, Q - 1.97, lambda u: u ** 1.1, 0.75); clunk(Q - 1.97, 0.95, -0.15); twang(Q - 1.966, 0.3); webbing(Q - 1.42, Q - 0.75, lambda u: 0.4 * np.sin(np.pi * u) ** 0.8, 0.34, 0.5); hit("soft-heavy-2", Q - 0.74, 0.14, 1.3)

# ---------- mix: make room for the voice ----------
v = np.zeros(N)
for l in tl["lines"]:
    for w, nx in zip(l["words"], l["words"][1:] + [None]):
        a, z = int((w["start"] - 0.05) * SR), int(((nx["start"] if nx else l["end"]) + 0.05) * SR); v[max(0, a):min(N, z)] = 1
v = np.clip(sosfiltfilt(butter(1, 7 / (SR / 2), output="sos"), v), 0, 1)[:, None]
mid = sosfiltfilt(butter(2, [450 / (SR / 2), 5200 / (SR / 2)], "band", output="sos"), out, axis=0)
# the bang and the snap land on their own words: the hit comes through, then the effects step back so the word is heard; the
# ball's clunk is the point of its line, so there the effects keep their bite
T = np.arange(N) / SR; win = lambda a, z, r=0.02: np.clip((T - a) / r, 0, 1) * np.clip((z - T) / 0.06, 0, 1)
duck = 0.62 + 0.24 * np.maximum(win(B + 0.05, B + 0.5), win(SN - 0.02, SN + 0.42)) - 0.45 * np.maximum(win(LK - 0.03, LK + 0.09), win(ROLL - 0.05, ROLL + 0.34))
out = (out - mid * v * duck[:, None]) * (1 - v * 0.14); out = np.tanh(out * 1.25 / 0.82) * 0.82
wavfile.write(sys.argv[2], SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
if "--music" in sys.argv:                                             # the music steps back for the crash and the bang
    p = sys.argv[sys.argv.index("--music") + 1]; sr, m = wavfile.read(p); t = np.arange(len(m)) / sr
    e = np.interp(t, [0, 1.6, 2.4, HIT - 0.25, HIT, SCREEN + 0.6, SCREEN + 1.3, B - 0.15, B, B + 0.7, END - 0.6, END], [0.3, 0.3, 0.9, 0.7, 0.15, 0.15, 1, 1, 0.3, 1, 0.9, 0.3]); wavfile.write(p, sr, (m * (e[:, None] if m.ndim == 2 else e)).astype(m.dtype))
print("seatbelt sfx", sys.argv[2], "peak %.2f" % np.abs(out).max(), "balls", len(bt), {k: round(float(x), 2) for k, x in dict(b, hit=HIT, screen=SCREEN, jam=JAM, bangW=B, snapsW=SN).items()})
