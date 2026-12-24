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
NB, NW, PLUG = 18, 9, [np.pi / 18 + k * 2 * np.pi / 3 for k in range(3)]
BR = .211
# the melt plug: through the slanted corner between web and barrel; outer end A, tyre-side end B
PA, PB = V(.2235, 0, .131), V(.2465, 0, .098)
PD = (PA - PB) / np.linalg.norm(PA - PB)
def at(p, k): a = PLUG[k]; c, s = np.cos(a), np.sin(a); return np.stack([p[..., 0] * c + p[..., 1] * s, -p[..., 0] * s + p[..., 1] * c, p[..., 2]], -1)
@part('wheel_out', (-.29, -.29, .0), (.29, .29, .175), .0022, 'alloy', .80)
def f(p):
    d = su(.010, rz(p, .236, .2535, .001, .160), rz(p, .247, .284, .151, .168, .006))
    d = su(.016, d, cone(p, (.232, .108), (.196, .098), .011), cone(p, (.196, .098), (.092, .062), .0095), rz(p, .060, .096, .02, .100, .004))
    d = su(.010, d, cone(p, (.2365, .112), (.240, .128), .014))
    q = polar(p, NW); w = np.sqrt(((q[..., 0] - .146) / 1.0) ** 2 + (q[..., 1] / 1.12) ** 2) - .0290; w = np.where(p[..., 2] > .03, w, 1); lip = np.where(p[..., 2] > .06, np.abs(w) - .004, 1)
    d = su(.006, d, np.maximum(lip, cone(p, (.196, .098), (.092, .062), .0125))); d = ss(.005, d, w)
    b = polar(p, NB); d = su(.007, d, cyl(b, (BR, 0, .100), (0, 0, 1), .014, .0145, .003))
    for k in range(3): q = at(p, k); d = su(.006, d, cap(q, PA - PD * .004, PB, .0135)); d = np.maximum(d, -np.maximum(cap(q, PA + PD * .02, PB - PD * .02, .0078), -(np.abs(q[..., 1]) - .05) * 0 - 1))
    return d
@part('wheel_in', (-.29, -.29, -.175), (.29, .29, .002), .0024, 'alloy', .84)
def f(p):
    d = su(.010, rz(p, .238, .2535, -.160, -.001), rz(p, .247, .284, -.168, -.151, .006)); q = polar(p, NW, np.pi / NW)
    return su(.004, d, box(q, (.231, 0, -.086), (.0075, .013, .080), .003))
@part('bolts', (-.24, -.24, .1), (.24, .24, .145), .0014, 'steel', .7)
def f(p):
    b = polar(p, NB); a = np.arctan2(b[..., 1], b[..., 0] - BR); r = np.hypot(b[..., 0] - BR, b[..., 1]); hexd = r * np.cos((a + np.pi / 6) % (np.pi / 3) - np.pi / 6) - .0088
    e = lambda z0, z1, s: np.maximum(s, np.abs(p[..., 2] - (z0 + z1) / 2) - (z1 - z0) / 2)
    return U(e(.1145, .117, r - .0125), e(.117, .1275, np.maximum(hexd, r + (p[..., 2] - .1255) * 1.2 - .0092)), e(.127, .136, r - .0052 + .0005 * np.sin(p[..., 2] * 4200)))
@part('cap', (-.075, -.075, .09), (.075, .075, .135), .0014, 'alloyD', .7)
def f(p):
    d = su(.008, rz(p, -.1, .066, .098, .105, .002), np.maximum(np.linalg.norm(p - V(0, 0, .06), axis=-1) - .066, R(p) - .052)); q = polar(p, 8, .2); return su(.0015, d, cyl(q, (.058, 0, .107), (0, 0, 1), .003, .0045, .001))
for k in range(3):
    @part(f'plug{k}', (-.3, -.3, .08), (.3, .3, .16), .0011, 'brass', .6)
    def f(p, k=k):
        q = at(p, k); w = (q - PA) @ PD; r = np.linalg.norm(q - PA - w[..., None] * PD, axis=-1); s = np.maximum(r - .0074, np.abs(w + .019) - .022); hd = np.maximum(r - .0112, np.abs(w - .0035) - .0030)
        return np.maximum(U(s, hd), -(r - .0036))
@part('axle', (-.07, -.07, -.34), (.07, .07, .09), .0026, 'steel')
def f(p): return su(.004, rz(p, -.1, .057, -.34, .06, .004), rz(p, -.1, .040, .05, .088, .003))
@part('tube', (-.125, -.125, -.225), (.125, .125, .005), .0022, 'steel')
def f(p): q = polar(p, 12); return su(.004, rz(p, .092, .102, -.215, -.004), box(q, (.105, 0, -.11), (.007, .008, .094), .002), rz(p, .092, .150, -.014, -.002, .003) if False else rz(p, .092, .135, -.012, -.002, .003))
@part('housing', (-.215, -.215, -.285), (.215, .215, -.195), .0022, 'paint')
def f(p):
    d = su(.008, rz(p, .070, .110, -.235, -.205, .005), cone(p, (.10, -.225), (.155, -.225), .012)); q = polar(p, 7, .22); d = su(.008, d, cyl(q, (.158, 0, -.236), (0, 0, 1), .031, .030, .004)); d = su(.003, d, cyl(q, (.158, 0, -.268), (0, 0, 1), .006, .016, .003))
    n = q[..., 0] * 0 + np.hypot(R(p) - .158, p[..., 2] + .272) - .0042; return U(d, n) # the pipe that joins the pistons
@part('pistons', (-.2, -.2, -.212), (.2, .2, -.196), .0018, 'steel')
def f(p): return cyl(polar(p, 7, .22), (.158, 0, -.2045), (0, 0, 1), .0062, .023, .001)
T = .0088 # half-thickness of a disc
@part('stator', (-.21, -.21, -.012), (.21, .21, .012), .0021, 'carbon')
def f(p): q = polar(p, 12); return np.maximum(rz(p, .1055, .2055, -T, T, .0015), -box(q, (.105, 0, 0), (.0095, .0095, .05), .001))
@part('rotor', (-.23, -.23, -.012), (.23, .23, .012), .0021, 'carbon')
def f(p):
    q = polar(p, NW, np.pi / NW); d = rz(p, .122, .2215, -T, T, .0015); d = np.maximum(d, -box(q, (.2275, 0, 0), (.0135, .0148, .05), .001)); s = polar(p, NW * 1, 0)
    return np.maximum(d, -box(s, (.226, 0, 0), (.012, .004, .05), .001))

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
        for n, (f, lo, hi, h, m, keep) in P.items():
            if n.startswith('plug'): a = PLUG[int(n[4])]; c = (PA + PB) / 2; c = V(c[0] * np.cos(a), c[0] * np.sin(a), c[2]); lo, hi = c - .034, c + .034
            v, nn, t = mesh(f, lo, hi, h, keep); tot += len(t); print(n, len(t), v.min(0).round(3), v.max(0).round(3), flush=True)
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
