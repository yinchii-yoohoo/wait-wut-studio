"""A car's front brake corner and an ABS unit, our own design (sizes of an 18-inch wheel, 330 x 26 mm vented disc, single-piston
floating caliper; ABS unit laid out like the makers' patents: outlet/inlet valve, low-pressure chamber, eccentric pump).
Corner axes: axle along z, OUTBOARD +z, up y, the car's nose towards -x (= a LEFT wheel seen from outside). METRES.
ABS unit axes: cut plane z = 0, the removed half is +z; y up = towards the electronics, motor hangs below.
Run: PYTHONPATH=/opt/np2 python3 physics/brake_model.py corner|abs -> public/models/abs/*.glb"""
import json, struct, sys
import numpy as np
sys.path.insert(0, 'physics')
from dummy_model import cap, box, cyl, su, ss, U, V, mesh
from wheel_model import rz, cone, polar, ang, hexd, lathe, hexp, join, place, rot, screw, fix, creased
P, EX = {}, {}
SMOOTH = set()
def part(name, lo, hi, step, mat, keep=.8, smooth=False):
    if smooth: SMOOTH.add(name)
    return lambda f: P.__setitem__(name, (f, lo, hi, step, mat, keep))
def mesh_n(f, lo, hi, h, keep, N):
    """one N-th of a part that repeats N times, on an (angle, radius, z) grid; joined, thinned, then every corner is put back
    on the exact surface so nothing goes lumpy"""
    from skimage import measure
    import fast_simplification
    r = np.arange(lo[0] - 2 * h, hi[0] + 3 * h, h); z = np.arange(lo[1] - 2 * h, hi[1] + 3 * h, h); n = int(round(2 * np.pi / N * hi[0] / h / 1.15)); th = np.arange(n + 1) * (2 * np.pi / N / n)
    d = np.concatenate([f(np.stack([rr * np.cos(tt), rr * np.sin(tt), zz], -1)).astype('f4') for tt, rr, zz in (np.meshgrid(c, r, z, indexing='ij') for c in np.array_split(th, 24))]); d[-1] = d[0]
    v, t, _, _ = measure.marching_cubes(d, 0); a = v[:, 0] * (2 * np.pi / N / n); rr = r[0] + v[:, 1] * h; zz = z[0] + v[:, 2] * h; VV, TT = [], []
    for k in range(N): b = a + k * 2 * np.pi / N; VV.append(np.stack([rr * np.cos(b), rr * np.sin(b), zz], -1)); TT.append(t + k * len(v))
    v = np.concatenate(VV); t = np.concatenate(TT); _, i, j = np.unique(np.round(v / 2e-6).astype('i8'), axis=0, return_index=True, return_inverse=True); v = v[i]; t = j.reshape(-1)[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    v, t = fast_simplification.simplify(v.astype('f4'), t.astype('i4'), target_reduction=keep); v = v.astype(float); t = np.asarray(t); e = .0003
    g = lambda v: np.stack([f(v + e * V(*u)) - f(v - e * V(*u)) for u in np.eye(3)], -1) / (2 * e)
    for _ in range(N): G = g(v); v = v - np.clip(f(v)[:, None] * G / np.maximum((G ** 2).sum(1), .3)[:, None], -h * .4, h * .4)
    N = g(v); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if (fn * N[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v.astype('<f4'), N.astype('<f4'), t.astype('<u4')
R = lambda p: np.hypot(p[..., 0], p[..., 1])
mx = lambda *d: np.maximum.reduce(d)
def save(path):
    out, bin_ = {'asset': {'version': '2.0', 'generator': 'brake_model.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': []}, bytearray(); mats = {}; tot = 0
    def acc(a, typ, tgt):
        while len(bin_) % 4: bin_.append(0)
        out['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': tgt}); bin_.extend(a.tobytes()); e = {'bufferView': len(out['bufferViews']) - 1, 'componentType': 5125 if a.dtype.kind == 'u' else 5126, 'count': a.size if typ == 'SCALAR' else len(a), 'type': typ}
        if typ == 'VEC3': e['min'] = a.min(0).tolist(); e['max'] = a.max(0).tolist()
        out['accessors'].append(e); return len(out['accessors']) - 1
    for n in [*P, *EX]:
        if n in EX: m, g = EX[n]; v, nn, t = fix(g)
        else: f, lo, hi, h, m, keep = P[n]; v, nn, t = mesh_n(f, lo, hi, h, keep, 5) if n.startswith('rim') else mesh(f, lo, hi, h, keep); v, nn, t = (v, nn, t) if n in SMOOTH else creased(v, nn, t)
        if n == 'bores': t = t[v[t][:, :, 2].min(1) < -1e-6]; v[:, 2] = np.minimum(v[:, 2], -.00001)
        tot += len(t); print(n, len(t), v.min(0).round(3), v.max(0).round(3), flush=True)
        if m not in mats: mats[m] = len(mats); out['materials'].append({'name': m})
        out['meshes'].append({'name': n, 'primitives': [{'attributes': {'POSITION': acc(v, 'VEC3', 34962), 'NORMAL': acc(nn, 'VEC3', 34962)}, 'indices': acc(t.reshape(-1), 'SCALAR', 34963), 'material': mats[m]}]}); out['nodes'].append({'name': n, 'mesh': len(out['meshes']) - 1}); out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)
    while len(bin_) % 4: bin_.append(0)
    out['buffers'] = [{'byteLength': len(bin_)}]; j = json.dumps(out).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)); print(path, tot, 'triangles', round(len(bin_) / 1e6, 1), 'MB')
def sweep(pts, r, seg=20, n=120): # a tube through points (Catmull-Rom)
    pts = np.array(pts, float); q = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); u = np.linspace(0, len(pts) - 1 - 1e-9, n); i = u.astype(int); f = (u - i)[:, None]; a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    x = .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3); return tube(x, r, seg)
def tube(x, r, seg=20):
    n = len(x); r = np.broadcast_to(r, n); T = np.gradient(x, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.zeros_like(x); k = V(0, 0, 1) if abs(T[0][2]) < .8 else V(1, 0, 0); N[0] = np.cross(T[0], k); N[0] /= np.linalg.norm(N[0])
    for i in range(1, n): w = N[i - 1] - T[i] * (N[i - 1] @ T[i]); N[i] = w / np.linalg.norm(w)
    B = np.cross(T, N); a = np.arange(seg + 1) * 2 * np.pi / seg; nn = N[:, None] * np.cos(a)[None, :, None] + B[:, None] * np.sin(a)[None, :, None]; v = x[:, None] + nn * r[:, None, None]
    I = np.arange(n - 1)[:, None] * (seg + 1) + np.arange(seg)[None]; I = I.reshape(-1); t = np.concatenate([np.stack([I, I + 1, I + seg + 1], -1), np.stack([I + 1, I + seg + 2, I + seg + 1], -1)]); return v.reshape(-1, 3), nn.reshape(-1, 3), t
def gear(n, r0, r1, z0, z1, duty=.5): # toothed ring: straight-cut teeth, exact edges
    v, nn, t = [], [], []
    def quad(a, b, c, d, m=None):
        o = len(v); m = np.cross(np.subtract(b, a), np.subtract(d, a)) if m is None else V(*m); m = m / np.linalg.norm(m); v.extend([a, b, c, d]); nn.extend([m] * 4); t.extend([(o, o + 1, o + 2), (o, o + 2, o + 3)])
    ri = r0 - .0045; S = 2 * np.pi / n; pt = lambda r, a, z: (r * np.cos(a), r * np.sin(a), z)
    for i in range(n):
        a0, a1, a2 = i * S, i * S + S * duty, (i + 1) * S; m = lambda a: (np.cos(a), np.sin(a), 0)
        quad(pt(r1, a0, z0), pt(r1, a1, z0), pt(r1, a1, z1), pt(r1, a0, z1), m((a0 + a1) / 2)); quad(pt(r0, a1, z0), pt(r0, a2, z0), pt(r0, a2, z1), pt(r0, a1, z1), m((a1 + a2) / 2))
        for a, s in ((a0, 1), (a1, -1)): quad(pt(r0, a, z0), pt(r1, a, z0), pt(r1, a, z1), pt(r0, a, z1), (s * np.sin(a), -s * np.cos(a), 0))
        for z, s in ((z0, -1), (z1, 1)): quad(pt(ri, a0, z), pt(r1, a0, z), pt(r1, a1, z), pt(ri, a1, z), (0, 0, s)); quad(pt(ri, a1, z), pt(r0, a1, z), pt(r0, a2, z), pt(ri, a2, z), (0, 0, s))
        quad(pt(ri, a0, z0), pt(ri, a2, z0), pt(ri, a2, z1), pt(ri, a0, z1), [-c for c in m((a0 + a2) / 2)])
    return np.array(v), np.array(nn), np.array(t)
hexbolt = lambda af, h, r: join(lathe([(-.0005, 0), (-.0005, r), (.0014, r), (.0015, af * .45)]), hexp(af, .0014, h, .0008))

def corner():
    # ---- wheel: 18 x 8, five twin spokes
    @part('rim', (.027, -.115), (.250, .115), .0011, 'alloy', .80, True)
    def f(p):
        r, z = R(p), p[..., 2]; q2 = np.stack([r, z], -1)
        def ln(a, b, t): a, b = V(*a), V(*b); ab = b - a; u = np.clip(((q2 - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(q2 - a - u[..., None] * ab, axis=-1) - t
        d = su(.008, ln((.2445, .110), (.2300, .103), .0032), ln((.2295, .101), (.2295, .072), .0034), ln((.2275, .070), (.2095, .050), .0036), ln((.2090, .048), (.2090, .018), .0036), ln((.2095, .016), (.2255, -.030), .0034), ln((.2265, -.032), (.2295, -.101), .0034), ln((.2300, -.103), (.2445, -.110), .0032))
        q = polar(p, 5, np.pi / 2); y = np.abs(q[..., 1]); u = np.clip((q[..., 0] - .055) / .170, 0, 1)
        yc = .0145 + .034 * u ** 1.1; zc = .0560 + .032 * u ** 1.7; w = .0125 + .0025 * (1 - u); h = .0125 - .003 * u
        a = np.stack([(y - yc) / 1., (z - zc)], -1); s = np.linalg.norm(np.maximum(np.abs(a) - np.stack([w - .0062, h - .0062], -1), 0), axis=-1) - .0062; s = mx(s, .050 - q[..., 0], q[..., 0] - .2285)
        s = s * .9; d = su(.010, d, s)
        d = su(.012, d, rz(p, -.1, .078, .040, .066, .006)); d = mx(d, .0395 - z - np.where(r < .080, 0, 9))
        b = polar(p, 5, np.pi / 2 + np.pi / 5); d = ss(.002, d, cyl(b, (.056, 0, .066), (0, 0, 1), .012, .0135, .001)); return mx(d, -cyl(p, (0, 0, .07), (0, 0, 1), .012, .031, .001))
    r_ = P['rim']; P['rim_lo'] = (*r_[:5], .955); SMOOTH.add('rim_lo')
    EX['lug'] = ('steel', join(*[place(join(lathe([(.0535, 0), (.0535, .0118), (.0560, .0118), (.0565, .0100)]), hexp(.0170, .0560, .0690, .0012)), (.056 * np.cos(a), .056 * np.sin(a), 0), (0, 0, 1), turn=k) for k, a in enumerate(np.arange(5) * 2 * np.pi / 5 + np.pi / 2 + np.pi / 5)]))
    EX['cap'] = ('dark', lathe([(.058, .0305), (.0625, .0305), (.0650, .0285), (.0660, .0240), (.0664, .012), (.0665, 0)], 64, True))
    # ---- brake disc
    ring = lambda pr, seg=160: lathe(pr + [pr[0]], seg); c_ = .0006
    plate = lambda a, b: ring([(a, .098), (a, .1650 - c_), (a + c_, .1650), (b - c_, .1650), (b, .1650 - c_), (b, .098)])
    hat = ring([(-.0165, .098), (-.0165, .0835), (.0300, .0800), (.0305, .0310), (.0372, .0310), (.0372, .0820), (.0340, .0865), (-.0090, .0885), (-.0080, .098)]); vn = []
    for i in range(40):
        a = i * 2 * np.pi / 40; rr = np.linspace(.100, .1635, 7); an = a - (rr - .13) * 5.0; c0 = np.stack([rr * np.cos(an), rr * np.sin(an)], -1); tg = np.gradient(c0, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]; nm = np.stack([-tg[:, 1], tg[:, 0]], -1)
        for sd in (-1, 1):
            e_ = c0 + nm * sd * .0021; v = np.concatenate([np.c_[e_, np.full(7, -.0258)], np.c_[e_, np.full(7, -.0162)]]); k = np.arange(6); vn.append((v, np.tile(np.c_[nm * sd, np.zeros(7)], (2, 1)), np.concatenate([np.stack([k, k + 1, k + 7], -1), np.stack([k + 1, k + 8, k + 7], -1)])))
        q0, q1 = c0[-1] + nm[-1] * .0021, c0[-1] - nm[-1] * .0021; vn.append((np.array([(*q0, -.0258), (*q1, -.0258), (*q1, -.0162), (*q0, -.0162)]), np.tile(V(*tg[-1], 0), (4, 1)), np.array([(0, 1, 2), (0, 2, 3)])))
    EX['disc'] = ('disc', join(plate(-.0340, -.0255), plate(-.0165, -.0080))); EX['hat'] = ('hat', join(hat, *vn))
    # ---- caliper frame: qx = outwards from the axle, qy = along the disc
    TH = np.radians(20); q_ = lambda p: ang(p, TH)
    def ring_box(q, r0, r1, y, z0, z1, e=.004): r = R(q); a = np.stack([np.abs(r - (r0 + r1) / 2) - (r1 - r0) / 2 + e, np.abs(q[..., 1]) - y + e, np.abs(q[..., 2] - (z0 + z1) / 2) - (z1 - z0) / 2 + e], -1); return np.linalg.norm(np.maximum(a, 0), axis=-1) + np.minimum(a.max(-1), 0) - e
    CL, CH = (.03, -.08, -.13), (.21, .20, .05)
    @part('caliper', CL, CH, .00135, 'cast', .75, True)
    def f(p):
        q = q_(p); y = q[..., 1]
        d = su(.010, cyl(q, (.132, 0, -.077), (0, 0, 1), .0275, .0345, .005), ring_box(q, .1705, .189, .058, -.066, .028, .005))
        d = su(.012, d, box(q, (.160, 0, -.066), (.024, .046, .016), .006)); d = su(.008, d, box(q, (.146, 0, .0195), (.040, .056, .0095), .004))
        d = ss(.004, d, box(q, (.112, 0, .02), (.028, .0165, .03), .006)); d = ss(.003, d, box(q, (.180, 0, -.021), (.03, .024, .0165), .004))
        for s in (-1, 1): d = su(.009, d, cap(q, (.135, s * .030, -.080), (.138, s * .083, -.077), .0095), cyl(q, (.138, s * .084, -.077), (0, 0, 1), .0095, .0125, .002)); d = su(.004, d, box(q, (.187, s * .032, -.02), (.006, .004, .040), .002))
        d = su(.004, d, cyl(q, (.132, 0, -.107), (0, 0, 1), .004, .024, .002)); d = su(.005, d, cap(q, (.150, .020, -.094), (.166, .028, -.106), .0085)); return d
    @part('bracket', CL, CH, .0014, 'iron', .75, True)
    def f(p):
        q = q_(p); d = None
        for s in (-1, 1):
            a = su(.007, ring_box(q - V(0, s * .078, 0), .150, .183, .012, -.060, .012, .003), box(q, (.132, s * .078, -.054), (.030, .0125, .0065), .003), box(q, (.140, s * .078, .008), (.022, .012, .0055), .003), cap(q, (.112, s * .076, -.056), (.092, s * .058, -.060), .0105)); a = su(.005, a, cyl(q, (.090, s * .056, -.060), (0, 0, 1), .009, .0150, .002)); d = a if d is None else U(d, a)
        return su(.006, d, box(q, (.104, 0, -.054), (.008, .078, .0058), .003))
    pin = join(lathe([(-.075, .0045), (-.050, .0045)]), lathe([(-.0665 + i * .0022, .0078 if i % 2 else .0060) for i in range(6)], 32, True), hexp(.0130, -.0965, -.0870, .0008), lathe([(-.0965, 0), (-.0965, .0062)]))
    flip = lambda m: m
    EX['pins'] = ('steel', join(*[rot((m[0] + V(.138, s * .084, 0), m[1], m[2]), TH) for s in (-1, 1) for m in [pin]]))
    bb = hexbolt(.0170, .0115, .0125); EX['mount'] = ('steel', join(*[rot(place(bb, (.090, s * .056, -.0785), (0, 0, -1), turn=s), TH) for s in (-1, 1)]))
    EX['banjo'] = ('steel', join(rot(place(join(lathe([(-.001, 0), (-.001, .0085), (.009, .0085), (.0092, .006)]), hexp(.0120, .0092, .0155, .0006)), (.166, .028, -.112), (0, 0, -1)), TH), rot(place(join(lathe([(0, .0052), (.004, .0052)]), hexp(.0100, .004, .011, .0005), lathe([(.011, .0034), (.0205, .0034), (.0206, 0)])), (.150, -.022, -.100), (.35, 0, -1)), TH)))
    for n, z0, z1 in (('pad_in', -.0462, -.0340), ('pad_out', -.0080, .0042)):
        @part(n, CL, CH, .0008, 'pad', .88)
        def f(p, z0=z0, z1=z1): q = q_(p); d = ring_box(q, .1055, .1615, .052, z0, z1, .0012); ch = np.abs(q[..., 1]) * .55 + (np.abs(q[..., 2] - (-.021)) * -1) * .83 + (.0130 * .83 - .0465 * .55); return mx(d, -box(q, (.13, 0, z0 if n == 'x' else (-.034 if z0 < -.03 else -.008)), (.06, .0014, .0055), .0004), ch)
    for n, z0, z1 in (('back_in', -.0515, -.0462), ('back_out', .0042, .0095)):
        @part(n, CL, CH, .0011, 'black', .85)
        def f(p, z0=z0, z1=z1): q = q_(p); return U(ring_box(q, .104, .1635, .056, z0, z1, .0008), box(q, (.128, 0, (z0 + z1) / 2), (.009, .066, .00265), .0008))
    @part('piston', (.05, -.02, -.07), (.19, .12, -.046), .001, 'steel', .8)
    def f(p): return cyl(q_(p), (.132, 0, -.062), (0, 0, 1), .0105, .0270, .001)
    # ---- knuckle, hub, joint
    PS = np.radians(142) # the speed sensor's place round the ring
    KL, KH = (-.16, -.16, -.15), (.12, .24, -.035); RZ = -.1115 # RZ = the toothed ring's plane
    @part('knuckle', KL, KH, .0016, 'iron', .75, True)
    def f(p):
        d = rz(p, .0355, .052, -.098, -.046, .003); cq = q_(p)
        d = su(.014, d, cap(p, (0, .044, -.078), (.004, .150, -.098), .0170, .0150), cap(p, (0, -.044, -.075), (0, -.122, -.070), .0160, .0130), cap(p, (-.042, -.012, -.078), (-.128, -.036, -.090), .0140, .0105))
        d = su(.010, d, cap(p, (.03, .06, -.080), (.004, .140, -.096), .009), cap(p, (-.03, .05, -.080), (.002, .140, -.096), .009))
        for s in (-1, 1): d = su(.010, d, cap(cq, (.045, s * .030, -.076), (.090, s * .056, -.0745), .0105), cyl(cq, (.090, s * .056, -.0745), (0, 0, 1), .0035, .0150, .001))
        d = su(.008, d, cyl(p, (.004, .180, -.104), (0, 1, .0), .034, .0345, .003), cyl(p, (0, -.130, -.069), (0, 1, 0), .013, .0185, .003), cyl(p, (-.132, -.037, -.090), (0, 1, 0), .010, .0155, .002)); d = su(.004, d, box(p, (.004, .180, -.140), (.012, .030, .014), .003)); d = mx(d, -box(p, (.004, .18, -.150), (.0028, .05, .03), .0005))
        sq = ang(p, PS); d = su(.007, d, cap(sq, (.050, 0, -.090), (.070, 0, RZ), .0095), cyl(sq, (.071, 0, RZ), (1, 0, 0), .0065, .0155, .002), cap(sq, (.071, .008, RZ), (.071, .021, RZ + .002), .0085)); d = mx(d, -cyl(sq, (.070, 0, RZ), (1, 0, 0), .03, .0092, .0005))
        return mx(d, -cyl(p, (0, 0, RZ), (0, 0, 1), .0125, .0565, .0005))
    @part('hub', (-.075, -.075, -.10), (.075, .075, .045), .0015, 'steel', .85)
    def f(p): b = polar(p, 5, np.pi / 2 + np.pi / 5); return su(.006, rz(p, -.1, .028, -.095, .04, .002), rz(p, -.1, .069, .018, .0300, .003), rz(p, -.1, .0305, .028, .0385, .001), rz(p, .030, .046, -.046, .004, .003))
    pr = [(-.090, .0), (-.090, .024), (-.0985, .026), (-.0990, .0400), (-.1050, .0440), (-.1180, .0452), (-.1500, .0445), (-.1620, .0420), (-.1650, .0395)]
    EX['joint'] = ('steel', lathe(pr[::-1], 72))
    bo = []; z, r0, r1 = -.165, .0415, .0190; N = 6
    for i in range(N * 10 + 1): u = i / (N * 10); base = r0 + (r1 - r0) * u; bo.append((z - .083 * u, base + .0052 * (.5 - .5 * np.cos(2 * np.pi * u * N)) * (1 - .35 * u)))
    EX['boot'] = ('rubber', join(lathe(bo[::-1], 64, True), lathe([(-.263, .0135), (-.262, .0175), (-.248, .0190)], 48)))
    EX['clips'] = ('steel', join(lathe([(-.1665, .0420), (-.1665, .0438), (-.1605, .0438), (-.1605, .0425)], 72), lathe([(-.2580, .0180), (-.2580, .0196), (-.2520, .0196), (-.2520, .0185)], 48)))
    EX['shaft'] = ('dark', lathe([(-.66, 0), (-.66, .0135), (-.250, .0135)], 40))
    EX['tone'] = ('ring', gear(48, .0492, .0540, RZ - .0062, RZ + .0062, .5))
    e = V(np.cos(PS), np.sin(PS), 0); at = lambda r, y=0, z=0: e * r + V(-np.sin(PS), np.cos(PS), 0) * y + V(0, 0, RZ + z)
    EX['sensor'] = ('plastic', join(place(lathe([(.0552, 0), (.0552, .0060), (.0558, .0066), (.0640, .0066), (.0642, .0088), (.0785, .0088), (.0787, .0125), (.0860, .0125), (.0875, .0105), (.0920, .0095), (.0990, .0080), (.0992, .0042)], 40), at(0), e)))
    EX['sensor_tip'] = ('steel', place(lathe([(.0549, 0), (.0549, .0028), (.0556, .0028)], 24), at(0), e))
    @part('sensor_tab', tuple(np.minimum(at(.070, -.01, -.02), at(.095, .04, .02)) - .012), tuple(np.maximum(at(.070, -.01, -.02), at(.095, .04, .02)) + .012), .0009, 'plastic', .8, True)
    def f(p): s = ang(p, PS); return su(.003, cyl(s, (.0805, .021, RZ + .002), (1, 0, 0), .0024, .0085, .0008), box(s, (.0805, .010, RZ + .001), (.0024, .011, .0070), .0008))
    EX['sensor_bolt'] = ('steel', place(hexbolt(.0100, .0070, .0070), at(.0832, .021, .002), e))
    c0 = at(.099); EX['cable'] = ('rubber', sweep([c0, at(.115, .002, -.003), at(.138, .012, -.022), (-.060, .165, -.150), (-.040, .230, -.168), (-.045, .320, -.172), (-.060, .430, -.190), (-.080, .54, -.230)], .0030, 14, 160))
    # ---- strut, arm, hose, tie rod
    EX['strut'] = ('dark', join(place(lathe([(.02, 0), (.02, .0255), (.225, .0255), (.2255, .0110), (.36, .0110)], 48), (.004, .130, -.100), (0, 1, -.135)), place(lathe([(.150, .0255), (.150, .0650), (.1525, .0700), (.1580, .0700), (.1600, .0660), (.1600, .0255)], 64), (.004, .130, -.100), (0, 1, -.135))))
    ax = V(0, 1, -.135) / np.linalg.norm(V(0, 1, -.135)); e1 = V(1, 0, 0); e2 = np.cross(ax, e1); k = np.linspace(0, 1, 420); co = V(.004, .130, -.100) + ax * (.170 + .24 * k)[:, None] + .0600 * (e1 * np.cos(k * 2 * np.pi * 4.6)[:, None] + e2 * np.sin(k * 2 * np.pi * 4.6)[:, None]); EX['spring'] = ('spring', tube(co, .0062, 16))
    @part('arm', (-.17, -.18, -.46), (.17, -.115, -.04), .0022, 'black', .8, True)
    def f(p):
        d = su(.02, cap(p, (0, -.152, -.069), (-.085, -.150, -.40), .017, .015), cap(p, (0, -.152, -.069), (.115, -.150, -.38), .017, .015), cap(p, (-.085, -.150, -.40), (.115, -.150, -.38), .010)); d = mx(d, np.abs(p[..., 1] + .152) - .0125)
        d = su(.004, d, cyl(p, (0, -.154, -.069), (0, 1, 0), .012, .024, .003), cyl(p, (-.085, -.150, -.405), (1, 0, 0), .024, .022, .003), cyl(p, (.118, -.150, -.385), (1, 0, 0), .024, .022, .003)); return d
    EX['ballboot'] = ('rubber', join(place(lathe([(-.146, .019), (-.142, .021), (-.137, .017), (-.134, .011)], 40, True), (0, 0, -.069), (0, 1, 0)), place(lathe([(-.058, .0145), (-.054, .0165), (-.050, .0135), (-.047, .009)], 32, True), (-.132, 0, -.090), (0, 1, 0))))
    EX['tierod'] = ('dark', join(sweep([(-.132, -.064, -.090), (-.131, -.064, -.13), (-.125, -.063, -.25), (-.115, -.062, -.48)], .0085, 20, 40), place(lathe([(-.080, 0), (-.080, .0130), (-.076, .0160), (-.060, .0160), (-.057, .0140)], 32), (-.132, 0, -.090), (0, 1, 0)), place(hexp(.020, .06, .078), (-.131, -.064, -.09), (.04, .01, -1))))
    h0 = rot((V(.166, .028, -.1165)[None], V(0, 0, 1)[None], None or np.zeros((0, 3), int)), TH)[0][0]
    EX['hose'] = ('rubber', sweep([h0, h0 + V(.012, .022, -.010), h0 + V(.010, .080, -.030), (.120, .235, -.150), (.075, .290, -.175), (.070, .360, -.190), (.085, .47, -.22), (.10, .54, -.25)], .0055, 18, 160))
    save('public/models/abs/corner.glb')

def absunit():
    W, H, D = .056, .040, .040 # half width, height, depth of the block
    OX, IX, SY, PY = -.0415, -.0205, .0235, .0125 # outlet valve, inlet valve, seat height, pump height
    half = lambda d, p: mx(d, p[..., 2])
    LO, HI = (-W - .001, -.001, -D - .001), (W + .001, H + .001, .003)
    def bores(p, g=0.):
        d = [cyl(p, (OX, .0355, 0), (0, 1, 0), .0065 , .0056 + g, .0002), cyl(p, (OX, .0265, 0), (0, 1, 0), .0030, .0034 + g, .0002), cyl(p, (OX, .0190, 0), (0, 1, 0), .0060, .0011 + g, .0001), # valve bore, seat hole
             cyl(p, (IX, .0355, 0), (0, 1, 0), .0065, .0056 + g, .0002), cyl(p, (IX, .0275, 0), (0, 1, 0), .0020, .0030 + g, .0002),
             cyl(p, ((-W + IX) / 2 - .001, .0275, 0), (1, 0, 0), (IX + W) / 2 + .001, .0016 + g, .0001)] # wheel line: runs past both valves
        return U(*d)
    def low(p, g=0.): return U(cyl(p, (OX, .0140, 0), (0, 1, 0), .0060, .0016 + g, .0002), cyl(p, (OX, .0040, 0), (0, 1, 0), .0062, .0078 + g, .0004), cyl(p, (OX + .009, .0125, 0), (1, 0, 0), .0095, .0016 + g, .0002)) # low-pressure chamber
    def ret(p, g=0.): return U(cyl(p, (.0370, PY, 0), (1, 0, 0), .0055, .0046 + g, .0003), cyl(p, (.0402, .0215, 0), (0, 1, 0), .0095, .0016 + g, .0002), cyl(p, (.0460, .0300, 0), (1, 0, 0), .0075, .0016 + g, .0002)) # pump outlet up to the pedal line
    def crank(p, g=0.): return U(cyl(p, (0, .0095, 0), (0, 1, 0), .0105, .0125 + g, .0004), *[cyl(p, (s * .0215, PY, 0), (1, 0, 0), .0125, .0037 + g, .0002) for s in (-1, 1)])
    ports = lambda p: U(*[cyl(p, (s * (W + .001), .0275 if s < 0 else .0300, 0), (1, 0, 0), .0095, .0050, .0003) for s in (-1, 1)])
    drill = lambda p: U(*[cyl(p, (x, y, z), (0, 0, 1), .0217, .0014, .0001) for x, y, z in [(-.050, .010, -.022), (.018, .031, -.022), (.030, .004, -.024), (-.024, .005, -.028)]])
    allb = lambda p: U(bores(p), low(p), ret(p), crank(p), drill(p), ports(p))
    def slab(f, y0, y1, x0, x1, h=.00008, z=0.): # the cut face as clean strips: exact edges, one flat normal
        X = np.arange(x0, x1 + h, h * 2); ys = np.arange(y0, y1 + h, h * 2); v, t = [], []
        def runs(y): d = f(np.stack([X, np.full_like(X, y), np.full_like(X, z)], -1)); k = np.nonzero((d[:-1] < 0) != (d[1:] < 0))[0]; c = list(X[k] + (X[k + 1] - X[k]) * d[k] / (d[k] - d[k + 1])); return ([X[0]] if d[0] < 0 else []) + c + ([X[-1]] if d[-1] < 0 else [])
        rows = [runs(y) for y in ys]
        for a, b, ya, yb in zip(rows[:-1], rows[1:], ys[:-1], ys[1:]):
            if len(a) != len(b): a = b = runs((ya + yb) / 2)
            for i in range(0, len(a) - 1, 2): o = len(v); v += [(a[i], ya, z), (a[i + 1], ya, z), (b[i + 1], yb, z), (b[i], yb, z)]; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
        v = np.array(v); return v, np.tile(V(0, 0, 1), (len(v), 1)), np.array(t)
    e_ = .0009; bx = lambda p: box(p, (0, H / 2, 0), (W, H / 2, D), e_)
    EX['block'] = ('alu', slab(lambda p: mx(bx(p), -allb(p)), 0, H, -W, W))
    @part('bores', LO, HI, .00042, 'bore', .8, True)
    def f(p): return mx(-allb(p), bx(p), p[..., 2] - .0020)
    EX['skin'] = ('alu', join(boxm((0, H / 2, -D), (W, H / 2, 0)), boxm((0, H, -D / 2), (W, 0, D / 2)), boxm((0, 0, -D / 2 - .012), (W, 0, D / 2 - .012))))
    EX['fl_wheel'] = ('fluid', slab(lambda p: mx(U(bores(p, -.00005), cyl(p, (-W + .004, .0275, 0), (1, 0, 0), .0055, .0016, .0001)), p[..., 1] - .0305, SY - p[..., 1]), SY, .031, -W - .002, 0))
    EX['fl_low'] = ('fluid', slab(lambda p: mx(U(low(p, -.00005), cyl(p, (OX, .0190, 0), (0, 1, 0), .0046, .0010, .0001)), .0052 - p[..., 1]), .005, .0245, -W, 0)); EX['fl_ret'] = ('fluid', slab(lambda p: ret(p, -.00005), .006, .034, .02, W + .002))
    def hl(prof, seg=48, smooth=False): # half lathe about y (the visible half keeps z <= 0), with flat cut faces from the profile polygon
        v, n, t = lathe([(a, b) for a, b in prof], seg * 2, smooth); v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], -1); n = np.stack([n[:, 0], n[:, 2], -n[:, 1]], -1); k = (v[t][:, :, 2].max(1) <= 1e-9); return v, n, t[k]
    def solid(name, prof, mat, x, smooth=False): # closed profile [(y, r)...] revolved, half only, plus its cut face (both sides of the axis)
        a = hl(prof, 40, smooth); from_ = np.array(prof, float); pts = [(r, y) for y, r in from_] + [(-r, y) for y, r in from_[::-1]]
        EX[name] = (mat, join((a[0] + V(x, 0, 0), a[1], a[2]), face(pts, x)))
    def face(poly, x=0., z=0.):
        # ear-free: slice the polygon into horizontal strips by scan (profiles are simple stacks)
        poly = np.array(poly, float); ys = np.unique(np.round(poly[:, 1], 6)); v, t = [], []
        E = list(zip(poly, np.roll(poly, -1, 0)))
        for a, b in zip(ys[:-1], ys[1:]):
            if b - a < 1e-7: continue
            m = (a + b) / 2; hit = sorted([(p0[0] + (p1[0] - p0[0]) * (m - p0[1]) / (p1[1] - p0[1]), p0, p1) for p0, p1 in E if (p0[1] - m) * (p1[1] - m) < 0], key=lambda h: h[0])
            for l, r in zip(hit[::2], hit[1::2]):
                X = lambda h, y: h[1][0] + (h[2][0] - h[1][0]) * (y - h[1][1]) / (h[2][1] - h[1][1]); o = len(v); v += [(X(l, a), a, z), (X(r, a), a, z), (X(r, b), b, z), (X(l, b), b, z)]; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
        v = np.array(v, float) + V(x, 0, 0); return v, np.tile(V(0, 0, 1), (len(v), 1)), np.array(t)
    def ringface(name, y0, y1, r0, r1, mat, x, smooth=False): # hollow ring: two cut faces
        a = hl([(y0, r0), (y0, r1), (y1, r1), (y1, r0), (y0, r0)], 40); q = lambda s: face([(s * r0, y0), (s * r1, y0), (s * r1, y1), (s * r0, y1)], x); g = join((a[0] + V(x, 0, 0), a[1], a[2]), q(1), q(-1)); return (mat, g)
    for nm, x in (('o', OX), ('i', IX)):
        EX[f'sleeve_{nm}'] = ringface('', .0315, .0640, .0040, .0050, 'steel', x); EX[f'collar_{nm}'] = ringface('', .0345, .0395, .0050, .0076 if 0 else .0055, 'steel', x)
        solid(f'pole_{nm}', [(.0560, 0), (.0560, .0039), (.0645, .0039), (.0660, .0030), (.0664, 0)], 'iron', x)
        EX[f'bobbin_{nm}'] = ('bobbin', join(ringface('', .0425, .0436, .0052, .0092, '', x)[1], ringface('', .0604, .0615, .0052, .0092, '', x)[1], ringface('', .0425, .0615, .0052, .0060, '', x)[1]))
        # copper winding: rows of real wire ends in the cut, wound rings behind
        w = []; wr = .00046
        for i in range(4):
            for j in range(17):
                r = .0065 + i * .00084; y = .0443 + j * .00098 + (i % 2) * .00049
                a = np.linspace(np.pi, 2 * np.pi, 26); ringp = np.stack([x + r * np.cos(a), np.full(26, y), r * np.sin(a)], -1); w.append(tube(ringp, wr, 8))
                for s in (-1, 1): b = np.arange(9) * np.pi / 4; v = np.concatenate([[(x + s * r, y, .0001)], np.stack([x + s * r + wr * np.cos(b), y + wr * np.sin(b), np.full(9, .0001)], -1)]); w.append((v, np.tile(V(0, 0, 1), (10, 1)), np.array([(0, k + 1, k + 2) for k in range(8)])))
        EX[f'coil_{nm}'] = ('copper', join(*w)); EX[f'yoke_{nm}'] = ('steel', join(ringface('', .0405, .0422, .0052, .0104, '', x)[1], ringface('', .0618, .0632, .0052, .0104, '', x)[1], ringface('', .0405, .0632, .0096, .0104, '', x)[1]))
    # seat with its hole; moving armature = plunger + pin + ball
    g = join(*[(lambda q: q)(ringface('', .0205, .0240, .0010, .0034, '', OX)[1]), ringface('', .0240, .0246, .0014, .0034, '', OX)[1]]); EX['seat_o'] = ('brass', g); EX['seat_i'] = ('brass', ringface('', .0256, .0290, .0012, .0030, '', IX)[1])
    ball = [(.0238 + .0017 * (1 - np.cos(a)), .0017 * np.sin(a)) for a in np.linspace(0, np.pi * .82, 14)]
    solid('armature', ball + [(.0310, .0010), (.0330, .0010), (.0331, .0036), (.0520, .0036), (.0521, 0)], 'iron2', OX)
    solid('armature_i', [(.0320, 0), (.0320, .0010), (.0350, .0010), (.0351, .0036), (.0545, .0036), (.0546, 0)], 'iron2', IX)
    # low-pressure chamber: spring-loaded piston (moves down), cover
    solid('acc', [(.0020, 0), (.0020, .0060), (.0000, .0060), (.0000, .0075), (.0050, .0075), (.0050, 0)], 'plastic2', OX); solid('acc_cap', [(-.0085, 0), (-.0085, .0086), (-.0002, .0086), (-.0002, .0076), (-.0072, .0076), (-.0072, 0)], 'steel', OX)
    # pump: shaft, eccentric with needle bearing, pistons
    solid('shaft', [(-.060, 0), (-.060, .0040), (.0190, .0040), (.0194, 0)], 'steel', 0); solid('ecc', [(.0062, 0), (.0062, .0072), (.0186, .0072), (.0186, 0)], 'iron2', 0)
    EX['bearing'] = ringface('', .0070, .0180, .0090, .0104, 'steel', 0); nd = []
    for s in (-1, 1): nd.append(face([(s * .0074, .0076), (s * .0088, .0076), (s * .0088, .0174), (s * .0074, .0174)]))
    EX['needles'] = ('chrome', join(*nd))
    def lie(prof, seg=40): v, n, t = lathe(prof, seg * 2); v = np.stack([v[:, 2], v[:, 1], -v[:, 0]], -1); n = np.stack([n[:, 2], n[:, 1], -n[:, 0]], -1); return v, n, t[v[t][:, :, 2].max(1) <= 1e-9]
    pf = [(.0104, 0), (.0104, .0034), (.0300, .0034), (.0300, .0020), (.0318, .0020), (.0318, 0)]; a = lie(pf); pl = [(z, r) for z, r in pf] + [(z, -r) for z, r in pf[::-1]]
    fc = face([(z, r) for z, r in pl]); g = join(a, fc); g = (g[0] + V(0, PY, 0), g[1], g[2]); EX['pump_r'] = ('steel', g); m = V(-1, 1, 1); EX['pump_l'] = ('steel', (g[0] * m, g[1] * m, g[2]))
    @part('bush', LO, HI, .0005, 'bronze', .85)
    def f(p): return half(U(*[mx(cyl(p, (s * .0225, PY, 0), (1, 0, 0), .0050, .0046, .0002), -cyl(p, (s * .0225, PY, 0), (1, 0, 0), .02, .0035, .0001)) for s in (-1, 1)]), p)
    @part('plug_r', (.035, 0, -.01), (.056, .03, .001), .0005, 'steel', .85)
    def f(p): return half(U(cyl(p, (.0475, PY, 0), (1, 0, 0), .0050, .0056, .0004), mx(np.linalg.norm(p - V(.0405, PY, 0), axis=-1) - .0022)), p)
    # motor below: can, magnets, armature with windings
    solid('can', [(-.066, 0), (-.066, .0300), (-.0645, .0315), (-.0010, .0315), (-.0010, .0298), (-.0640, .0298), (-.0640, 0)], 'motor', 0)
    mg = [ringface('', -.054, -.010, .0235, .0296, '', 0)[1]]; EX['magnet'] = ('magnet', join(*mg)); solid('rotor', [(-.050, .0040), (-.050, .0218), (-.014, .0218), (-.014, .0040)], 'iron', 0)
    wd = []
    for s in (-1, 1):
        for i in range(7):
            for y in (-.0535, -.0105): b = np.arange(11) * np.pi / 5; c = (s * ((.0075 + i * .0021)), y); v = np.concatenate([[(c[0], c[1], .0001)], np.stack([c[0] + .0010 * np.cos(b), c[1] + .0010 * np.sin(b), np.full(11, .0001)], -1)]); wd.append((v, np.tile(V(0, 0, 1), (12, 1)), np.array([(0, k + 1, k + 2) for k in range(10)])))
    a = np.linspace(np.pi, 2 * np.pi, 30); wd += [tube(np.stack([r * np.cos(a), np.full(30, y), r * np.sin(a)], -1), .0010, 8) for r in np.arange(7) * .0021 + .0075 for y in (-.0535, -.0105)]; EX['winding'] = ('copper', join(*wd))
    # electronics box above: shell (half), circuit board
    T_, Y1 = .0022, .0850; X_ = W + .003; Z_ = D + .008
    EX['ecu'] = ('plastic', join(boxm((0, Y1 - T_ / 2, -Z_ / 2), (X_, T_ / 2, Z_ / 2)), *[boxm((s * (X_ - T_ / 2), (.0402 + Y1) / 2, -Z_ / 2), (T_ / 2, (Y1 - .0402) / 2, Z_ / 2)) for s in (-1, 1)], boxm((0, (.0402 + Y1) / 2, -Z_ + T_ / 2), (X_, (Y1 - .0402) / 2, T_ / 2))))
    EX['pcb'] = ('pcb', boxm((0, .0725, -.022), (W - .001, .0008, .0215))); EX['chips'] = ('black', join(boxm((.012, .0745, -.010), (.0085, .0013, .0085)), boxm((-.020, .0745, -.008), (.0050, .0011, .0050)), boxm((.034, .0750, -.006), (.0040, .0018, .0040)), boxm((-.040, .0748, -.010), (.0036, .0016, .0060))))
    save('public/models/abs/unit.glb')
def boxm(c, h):
    v, n, t = [], [], []
    for ax in range(3):
        for s in (-1, 1): u, w = [k for k in range(3) if k != ax]; o = len(v); nn = np.zeros(3); nn[ax] = s; [v.append([*(np.array(c) + nn * h[ax] + np.eye(3)[u] * a * h[u] + np.eye(3)[w] * b * h[w])]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; n += [nn] * 4; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    return np.array(v), np.array(n), np.array(t)
def shoe():
    """a trainer with a jean leg on it: toe +x, up y, sole's underside on y = 0; and the head of a sewing machine is in code, not here"""
    OUT = lambda x: np.interp(x, [-.145, -.135, -.11, -.05, .0, .05, .09, .125, .145, .152], [0, .022, .033, .0325, .034, .044, .0485, .042, .024, 0]); CTR = lambda x: np.interp(x, [-.145, -.05, .05, .15], [0, -.002, .004, .000])
    def foot(p, g=0.): # sole outline as a distance-like field
        w = OUT(np.clip(p[..., 0], -.145, .152)); d = np.abs(p[..., 2] - CTR(p[..., 0])) - w; e = np.maximum(p[..., 0] - .146, -.139 - p[..., 0]); return np.maximum(d * .85, e) - g
    spring = lambda p: np.interp(p[..., 0], [.06, .15], [0, .016]) # the toe curls up a little
    @part('sole', (-.16, -.01, -.06), (.165, .06, .06), .0012, 'sole', .8, True)
    def f(p):
        y = p[..., 1] - spring(p); d = foot(p, .004); a = np.stack([d + .004, np.abs(y - .0165) - .0165 + .004], -1); b = np.linalg.norm(np.maximum(a, 0), axis=-1) + np.minimum(a.max(-1), 0) - .004
        b = b + .0012 * np.exp(-((y - .022) / .0016) ** 2); return np.maximum(b, -np.maximum(np.abs((p[..., 0] * 1.0 + 9) % .012 - .006) - .0018, y - .0030))
    def upper(p, g=0.):
        q = p - np.stack([p[..., 0] * 0, spring(p) * .8, p[..., 0] * 0], -1); top = np.interp(p[..., 0], [-.14, -.12, -.06, -.02, .03, .08, .12, .148], [.080, .098, .104, .099, .083, .064, .054, .036]); hx = OUT(np.clip(p[..., 0], -.145, .152)) + .001
        yy = np.clip((q[..., 1] - .024) / np.maximum(top - .024, .01), 0, 1.6); w = hx * np.sqrt(np.clip(1 - (yy * .97) ** 3.2, 0, 1)); d = (np.abs(q[..., 2] - CTR(p[..., 0])) - w) * .72; return np.maximum.reduce([d, (q[..., 1] - top) * .8, .020 - q[..., 1], p[..., 0] - .149, -.142 - p[..., 0]]) - g
    @part('upper', (-.16, .01, -.06), (.165, .13, .06), .0012, 'leather', .8, True)
    def f(p):
        d = upper(p); d = ss(.004, d, cap(p, (-.075, .16, 0), (-.075, .070, 0), .034, .028)); t = np.maximum(np.abs(p[..., 2]) - .0135, np.maximum(-.030 - p[..., 0], p[..., 0] - .070)); d = d + .0022 * (1 - np.clip(np.maximum(t, 0) / .003, 0, 1))
        return d + .0010 * (np.exp(-((p[..., 0] - .088 + np.abs(p[..., 2]) * .9) / .0014) ** 2) + np.exp(-((p[..., 0] + .098 - (p[..., 1] - .03) * .25) / .0014) ** 2))
    @part('stripe', (-.16, .02, -.06), (-.09, .11, .06), .0010, 'accent', .8, True)
    def f(p): return np.maximum.reduce([ss(.004, upper(p, .0012), cap(p, (-.075, .16, 0), (-.075, .070, 0), .034, .028)), -(upper(p, -.002)), p[..., 0] + .112 - (p[..., 1] - .03) * .25, .034 - p[..., 1], p[..., 1] - .088])
    la = []
    for i in range(6):
        x = .062 - i * .0165; h = float(np.interp(x, [-.03, .03, .08], [.1015, .0855, .0665])) + .001; s = 1 if i % 2 else -1; la.append(sweep([(x + s * .002, h - .0085, -.0225), (x + s * .001, h + .0005, -.012), (x, h + .0022, 0), (x - s * .001, h + .0005, .012), (x - s * .002, h - .0085, .0225)], .0024, 10, 40))
    for s in (-1, 1): la.append(sweep([(-.022, .1045, 0), (-.018, .118, s * .016), (-.006, .120, s * .034), (.004, .108, s * .036), (-.006, .103, s * .016), (-.020, .1050, 0)], .0021, 10, 60)); la.append(sweep([(-.022, .1045, 0), (-.012, .107, s * .014), (.004, .092, s * .027), (.010, .074, s * .041)], .0021, 10, 50))
    EX['laces'] = ('lace', join(*la))
    @part('sock', (-.13, .06, -.05), (-.02, .17, .05), .0014, 'sock', .8, True)
    def f(p): r = .0262 + .0005 * np.cos(np.arctan2(p[..., 2], p[..., 0] + .075) * 34); return cap(p, (-.075, .070, 0), (-.080, .160, 0), .0, .0) - r
    # the trouser leg: an exact folded tube, outside and inside, with a stitched hem
    NA, NY = 160, 190; A = np.arange(NA + 1) * 2 * np.pi / NA; YY = np.linspace(0, 1, NY); a, u = np.meshgrid(A, YY); y0 = .110 + .012 * np.cos(a) + .004 * np.sin(2 * a); y = y0 + (.56 - y0) * u ** 1.15; h = y - y0
    w = .0050 * np.sin(y * 92 + 1.7 * np.sin(a) + 2 * np.cos(2 * a)) * np.exp(-((h - .045) / .05) ** 2) + .0032 * np.sin(y * 43 + 2 * a) * np.clip(h / .05, 0, 1) + .0020 * np.sin(5 * a + y * 28) * np.clip(h / .04, 0, 1); r = .0555 + (y - .12) * .035 + w + .0012 * np.exp(-((h - .009) / .010) ** 4) - .0008 * np.exp(-((h - .0195) / .0016) ** 2)
    def sheet(r, flip):
        x = np.stack([r * np.cos(a) - .082 - (y - .1) * .10, y, r * np.sin(a) * .97], -1); ty = np.gradient(x, axis=0); ta = np.gradient(x, axis=1); ta[:, 0] = ta[:, -1] = x[:, 1] - x[:, -2]; n = np.cross(ty, ta) * flip; n /= np.linalg.norm(n, axis=-1)[..., None] + 1e-12
        if (n[..., 0] * np.cos(a)).sum() * flip < 0: n = -n
        I = (np.arange(NY - 1)[:, None] * (NA + 1) + np.arange(NA)[None]).reshape(-1); return x.reshape(-1, 3), n.reshape(-1, 3), np.concatenate([np.stack([I, I + 1, I + NA + 1], -1), np.stack([I + 1, I + NA + 2, I + NA + 1], -1)])
    rim = tube(np.stack([(r[0] - .0012) * np.cos(A) - .082 - (y[0] - .1) * .10, y[0], (r[0] - .0012) * np.sin(A) * .97], -1), .0014, 8); EX['jean'] = ('denim', join(sheet(r, 1), sheet(r - .0024, -1), rim))
    save('public/models/abs/shoe.glb')
if __name__ == '__main__': {'corner': corner, 'abs': absunit, 'shoe': shoe}[sys.argv[1]]()
