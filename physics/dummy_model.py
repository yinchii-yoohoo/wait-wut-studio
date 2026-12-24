"""A crash-test dummy, our own design (general layout of a 50th-percentile adult test dummy). Every part is one smooth
solid worked out as a distance field, so vinyl skins, seams and joints are clean and nothing is faceted.
Axes: x forward, y up, z to the dummy's right. METRES. Each part sits round its own joint (origin).
Run: PYTHONPATH=/opt/np2 python3 physics/dummy_model.py  -> public/models/dummy.glb"""
import json, struct, sys
import numpy as np
from skimage import measure
import fast_simplification
KEEP = 0.82  # share of triangles dropped (normals come from the exact shape, so it still shades smooth)
V = lambda *a: np.array(a, float)
def cap(p, a, b, r0, r1=None):
    r1 = r0 if r1 is None else r1; a, b = V(*a), V(*b); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (r0 + (r1 - r0) * t)
def ell(p, c, r): c, r = V(*c), V(*r); q = (p - c) / r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / r, axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def box(p, c, h, r): q = np.abs(p - V(*c)) - (V(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cyl(p, c, axis, h, r, e=0.002): # disc: half-height h along axis, rounded edge e
    q = p - V(*c); a = V(*axis) / np.linalg.norm(axis); d = q @ a; rad = np.linalg.norm(q - d[..., None] * a, axis=-1); w = np.stack([rad - (r - e), np.abs(d) - (h - e)], -1); return np.linalg.norm(np.maximum(w, 0), axis=-1) + np.minimum(w.max(-1), 0) - e
def su(k, *d):
    o = d[0]
    for x in d[1:]: h = np.clip(0.5 + 0.5 * (x - o) / k, 0, 1); o = x * (1 - h) + o * h - k * h * (1 - h)
    return o
def ss(k, a, b): h = np.clip(0.5 - 0.5 * (a + b) / k, 0, 1); return a * (1 - h) - b * h + k * h * (1 - h)
U = lambda *d: np.minimum.reduce(d)
groove = lambda d, plane, w=0.0016, depth=0.0022: d + depth * np.exp(-(plane / w) ** 2)
S = lambda z, *a: [(x[0], x[1], x[2] * z) for x in a]
LEN = dict(uarm=0.275, farm=0.25, thigh=0.41, shin=0.42)
P = {}
def part(name, lo, hi, step, mat): return lambda f: P.__setitem__(name, (f, lo, hi, step, mat))

@part('head_skin', (-.12, -.03, -.1), (.16, .27, .1), .0019, 'skin')
def f(p):
    x, y, z = p[..., 0], p[..., 1], np.abs(p[..., 2]); q = np.stack([x, y, z], -1)      # both sides alike
    d = su(.035, ell(p, (.006, .150, 0), (.100, .096, .077)), ell(p, (.042, .066, 0), (.064, .066, .054)), ell(p, (.076, .020, 0), (.030, .020, .031)))
    d = su(.03, d, cap(q, (.084, .143, 0), (.076, .141, .040), .0185, .015))               # brow
    d = ss(.024, d, ell(q, (.1175, .1165, .034), (.017, .0125, .021)))                          # eye socket
    d = su(.009, d, cap(p, (.103, .126, 0), (.1215, .092, 0), .0065, .0092)); d = su(.006, d, ell(q, (.1125, .0885, .0085), (.0085, .0065, .0065)))   # nose
    d = su(.010, d, cap(q, (.103, .064, 0), (.095, .062, .017), .0062, .004)); d = su(.010, d, cap(q, (.1015, .0515, 0), (.095, .0525, .014), .0070, .0045))   # lips
    d = groove(d, np.where((x > .06) & (z < .024), y - .0575, 1), .0014, .0026)
    e = su(.004, ell(q, (.002, .112, .076), (.017, .029, .007)), ell(q, (.0, .118, .083), (.018, .026, .004))); e = ss(.005, e, ell(q, (.005, .112, .087), (.009, .017, .006))); d = su(.006, d, e)
    d = groove(d, x + .035 + .25 * (y - .1), .0014, .0026); return np.maximum(d, -(y - .004))
@part('head_core', (-.09, -.03, -.06), (.08, .03, .06), .002, 'dark')
def f(p): return U(cyl(p, (0, .004, 0), (0, 1, 0), .012, .046), cap(p, (0, 0, -.034), (0, 0, .034), .011))
@part('neck_disc', (-.055, -.014, -.055), (.055, .014, .055), .0015, 'rubber')
def f(p): return cyl(p, (0, 0, 0), (0, 1, 0), .0088, .0415, .005)
@part('neck_plate', (-.055, -.006, -.055), (.055, .006, .055), .001, 'metal')
def f(p): return cyl(p, (0, 0, 0), (0, 1, 0), .0018, .0385, .0006)
@part('chest', (-.17, -.1, -.23), (.18, .37, .23), .0032, 'skin')
def f(p):
    x, y, z = p[..., 0], p[..., 1], np.abs(p[..., 2]); q = np.stack([x, y, z], -1)
    u = np.clip((y + .07) / .33, 0, 1); hx = .098 + .016 * np.sin(np.pi * np.clip(u * .95, 0, 1)); hz = .132 + .030 * u ** 1.3
    sec = ((np.abs((x - .006) / hx) ** 2.6 + (z / hz) ** 2.6) ** (1 / 2.6) - 1) * .108; body = ss(.045, sec, -(y - .285)) if False else -su(.05, -sec, -(y - .285)) ; body = np.maximum(body, -(y + .075))
    d = su(.05, body, cap(q, (0, .262, 0), (0, .262, .118), .062, .060)); d = su(.03, d, cyl(p, (-.004, .312, 0), (0, 1, 0), .02, .054, .01))
    d = su(.03, d, ell(q, (.075, .205, .062), (.042, .055, .058)))
    d = ss(.012, d, np.linalg.norm(q - V(-.002, .262, .204), axis=-1) - .056)
    zp = p[..., 2]; front = x > 0; d = groove(d, np.where(front & (y < .30), np.abs(zp) - .0085, 1), .0016, .003)                       # zip tape edges
    d = groove(d, np.where(y > -.045, x + .010, 1), .0018, .003); d = groove(d, np.where(z > .03, y - .045 - .05 * np.cos(z * 14) * front, 1), .0016, .0022); return groove(d, y + .058, .002, .003)
@part('chest_plate', (-.06, .3, -.06), (.06, .36, .06), .0018, 'metal')
def f(p): return U(cyl(p, (-.004, .334, 0), (0, 1, 0), .006, .047, .0015), *[cyl(p, (-.004 + .036 * np.cos(a), .342, .036 * np.sin(a)), (0, 1, 0), .004, .0055, .001) for a in np.arange(6) * np.pi / 3 + .3])
@part('belly', (-.12, -.12, -.16), (.13, .06, .16), .0032, 'rubber')
def f(p):
    d = su(.03, ell(p, (.002, -.04, 0), (.090, .082, .122)), ell(p, (.002, .0, 0), (.080, .055, .110)))
    for y in (-.07, -.05, -.03): d = groove(d, p[..., 1] - y, .003, .004)
    return d
@part('pelvis', (-.16, -.12, -.22), (.17, .13, .22), .0036, 'skin')
def f(p):
    d = su(.05, ell(p, (-.02, .01, 0), (.125, .105, .178)), ell(p, (.02, -.02, -.085), (.12, .088, .088)), ell(p, (.02, -.02, .085), (.12, .088, .088)))
    for z in (-1, 1): d = groove(d, np.where(p[..., 2] * z > .01, np.abs(p[..., 0] - .055 - .3 * p[..., 1]), 1), .0022, .004)
    return ss(.02, d, ell(p, (.0, .12, 0), (.098, .06, .13)))
for sd, z in (('L', -1), ('R', 1)):
    @part('shoulder_' + sd, (-.06, -.06, -.06), (.06, .06, .06), .0016, 'dark')
    def f(p, z=z): return U(np.linalg.norm(p, axis=-1) - .0405, cyl(p, (0, 0, z * .036), (0, 0, 1), .012, .021, .002), cyl(p, (0, 0, z * .05), (0, 0, 1), .004, .010, .001))
    @part('uarm_' + sd, (-.07, -.29, -.07), (.07, .03, .07), .0022, 'skin')
    def f(p, z=z):
        d = su(.02, cap(p, (0, -.05, z * .012), (0, -.225, 0), .0465, .0375), ell(p, (.012, -.13, 0), (.042, .075, .04)))
        d = ss(.01, d, np.linalg.norm(p - V(0, .0, 0), axis=-1) - .046); d = ss(.008, d, cyl(p, (0, -.275, 0), (0, 0, 1), .1, .037, .002)); return groove(d, np.where(p[..., 0] < 0, p[..., 2], 1), .002, .003)
    @part('elbow_' + sd, (-.05, -.05, -.05), (.05, .05, .05), .0016, 'dark')
    def f(p): return U(cyl(p, (0, 0, 0), (0, 0, 1), .031, .0265, .002), cyl(p, (0, 0, 0), (0, 0, 1), .036, .012, .001), cap(p, (0, .038, 0), (0, -.04, 0), .015))
    @part('farm_' + sd, (-.06, -.26, -.06), (.06, .0, .06), .002, 'skin')
    def f(p):
        d = su(.02, cap(p, (0, -.045, 0), (0, -.225, 0), .0395, .027), ell(p, (.006, -.085, 0), (.04, .06, .04))); d = ss(.008, d, cyl(p, (0, 0, 0), (0, 0, 1), .1, .036, .002)); return groove(d, np.where(p[..., 0] < 0, p[..., 2], 1), .002, .003)
    @part('hand_' + sd, (-.06, -.2, -.065), (.08, .03, .065), .0016, 'skin')
    def f(p, z=z): # palm faces the body (inwards); fingers lightly curled
        d = su(.014, cap(p, (0, .012, 0), (0, -.03, 0), .0205, .022), box(p, (.004, -.058, 0), (.036, .036, .0135), .012)); d = su(.012, d, ell(p, (.004, -.06, -z * .008), (.032, .034, .012)))
        for i, (x, l) in enumerate(((.030, .066), (.0125, .076), (-.005, .070), (-.022, .054))):
            a, b, c = (x, -.088, 0), (x * 1.02, -.088 - l * .5, -z * .007), (x * .98, -.088 - l * .92, -z * .024); r = (.0092, .0086, .0074); fg = su(.004, cap(p, a, b, r[0], r[1]), cap(p, b, c, r[1], r[2])); d = su(.005, d, fg)
        th = su(.004, cap(p, (.026, -.036, -z * .006), (.054, -.066, -z * .015), .0125, .0105), cap(p, (.054, -.066, -z * .015), (.058, -.094, -z * .02), .0105, .0085)); return su(.010, d, th)
    @part('fist_' + sd, (-.06, -.13, -.09), (.08, .03, .09), .0014, 'skin')
    def f(p, z=z): # the same hand closed round a belt that runs along x at (y -.088, z .027 to the palm side)
        q = np.stack([p[..., 0], p[..., 1], -z * p[..., 2]], -1)
        d = su(.014, cap(q, (0, .012, 0), (0, -.03, 0), .0205, .022), box(q, (.004, -.058, 0), (.036, .036, .0135), .012)); d = su(.012, d, ell(q, (.006, -.048, .010), (.030, .024, .013)))
        for i, (x, k) in enumerate(((.030, .97), (.0118, 1.04), (-.0065, 1.0), (-.0238, .86))):
            K = np.array([-.090, 0.]); P3 = [K]
            for L, a in ((.043, 58), (.027, 150), (.021, 222)): a = np.radians(a); P3.append(P3[-1] + L * k * np.array([-np.cos(a), np.sin(a)]))
            pts = [(x, *u) for u in P3]; r = np.array([.0095, .0091, .0084, .0076]) * (.93 if i == 3 else 1); fg = su(.003, *[cap(q, pts[j], pts[j + 1], r[j], r[j + 1]) for j in range(3)]); d = su(.0045, d, fg)
        th = su(.004, cap(q, (.026, -.034, .006), (.046, -.060, .034), .0130, .0112), cap(q, (.046, -.060, .034), (.027, -.083, .0585), .0112, .0092)); return su(.007, d, th)
    @part('thigh_' + sd, (-.1, -.42, -.1), (.1, .06, .1), .0032, 'skin')
    def f(p):
        d = su(.03, cap(p, (0, -.03, 0), (0, -.335, 0), .083, .058), ell(p, (.012, -.17, 0), (.078, .15, .076))); d = ss(.01, d, cyl(p, (0, -.41, 0), (0, 0, 1), .2, .058, .002)); return groove(d, np.where(p[..., 0] < 0, p[..., 2], 1), .0024, .0036)
    @part('knee_' + sd, (-.075, -.075, -.075), (.085, .075, .075), .002, 'skin')
    def f(p): d = su(.012, cyl(p, (0, 0, 0), (0, 0, 1), .044, .05, .012), ell(p, (.022, .004, 0), (.042, .05, .043))); return groove(d, np.abs(p[..., 2]) - .034, .0018, .003)
    @part('kneebolt_' + sd, (-.04, -.04, -.065), (.04, .04, .065), .0014, 'dark')
    def f(p): return U(cyl(p, (0, 0, 0), (0, 0, 1), .049, .027, .002), cyl(p, (0, 0, 0), (0, 0, 1), .054, .0105, .001), *[cyl(p, (.018 * np.cos(a), .018 * np.sin(a), 0), (0, 0, 1), .051, .0035, .0006) for a in np.arange(5) * 1.2566])
    @part('shin_' + sd, (-.08, -.42, -.075), (.075, -.02, .075), .0028, 'skin')
    def f(p):
        d = su(.03, cap(p, (0, -.07, 0), (0, -.36, 0), .05, .034), ell(p, (-.018, -.15, 0), (.05, .1, .05))); d = ss(.008, d, cyl(p, (0, 0, 0), (0, 0, 1), .2, .057, .002)); return groove(d, np.where(p[..., 0] < 0, p[..., 2], 1), .0022, .0034)
    @part('ankle_' + sd, (-.05, -.05, -.05), (.05, .06, .05), .0018, 'dark')
    def f(p): return U(np.linalg.norm(p, axis=-1) - .031, cap(p, (0, 0, 0), (0, .05, 0), .022))
    @part('shoe_' + sd, (-.11, -.1, -.065), (.21, .06, .065), .0024, 'shoe')
    def f(p):
        d = su(.03, cap(p, (-.045, -.042, 0), (.03, -.042, 0), .036, .040), ell(p, (.11, -.052, 0), (.085, .034, .044)), cyl(p, (0, -.01, 0), (0, 1, 0), .035, .041, .008)); d = ss(.006, d, cyl(p, (0, .03, 0), (0, 1, 0), .06, .034, .004))
        return np.maximum(d, -(p[..., 1] + .068))
    @part('sole_' + sd, (-.11, -.1, -.065), (.21, -.05, .065), .002, 'sole')
    def f(p):
        d2 = np.sqrt(np.minimum(((p[..., 0] - np.clip(p[..., 0], -.045, .03)) ** 2 + p[..., 2] ** 2) - 0, 1e9)) - .043; e = (np.linalg.norm(np.stack([(p[..., 0] - .11) / .09, p[..., 2] / .049], -1), axis=-1) - 1) * .049; w = np.stack([su(.03, d2, e), np.abs(p[..., 1] + .075) - .010], -1) + .003
        return np.linalg.norm(np.maximum(w, 0), axis=-1) + np.minimum(w.max(-1), 0) - .003

# ---- the winter jacket: a quilted shell over the same parts (each sleeve moves with its arm)
puff = lambda y, w, a: a * np.abs(np.sin(np.pi * y / w)) ** .9
@part('jk_chest', (-.23, -.17, -.29), (.24, .43, .29), .0036, 'jacket')
def f(p):
    x, y, z = p[..., 0], p[..., 1], np.abs(p[..., 2]); q = np.stack([x, y, z], -1); u = np.clip((y + .13) / .40, 0, 1)
    hx = .110 + .016 * np.sin(np.pi * np.clip(u * .95, 0, 1)); hz = .150 + .026 * u ** 1.3
    d = ((np.abs((x - .006) / hx) ** 2.5 + (z / hz) ** 2.5) ** (1 / 2.5) - 1) * .118; d = -su(.06, -d, -(y - .275)); d = su(.05, d, cap(q, (0, .262, 0), (0, .255, .165), .070, .064))
    fr = (x > .02) & (np.abs(p[..., 2]) < .5); d = d - .016 - puff(y - .012, .078, .0095) * (1 - np.exp(-(p[..., 2] / .016) ** 2) * (x > 0))
    d = np.maximum(d, -(y + .135)); col = np.maximum(cyl(p, (-.006, .345, 0), (0, 1, 0), .052, .083, .02), -cyl(p, (-.006, .37, 0), (0, 1, 0), .09, .060, .01)); d = su(.018, np.maximum(d, -cyl(p, (-.006, .38, 0), (0, 1, 0), .06, .062, .01)), col)
    return groove(d, np.where((x > 0) & (y < .39), np.abs(p[..., 2]) - .008, 1), .0018, .0035)
for sd, z in (('L', -1), ('R', 1)):
    @part('jk_uarm_' + sd, (-.1, -.33, -.1), (.1, .09, .1), .0036, 'jacket')
    def f(p, z=z): return cap(p, (0, .0, 0), (0, -.275, 0), .067, .058) - puff(p[..., 1] - .02, .078, .0075)
    @part('jk_farm_' + sd, (-.09, -.26, -.09), (.09, .08, .09), .0032, 'jacket')
    def f(p): return su(.012, cap(p, (0, .0, 0), (0, -.195, 0), .058, .045) - puff(p[..., 1] - .02, .074, .0065), cyl(p, (0, -.222, 0), (0, 1, 0), .016, .037, .006))
def mesh(f, lo, hi, h, keep=KEEP):
    ax = [np.arange(a - 2 * h, b + 3 * h, h) for a, b in zip(lo, hi)]; g = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = f(g); v, t, _, _ = measure.marching_cubes(d, 0, spacing=(h, h, h)); v = v + V(*[a[0] for a in ax]); e = h * .4
    t = t if (np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]) * np.stack([f(v + e * V(*u)) - f(v - e * V(*u)) for u in np.eye(3)], -1)[t[:, 0]]).sum() > 0 else t[:, ::-1]
    v, t = fast_simplification.simplify(v.astype('f4'), t.astype('i4'), target_reduction=keep); v = v.astype(float); t = np.asarray(t)
    e = .0005; n = np.stack([f(v + e * V(*u)) - f(v - e * V(*u)) for u in np.eye(3)], -1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]);
    if (fn * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v.astype('<f4'), n.astype('<f4'), t.astype('<u4')
def decal(f, at, nrm, r, up=(0, 1, 0)):
    """a round sticker laid on the surface: rays down onto it"""
    nrm = V(*nrm) / np.linalg.norm(nrm); u = np.cross(V(*up), nrm); u /= np.linalg.norm(u); w = np.cross(nrm, u); R, A = 14, 48; pts = [(0., 0.)] + [(r * i / R * np.cos(a), r * i / R * np.sin(a)) for i in range(1, R + 1) for a in np.arange(A) * 2 * np.pi / A]
    q = np.array(pts); p = V(*at) + q[:, :1] * u + q[:, 1:] * w + nrm * .05
    for _ in range(80): p = p - nrm * f(p)[:, None] * .8
    p += nrm * .0009; t = [(0, 1 + k, 1 + (k + 1) % A) for k in range(A)]
    for i in range(R - 1):
        for k in range(A): a, b, c, d = 1 + i * A + k, 1 + i * A + (k + 1) % A, 1 + (i + 1) * A + k, 1 + (i + 1) * A + (k + 1) % A; t += [(a, c, d), (a, d, b)]
    return p.astype('<f4'), np.repeat(nrm[None], len(p), 0).astype('<f4'), np.array(t, '<u4'), (q / r * .5 + .5).astype('<f4')
DECALS = [('head_skin', (.05, .078, z * .055), (.45, .05, z), .0165) for z in (-1, 1)] + [('head_skin', (.0, .15, z * .09), (0, 0, z), .026) for z in (-1, 1)] + [('chest', (.02, .10, z * .16), (0, 0, z), .032) for z in (-1, 1)] + [('chest', (.12, .235, .062), (1, .2, .15), .024)] + [(f'uarm_{s}', (0, -.12, z * .05), (0, 0, z), .02) for s, z in (('L', -1), ('R', 1))] + [(f'thigh_{s}', (0, -.2, z * .07), (0, 0, z), .032) for s, z in (('L', -1), ('R', 1))] + [(f'shin_{s}', (0, -.2, z * .05), (0, 0, z), .024) for s, z in (('L', -1), ('R', 1))]
if __name__ == '__main__':
    out, bin_ = {'asset': {'version': '2.0', 'generator': 'dummy_model.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': []}, bytearray()
    mats = {}
    def acc(a, typ, tgt):
        while len(bin_) % 4: bin_.append(0)
        out['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': tgt}); bin_.extend(a.tobytes()); e = {'bufferView': len(out['bufferViews']) - 1, 'componentType': 5125 if a.dtype.kind == 'u' else 5126, 'count': a.size if typ == 'SCALAR' else len(a), 'type': typ}
        if typ == 'VEC3': e['min'] = a.min(0).tolist(); e['max'] = a.max(0).tolist()
        out['accessors'].append(e); return len(out['accessors']) - 1
    def add(name, v, n, t, mat, uv=None):
        if mat not in mats: mats[mat] = len(mats); out['materials'].append({'name': mat})
        at = {'POSITION': acc(v, 'VEC3', 34962), 'NORMAL': acc(n, 'VEC3', 34962)}
        if uv is not None: at['TEXCOORD_0'] = acc(uv, 'VEC2', 34962)
        out['meshes'].append({'name': name, 'primitives': [{'attributes': at, 'indices': acc(t.reshape(-1), 'SCALAR', 34963), 'material': mats[mat]}]}); out['nodes'].append({'name': name, 'mesh': len(out['meshes']) - 1}); out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)
    tot = 0
    for k, (f, lo, hi, h, m) in P.items(): v, n, t = mesh(f, lo, hi, h if m not in ('dark',) else h * .6, {'dark': .75}.get(m, {'head_skin': .6, 'chest': .2, 'pelvis': .5, 'jk_chest': .7}.get(k, KEEP))); tot += len(t); add(k, v, n, t, m)
    for i, (k, at, nr, r) in enumerate(DECALS): v, n, t, uv = decal(P[k][0], at, nr, r); add(f'mark{i}__{k}', v, n, t, 'marker', uv)
    # the zip: a row of metal teeth laid on the jacket's front, and its puller
    F = P['chest'][0]; vs, ns, ts = [], [], []
    def brick(c, ex, ey, ez):
        for ax in range(3):
            for sg in (-1, 1): E = [ex, ey, ez]; n = E[ax] * sg; u, w = E[(ax + 1) % 3], E[(ax + 2) % 3] * sg; o = sum(len(q) for q in vs); vs.append(np.array([c + n - u - w, c + n + u - w, c + n + u + w, c + n - u + w])); ns.append(np.repeat((n / np.linalg.norm(n))[None], 4, 0)); ts.append(np.array([[0, 1, 2], [0, 2, 3]]) + o)
    ys = np.arange(-.066, .297, .0034)
    def front(y): q = V(.3, y, 0); [q.__setitem__(0, q[0] - F(q[None])[0] * .7) for _ in range(60)]; return q
    pts = [front(y) for y in ys]
    for i, c in enumerate(pts): tg = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; tg /= np.linalg.norm(tg); n = np.cross(tg, V(0, 0, 1)); brick(c + n * .0006 + V(0, 0, .0012 * (-1) ** i), n * .0014, tg * .0011, V(0, 0, .0030))
    brick(pts[-1] + V(.003, 0, 0), V(.0024, 0, 0), V(0, .006, 0), V(0, 0, .0052)); brick(pts[-1] + V(.0052, -.018, 0), V(.0011, 0, 0), V(0, .0125, 0), V(0, 0, .0036))
    add('zip__chest', np.concatenate(vs).astype('<f4'), np.concatenate(ns).astype('<f4'), np.concatenate(ts).astype('<u4'), 'metal')
    while len(bin_) % 4: bin_.append(0)
    out['buffers'] = [{'byteLength': len(bin_)}]; j = json.dumps(out).encode(); j += b' ' * (-len(j) % 4)
    dst = sys.argv[1] if len(sys.argv) > 1 else 'public/models/dummy.glb'
    open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)); print(len(P), 'parts', tot, 'triangles', round(len(bin_) / 1e6, 1), 'MB')
