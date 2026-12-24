"""An airliner main wheel with its tyre and carbon brake, our own design (sizes of a narrow-body: 46x17 R20 tyre class).
Every metal part is one smooth solid (distance field). Axes: axle along z, OUTBOARD +z, up y. METRES, origin = wheel centre.
Also: the tyre's cross-section at every amount of squash (a stiff-walled chain pressed on flat ground), and the heat after a
stop (axisymmetric conduction from the disc stack into wheel and tyre).
Run: PYTHONPATH=/opt/np2 python3 physics/wheel_model.py -> public/models/plane-wheel.glb, public/physics/plane-tyre.json, plane-heat.json"""
import json, struct, sys, base64
import numpy as np
sys.path.insert(0, 'physics')
from dummy_model import cap, box, cyl, su, ss, U, V, mesh
P = {}
def part(name, lo, hi, step, mat, keep=.85): return lambda f: P.__setitem__(name, (f, lo, hi, step, mat, keep))
R = lambda p: np.hypot(p[..., 0], p[..., 1])
def rz(p, r0, r1, z0, z1, e=.003): # ring with a rectangular section
    r = R(p); a = np.stack([np.abs(r - (r0 + r1) / 2) - (r1 - r0) / 2 + e, np.abs(p[..., 2] - (z0 + z1) / 2) - (z1 - z0) / 2 + e], -1); return np.linalg.norm(np.maximum(a, 0), axis=-1) + np.minimum(a.max(-1), 0) - e
def cone(p, a, b, t): # ring whose section is a thick line a->b in (r, z)
    q = np.stack([R(p), p[..., 2]], -1); a, b = V(*a), V(*b); ab = b - a; u = np.clip(((q - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(q - a - u[..., None] * ab, axis=-1) - t
def polar(p, n, phase=0): # fold into one of n equal sectors, centred on +x
    a = np.arctan2(p[..., 1], p[..., 0]) - phase; s = 2 * np.pi / n; a = (a + s / 2) % s - s / 2; r = R(p); return np.stack([r * np.cos(a), r * np.sin(a), p[..., 2]], -1)
NB, NW, PLUG = 18, 9, [np.pi / 6 + k * 2 * np.pi / 3 for k in range(3)] # 18 tie bolts, 9 vent ports, 3 melt plugs (between two bolts and two vents)
VENT = np.pi / 18
BR = .211
# the melt plug: screwed in from outside through the corner between web and barrel; outer end A, tyre-side end B
PA, PB = V(.2235, 0, .131), V(.2465, 0, .098)
PD = (PA - PB) / np.linalg.norm(PA - PB)
def ang(p, a): c, s = np.cos(a), np.sin(a); return np.stack([p[..., 0] * c + p[..., 1] * s, -p[..., 0] * s + p[..., 1] * c, p[..., 2]], -1)
def at(p, k): return ang(p, PLUG[k])
def hexd(u, v, af): a = np.arctan2(v, u); return np.hypot(u, v) * np.cos((a + np.pi / 6) % (np.pi / 3) - np.pi / 6) - af / 2 # across flats
def along(q): w = (q - PA) @ PD; e = np.array([PD[2], 0, -PD[0]]); d = q - PA; return w, d @ e, q[..., 1] # along the plug, and the two directions across it
SPIN = set() # parts that repeat every 120 degrees: meshed on a round grid, so rims, holes and edges come out clean
def spun(name, r0, r1, z0, z1, step, mat, keep): SPIN.add(name); return lambda f: P.__setitem__(name, (f, (r0, z0), (r1, z1), step, mat, keep))
@spun('wheel_out', .054, .290, .0, .183, .0012, 'alloy', .925)
def f(p):
    d = su(.010, rz(p, .238, .2535, .001, .163), cone(p, (.250, .1600), (.2790, .1715), .0072))
    d = su(.016, d, cone(p, (.232, .108), (.196, .098), .011), cone(p, (.196, .098), (.092, .062), .0095), rz(p, .060, .096, .02, .100, .004))
    d = su(.010, d, cone(p, (.2365, .112), (.240, .128), .014))
    q = polar(p, NW, VENT); w = np.sqrt(((q[..., 0] - .146) / 1.0) ** 2 + (q[..., 1] / 1.12) ** 2) - .0285
    d = ss(.0095, d, np.where(p[..., 2] > .03, w - .0015, 1))
    b = polar(p, NB); d = su(.007, d, cyl(b, (BR, 0, .100), (0, 0, 1), .014, .0145, .003))
    d = np.maximum(d, np.where(np.hypot(b[..., 0] - BR, b[..., 1]) < .0158, p[..., 2] - .1139, -1)) # flat seats for the nuts
    q = polar(p, 3, PLUG[0]); w, e, v = along(q); r = np.hypot(e, v)
    d = su(.006, d, cap(q, PA - PD * .004, PB, .0150)); d = np.maximum(d, np.where(r < .0150, w + .0009, -1)) # a flat face for the plug head
    return np.maximum(d, -np.maximum(r - .0084, np.abs(w + .02) - .06))
@spun('wheel_in', .225, .290, -.183, .002, .0013, 'alloy', .95)
def f(p): return su(.010, rz(p, .238, .2535, -.163, -.001), cone(p, (.250, -.1600), (.2790, -.1715), .0072))
@spun('keys', .218, .242, -.172, .002, .0010, 'steel', .90)
def f(p): # steel drive keys, bolted to the barrel: they turn the brake discs
    q = polar(p, NW, np.pi / NW); d = box(q, (.2285, 0, -.086), (.0055, .0105, .080), .0015); d = su(.002, d, box(q, (.2350, 0, -.160), (.0045, .0140, .008), .0015)); return d
@spun('shield', .228, .240, -.168, .0, .0009, 'foil', .95)
def f(p): # thin steel heat shields between the keys, with pressed stiffening beads
    q = polar(p, NW, 0); r = R(p); bead = .0011 * (np.exp(-((p[..., 2] + .045) / .004) ** 2) + np.exp(-((p[..., 2] + .085) / .004) ** 2) + np.exp(-((p[..., 2] + .125) / .004) ** 2)); d = np.abs(r - .2335 + bead) - .0010
    return np.maximum.reduce([d, np.abs(q[..., 1]) - .0635, np.abs(p[..., 2] + .083) - .078])
@part('cap', (-.075, -.075, .09), (.075, .075, .135), .0013, 'alloyD', .7)
def f(p):
    d = su(.008, rz(p, -.1, .066, .098, .105, .002), np.maximum(np.linalg.norm(p - V(0, 0, .06), axis=-1) - .066, R(p) - .052)); return d
VA = np.pi / 6 + np.pi / 3 + .175 * 2 # the filling valve sits on the web too, a third of the way round
@part('valve_boss', (-.3, -.3, .08), (.3, .3, .16), .0011, 'alloy', .6)
def f(p): q = ang(p, VA); return su(.006, cap(q, PA - PD * .004, PB, .0125), cap(q, PA - PD * .015, PB, .0165))
# ---------- small hardware, exact geometry (crisp hexagons, real threads) ----------
def lathe(prof, seg=48, smooth=False): # profile (z, r) from inside round to outside; every step has its own normal unless smooth
    pr = np.array(prof, float); a = np.arange(seg + 1) * 2 * np.pi / seg; v, n, t = [], [], []; d = np.diff(pr, axis=0); sn = np.stack([-d[:, 1], d[:, 0]], -1); sn /= np.linalg.norm(sn, axis=1)[:, None] + 1e-12
    pn = np.r_[sn[:1], sn[1:] + sn[:-1], sn[-1:]]; pn /= np.linalg.norm(pn, axis=1)[:, None] + 1e-12
    for i in range(len(pr) - 1):
        o = len(v) * 2 * (seg + 1)
        n0, n1 = (pn[i], pn[i + 1]) if smooth else (sn[i], sn[i]); q = [np.stack([pr[j, 1] * np.cos(a), pr[j, 1] * np.sin(a), np.full_like(a, pr[j, 0])], -1) for j in (i, i + 1)]; m = [np.stack([k[1] * np.cos(a), k[1] * np.sin(a), np.full_like(a, k[0])], -1) for k in (n0, n1)]
        v.append(np.concatenate(q)); n.append(np.concatenate(m)); k = np.arange(seg); t.append(o + np.concatenate([np.stack([k, k + 1, k + seg + 1], -1), np.stack([k + 1, k + seg + 2, k + seg + 1], -1)]))
    return np.concatenate(v), np.concatenate(n), np.concatenate(t)
def hexp(af, z0, z1, ch=.0010, bore=0.): # hexagon with a chamfered top; bore = hole through the top face
    R0 = af / 2 / np.cos(np.pi / 6); a = np.arange(7) * np.pi / 3; ring = lambda R, z: np.stack([R * np.cos(a), R * np.sin(a), np.full(7, z)], -1); v, n, t = [], [], []
    def quad(p, q, r, s): o = len(v); m = np.cross(np.subtract(q, p), np.subtract(s, p)); m = m / np.linalg.norm(m); v.extend([p, q, r, s]); n.extend([m] * 4); t.extend([(o, o + 1, o + 2), (o, o + 2, o + 3)])
    A, B, C = ring(R0, z0), ring(R0, z1 - ch), ring(R0 - ch * 1.5, z1)
    for i in range(6): quad(A[i], A[i + 1], B[i + 1], B[i]); quad(B[i], B[i + 1], C[i + 1], C[i])
    M = 48; b = np.arange(M + 1) * 2 * np.pi / M; ri = max(bore, 1e-5); hr = (R0 - ch * 1.5) * np.cos(np.pi / 6) / np.cos((b + 0) % (np.pi / 3) - np.pi / 6)
    for i in range(M): quad((ri * np.cos(b[i]), ri * np.sin(b[i]), z1), (hr[i] * np.cos(b[i]), hr[i] * np.sin(b[i]), z1), (hr[i + 1] * np.cos(b[i + 1]), hr[i + 1] * np.sin(b[i + 1]), z1), (ri * np.cos(b[i + 1]), ri * np.sin(b[i + 1]), z1))
    return np.array(v), np.array(n), np.array(t)
def join(*m): o = 0; V_, N_, T_ = [], [], []; [(V_.append(v), N_.append(n), T_.append(t + sum(len(x) for x in V_[:-1]))) for v, n, t in m]; return np.concatenate(V_), np.concatenate(N_), np.concatenate(T_)
def place(m, o, z, x=(1, 0, 0), turn=0): # local z along `z`
    z = V(*z) / np.linalg.norm(z); x = V(*x); x = x - z * (x @ z); x /= np.linalg.norm(x); y = np.cross(z, x); c, s = np.cos(turn), np.sin(turn); M = np.stack([x * c + y * s, y * c - x * s, z], -1); return m[0] @ M.T + V(*o), m[1] @ M.T, m[2]
def rot(m, a): c, s = np.cos(a), np.sin(a); M = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); return m[0] @ M.T, m[1] @ M.T, m[2]
def screw(z0, z1, r, pitch, d): z = np.arange(z0, z1, pitch / 2); return [(zz, r - (d if i % 2 else 0)) for i, zz in enumerate(z)] + [(z1, r - d)]
EX = {}
bolt = join(lathe([(.1140, .0135), (.1166, .0135), (.1168, .0090)]), hexp(.0190, .1166, .1282), lathe(screw(.1275, .1360, .0056, .0010, .0005) + [(.1364, .0046), (.1364, 0)]))
EX['bolts'] = ('steel', join(*[place(bolt, (BR * np.cos(a), BR * np.sin(a), 0), (0, 0, 1), turn=k * 1.7) for k, a in enumerate(np.arange(NB) * 2 * np.pi / NB)]))
EX['capbolts'] = ('steel', join(*[place(join(lathe([(.1035, .0062), (.1048, .0062), (.1049, .004)]), hexp(.0085, .1048, .1094, .0006)), (.058 * np.cos(a), .058 * np.sin(a), 0), (0, 0, 1), turn=k * .9) for k, a in enumerate(np.arange(8) * np.pi / 4 + .2)]))
# melt plug, lengths along its axis (0 = the wheel's face): thread, seal washer, hexagon; the bore narrows to the outside so the metal can't be pushed out while solid
bore = [(.0083, .0043), (.0010, .0050), (-.0400, .0050)][::1]
plug = join(lathe([(-.0400, .0050), (-.0400, .0070)] + screw(-.0390, -.0012, .0080, .0010, .0006) + [(-.0010, .0108), (.0012, .0108), (.0013, .0090)]), hexp(.0200, .0012, .0083, .0009, .0043), lathe(bore[::-1]))
core = lathe([(-.0390, 0), (-.0390, .0050), (.0010, .0050), (.0076, .00435), (.0072, .0030), (.0068, 0)][::1])
stem = join(hexp(.0150, -.0008, .0060, .0008), lathe([(.0060, .0044)] + screw(.0062, .0160, .0044, .0008, .0004) + [(.0162, .003)]), hexp(.0115, .0150, .0285, .0008), lathe([(.0285, .0040), (.0310, .0036), (.0312, 0)]))
for k in range(3): EX[f'plug{k}'] = ('brass', rot(place(plug, PA, PD), PLUG[k])); EX[f'core{k}'] = ('tin', rot(place(core, PA, PD), PLUG[k]))
EX['valve'] = ('steel', rot(place(stem, PA, PD), VA))
def fix(m): # make every face look the way its normals point
    v, n, t = m; fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); ok = np.linalg.norm(fn, axis=1) > 1e-14; t = t[ok]; fl = (fn[ok] * n[t[:, 0]]).sum(1) < 0; t[fl] = t[fl][:, ::-1]; return v.astype('<f4'), n.astype('<f4'), t.astype('<u4')
@part('axle', (-.07, -.07, -.34), (.07, .07, .09), .0026, 'steel')
def f(p): return su(.004, rz(p, -.1, .057, -.34, .06, .004), rz(p, -.1, .040, .05, .088, .003))
@part('tube', (-.14, -.14, -.225), (.14, .14, .005), .0020, 'steel')
def f(p): q = polar(p, 12); return su(.004, rz(p, .092, .102, -.215, -.004), box(q, (.105, 0, -.11), (.007, .008, .094), .002), rz(p, .092, .135, -.012, -.002, .003))
NP_ = 14 # two independent sets of seven pistons
@part('housing', (-.215, -.215, -.29), (.215, .215, -.195), .0019, 'paint', .82)
def f(p):
    d = su(.008, rz(p, .070, .112, -.240, -.205, .005), cone(p, (.10, -.225), (.160, -.222), .013)); q = polar(p, NP_, .22); d = su(.006, d, cyl(q, (.160, 0, -.236), (0, 0, 1), .030, .0265, .004)); d = su(.002, d, np.maximum(hexd(q[..., 0] - .160, q[..., 1], .026), np.abs(p[..., 2] + .2675) - .0045))
    rib = polar(p, 7, .22 + np.pi / 14); d = su(.005, d, box(rib, (.118, 0, -.245), (.030, .004, .010), .002)); return U(d, np.hypot(R(p) - .129, p[..., 2] + .262) - .0045, np.hypot(R(p) - .191, p[..., 2] + .256) - .0040)
@part('pistons', (-.2, -.2, -.212), (.2, .2, -.196), .0018, 'steel')
def f(p): return cyl(polar(p, NP_, .22), (.160, 0, -.2045), (0, 0, 1), .0062, .019, .001)
T = .0088 # half-thickness of a disc
@part('stator', (-.21, -.21, -.012), (.21, .21, .012), .0021, 'carbon')
def f(p): q = polar(p, 12); return np.maximum(rz(p, .1055, .2055, -T, T, .0015), -box(q, (.105, 0, 0), (.0095, .0095, .05), .001))
@part('rotor', (-.23, -.23, -.012), (.23, .23, .012), .0021, 'carbon')
def f(p):
    q = polar(p, NW, np.pi / NW); d = rz(p, .122, .2215, -T, T, .0015); d = np.maximum(d, -box(q, (.2275, 0, 0), (.0135, .0148, .05), .001)); s = polar(p, NW * 1, 0)
    return np.maximum(d, -box(s, (.226, 0, 0), (.012, .004, .05), .001))

@part('clips', (-.235, -.235, -.013), (.235, .235, .013), .0014, 'steel', .55)
def f(p): # steel clips that protect the slots of a spinning disc
    q = polar(p, NW, np.pi / NW); return np.maximum.reduce([box(q, (.2125, 0, 0), (.0100, .0205, .0105), .001), -box(q, (.2275, 0, 0), (.0135, .0140, .05), .001)])

# ---------- the tyre's cross-section ----------
THK = [(0, .030), (.12, .026), (.4, .020), (.62, .021), (.75, .030), (.85, .034), (1, .034)] # share of the way from bead to crown -> wall thickness
FLANGE = (.270, .160, .0155)
def rest(n):
    q = np.array([(.266, .143), (.288, .160), (.320, .182), (.360, .1965), (.405, .2005), (.450, .197), (.495, .186), (.528, .171), (.549, .150), (.560, .125), (.566, .095), (.570, .05), (.572, 0)])
    from scipy.interpolate import splprep, splev
    t, _ = splprep(q.T, s=0, k=3); d = np.array(splev(np.linspace(0, 1, 800), t)).T; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(d, axis=0), axis=1))]; u = np.linspace(0, s[-1], n); return np.stack([np.interp(u, s, d[:, 0]), np.interp(u, s, d[:, 1])], -1)
def squash(levels, n=54):
    X0 = rest(n); L = np.linalg.norm(np.diff(X0, axis=0), axis=1).mean(); u = np.linspace(0, 1, n); th = np.interp(u, *zip(*THK)); out = []; x = X0.copy(); bend0 = X0[:-2] - 2 * X0[1:-1] + X0[2:]
    kb = np.interp(u[1:-1], [0, .1, .3, .6, .74, .85, 1], [.5, .30, .06, .06, .25, .5, .6]) # springy walls, stiff belts
    cur = .572
    for g in levels:
        while cur > g + 1e-9 or cur == .572:
            cur = max(g, cur - .0010) if cur > g else cur
            for it in range(260):
                y = x.copy()
                # bending back towards its own shape
                b = (x[:-2] - 2 * x[1:-1] + x[2:]) - bend0; c = (b * kb[:, None]) * .25; y[1:-1] += c * 1.0; y[:-2] -= c * .5; y[2:] -= c * .5
                # the gas pushes the wall outwards (gently)
                tg = np.gradient(y, axis=0); nrm = np.stack([tg[:, 1], -tg[:, 0]], -1); nrm /= np.linalg.norm(nrm, axis=1)[:, None]; sgn = np.sign((nrm * (X0 - V(.42, 0))).sum(1).mean() or 1); y[2:] += sgn * nrm[2:] * 1.2e-5
                for _ in range(10): # cords don't stretch
                    for o in (0, 1):
                        a, b2 = y[o:-1:2], y[o + 1::2]; m = min(len(a), len(b2)); d = b2[:m] - a[:m]; l = np.linalg.norm(d, axis=1)[:, None]; k = d * (.5 * (l - L) / l); y[o:-1:2][:m] += k; y[o + 1::2][:m] -= k
                    y[:2] = X0[:2]; y[-1, 1] = 0
                y[:, 0] = np.minimum(y[:, 0], cur)                                                             # the ground
                e = y - V(*FLANGE[:2]); r = np.linalg.norm(e, axis=1); m = (r < FLANGE[2] + th * .9) & (np.arange(n) > 6); y[m] = V(*FLANGE[:2]) + e[m] / r[m][:, None] * (FLANGE[2] + th[m] * .9)[:, None]
                y[-1, 1] = 0; y[:2] = X0[:2]; x = y
            if cur <= g + 1e-9: break
        out.append(x.copy())
    return X0, th, np.array(out)

# ---------- the heat after the stop ----------
def heat(frames=48, minutes=16):
    h = .004; r = (np.arange(150) + .5) * h; z = -.26 + (np.arange(125) + .5) * h; Rr, Z = np.meshgrid(r, z, indexing='ij'); q = np.stack([Rr, 0 * Rr, Z], -1)
    air = np.ones_like(Rr, bool); k = np.full_like(Rr, 4.0); c = np.full_like(Rr, 1.2e4) # hot gas and radiation across the gaps, as one number
    def fill(m, kk, cc): k[m] = kk; c[m] = cc; air[m] = False
    X = rest(80); 
    from matplotlib.path import Path
    X2 = np.r_[X, (X * [1, -1])[::-1]]; tyre = Path(X2).contains_points(np.stack([Rr.ravel(), Z.ravel()], -1)).reshape(Rr.shape) & (Rr > .254)
    dist = np.sqrt(((Rr[..., None] - X2[:, 0]) ** 2 + (Z[..., None] - X2[:, 1]) ** 2).min(-1)); fill(tyre & (dist < .028), .9, 1.6e6); k[tyre & (dist >= .028)] = 1.2
    flat = lambda n: P[n][0](q) < 0
    solid = (np.abs(Rr - .245) < .009) & (np.abs(Z) < .16) | (P['wheel_out'][0](np.stack([Rr * np.cos(.35), Rr * np.sin(.35), Z], -1)) < 0) | (P['wheel_in'][0](q) < 0); fill(solid, 120, 2.5e6)
    fill((Rr < .057) & (Z < .06) & (Z > -.3), 40, 3.7e6); fill((Rr > .092) & (Rr < .102) & (Z > -.215) & (Z < -.004), 25, 3.7e6)
    fill((Rr > .092) & (Rr < .19) & (Z > -.262) & (Z < -.205), 100, 2.5e6); stack = (Rr > .1055) & (Rr < .2215) & (Z > -.198) & (Z < -.016); fill(stack, 14, 2.6e6)
    Tm = np.full_like(Rr, 35.); Tm[stack] = 1150; out = []; ts = np.linspace(0, 1, frames) ** 1.6 * minutes * 60; t = 0
    kr = 2 * k[1:] * k[:-1] / (k[1:] + k[:-1]); kz = 2 * k[:, 1:] * k[:, :-1] / (k[:, 1:] + k[:, :-1]); dt = .22 * h * h * (c / np.maximum(k, 1e-9)).min(); rf = r[:-1] + h / 2
    c = np.maximum(c, 6e4 * (k > 0)); dt = .2 * h * h * (c / k).min(); out_side = air & ~tyre & ((Z > .11) | (Rr > .26))
    print('heat steps', int(minutes * 60 / dt))
    for T_ in ts:
        while t < T_ - 1e-6:
            d = min(dt, T_ - t); fr = kr * (Tm[1:] - Tm[:-1]) * rf[:, None] / h; fz = kz * (Tm[:, 1:] - Tm[:, :-1]) / h; dT = np.zeros_like(Tm); dT[:-1] += fr; dT[1:] -= fr; dT /= r[:, None]; dT[:, :-1] += fz; dT[:, 1:] -= fz
            Tm = Tm + d * dT / (h * c); Tm[out_side] += (35 - Tm[out_side]) * min(1, d * .5); t += d
        out.append(Tm.copy())
    return ts, np.array(out)
def mesh_spun(f, lo, hi, h, keep):
    """one third of a part that repeats three times, on an (angle, radius, z) grid; joined, thinned, then every corner is put back
    on the exact surface so nothing goes lumpy"""
    from skimage import measure
    import fast_simplification
    r = np.arange(lo[0] - 2 * h, hi[0] + 3 * h, h); z = np.arange(lo[1] - 2 * h, hi[1] + 3 * h, h); n = int(round(2 * np.pi / 3 * hi[0] / h / 1.15)); th = np.arange(n + 1) * (2 * np.pi / 3 / n)
    d = np.concatenate([f(np.stack([rr * np.cos(tt), rr * np.sin(tt), zz], -1)).astype('f4') for tt, rr, zz in (np.meshgrid(c, r, z, indexing='ij') for c in np.array_split(th, 24))]); d[-1] = d[0]
    v, t, _, _ = measure.marching_cubes(d, 0); a = v[:, 0] * (2 * np.pi / 3 / n); rr = r[0] + v[:, 1] * h; zz = z[0] + v[:, 2] * h; VV, TT = [], []
    for k in range(3): b = a + k * 2 * np.pi / 3; VV.append(np.stack([rr * np.cos(b), rr * np.sin(b), zz], -1)); TT.append(t + k * len(v))
    v = np.concatenate(VV); t = np.concatenate(TT); _, i, j = np.unique(np.round(v / 2e-6).astype('i8'), axis=0, return_index=True, return_inverse=True); v = v[i]; t = j.reshape(-1)[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    v, t = fast_simplification.simplify(v.astype('f4'), t.astype('i4'), target_reduction=keep); v = v.astype(float); t = np.asarray(t); e = .0003
    g = lambda v: np.stack([f(v + e * V(*u)) - f(v - e * V(*u)) for u in np.eye(3)], -1) / (2 * e)
    for _ in range(3): G = g(v); v = v - np.clip(f(v)[:, None] * G / np.maximum((G ** 2).sum(1), .3)[:, None], -h * .4, h * .4)
    N = g(v); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if (fn * N[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v.astype('<f4'), N.astype('<f4'), t.astype('<u4')
def creased(v, n, t, soft=28, group=32):
    """sharp edges stay sharp: a corner uses the exact smooth normal only where the face agrees with it; otherwise the average of the
    neighbouring faces that lie in nearly the same plane"""
    v = v.astype(float); n = n.astype(float); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); ar = np.linalg.norm(fn, axis=1); ok = ar > 1e-12; t = t[ok]; fn = fn[ok]; ar = ar[ok]; fu = fn / ar[:, None]
    ci = t.reshape(-1); cf = np.repeat(np.arange(len(t)), 3); order = np.argsort(ci, kind='stable'); st = np.searchsorted(ci[order], np.arange(len(v) + 1)); out = n[ci].copy(); bad = (out * fu[cf]).sum(1) < np.cos(np.radians(soft)); cg = np.cos(np.radians(group))
    for c in np.nonzero(bad)[0]: fs = cf[order[st[ci[c]]:st[ci[c] + 1]]]; m = fu[fs] @ fu[cf[c]] > cg; q = fn[fs[m]].sum(0); out[c] = q / np.linalg.norm(q)
    key = np.concatenate([ci[:, None], np.round(out * 200).astype('i8')], 1); _, i, j = np.unique(key, axis=0, return_index=True, return_inverse=True); return v[ci[i]].astype('<f4'), out[i].astype('<f4'), j.reshape(-1, 3).astype('<u4')
if __name__ == '__main__':
    what = sys.argv[1:] or ['model', 'tyre', 'heat']
    if 'model' in what:
        out, bin_ = {'asset': {'version': '2.0', 'generator': 'wheel_model.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': []}, bytearray(); mats = {}
        def acc(a, typ, tgt):
            while len(bin_) % 4: bin_.append(0)
            out['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': tgt}); bin_.extend(a.tobytes()); e = {'bufferView': len(out['bufferViews']) - 1, 'componentType': 5125 if a.dtype.kind == 'u' else 5126, 'count': a.size if typ == 'SCALAR' else len(a), 'type': typ}
            if typ == 'VEC3': e['min'] = a.min(0).tolist(); e['max'] = a.max(0).tolist()
            out['accessors'].append(e); return len(out['accessors']) - 1
        tot = 0
        for n in [*P, *EX]:
            if n in EX: m, g = EX[n]; v, nn, t = fix(g)
            else:
                f, lo, hi, h, m, keep = P[n]
                if n == 'valve_boss': c = (PA + PB) / 2; c = V(c[0] * np.cos(VA), c[0] * np.sin(VA), c[2]); lo, hi = c - .040, c + .040
                v, nn, t = (mesh_spun if n in SPIN else mesh)(f, lo, hi, h, keep); v, nn, t = creased(v, nn, t)
            tot += len(t); print(n, len(t), v.min(0).round(3), v.max(0).round(3), flush=True)
            if m not in mats: mats[m] = len(mats); out['materials'].append({'name': m})
            out['meshes'].append({'name': n, 'primitives': [{'attributes': {'POSITION': acc(v, 'VEC3', 34962), 'NORMAL': acc(nn, 'VEC3', 34962)}, 'indices': acc(t.reshape(-1), 'SCALAR', 34963), 'material': mats[m]}]}); out['nodes'].append({'name': n, 'mesh': len(out['meshes']) - 1}); out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)
        while len(bin_) % 4: bin_.append(0)
        out['buffers'] = [{'byteLength': len(bin_)}]; j = json.dumps(out).encode(); j += b' ' * (-len(j) % 4)
        open('public/models/plane-wheel.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)); print(tot, 'triangles', round(len(bin_) / 1e6, 1), 'MB')
    if 'tyre' in what:
        lv = [.572, .565, .555, .545, .53, .515, .50, .48, .46, .44, .42, .40, .38, .36, .345]; X0, th, X = squash(lv)
        json.dump({'levels': lv, 'thick': th.round(5).tolist(), 'p': X.round(5).tolist()}, open('public/physics/plane-tyre.json', 'w')); print('tyre max half width', [(l, round(float(x[:, 1].max()), 3), round(float(x[-1, 0]), 3)) for l, x in zip(lv, X)])
    if 'heat' in what:
        ts, H = heat(); lo, hi = 35, 1150; b = np.clip((np.log(np.maximum(H, 36) - 30) - np.log(6)) / (np.log(1120) - np.log(6)) * 255, 0, 255).astype('u1')
        json.dump({'nr': 150, 'nz': 125, 'h': .004, 'z0': -.26, 't': ts.round(1).tolist(), 'enc': 'T = 30 + 6*(1120/6)^(b/255)', 'b': base64.b64encode(b.tobytes()).decode()}, open('public/physics/plane-heat.json', 'w'))
        i = lambda r, z: (int(r / .004), int((z + .26) / .004))
        for n, (r, z) in {'stack': (.17, -.1), 'barrel': (.246, -.08), 'plug': (.236, .114), 'bead': (.262, .143), 'crown': (.56, 0)}.items(): print(n, [round(float(H[k][i(r, z)])) for k in range(0, 48, 6)])
        print('minutes', (ts[::6] / 60).round(1))
