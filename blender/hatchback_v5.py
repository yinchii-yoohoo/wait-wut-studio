# hatchback_v5.py — Wait Wut?! "Hatchback Car" exterior builder (v5)
# v5: rear re-traced (glass under the spoiler, tailgate curl), arc-length stations, continuous sections, no rear shelf.
# v4: 235/40 R19, official overhangs, smoothed shell, full lamp assemblies, solid opening panels + apertures,
#     real hinge axes with open limits, fuel pocket + cap + filler neck + 49 L saddle tank.
# Traced from docs/style/refs/hatchback-car-side.png (+ owner's 360 photos) — proportions only.
# Our own face: no maker logos, badges, grille shape or lamp graphics.
# Axes: X forward (front +X), Z up, Y left; origin on the ground at wheelbase mid. Right side = -Y.
import bpy, bmesh, math, json, os
import numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

NAME = "Hatchback Car"
BASE = os.path.dirname(bpy.data.filepath)
DATA = json.load(open(os.path.join(BASE, "_build", "hatchback_data.json")))
PROF, F = DATA["prof"], DATA["feat"]
L, W, H, WB, TRACK = 4.361, 1.800, 1.459, 2.670, 1.561
TYRE_R = (19*0.0254 + 2*0.40*0.235)/2; RIM_R = 19*0.0254/2; TYRE_W = 0.235   # 235/40 R19 (F70 M135 standard)
XR, XF = -WB/2, WB/2
PX = np.array(PROF["x"]); PZT = np.array(PROF["zt"]); PZB = np.array(PROF["zb"])

# v5 rear top line, re-traced from the reference: roof -> drop under the spoiler -> 28 deg rear glass ->
# tailgate curl over the lamps -> near-vertical rear face. (the old line had spoiler/wiper steps in it)
REAR_TOP = [(-2.047, 0.730), (-2.0445, 0.860), (-2.042, 0.950), (-2.034, 1.004), (-2.017, 1.039), (-1.992, 1.061),
            (-1.958, 1.078), (-1.90, 1.109), (-1.80, 1.162), (-1.70, 1.215), (-1.625, 1.255), (-1.592, 1.278),
            (-1.565, 1.318), (-1.540, 1.362), (-1.515, 1.389), (-1.48, 1.401), (-1.44, 1.405)]
def _cr2(pts, n=10):
    P = [np.array(q, float) for q in pts]; P = [2*P[0] - P[1]] + P + [2*P[-1] - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i-1], P[i], P[i+1], P[i+2]
        t0 = 0; t1 = t0 + np.linalg.norm(p1 - p0)**0.5; t2 = t1 + np.linalg.norm(p2 - p1)**0.5; t3 = t2 + np.linalg.norm(p3 - p2)**0.5
        for k in range(n):
            t = t1 + (t2 - t1)*k/n
            A1 = (t1 - t)/(t1 - t0)*p0 + (t - t0)/(t1 - t0)*p1; A2 = (t2 - t)/(t2 - t1)*p1 + (t - t1)/(t2 - t1)*p2
            A3 = (t3 - t)/(t3 - t2)*p2 + (t - t2)/(t3 - t2)*p3
            B1 = (t2 - t)/(t2 - t0)*A1 + (t - t0)/(t2 - t0)*A2; B2 = (t3 - t)/(t3 - t1)*A2 + (t - t1)/(t3 - t1)*A3
            out.append((t2 - t)/(t2 - t1)*B1 + (t - t1)/(t2 - t1)*B2)
    out.append(P[-2]); return np.array(out)
def _restation(px, zt, zb, ds=0.005):
    rt = _cr2(REAR_TOP + [(-1.40, float(np.interp(-1.40, px, zt)))], 12)
    keep0 = px < REAR_TOP[0][0] - 1e-4; keep1 = px > -1.40 + 1e-4
    X = np.concatenate([px[keep0], rt[:, 0], px[keep1]]); T = np.concatenate([zt[keep0], rt[:, 1], zt[keep1]])
    o = np.argsort(X, kind='stable'); X, T = X[o], T[o]
    X = np.maximum.accumulate(X + np.arange(len(X))*1e-7)                 # strictly increasing
    B = np.interp(X, px, zb)
    s = np.concatenate([[0], np.cumsum(np.sqrt(np.diff(X)**2 + np.diff(T)**2 + np.diff(B)**2))])
    su = np.linspace(0, s[-1], int(s[-1]/ds) + 1)
    return np.interp(su, s, X), np.interp(su, s, T), np.interp(su, s, B), su
PX, PZT, PZB, PS = _restation(PX, PZT, PZB)
X0, X1 = float(PX[0]), float(PX[-1])
ARCH = ((XR, F['arch_R_rear']), (XF, F['arch_R_front'])); ARCH_ZC = TYRE_R + 0.012

# ------------------------------------------------------------------ small helpers
def lerp(a, b, t): return a + (b - a)*t
def smooth(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0)/(e1 - e0), 0.0, 1.0); return t*t*(3 - 2*t)
def poly_fx(poly):
    p = np.array(sorted(poly)); u, i = np.unique(p[:, 0], return_index=True); return u, p[i, 1]
def fx(poly, x, default=None):
    u, z = poly_fx(poly); r = np.interp(x, u, z)
    if default is not None: r = np.where((np.asarray(x) < u[0]) | (np.asarray(x) > u[-1]), default, r)
    return r
def xz(poly, z):
    p = np.array(sorted(poly, key=lambda q: q[1])); u, i = np.unique(p[:, 1], return_index=True); return np.interp(z, u, p[i, 0])
def inside(poly, X, Z):
    P = np.asarray(poly, float); X = np.asarray(X, float); Z = np.asarray(Z, float); c = np.zeros(X.shape, bool)
    x1, z1 = P[:, 0], P[:, 1]; x2, z2 = np.roll(x1, -1), np.roll(z1, -1)
    for a, b, cc, d in zip(x1, z1, x2, z2):
        m = (b > Z) != (d > Z)
        with np.errstate(divide='ignore', invalid='ignore'):
            xi = (cc - a)*(Z - b)/(d - b) + a
        c ^= m & (X < xi)
    return c
def simplify(poly, closed=False, max_seg=0.02, ang=2.5):
    P = [tuple(p) for p in poly]
    if len(P) < 3: return P
    out = [P[0]]; last_dir = None; acc = 0
    for i in range(1, len(P) - 1):
        d1 = Vector((P[i][0] - out[-1][0], P[i][1] - out[-1][1])); d2 = Vector((P[i+1][0] - P[i][0], P[i+1][1] - P[i][1]))
        if d1.length < 1e-9 or d2.length < 1e-9: continue
        if d1.length >= max_seg or abs(math.degrees(d1.angle(d2))) > ang: out.append(P[i])
    out.append(P[-1]); return out

# cut lines and classification must use the SAME polylines (otherwise edges come out ragged)
for _k in ('dlo_top', 'dlo_belt', 'front_door_cut', 'front_rear_cut', 'rear_door_cut', 'hood_seam', 'rear_diffuser_top'):
    F[_k] = [list(p) for p in simplify(F[_k])]
for _k in ('fuel_door', 'head_lamp', 'tail_lamp'):
    F[_k] = [list(p) for p in simplify(F[_k], True)]

def scene_and_coll():
    sc = bpy.data.scenes.get(NAME) or bpy.context.scene
    col = bpy.data.collections.get(NAME)
    if col is None:
        col = bpy.data.collections.new(NAME); sc.collection.children.link(col)
    return sc, col
def sub(parent, name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name); parent.children.link(c)
    elif c.name not in parent.children:
        try: parent.children.link(c)
        except RuntimeError: pass
    return c
def clear(c):
    for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
    for ch in list(c.children): clear(ch)
def mat(name, rgb, rough=0.4, metal=0.0, alpha=1.0, emit=0.0, trans=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True; b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal; b.inputs["Alpha"].default_value = alpha
    b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = emit
    if "Transmission Weight" in b.inputs: b.inputs["Transmission Weight"].default_value = trans
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    m.diffuse_color = (*rgb, max(alpha, 0.35)); return m
PAINT_RGB = (0.030, 0.115, 0.400)          # our own deep metallic blue (linear), less pale than v4's sky blue
def car_paint(name, rgb):
    """metallic base + clear coat, like real automotive paint."""
    m = mat(name, rgb, 0.34, 0.55)
    b = m.node_tree.nodes.get("Principled BSDF")
    for k, v in (("Coat Weight", 1.0), ("Coat Roughness", 0.025), ("Coat IOR", 1.5), ("Specular IOR Level", 0.5)):
        if k in b.inputs: b.inputs[k].default_value = v
    return m
def materials():
    return {
        'paint':   car_paint('HB_Paint', PAINT_RGB),
        'trim':    mat('HB_BlackTrim', (0.02, 0.022, 0.028), 0.45),
        'gloss':   mat('HB_GlossBlack', (0.01, 0.012, 0.016), 0.12),
        'mesh':    mat('HB_GrilleMesh', (0.03, 0.035, 0.04), 0.7),
        'glass':   mat('HB_Glass', (0.05, 0.08, 0.11), 0.05, 0.0, 0.55),
        'honeycomb': honeycomb_mat(),
        'privacy': mat('HB_GlassPrivacy', (0.012, 0.014, 0.018), 0.04, 0.0, 0.88),   # rear doors, quarters, tailgate
        'lens':    mat('HB_LampLens', (0.95, 0.97, 1.0), 0.02, 0.0, 0.10),
        'redlens': mat('HB_TailLens', (0.55, 0.02, 0.03), 0.08, 0.0, 0.72),
        'housing': mat('HB_LampHousing', (0.55, 0.57, 0.6), 0.18, 1.0),
        'drl':     mat('HB_DRL', (1.0, 0.98, 0.95), 0.2, 0.0, 1.0, 12.0),
        'tailled': mat('HB_TailLED', (1.0, 0.05, 0.04), 0.2, 0.0, 1.0, 5.0),
        'chrome':  mat('HB_Chrome', (0.85, 0.86, 0.88), 0.08, 1.0),
        'tyre':    mat('HB_Tyre', (0.03, 0.03, 0.035), 0.85),
        'rim':     mat('HB_Rim', (0.70, 0.72, 0.75), 0.22, 1.0),
        'rimdark': mat('HB_RimDark', (0.08, 0.085, 0.09), 0.3, 0.6),
        'metal':   mat('HB_Metal', (0.45, 0.45, 0.47), 0.35, 1.0),
        'caliper': mat('HB_Caliper', (1.0, 0.31, 0.16), 0.35),
        'mirror':  mat('HB_MirrorGlass', (0.75, 0.8, 0.85), 0.02, 1.0),
        'clear':   mat('HB_ClearLens', (0.98, 0.99, 1.0), 0.0, 0.0, 0.08, 0.0, 1.0),
        'smoked':  mat('HB_SmokedRedLens', (0.35, 0.01, 0.015), 0.04, 0.0, 0.82, 0.0, 0.6),
        'amber':   mat('HB_AmberIndicator', (1.0, 0.45, 0.05), 0.15, 0.0, 0.9, 0.3),
        'reverse': mat('HB_ReverseLamp', (0.95, 0.95, 0.97), 0.05, 0.0, 0.5),
        'bezel':   mat('HB_LampBezel', (0.012, 0.013, 0.016), 0.2, 0.3),
        'projlens':mat('HB_ProjectorLens', (0.9, 0.95, 1.0), 0.0, 0.0, 0.25, 0.0, 1.0),
        'blade':   mat('HB_LightBlade', (1.0, 0.04, 0.03), 0.3, 0.0, 1.0, 8.0),
        'seal':    mat('HB_RubberSeal', (0.015, 0.015, 0.017), 0.8),
        'jamb':    mat('HB_PaintJamb', tuple(c*0.45 for c in PAINT_RGB), 0.45, 0.4),
    }
MAT_ORDER = ['paint', 'trim', 'gloss', 'mesh', 'glass', 'housing', 'bezel', 'jamb', 'seal']

# ------------------------------------------------------------------ body lines & plan
DLO = F['dlo_top'] + F['dlo_belt']
DLO_X0 = min(p[0] for p in F['dlo_top']); DLO_X1 = max(p[0] for p in F['dlo_top'])
_zg = np.arange(0.0, 1.6, 0.0025)
_inr = (PZB[None, :] <= _zg[:, None]) & (_zg[:, None] <= PZT[None, :])
XF_Z = np.where(_inr.any(1), np.where(_inr, PX[None, :], -9).max(1), X1)
XR_Z = np.where(_inr.any(1), np.where(_inr, PX[None, :], 9).min(1), X0)
Z_NOSE_TOP, Z_NOSE_LOW, Z_TAIL_TOP, Z_TAIL_LOW = 0.765, 0.30, 1.02, 0.42
DF, NF, DR, NR = 0.46, 2.4, 0.38, 2.5
def x_front(z): return np.interp(np.clip(z, Z_NOSE_LOW, Z_NOSE_TOP), _zg, XF_Z)
def x_rear(z):  return np.interp(np.clip(z, Z_TAIL_LOW, Z_TAIL_TOP), _zg, XR_Z)
# rear end: per-height plan rounding below the belt. At every height z the plan ends in a superellipse whose tip is
# the rear-most point of the profile at that height -> a gently bowed rear face with properly rounded corners
# (the per-slice rounding left a 22-degree crease down each rear corner).
_zr = np.arange(0.0, 1.6, 0.002)
_ok = (PZB[None, :] <= _zr[:, None]) & (_zr[:, None] <= PZT[None, :])
_xr = np.where(_ok.any(1), np.where(_ok, PX[None, :], 9).min(1), np.nan)
_good = ~np.isnan(_xr); _xr = np.interp(_zr, _zr[_good], _xr[_good])
_k = np.exp(-0.5*(np.arange(-15, 16)*0.002/0.012)**2); _k /= _k.sum()
_xr = np.convolve(np.pad(_xr, 15, mode='edge'), _k, mode='valid')
DRZ, NRZ = 0.40, 3.0
def xrear_z(z): return np.interp(z, _zr, _xr)
def plan_hw(x, z=None):
    """half-width at slice x (and height z): superellipse nose; rear rounded per height when z is given."""
    x = np.asarray(x, float)
    df = np.clip((x - (X1 - DF))/DF, 0, 1)
    if z is None:
        dr = np.clip(((X0 + DR) - x)/DR, 0, 1); rr = (1 - dr**NR)**(1/NR)
    else:
        dr = np.clip((xrear_z(np.asarray(z, float)) + DRZ - x)/DRZ, 0, 1); rr = (1 - dr**NRZ)**(1/NRZ)
    return np.maximum(W/2*(1 - df**NF)**(1/NF)*rr, 0.0015)

def belt(x):
    x = np.asarray(x, float)
    mid = fx(F['dlo_belt'], np.clip(x, DLO_X0, DLO_X1))
    front = np.minimum(fx(F['dlo_belt'], DLO_X1), fx(F['hood_seam'], x)) - 0.004
    # rear: the body shoulder does NOT follow the window's kick-up; one monotone curve from x=-1.20 down to
    # the tail-lamp top at x=-2.04 (the kick-up stays a window shape on the C-pillar)
    xb = -1.20; zb0 = float(fx(F['dlo_belt'], xb)); m1 = (float(fx(F['dlo_belt'], xb + 0.10)) - zb0)/0.10
    u = np.clip((x - (-2.04))/(xb + 2.04), 0, 1); Lr = xb + 2.04
    h00 = 2*u**3 - 3*u**2 + 1; h10 = u**3 - 2*u**2 + u; h01 = -2*u**3 + 3*u**2; h11 = u**3 - u**2
    rear = h00*0.975 + h10*0.30*Lr + h01*zb0 + h11*m1*Lr
    return np.where(x > DLO_X1, front, np.where(x < xb, rear, fx(F['dlo_belt'], np.clip(x, DLO_X0, DLO_X1))))
def gzone(x): return smooth(-2.12, -1.96, x)*(1 - smooth(0.80, 0.96, x))
def gh_taper(x): return lerp(0.84, 1.0, smooth(0.80, 0.15, x))*lerp(0.82, 1.0, smooth(-2.05, -1.25, x))

def key_points(x, zt, zb):
    """18 key points of the half-section (y, z), bottom centre -> roof centre."""
    g = float(gzone(x)); bl = float(min(belt(x), zt - 0.004)); bl = max(bl, zb + 0.02)
    # every key height is a continuous function of x (v4 switched between two schemes -> crumples)
    wd = float(smooth(-1.10, -0.93, x)*(1 - smooth(0.80, 0.95, x)))          # 1 along the doors
    H = bl - zb
    wd *= float(smooth(0.45, 0.60, H))
    zs = lerp(zb + 0.12*H, 0.30, wd)
    zlc = lerp(zb + 0.33*H, float(fx(F['lower_crease'], x)), wd)
    zsh = min(float(fx(F['shoulder'], x)), zb + 0.80*H)
    fr = [0, 0, .03, .10, .13, .30, .34, .55, .80, .84, .92, 1.0]
    zz = [zb, zb, zb + 0.02, zs - 0.03, zs, zlc - 0.03, zlc, (zlc + zsh)/2, zsh, zsh + 0.02, (zsh + bl)/2, bl]
    lin = [zb + f*H for f in fr]
    wl = float(smooth(0.60, 0.40, H))                                         # short rear-face sections -> plain fractions
    zz = [lerp(a, b, wl) for a, b in zip(zz, lin)]
    for i in range(2, len(zz)):                                               # strictly increasing, no fold
        zz[i] = max(zz[i], zz[i-1] + 0.002*max(H, 0.05))
    if zz[-2] >= bl: zz = lin
    yf = [0, .80, .92, .945, .955, .975, .99, .997, 1.0, .985, .965, .945]
    dz = zt - bl; gt = float(gh_taper(x))
    hood = [(.935, bl + .002), (.90, bl + .30*dz), (.76, bl + .64*dz), (.56, bl + .88*dz), (.30, zt - .002*dz), (0, zt)]
    g1 = 1 - (1 - gt)*0.25; g2 = 1 - (1 - gt)*0.7                           # rear taper rolls in gradually (no shelf)
    gh = [(.925*g1, bl + min(.012, .10*dz)), ((.925 + .70)/2*g2, bl + .5*dz + min(.010, .05*dz)), (.70*gt, zt - min(.040, .25*dz)),
          (.60*gt, zt - min(.012, .08*dz)), (.36*gt, zt - min(.001, .01*dz)), (0, zt)]                    # z stays monotone for short crowns
    top = [(lerp(a[0], b[0], g), lerp(a[1], b[1], g)) for a, b in zip(hood, gh)]
    fz = list(zip(yf, zz)) + top
    zs_ = np.minimum(np.array([p[1] for p in fz]), bl); hw = plan_hw(np.full(len(fz), x), zs_)   # crown takes the belt width
    return [(float(f*h), float(z)) for (f, z), h in zip(fz, hw)]

def catmull(pts, n=4):
    P = [Vector((p[0], p[1])) for p in pts]; P = [P[0] + (P[0] - P[1])] + P + [P[-1] + (P[-1] - P[-2])]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i-1], P[i], P[i+1], P[i+2]
        d01 = max((p1 - p0).length**0.5, 1e-5); d12 = max((p2 - p1).length**0.5, 1e-5); d23 = max((p3 - p2).length**0.5, 1e-5)
        t0, t1 = 0, d01; t2 = t1 + d12; t3 = t2 + d23
        for k in range(n):
            t = t1 + (t2 - t1)*k/n
            A1 = p0*((t1 - t)/(t1 - t0)) + p1*((t - t0)/(t1 - t0)); A2 = p1*((t2 - t)/(t2 - t1)) + p2*((t - t1)/(t2 - t1))
            A3 = p2*((t3 - t)/(t3 - t2)) + p3*((t - t2)/(t3 - t2))
            B1 = A1*((t2 - t)/(t2 - t0)) + A2*((t - t0)/(t2 - t0)); B2 = A2*((t3 - t)/(t3 - t1)) + A3*((t - t1)/(t3 - t1))
            out.append(B1*((t2 - t)/(t2 - t1)) + B2*((t - t1)/(t2 - t1)))
    out.append(P[-2]); return [(max(v.x, 0.0), v.y) for v in out]

RE_Y = {}
REAR_CAP_X, REAR_CAP_Z = -1.75, 0.70      # pivots mid-height; the poles are aimed into the black lower trim
FRONT_CAP_X, FRONT_CAP_Z = 1.90, 0.50
def build_shell():
    bm = bmesh.new(); rings = []
    for x, zt, zb in zip(PX, PZT, PZB):
        kp = key_points(float(x), float(zt), float(zb)); RE_Y[float(x)] = kp[14][0]
        s = catmull(kp, 4)
        full = [(x, -y, z) for y, z in reversed(s)] + [(x, y, z) for y, z in s[1:-1]]
        rings.append([bm.verts.new(v) for v in full])
    n = len(rings[0])
    # smoothing pass along the length: removes station-to-station ripples (keeps x, smooths y/z)
    G = np.array([[v.co[:] for v in r] for r in rings])               # stations x ring x 3
    xs_ = PS.copy(); sig = 0.012                                          # station arc length (metres)
    out = G.copy()
    for i in range(len(xs_)):
        w = np.exp(-0.5*((xs_ - xs_[i])/sig)**2); w[np.abs(xs_ - xs_[i]) > 3*sig] = 0
        edge = min(i, len(xs_) - 1 - i)
        if edge < 3: continue
        out[i, :, 1:] = (w[:, None, None]*G[:, :, 1:]).sum(0)/w.sum()
    for r, P in zip(rings, out):
        for v, p in zip(r, P): v.co = p
    for a, b in zip(rings[:-1], rings[1:]):
        for j in range(n):
            try: bm.faces.new((a[j], a[(j+1) % n], b[(j+1) % n], b[j]))
            except ValueError: pass
    # nose + rear end: x-slices can only build near-vertical end faces out of sliver rings. Re-sample each end as a
    # polar grid seen from a point inside the car (pole = centre of the end face), on the same smooth surface.
    bm.normal_update(); bvh = BVHTree.FromBMesh(bm)
    ir = int(np.argmin(np.abs(G[:, 0, 0] - REAR_CAP_X))); jf = int(np.argmin(np.abs(G[:, 0, 0] - FRONT_CAP_X)))
    Rr, Rf = rings[ir], rings[jf]
    for r in rings[:ir] + rings[jf + 1:]:
        for v in r: bm.verts.remove(v)
    polar_cap(bm, bvh, Rr, Vector((float(Rr[0].co.x), 0.0, REAR_CAP_Z)), -1, (-0.30, 0.0, -0.45))
    polar_cap(bm, bvh, Rf, Vector((float(Rf[0].co.x), 0.0, FRONT_CAP_Z)), +1, (0.25, 0.0, -0.35))
    bmesh.ops.dissolve_degenerate(bm, dist=1e-7, edges=bm.edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def polar_cap(bm, bvh, R, P, sx, D, Na=150):
    """columns run along great circles from each seam-ring direction to the pole direction D (meridians never cross);
    D aims low so the pole lands in the black lower trim."""
    n = len(R); grid = []; D = Vector(D).normalized()
    for v0 in R:
        u = (v0.co - P).normalized(); th = math.acos(max(-1.0, min(1.0, u.dot(D)))); col = [v0]
        tmax = 1.0 - math.radians(5.0)/max(th, 1e-3)          # stop 5 deg short of the pole: no needle triangles
        for k in range(1, Na):
            t = tmax*k/(Na - 1)
            dirv = (u*math.sin((1 - t)*th) + D*math.sin(t*th))/max(math.sin(th), 1e-6)
            hit = bvh.ray_cast(P, dirv)
            col.append(bm.verts.new(hit[0] if hit[0] else col[-1].co.copy()))
        grid.append(col)
    hit = bvh.ray_cast(P, D)
    pole = bm.verts.new(hit[0] if hit[0] else sum((c[-1].co for c in grid), Vector())/n)
    for it in range(4):                       # even out the spacing along the surface (seam ring fixed)
        newco = {}
        for j in range(n):
            for k in range(1, Na - 1):
                c = grid[j][k]; nb_ = (grid[(j-1) % n][k].co + grid[(j+1) % n][k].co + grid[j][k-1].co + grid[j][k+1].co)/4
                loc = bvh.find_nearest(c.co.lerp(nb_, 0.5))[0]
                newco[c] = loc if loc is not None else c.co
        for c, co in newco.items(): c.co = co
    # Taubin smoothing (no shrink): removes the facet ripples inherited from the sliver rings
    cap = [(j, k) for j in range(n) for k in range(2, Na)]
    def nbr(j, k):
        up = grid[j][k+1].co if k + 1 < Na else pole.co
        return (grid[(j-1) % n][k].co + grid[(j+1) % n][k].co + grid[j][k-1].co + up)/4
    for it in range(30):
        for lam in (0.5, -0.53):
            mv = {(j, k): (nbr(j, k) - grid[j][k].co)*lam for j, k in cap}
            for (j, k), d in mv.items(): grid[j][k].co += d
        pole.co = sum((grid[j][-1].co for j in range(n)), Vector())/n
    for j in range(n):
        A, B = grid[j], grid[(j+1) % n]
        for k in range(Na - 1):
            try: bm.faces.new((A[k], A[k+1], B[k+1], B[k]))
            except ValueError: pass
        try: bm.faces.new((A[-1], pole, B[-1]))
        except ValueError: pass

_rex = None
def re_y(x):
    global _rex
    if _rex is None: _rex = (np.array(sorted(RE_Y)), np.array([RE_Y[k] for k in sorted(RE_Y)]))
    return np.interp(x, *_rex)

def shell_with_arches(bm, coll):
    me = bpy.data.meshes.new('_shell'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('_shell', me); coll.objects.link(o); cyls = []
    for xc, R in ARCH:
        for s in (1, -1):
            b2 = bmesh.new(); bmesh.ops.create_cone(b2, cap_ends=True, segments=160, radius1=R, radius2=R, depth=0.5)
            m2 = bpy.data.meshes.new('_cyl'); b2.to_mesh(m2); b2.free()
            c = bpy.data.objects.new('_cyl', m2); c.location = (xc, s*0.80, ARCH_ZC); c.rotation_euler = (math.pi/2, 0, 0)
            coll.objects.link(c); cyls.append(c)
            md = o.modifiers.new('arch', 'BOOLEAN'); md.object = c; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); oe = o.evaluated_get(dg)
    bm = bmesh.new(); bm.from_mesh(oe.to_mesh()); oe.to_mesh_clear()
    for c in cyls: bpy.data.objects.remove(c, do_unlink=True)
    bpy.data.objects.remove(o, do_unlink=True)
    return bm

# ------------------------------------------------------------------ exact cuts
class Cutter:
    """bisect the shell along 2D polylines in a projection, touching only faces near each segment."""
    def __init__(self, bm): self.bm = bm
    def faces_near(self, test):
        return [f for f in self.bm.faces if f.is_valid and (test(f.calc_center_median(), f) if test.__code__.co_argcount > 1 else test(f.calc_center_median()))]
    def cut(self, poly, proj='side', closed=False, margin=0.025, region=None, simp=True):
        pts = [tuple(p) for p in poly]
        if closed: pts = pts + [pts[0]]
        # coordinates of a point in the projection plane
        get = {'side': lambda c: (c.x, c.z), 'front': lambda c: (c.y, c.z), 'top': lambda c: (c.x, c.y)}[proj]
        pool = set(self.faces_near(region) if region else self.bm.faces)
        for (a1, b1), (a2, b2) in zip(pts[:-1], pts[1:]):
            if math.hypot(a2 - a1, b2 - b1) < 1e-5: continue
            lo_a, hi_a = min(a1, a2) - margin, max(a1, a2) + margin; lo_b, hi_b = min(b1, b2) - margin, max(b1, b2) + margin
            fs = []
            for f in pool:
                if not f.is_valid: continue
                u, v = get(f.calc_center_median())
                if lo_a < u < hi_a and lo_b < v < hi_b: fs.append(f)
            if not fs: continue
            if proj == 'side':  co, no = (a1, 0, b1), Vector((-(b2 - b1), 0, (a2 - a1))).normalized()
            elif proj == 'front': co, no = (0, a1, b1), Vector((0, -(b2 - b1), (a2 - a1))).normalized()
            else: co, no = (a1, b1, 0), Vector((-(b2 - b1), (a2 - a1), 0)).normalized()
            geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
            ret = bmesh.ops.bisect_plane(self.bm, geom=geom, dist=1e-6, plane_co=co, plane_no=no)
            new = [g for g in ret['geom'] if isinstance(g, bmesh.types.BMFace)]
            pool.update(new)
    def plane(self, co, no, region):
        fs = self.faces_near(region)
        if fs:
            geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
            bmesh.ops.bisect_plane(self.bm, geom=geom, dist=1e-6, plane_co=co, plane_no=no)

BONNET_X1 = 2.165
HEAD_X = 2.12             # head lamp: side outline behind this, front outline (seen from ahead) in front of it
HEAD_FRONT_TOP = [(0.410, 0.717), (0.425, 0.735), (0.47, 0.745), (0.53, 0.752), (0.59, 0.763), (0.64, 0.778), (0.70, 0.800), (0.80, 0.824)]
HEAD_FRONT_BOT = [(0.410, 0.717), (0.425, 0.700), (0.47, 0.690), (0.54, 0.688), (0.62, 0.690), (0.70, 0.693), (0.80, 0.690)]
HEAD_FRONT = HEAD_FRONT_TOP + list(reversed(HEAD_FRONT_BOT[1:]))
def head_front_z(yy, top=True):
    P = HEAD_FRONT_TOP if top else HEAD_FRONT_BOT
    return float(np.interp(yy, [q[0] for q in P], [q[1] for q in P]))
def bonnet_y(x):
    """bonnet side shut line seen from above: on the hood edge, inboard of the shoulder (clean top-view cut)."""
    x = np.asarray(x, float); return plan_hw(x)*lerp(0.915, 0.945, smooth(1.85, 1.96, x))
BONNET_SIDE = [(float(x), float(bonnet_y(x))) for x in np.arange(0.88, 1.995, 0.01)]
# bonnet front corner: 10 mm above the head lamp top, seen from ahead
BONNET_FRONT = [(y, head_front_z(y) + 0.010) for y in np.arange(0.40, 0.805, 0.02)] + [(0.84, 0.852), (0.90, 0.856)]
def bonnet_front_z(y): return np.interp(y, [q[0] for q in BONNET_FRONT], [q[1] for q in BONNET_FRONT])
TAIL_X = -1.95
# v5 tail lamps re-measured from the side reference + rear photos: 13 cm tall at the corner (v4: 10 cm),
# reaching forward to x=-1.748, inner piece on the tailgate tapering towards the plate
TAIL_REAR_TOP = [(0.292, 0.922), (0.33, 0.933), (0.40, 0.942), (0.48, 0.949), (0.60, 0.955), (0.75, 0.958), (0.93, 0.958)]
TAIL_REAR_BOT = [(0.292, 0.900), (0.33, 0.884), (0.42, 0.866), (0.52, 0.848), (0.62, 0.834), (0.75, 0.826), (0.93, 0.827)]
TAIL_REAR = TAIL_REAR_TOP + list(reversed(TAIL_REAR_BOT))
_TL_SIDE = [(-2.08, 0.957), (-2.00, 0.961), (-1.92, 0.958), (-1.858, 0.949), (-1.80, 0.929), (-1.768, 0.902), (-1.750, 0.876),
            (-1.756, 0.859), (-1.80, 0.848), (-1.874, 0.839), (-1.95, 0.831), (-2.02, 0.826), (-2.08, 0.826)]
F['tail_lamp'] = [list(p) for p in simplify([tuple(q) for q in _cr2(_TL_SIDE, 8)], True)]
WS_X0, WS_X1 = 0.16, 0.86
INTAKE = [(-0.52, 0.52), (0.52, 0.52), (0.615, 0.335), (-0.615, 0.335)]
def rounded(c, r=0.03, n=7):
    c = [Vector(p) for p in c]; out = []
    for i in range(len(c)):
        a, b, d = c[i-1], c[i], c[(i+1) % len(c)]
        p = b + (a - b).normalized()*r; q = b + (d - b).normalized()*r
        for k in range(n):
            t = k/(n - 1); out.append(tuple(p*(1 - t)**2 + b*2*(1 - t)*t + q*t*t))
    return out
INTAKE_R = rounded(INTAKE, 0.045)
TG_HW, TG_Z0, TG_Z1 = 0.48, 0.62, 1.04
# tailgate + rear glass outlines seen from behind (y, z), traced from the owner's rear photos: wide at the roof,
# through the inner tail-lamp piece, trapezoid taper to the plate-height bottom edge
_TGS = [(0.600, 1.42), (0.585, 1.23), (0.560, 1.15), (0.530, 1.08), (0.500, 1.02), (0.485, 0.975), (0.480, 0.88),
        (0.462, 0.76), (0.448, 0.675), (0.438, 0.640), (0.420, 0.622), (0.395, 0.620)]
TG_POLY = [(-y, z) for y, z in _TGS] + [(y, z) for y, z in reversed(_TGS)]
_GLS = [(0.515, 1.33), (0.505, 1.20), (0.482, 1.135), (0.450, 1.095), (0.415, 1.080), (0.385, 1.078)]
GLASS_POLY = [(-y, z) for y, z in _GLS] + [(y, z) for y, z in reversed(_GLS)]
def tailgate_hw(z):
    zz = np.asarray(z, float); t = sorted(_TGS, key=lambda q: q[1])
    return np.interp(zz, [q[1] for q in t], [q[0] for q in t])

def exact_cuts(bm):
    C = Cutter(bm)
    gh = lambda c, f: c.z > 0.90 and -1.65 < c.x < 0.95 and abs(c.y) > float(re_y(c.x)) + 0.004
    C.cut(F['dlo_top'], region=gh); C.cut(F['dlo_belt'], region=gh)
    C.cut(F['b_pillar'], closed=True, region=gh, simp=False); C.cut(F['c_split'], region=gh, simp=False)
    for k in ('front_door_cut', 'front_rear_cut', 'rear_door_cut'):
        xs_ = [p[0] for p in F[k]]; lo, hi = min(xs_) - 0.06, max(xs_) + 0.06
        C.cut(F[k], region=lambda c, f, lo=lo, hi=hi: abs(c.y) > 0.5 and lo < c.x < hi and 0.25 < c.z < 1.45)
    C.cut(F['fuel_door'], closed=True, region=lambda c: c.y < -0.5 and c.x < -1.2, margin=0.01)
    for s_ in (1, -1):
        C.cut([(x, s_*y) for x, y in BONNET_SIDE], proj='top', region=lambda c: 0.86 < c.x < 2.01 and c.z > 0.78, margin=0.015)
        C.cut([(s_*y, z) for y, z in BONNET_FRONT], proj='front', region=lambda c: c.x > 1.97 and c.z > 0.72 and abs(c.y) > 0.37, margin=0.012)
    C.cut(F['head_lamp'], closed=True, region=lambda c: 1.6 < c.x < HEAD_X + 0.02 and abs(c.y) > 0.4, margin=0.012)
    C.plane((HEAD_X, 0, 0), (1, 0, 0), lambda c: 0.66 < c.z < 0.84 and abs(c.y) > 0.35)
    for s_ in (1, -1): C.cut([(s_*y, z) for y, z in HEAD_FRONT], proj='front', closed=True, region=lambda c: c.x > HEAD_X - 0.02 and 0.64 < c.z < 0.86, margin=0.012)
    C.plane((TAIL_X, 0, 0), (1, 0, 0), lambda c: 0.80 < c.z < 0.99 and abs(c.y) > 0.4)
    C.cut(F['tail_lamp'], closed=True, region=lambda c: c.x > TAIL_X - 0.02 and c.x < -1.72 and abs(c.y) > 0.4, margin=0.012)
    for s_ in (1, -1): C.cut([(s_*y, z) for y, z in TAIL_REAR], proj='front', closed=True, region=lambda c: c.x < TAIL_X + 0.02 and 0.78 < c.z < 1.0, margin=0.012)
    C.plane((WS_X1, 0, 0), (1, 0, 0), lambda c: c.z > 0.95 and abs(c.y) < 0.8)
    C.plane((WS_X0, 0, 0), (1, 0, 0), lambda c: c.z > 1.25 and abs(c.y) < 0.8)
    C.cut(F['rear_diffuser_top'], region=lambda c: c.x < -1.70)
    C.plane((0, 0, 0.285), (0, 0, 1), lambda c: -0.96 < c.x < 0.89 and abs(c.y) > 0.6)
    C.plane((0, 0, 0.285), (0, 0, 1), lambda c: c.x > 1.88)
    for zc in (0.690, 0.735): C.plane((0, 0, zc), (0, 0, 1), lambda c: c.x > 2.05 and abs(c.y) < 0.6)
    for s in (1, -1): C.plane((0, s*0.42, 0), (0, 1, 0), lambda c: c.x > 2.05 and 0.68 < c.z < 0.745)
    C.plane((BONNET_X1, 0, 0), (1, 0, 0), lambda c: c.z > 0.70 and abs(c.y) < 0.45)
    C.cut(INTAKE_R, proj='front', closed=True, region=lambda c: c.x > 1.98 and c.z < 0.6, margin=0.015)
    for yc in (0.64, 0.76):
        for s in (1, -1): C.plane((0, s*yc, 0), (0, 1, 0), lambda c: c.x > 1.85 and 0.32 < c.z < 0.60)
    for zc in (0.34, 0.58): C.plane((0, 0, zc), (0, 0, 1), lambda c: c.x > 1.85 and 0.60 < abs(c.y) < 0.80)
    # tailgate shut lines: straight cuts on the rear face, roof-edge line above (no cut needed there)
    C.cut(TG_POLY, proj='front', closed=True, region=lambda c: c.x < -1.50 and c.z > 0.55, margin=0.012)
    C.cut(GLASS_POLY, proj='front', closed=True, region=lambda c: c.x < -1.58 and c.z > 1.0, margin=0.012)
    C.plane((-1.515, 0, 0), (1, 0, 0), lambda c: c.z > 1.30 and abs(c.y) < 0.75)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

# ------------------------------------------------------------------ recesses (lamps, grilles, vents)
TAG = {'none': 0, 'head': 1, 'tail': 2, 'grille': 3, 'intake': 4, 'vent': 5, 'arch': 7, 'fuel': 10}
POCKET = {}
def face_arrays(bm):
    bm.faces.ensure_lookup_table()
    C = np.array([f.calc_center_median()[:] for f in bm.faces]); N = np.array([f.normal[:] for f in bm.faces])
    return C, N

def recess(bm, faces, direction, depth, tag, tl, flat=False):
    """push a face region into the body; walls + back get the tag. returns copy of original face loops (for lenses).
    flat=True: the back becomes one flat plane (grilles/intakes/vents: a curved back crumples where the skin turns under)."""
    if not faces: return []
    loops = [[v.co.copy() for v in f.verts] for f in faces]
    ret = bmesh.ops.extrude_face_region(bm, geom=faces)
    verts = [g for g in ret['geom'] if isinstance(g, bmesh.types.BMVert)]
    d_ = Vector(direction).normalized()
    bmesh.ops.translate(bm, vec=d_*depth, verts=verts)
    if flat and verts:
        deep = max(v.co.dot(d_) for v in verts)
        for v in verts: v.co += d_*(deep - v.co.dot(d_))
    vs = set(verts)
    for v in verts:
        for f in v.link_faces:
            f[tl] = tag if all(w in vs for w in f.verts) else tag + 20      # back vs. side wall
    old = [f for f in faces if f.is_valid]
    if old: bmesh.ops.delete(bm, geom=old, context='FACES_ONLY')
    return loops

def solidify_bm(nb, t, inward):
    """give a sheet real thickness (closed solid), offset towards `inward`."""
    faces = list(nb.faces)
    if not faces: return
    bnd = [e for e in nb.edges if e.is_boundary]
    vmap = {}
    for v in list(nb.verts):
        n = v.normal if v.normal.length > 0.5 else inward
        if n.dot(inward) > 0: n = -n
        vmap[v] = nb.verts.new(v.co - n*t)
    for f in faces:
        try: nb.faces.new([vmap[v] for v in reversed(f.verts)])
        except ValueError: pass
    for e in bnd:
        a, b = e.verts
        try: nb.faces.new((b, a, vmap[a], vmap[b]))
        except ValueError: pass
    bmesh.ops.recalc_face_normals(nb, faces=nb.faces)

def make_recesses(bm, M, coll):
    tl = bm.faces.layers.int.get('rg') or bm.faces.layers.int.new('rg')
    lenses = []
    C, N = face_arrays(bm); faces = list(bm.faces)
    cx, cy, cz = C.T; nx, ny, nz = N.T; ay = np.abs(cy)
    head = np.where(cx > HEAD_X, inside(HEAD_FRONT, ay, cz), inside(F['head_lamp'], cx, cz)) & (cx > 1.6) & (ay > 0.40)
    tail = np.where(cx < TAIL_X, inside(TAIL_REAR, ay, cz), inside(F['tail_lamp'], cx, cz) & (cx < -1.72)) & (ay > 0.27)
    tg = ay < tailgate_hw(cz)
    regions = []
    for s in (1, -1):
        sd = (cy*s > 0)
        regions.append(('head', head & sd, 0.080, 'clear', s))
        regions.append(('tail', tail & sd & ~tg, 0.060, 'smoked', s))
        regions.append(('tail', tail & sd & tg, 0.060, 'smoked', s))
        regions.append(('vent', (cx > 1.85) & (ay > 0.64) & (ay < 0.76) & (cz > 0.34) & (cz < 0.58) & (nx > 0.25) & sd, 0.022, None, s))
    regions.append(('grille', (cx > 2.05) & (nx > 0.45) & (cz > 0.690) & (cz < 0.735) & (ay < 0.42) & ~head, 0.022, None, 0))
    regions.append(('intake', (cx > 1.98) & (nx > 0.3) & inside(INTAKE_R, cy, cz), 0.05, None, 0))
    regions.append(('fuel', (cy < -0.5) & (np.abs(ny) > 0.35) & inside(F['fuel_door'], cx, cz), 0.055, 'paint', -1))
    sel = [(k, [faces[i] for i in np.nonzero(m)[0]], d, lm, s) for k, m, d, lm, s in regions]
    for k, fs, d, lm, s in sel:
        fs = [f for f in fs if f.is_valid]
        if not fs: continue
        n = sum((f.normal for f in fs), Vector()); n.normalize()
        direction = Vector((-1, 0, 0)) if k in ('grille', 'intake') else -n
        if k == 'fuel':
            c0 = sum((f.calc_center_median() for f in fs), Vector())/len(fs)
            POCKET.update(center=c0 - n*d, normal=n.copy(), depth=d, rim=c0)
        loops = recess(bm, fs, direction, d, TAG[k], tl, flat=k in ('grille', 'intake', 'vent'))
        if lm: lenses.append((k, s, lm, loops, -n))
    # lens covers on the original surface
    for k, s, lm, loops, inward in lenses:
        nb = bmesh.new(); vm = {}
        for loop in loops:
            vs = []
            for co in loop:
                key = (round(co.x, 6), round(co.y, 6), round(co.z, 6))
                if key not in vm: vm[key] = nb.verts.new(co)
                vs.append(vm[key])
            try: nb.faces.new(vs)
            except ValueError: pass
        bmesh.ops.recalc_face_normals(nb, faces=nb.faces)
        for f in nb.faces:
            if f.normal.dot(inward) > 0: f.normal_flip()
        nm = {'head': 'HeadLampLens_', 'tail': 'TailLampLens_', 'fuel': 'FuelDoor'}[k] + ('' if k == 'fuel' else ('L' if s > 0 else 'R'))
        if bpy.data.objects.get(nm): nm = nm + '_TG'
        solidify_bm(nb, 0.004 if k == 'fuel' else 0.003, inward)
        me = bpy.data.meshes.new(nm); nb.to_mesh(me); nb.free()
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(nm, me); me.materials.append(M[lm]); coll.objects.link(o)
        if k == 'fuel':
            vg = o.vertex_groups.new(name='surface')
    return tl

# ------------------------------------------------------------------ classification (vectorised)
def classify_all(bm, tl):
    C, N = face_arrays(bm); faces = list(bm.faces)
    tags = np.array([f[tl] for f in faces])
    cx, cy, cz = C.T; nx, ny, nz = N.T; ay = np.abs(cy); side = np.abs(ny) > 0.45
    bl = belt(cx); mk = np.full(len(faces), 'paint', dtype=object); kind = np.full(len(faces), '', dtype=object)
    def setm(m, v, k=''):
        free = (mk == 'paint') & (kind == '') & m; mk[free] = v; kind[free] = k
    # recessed regions
    setm(tags == 1, 'bezel', 'housing');   # dark lamp housing (chrome lives on the reflectors); setm(np.isin(tags, [2, 21, 22]), 'bezel', 'bezel')
    setm(np.isin(tags, [3, 23]), 'gloss', 'grille'); setm(np.isin(tags, [4, 24]), 'mesh', 'intake'); setm(np.isin(tags, [5, 25]), 'trim', 'vent')
    setm(np.isin(tags, [10, 30]), 'trim', 'fuelpot')
    # arch liners
    for xc, R in ARCH:
        vx, vz = cx - xc, cz - ARCH_ZC; d = np.hypot(vx, vz) + 1e-9
        setm((ay > 0.5) & (np.abs(d - R) < 0.006) & ((nx*vx + nz*vz)/d < -0.6), 'trim', 'arch')
    # glass
    dlo = inside(DLO, cx, cz) & (ay > re_y(cx) + 0.002) & (cz > 0.90)
    setm(dlo & inside(F['b_pillar'], cx, cz), 'trim', 'pillarB')
    setm(dlo & (np.abs(cx - xz(F['c_split'], cz)) < 0.012), 'trim', 'pillarC')
    setm(dlo, 'glass', 'glass_side')
    ry = re_y(cx)
    setm((cx > WS_X0) & (cx < WS_X1) & (cz > 0.95) & (ay < ry - 1e-4), 'glass', 'windscreen')
    setm((cx < -1.60) & inside(GLASS_POLY, cy, cz) & (nz > -0.3), 'glass', 'rear_glass')
    # black lower trim
    setm((cx > -0.96) & (cx < 0.89) & (cz < 0.285) & side, 'trim', 'sill')
    setm((cx < -1.715) & (cz < fx(F['rear_diffuser_top'], cx)), 'trim', 'diffuser')
    setm((cx > 1.88) & (cz < 0.285), 'trim', 'splitter')
    # parts
    part = np.full(len(faces), 'Body', dtype=object); sL = np.where(cy > 0, 'L', 'R')
    sidep = np.abs(ny) > 0.35
    ztop = np.where((cx >= DLO_X0) & (cx <= DLO_X1), fx(F['dlo_top'], np.clip(cx, DLO_X0, DLO_X1)), bl + 0.006)
    dz = sidep & (ay > 0.55) & (cz <= ztop + 0.005) & (cz > 0.285)
    xfr, xmid, xrr = xz(F['front_door_cut'], cz), xz(F['front_rear_cut'], cz), xz(F['rear_door_cut'], cz)
    csx = xz(F['c_split'], cz); below = cz <= fx(F['dlo_belt'], np.clip(cx, DLO_X0, DLO_X1))
    fd = dz & (cx >= xmid) & (cx <= xfr); rd = dz & (cx >= xrr) & (cx < xmid) & (cx > np.where(below, csx - 0.4, csx))
    part[fd] = np.char.add('Door_F', sL[fd].astype(str)); part[rd] = np.char.add('Door_R', sL[rd].astype(str))
    bon = (cx > 0.90) & (cx < BONNET_X1) & (nz > -0.2) & (tags == 0) & (cz > 0.70) & (ay < bonnet_y(np.minimum(cx, 1.99))) & \
          np.where(cx <= 1.97, True, (ay < 0.41) | (cz > bonnet_front_z(ay)))
    part[bon & (part == 'Body')] = 'Bonnet'
    tgm = (cx < -1.515) & (cz < 1.415) & inside(TG_POLY, cy, cz) & ((cx < -1.90) | (cz > 1.0))
    tgm |= np.isin(tags, [2, 22]) & (ay < tailgate_hw(cz)) & (cx < -1.9)
    part[tgm & (part == 'Body')] = 'Tailgate'
    part[kind == 'arch'] = 'ArchLiners'
    out = []
    for i in range(len(faces)):
        p, m, k = part[i], mk[i], kind[i]
        if m == 'glass':
            if p.startswith('Door_'): p = 'Glass_' + p[5:]
            elif k == 'windscreen': p = 'Windscreen'
            elif k == 'rear_glass' or p == 'Tailgate': p = 'Glass_Rear'
            else: p = 'Glass_Quarter_' + ('L' if cy[i] > 0 else 'R')
        out.append((p, m, int(tags[i])))
    return out

def split_parts(bm, info, M, coll):
    groups = {}
    for f, (p, m, t) in zip(bm.faces, info): groups.setdefault(p, []).append((f.index, MAT_ORDER.index(m), t))
    bm.faces.ensure_lookup_table(); objs = {}
    for p, items in groups.items():
        nb = bmesh.new(); vmap = {}; keep = set()
        for fi, mi, t in items:
            f = bm.faces[fi]; vs = []
            for v in f.verts:
                if v.index not in vmap: vmap[v.index] = nb.verts.new(v.co)
                vs.append(vmap[v.index])
            try:
                nf = nb.faces.new(vs); nf.material_index = mi; nf.smooth = True
                if t == 0 and p != 'ArchLiners': keep.update(v.index for v in f.verts)
            except ValueError: pass
        for e in nb.edges:
            if e.is_manifold and e.calc_face_angle(0) > math.radians(40): e.smooth = False
        nb.verts.index_update()
        surf = [nv.index for vi, nv in vmap.items() if vi in keep]
        me = bpy.data.meshes.new(p); nb.to_mesh(me); nb.free()
        for k in MAT_ORDER: me.materials.append(M[k])
        o = bpy.data.objects.new(p, me); coll.objects.link(o); objs[p] = o
        vg = o.vertex_groups.new(name='surface'); vg.add(surf, 1.0, 'REPLACE')
    return objs

def panel_gap(o, gap=0.002):
    """pull each panel's boundary in along its own surface -> a clean shut line against the body."""
    bm = bmesh.new(); bm.from_mesh(o.data); moves = {}
    for v in bm.verts:
        d = Vector()
        for e in v.link_edges:
            if not e.is_boundary or not e.link_faces: continue
            f = e.link_faces[0]; ev = e.other_vert(v).co - v.co
            if ev.length < 1e-9: continue
            perp = f.normal.cross(ev.normalized())
            if (f.calc_center_median() - v.co).dot(perp) < 0: perp = -perp
            d += perp
        if d.length > 1e-9: moves[v] = d.normalized()*gap
    for v, m in moves.items(): v.co += m
    bm.to_mesh(o.data); bm.free()

# ------------------------------------------------------------------ detail parts
class Surface:
    def __init__(self, me):
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); self.bvh = BVHTree.FromBMesh(bm); bm.free()
    def side(self, x, z, s):   # surface point seen from the side
        hit = self.bvh.ray_cast(Vector((x, s*1.6, z)), Vector((0, -s, 0)))
        return hit if hit[0] else None
    def ray(self, origin, d):
        hit = self.bvh.ray_cast(Vector(origin), Vector(d).normalized()); return hit if hit[0] else None

def curve_obj(name, pts, coll, m, bevel=0.004, cyclic=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = bevel; cu.bevel_resolution = 3
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (q[0], q[1], q[2], 1)
    sp.use_cyclic_u = cyclic; cu.materials.append(m)
    o = bpy.data.objects.new(name, cu); coll.objects.link(o); return o

def ribbon(name, pts, coll, m, h=0.006, t=0.003):
    """flat light blade along surface points [(p, n)], blade plane = vertical."""
    rings = []
    for p, n in pts:
        up = Vector((0, 0, 1)); nn = (n - up*n.dot(up)).normalized() if (n - up*n.dot(up)).length > 1e-6 else n
        rings.append([tuple(p + up*h/2 + nn*t/2), tuple(p + up*h/2 - nn*t/2), tuple(p - up*h/2 - nn*t/2), tuple(p - up*h/2 + nn*t/2)])
    return loft(name, rings, coll, m) if len(rings) > 1 else None

def _edge_z(poly, x, top=True):
    """z of the polygon's upper/lower edge at x (vertical-line intersections)."""
    zs = []; n = len(poly)
    for i in range(n):
        (x1, z1), (x2, z2) = poly[i], poly[(i + 1) % n]
        if (x1 - x)*(x2 - x) <= 0 and x1 != x2: zs.append(z1 + (z2 - z1)*(x - x1)/(x2 - x1))
    if len(zs) < 2: return None
    return max(zs) if top else min(zs)

def lamp_assemblies(S, M, coll):
    """our own lamp design built like a real unit: clear lens / chrome reflector / bezel / projectors / light guides."""
    out = []
    for s in (1, -1):
        sx = 'L' if s > 0 else 'R'
        # ---------------- headlamp
        def head_path(zoff, x0, x1, top=True, depth=0.022, n=40):
            pts = []
            for x in np.linspace(x0, x1, n):
                z = _edge_z(F['head_lamp'], x, top)
                if z is None: continue
                h = S.side(x, z + zoff, s)
                if h: pts.append((h[0] - h[1]*depth, h[1]))
            return pts
        def smooth_path(pts, it=4):
            if len(pts) < 5: return pts
            P_ = np.array([q[0][:] for q in pts])
            for _ in range(it): P_[1:-1] = (P_[:-2] + 2*P_[1:-1] + P_[2:])/4
            return [(Vector(q), n_) for q, (_, n_) in zip(P_, pts)]
        drl = head_path(-0.014, 1.70, 2.195)
        if drl:
            last = drl[-1][0]
            for yy in np.linspace(abs(last.y) - 0.01, 0.485, 12):
                h = S.ray((3.0, s*yy, head_front_z(yy) - 0.014), (-1, 0, 0))
                if h: drl.append((h[0] - h[1]*0.022, h[1]))
            out.append(curve_obj('HeadLamp_DRL_' + sx, [p for p, n in smooth_path(drl, 6)], coll, M['drl'], 0.0055))
        low = head_path(0.012, 2.06, 2.175, top=False)
        if low: out.append(curve_obj('HeadLamp_DRLLower_' + sx, [p for p, n in smooth_path(low, 6)], coll, M['drl'], 0.004))
        amb = head_path(0.009, 1.74, 2.02, top=False, depth=0.016, n=24)
        if amb: out.append(ribbon('HeadLamp_Indicator_' + sx, smooth_path(amb, 4), coll, M['amber'], 0.007, 0.004))
        for i, (yy, z) in enumerate(((0.66, 0.735), (0.53, 0.722))):
            h = S.ray((3.0, s*yy, z), (-1, 0, 0))
            if not h: continue
            ax = Vector((1.0, s*0.08, -0.02)).normalized(); c = h[0] - ax*0.065
            q = ax.to_track_quat('Z', 'Y').to_euler()
            def add(o, off):
                o.location = c + ax*off; o.rotation_euler = q; coll.objects.link(o); out.append(o); return o
            b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=32, radius1=0.031, radius2=0.029, depth=0.055)
            me = bpy.data.meshes.new('ProjBarrel'); b.to_mesh(me); b.free(); me.materials.append(M['bezel'])
            add(bpy.data.objects.new('HeadLamp_ProjBarrel%d_%s' % (i, sx), me), -0.010)
            b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=False, segments=32, radius1=0.036, radius2=0.030, depth=0.010)
            me = bpy.data.meshes.new('ProjRing'); b.to_mesh(me); b.free(); me.materials.append(M['chrome'])
            add(bpy.data.objects.new('HeadLamp_ProjRing%d_%s' % (i, sx), me), 0.018)
            b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=32, v_segments=16, radius=0.027)
            bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z < 0.0], context='VERTS')
            bmesh.ops.scale(b, vec=(1, 1, 0.55), verts=b.verts)
            me = bpy.data.meshes.new('ProjLens'); b.to_mesh(me); b.free(); me.materials.append(M['projlens'])
            for p in me.polygons: p.use_smooth = True
            add(bpy.data.objects.new('HeadLamp_ProjLens%d_%s' % (i, sx), me), 0.020)
            b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=False, segments=32, radius1=0.020, radius2=0.048, depth=0.035)
            me = bpy.data.meshes.new('Reflector'); b.to_mesh(me); b.free(); me.materials.append(M['chrome'])
            for p in me.polygons: p.use_smooth = True
            add(bpy.data.objects.new('HeadLamp_Reflector%d_%s' % (i, sx), me), -0.035)
        # ---------------- tail lamp: stacked light blades (our own graphic) + reverse lamp
        tl_ = np.array(F['tail_lamp']); tr_ = np.array(TAIL_REAR)
        def rear_edge(yy, top):
            P = TAIL_REAR_TOP if top else TAIL_REAR_BOT
            return np.interp(yy, [q[0] for q in P], [q[1] for q in P])
        for j, (frac, ymin) in enumerate(((0.24, 0.31), (0.50, 0.33), (0.76, 0.36))):
            pts = []
            for x in np.linspace(-1.79 + 0.025*j, TAIL_X, 12):
                zt_, zb_ = _edge_z(F['tail_lamp'], x, True), _edge_z(F['tail_lamp'], x, False)
                if zt_ is None: continue
                h = S.side(x, lerp(zt_, zb_, frac), s)
                if h: pts.append((h[0] - h[1]*0.020, h[1]))
            if not pts: continue
            y0 = abs(pts[-1][0].y) - 0.01
            for yy in np.linspace(y0, ymin, 22):
                z = lerp(rear_edge(yy, True), rear_edge(yy, False), frac)
                if rear_edge(yy, True) - rear_edge(yy, False) < 0.02: break
                h = S.ray((-3.0, s*yy, z), (1, 0, 0))
                if h: pts.append((h[0] - h[1]*0.020, h[1]))
            if len(pts) > 6:                                   # moving average -> clean, even light blades
                P_ = np.array([q[0][:] for q in pts]); Q_ = P_.copy()
                for _ in range(3): Q_[1:-1] = (Q_[:-2] + 2*Q_[1:-1] + Q_[2:])/4
                pts = [(Vector(q), n_) for q, (_, n_) in zip(Q_, pts)]
            outer = [q for q in pts if abs(q[0].y) >= float(tailgate_hw(q[0].z)) + 0.006]
            inner = [q for q in pts if abs(q[0].y) <= float(tailgate_hw(q[0].z)) - 0.006]
            if len(outer) > 1: out.append(ribbon('TailLamp_Blade%d_%s' % (j, sx), outer, coll, M['blade'], 0.006, 0.003))
            if len(inner) > 1: out.append(ribbon('TailLamp_Blade%d_%s_TG' % (j, sx), inner, coll, M['blade'], 0.006, 0.003))
        h = S.ray((-3.0, s*0.37, 0.910), (1, 0, 0))
        if h:
            b = bmesh.new(); bmesh.ops.create_cube(b, size=1.0); bmesh.ops.scale(b, vec=(0.012, 0.07, 0.014), verts=b.verts)
            me = bpy.data.meshes.new('Reverse'); b.to_mesh(me); b.free(); me.materials.append(M['reverse'])
            o = bpy.data.objects.new('TailLamp_Reverse_%s_TG' % sx, me); o.location = h[0] - h[1]*0.03; coll.objects.link(o); out.append(o)
    return out

def loft(name, rings, coll, m, cap=True, smooth=True):
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
    for a, b in zip(R[:-1], R[1:]):
        for j in range(n):
            try: bm.faces.new((a[j], a[(j+1) % n], b[(j+1) % n], b[j]))
            except ValueError: pass
    if cap:
        for r, rev in ((R[0], True), (R[-1], False)):
            try: bm.faces.new(r[::-1] if rev else r)
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); me.materials.append(m); coll.objects.link(o); return o

def superellipse(a, b, n=2.5, k=24, cx=0, cz=0):
    out = []
    for i in range(k):
        t = 2*math.pi*i/k; c, s_ = math.cos(t), math.sin(t)
        out.append((cx + a*math.copysign(abs(c)**(2/n), c), cz + b*math.copysign(abs(s_)**(2/n), s_)))
    return out

def mirror(S, M, coll, s):
    sx = 'L' if s > 0 else 'R'
    base = S.side(0.62, 1.02, s); y0 = abs(base[0].y) if base else 0.86
    rings = []
    for i in range(14):
        t = i/13; y = y0 + 0.03 + 0.22*t
        k = (math.sin(math.pi*min(max(t, 0.03), 0.97)*0.5 + (math.pi*0.5 if t > 0.5 else 0))**0.35) if False else (min(1.0, (t/0.25))**0.5 if t < 0.25 else (1 - ((t - 0.75)/0.25)**2)**0.5 if t > 0.75 else 1.0)
        k = max(k, 0.15); a = 0.055*k*(0.8 + 0.2*t); b = 0.066*(0.75 + 0.25*k)
        cx = 0.50 - 0.02*t; cz = 1.075 + 0.006*t
        sec = superellipse(a, b, 2.6, 28, cx, cz)
        sec = [(max(xx, cx - a*0.25), zz) for xx, zz in sec]          # flat rear (mirror glass side)
        rings.append([(xx, s*y, zz) for xx, zz in sec])
    if s < 0: rings = [r[::-1] for r in rings]
    hous = loft('Mirror_' + sx, rings, coll, M['gloss'])
    # mirror glass plate
    gl = superellipse(0.095*0.94, 0.06, 2.6, 28)
    rr = []
    for d in (0.0, 0.004):
        rr.append([(0.50 - 0.105*0.25 - 0.002 - d, s*(y0 + 0.11 + yy*0.0), 0) for yy in range(1)])
    gl = superellipse(0.10, 0.056, 2.8, 28)
    b = bmesh.new(); vs = [b.verts.new((0.5 - 0.055*0.25 - 0.004, s*(y0 + 0.15 + u), 1.078 + v)) for u, v in gl]
    b.faces.new(vs); me = bpy.data.meshes.new('MirrorGlass_' + sx); b.to_mesh(me); b.free()
    g = bpy.data.objects.new('MirrorGlass_' + sx, me); me.materials.append(M['mirror']); coll.objects.link(g); g.parent = hous
    # stalk / sail to the door
    st = loft('MirrorStalk_' + sx, [[(x, s*y0 - s*0.01, z) for x, z in superellipse(0.045, 0.02, 2.4, 16, 0.53, 1.03)],
                                     [(x, s*(y0 + 0.05), z) for x, z in superellipse(0.03, 0.016, 2.4, 16, 0.50, 1.045)]][::(1 if s > 0 else -1)], coll, M['gloss'])
    st.parent = hous
    return hous

def door_handle(S, M, coll, x0, x1, z, s, tag):
    pts = []
    for t in np.linspace(0, 1, 12):
        x = lerp(x0, x1, t); h = S.side(x, z, s)
        if h: pts.append((h[0], h[1]))
    if len(pts) < 2: return None
    rings = []
    for i, (p, n) in enumerate(pts):
        t = i/(len(pts) - 1); w = 0.012*math.sin(math.pi*min(max(t, 0.06), 0.94))**0.5 + 0.002
        up = Vector((0, 0, 1)); side_ = n.cross(up).normalized()
        sec = [p + n*(0.004 + 0.007*math.sin(math.pi*min(max(t, .05), .95))**.5)*math.sin(a)**2 + up*w*math.cos(a) for a in np.linspace(0, math.pi, 9)]
        sec += [p - n*0.001 + up*w*math.cos(a) for a in np.linspace(math.pi, 2*math.pi, 9)[1:-1]]
        rings.append([tuple(v) for v in sec])
    o = loft('DoorHandle_' + tag, rings, coll, M['paint']); return o

def antenna(M, coll):
    rings = []
    for i in range(11):
        t = i/10; x = lerp(-1.27, -1.11, t); h = 0.024*math.sin(math.pi*t)**0.7 + 0.001; w = 0.022*math.sin(math.pi*t)**0.5 + 0.002
        z0 = float(np.interp(x, PX, PZT)) - 0.002
        rings.append([(x, -w, z0), (x, w, z0), (x, 0.4*w, z0 + h*0.8), (x, 0, z0 + h), (x, -0.4*w, z0 + h*0.8)])
    return loft('Antenna', rings, coll, M['gloss'])

def spoiler(M, coll):
    """roof spoiler (body colour) with a gloss-black trailing lip; root sits on the roof, underside meets the glass top."""
    hw = float(re_y(-1.60))*0.985; rings, lip = [], []
    sec = [(-1.465, 1.397), (-1.56, 1.404), (-1.66, 1.398), (-1.735, 1.384), (-1.768, 1.371), (-1.775, 1.361),
           (-1.752, 1.346), (-1.70, 1.326), (-1.645, 1.304), (-1.600, 1.287), (-1.575, 1.296), (-1.52, 1.350)]
    for y in np.linspace(-1, 1, 33):
        e = (1 - abs(y)**6)**0.25                      # ends roll down into the D-pillars
        cz = 1.35; yy = y*hw
        rings.append([(x, yy, cz + (z - cz)*(0.35 + 0.65*e) - 0.012*y*y) for x, z in sec])
        lip.append([(x, yy*0.995, cz + (z - cz)*(0.35 + 0.65*e) - 0.012*y*y + dz) for x, z, dz in
                    ((-1.738, 1.3845, 0.0015), (-1.769, 1.3725, 0.0015), (-1.778, 1.361, 0.0), (-1.756, 1.3445, -0.0015), (-1.745, 1.360, 0.0))])
    o = loft('Spoiler', rings, coll, M['paint'])
    loft('Spoiler_Lip', lip, coll, M['gloss'])
    return o

# ------------------------------------------------------------------ wheels (our own 5x2-spoke design)
def revolve(name, prof, coll, seg=96):
    bm = bmesh.new(); vs = [bm.verts.new((r, y, 0)) for r, y in prof]
    es = [bm.edges.new((vs[i], vs[(i+1) % len(vs)])) for i in range(len(vs))]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 1, 0), angle=2*math.pi, steps=seg, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); coll.objects.link(o); return o

def build_wheel(tag, coll, M):
    R, r, w = TYRE_R, RIM_R, TYRE_W; parts = []
    sw = [(r + 0.006, -w*.43), (r + 0.03, -w*.49), (R - 0.05, -w*.53), (R - 0.022, -w*.50), (R - 0.006, -w*.42), (R, -w*.33)]
    tread = []
    for i, yv in enumerate(np.linspace(-w*.33, w*.33, 17)):
        groove = i in (4, 8, 12)
        tread.append((R - (0.006 if groove else 0.0), yv))
    prof = sw + tread[1:-1] + [(a, -b) for a, b in reversed(sw)]
    prof = [(a, b) for a, b in prof] + [(r - 0.004, w*.40), (r - 0.004, -w*.40)]
    tyre = revolve("Tyre_" + tag, prof, coll, 128); tyre.data.materials.append(M['tyre']); parts.append(tyre)
    rim = revolve("RimBarrel_" + tag, [(r + 0.014, .105), (r + 0.014, .096), (r - 0.004, .090), (r - 0.012, .02), (r - 0.012, -.095),
                                      (r + 0.012, -.105), (r + 0.012, -.113), (r - 0.024, -.113), (r - 0.026, .075), (r - 0.010, .088)], coll, 128)
    rim.data.materials.append(M['rim']); parts.append(rim)
    hub = revolve("RimHub_" + tag, [(0.0, .060), (0.040, .060), (0.075, .056), (0.082, .040), (0.080, .015), (0.0, .015)], coll, 64)
    hub.data.materials.append(M['rim']); parts.append(hub)
    bm = bmesh.new()
    for k in range(5):
        for side in (-1, 1):
            a0 = k*2*math.pi/5 + side*math.radians(9)
            rings = []
            for j in range(9):
                t = j/8; rr = lerp(0.072, r - 0.004, t); wd = lerp(0.034, 0.024, t); dp = lerp(0.030, 0.020, t)
                yy = lerp(0.050, 0.094, t**0.8)                          # concave dish
                a = a0 - side*math.radians(9)*t*0.55
                c, s_ = math.cos(a), math.sin(a); tx, tz = -s_, c
                sec = [(rr*c + tx*wd/2, yy, rr*s_ + tz*wd/2), (rr*c - tx*wd/2, yy, rr*s_ - tz*wd/2),
                       (rr*c - tx*wd*0.35, yy - dp, rr*s_ - tz*wd*0.35), (rr*c + tx*wd*0.35, yy - dp, rr*s_ + tz*wd*0.35)]
                rings.append([bm.verts.new(v) for v in sec])
            for A, B in zip(rings[:-1], rings[1:]):
                for q in range(4): bm.faces.new((A[q], A[(q+1) % 4], B[(q+1) % 4], B[q]))
            bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Spokes_" + tag); bm.to_mesh(me); bm.free()
    sp = bpy.data.objects.new("Spokes_" + tag, me); coll.objects.link(sp); me.materials.append(M['rim']); parts.append(sp)
    cap = revolve("HubCap_" + tag, [(0, .067), (.026, .066), (.030, .060), (0, .058)], coll, 48); cap.data.materials.append(M['gloss']); parts.append(cap)
    for k in range(5):
        a = k*2*math.pi/5 + math.pi/5
        b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=12, radius1=0.009, radius2=0.007, depth=0.012)
        me = bpy.data.meshes.new('Lug'); b.to_mesh(me); b.free()
        lug = bpy.data.objects.new('LugNut%d_%s' % (k, tag), me); lug.location = (0.045*math.cos(a), 0.064, 0.045*math.sin(a))
        lug.rotation_euler = (-math.pi/2, 0, 0); me.materials.append(M['chrome']); coll.objects.link(lug); parts.append(lug)
    disc = revolve("BrakeDisc_" + tag, [(.085, -.014), (.17, -.014), (.17, .014), (.085, .014)], coll, 64); disc.data.materials.append(M['metal']); parts.append(disc)
    return parts

def empty(name, loc, coll, rot=(0, 0, 0), parent=None, size=0.12):
    e = bpy.data.objects.new(name, None); e.empty_display_type = 'ARROWS'; e.empty_display_size = size
    coll.objects.link(e); e.parent = parent; e.location = loc; e.rotation_euler = rot; e.hide_render = True
    return e
def reparent_keep(o, parent):
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy(); o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted(); o.matrix_world = mw


# ------------------------------------------------------------------ v4: solid panels, apertures, seals, hinges, fuel system
def _key(co): return (round(co.x, 5), round(co.y, 5), round(co.z, 5))

def boundary_loops(edges):
    """order a set of boundary edges into vertex loops/chains."""
    adj = {}
    for e in edges:
        a, b = e.verts; adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    seen = set(); loops = []
    for start in adj:
        if start in seen: continue
        chain = [start]; seen.add(start); prev = None; cur = start
        while True:
            nxt = [w for w in adj[cur] if w is not prev and w not in seen]
            if not nxt: break
            prev, cur = cur, nxt[0]; chain.append(cur); seen.add(cur)
        loops.append(chain)
    return loops

def add_band(bm, raw, closed, S, prof, mats, away=None):
    """sweep a profile along a resampled, smoothed boundary chain -> clean hems / jamb walls (raw cut edges are uneven).
    raw: boundary BMVerts in order; prof(p) -> [(inward a, sideways b)]; q points away from the faces linked to raw."""
    P = [v.co.copy() for v in raw]
    if closed: P = P + [P[0]]
    L = [0.0]
    for a, b in zip(P[:-1], P[1:]): L.append(L[-1] + (b - a).length)
    if L[-1] < 0.01: return 0
    N = max(3, int(L[-1]/0.005)); A = np.array([p_[:] for p_ in P]); Ls = np.array(L)
    u = np.linspace(0, L[-1], N + 1)[:-1] if closed else np.linspace(0, L[-1], N + 1)
    Q = np.stack([np.interp(u, Ls, A[:, k]) for k in range(3)], 1)
    for _ in range(2):
        if closed: Q = (np.roll(Q, 1, 0) + 2*Q + np.roll(Q, -1, 0))/4
        else: Q[1:-1] = (Q[:-2] + 2*Q[1:-1] + Q[2:])/4
    pts = [Vector(q) for q in Q]; m = len(pts)
    # side reference: from the linked faces towards the edge
    ref = []
    for v in raw:
        fs = list(v.link_faces)
        if fs: ref.append((v.co.copy(), v.co - sum((f.calc_center_median() for f in fs), Vector())/len(fs)))
    rows, qs = [], []
    NN = np.array([S.bvh.find_nearest(p_)[1][:] for p_ in pts])          # faceted -> smooth along the chain
    for _ in range(12):
        if closed: NN = (np.roll(NN, 1, 0) + 2*NN + np.roll(NN, -1, 0))/4
        else: NN[1:-1] = (NN[:-2] + 2*NN[1:-1] + NN[2:])/4
    for i, p_ in enumerate(pts):
        n_ = Vector(NN[i]).normalized()
        a_ = pts[(i - 3) % m] if closed else pts[max(i - 3, 0)]; b_ = pts[(i + 3) % m] if closed else pts[min(i + 3, m - 1)]
        t_ = (b_ - a_).normalized(); q_ = n_.cross(t_).normalized(); qs.append((p_, n_, q_))
    sgn = 0.0
    for p_, n_, q_ in qs[::max(1, m//25)]:
        r = min(ref, key=lambda rr: (rr[0] - p_).length_squared) if ref else None
        if r: sgn += q_.dot(r[1])
    flip = -1.0 if sgn < 0 else 1.0
    for p_, n_, q_ in qs:
        rows.append([bm.verts.new(p_ - n_*a + q_*(b*flip)) for a, b in prof(p_)])
    k = len(rows[0]); made = []
    pairs = list(zip(rows[:-1], rows[1:])) + ([(rows[-1], rows[0])] if closed else [])
    for i, (r0, r1) in enumerate(pairs):
        for j in range(k - 1):
            try:
                f = bm.faces.new((r0[j], r1[j], r1[j+1], r0[j+1])); f.material_index = mats[j]; f.smooth = True; made.append((f, j, i))
            except ValueError: pass
    # orient: the wall segment faces sideways along +q (into the gap / opening)
    bm.normal_update(); dots = 0.0
    for f, j, i in made:
        if j == 2: dots += f.normal.dot(qs[i][2]*flip)
    if dots < 0:
        for f, j, i in made: f.normal_flip()
    return len(made)

def intake_insert(S, M, coll):
    """honeycomb-look mesh insert set 18 mm behind the intake opening (real bumpers have one; it also hides the pocket)."""
    bm = bmesh.new(); grid = {}
    ys = np.arange(-0.66, 0.6601, 0.015); zs = np.arange(0.31, 0.5401, 0.01)
    ok = inside(INTAKE_R, *np.meshgrid(ys, zs, indexing='ij'))
    for i, y in enumerate(ys):
        for j, z in enumerate(zs):
            h = S.ray((3.0, float(y), float(z)), (-1, 0, 0))
            if h: grid[i, j] = bm.verts.new((h[0].x - 0.018, float(y), float(z)))
    for i in range(len(ys) - 1):
        for j in range(len(zs) - 1):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(k in grid for k in q) and any(ok[k] for k in q):
                f = bm.faces.new([grid[k] for k in q]); f.smooth = True
    me = bpy.data.meshes.new('Intake_Mesh'); bm.to_mesh(me); bm.free(); me.materials.append(M['honeycomb'])
    o = bpy.data.objects.new('Intake_Mesh', me); coll.objects.link(o); return o

def honeycomb_mat():
    m = mat('HB_Honeycomb', (0.025, 0.027, 0.03), 0.55)
    nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); br = nt.nodes.new('ShaderNodeTexBrick')
    mp.inputs['Rotation'].default_value = (0, math.pi/2, 0); br.inputs['Scale'].default_value = 45.0
    br.inputs['Mortar Size'].default_value = 0.035; br.offset = 0.5
    br.inputs['Color1'].default_value = (0.05, 0.052, 0.058, 1); br.inputs['Color2'].default_value = (0.035, 0.037, 0.04, 1)
    br.inputs['Mortar'].default_value = (0.0, 0.0, 0.0, 1)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], br.inputs['Vector'])
    nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.6
    nt.links.new(br.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m

def b_pillar_structure(S, M, coll):
    """the body's B-pillar behind the door shut line (hidden when closed, seen with the doors open)."""
    out = []
    for s_ in (1, -1):
        rings = []
        for z in np.linspace(0.31, 1.36, 36):
            if z < 1.03: xc = float(xz(F['front_rear_cut'], z)) - 0.035; w = 0.075
            else: t = (z - 1.03)/(1.383 - 1.03); xc = lerp(-0.37, -0.405, t); w = lerp(0.075, 0.062, t)
            h = S.side(xc, z, s_); ys = abs(h[0].y) if h else 0.80
            bz = float(belt(xc)); th = 0.03 + 0.07*float(smooth(bz + 0.005, bz - 0.06, z))
            yo = ys - th - 0.012; yi = yo - 0.085; yc = (yo + yi)/2
            ring = []
            for a in np.linspace(0, 2*math.pi, 28, endpoint=False):
                c, sn = math.cos(a), math.sin(a)
                ring.append((xc + w/2*np.sign(c)*abs(c)**0.5, s_*(yc + 0.0425*np.sign(sn)*abs(sn)**0.5), z))
            rings.append(ring)
        out.append(loft('BPillar_' + ('L' if s_ > 0 else 'R'), rings, coll, M['jamb']))
    return out

def make_solid_panel(o, thick, S=None):
    """outer skin -> closed panel: inner skin + edge walls (like a real hemmed door/bonnet). thick(co) -> metres."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    faces = list(bm.faces); bnd = [e for e in bm.edges if e.is_boundary]
    seal = []
    vmap = {}
    for v in list(bm.verts):
        n = S.bvh.find_nearest(v.co)[1] if S else v.normal          # outward normal of the clean shell
        vmap[v] = bm.verts.new(v.co - n*thick(v.co))
    for f in faces:
        try:
            nf = bm.faces.new([vmap[v] for v in reversed(f.verts)]); nf.material_index = 0; nf.smooth = True
        except ValueError: pass
    # the offset follows faceted shell normals -> relax the inner skin (edges fixed) so it shades cleanly
    bverts = {vmap[v] for e in bnd for v in e.verts}
    inner = [w for w in vmap.values() if w not in bverts]
    for _ in range(6):
        new = {}
        for w in inner:
            nb_ = [e.other_vert(w).co for e in w.link_edges]
            if nb_: new[w] = w.co.lerp(sum(nb_, Vector())/len(nb_), 0.5)
        for w, co in new.items(): w.co = co
    loops = boundary_loops(bnd)
    jm, pm = MAT_ORDER.index('jamb'), MAT_ORDER.index('paint')
    for lp in loops:                                   # hemmed edge: outer skin rolls round to the inner skin
        if len(lp) < 4: continue
        closed = any(w is lp[0] for e in lp[-1].link_edges if e.is_boundary for w in e.verts if w is not lp[-1])
        add_band(bm, lp, closed, S, lambda p_: [(0.0, 0.0), (0.0018, 0.0011), (0.005, 0.0015), (max(thick(p_) - 0.004, 0.006), 0.0013),
                                               (thick(p_), 0.0)], [pm, jm, jm, jm])
    for lp in loops:
        if len(lp) > 8: seal.append([(v.co - (v.co - vmap[v].co)*0.55) for v in lp])
    bm.to_mesh(o.data); bm.free()
    return seal

def make_apertures(body, panel_keys, M, S):
    """door/bonnet/tailgate openings in the body: rounded edge -> painted jamb wall -> flange with rubber seal."""
    bm = bmesh.new(); bm.from_mesh(body.data); bm.normal_update()
    edges = [e for e in bm.edges if e.is_boundary and _key(e.verts[0].co) in panel_keys and _key(e.verts[1].co) in panel_keys]
    jm, sm, pm = MAT_ORDER.index('jamb'), MAT_ORDER.index('seal'), MAT_ORDER.index('paint')
    n = 0
    for lp in boundary_loops(edges):
        if len(lp) < 4: continue
        dep = panel_keys[_key(lp[len(lp)//2].co)]
        closed = any(w is lp[0] for e in lp[-1].link_edges if e.is_boundary for w in e.verts if w is not lp[-1])
        n += add_band(bm, lp, closed, S, lambda p_, dep=dep: [(0.0, 0.0), (0.0025, 0.0012), (0.008, 0.0016), (dep, 0.0016), (dep, 0.024)],
                      [pm, jm, jm, sm])
    bm.to_mesh(body.data); bm.free()
    return n

HINGE_INFO = {}
def hinge_axis(name, loc, axis, coll, sign, max_deg, parent=None):
    """empty whose local X is the hinge axis; open = rotate about local X by sign*angle (0..max_deg)."""
    q = Vector((1, 0, 0)).rotation_difference(Vector(axis).normalized())
    e = empty(name, loc, coll, q.to_euler(), parent=parent)
    e['axis'] = 'local X'; e['open_sign'] = sign; e['open_max_deg'] = max_deg; e['rest_euler'] = list(q.to_euler())
    HINGE_INFO[name] = (sign, max_deg); return e

def set_open(name, frac):
    """pose helper: frac 0 = shut, 1 = fully open."""
    e = bpy.data.objects[name]; base = Matrix.Rotation(0, 4, 'X')
    from mathutils import Euler
    rest = Euler(e['rest_euler']).to_matrix().to_4x4()
    e.rotation_euler = (rest @ Matrix.Rotation(math.radians(e['open_sign']*e['open_max_deg']*frac), 4, 'X')).to_euler()

def fuel_system(M, coll):
    """filler cap + neck + 49 L-class saddle tank (break-apart layer)."""
    if not POCKET: return
    c, n = POCKET['center'], POCKET['normal']
    q = n.to_track_quat('Z', 'Y').to_euler()
    plastic = mat('HB_FuelPlastic', (0.02, 0.02, 0.022), 0.55); steel = mat('HB_FuelSteel', (0.55, 0.56, 0.58), 0.3, 1.0)
    def cylz(name, r, d, loc, m, r2=None, seg=40):
        b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d)
        me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = q; coll.objects.link(o); return o
    cylz('Fuel_FillerNeckRing', 0.036, 0.012, c + n*0.004, steel)
    cylz('Fuel_Cap', 0.030, 0.020, c + n*0.016, plastic)
    grip = cylz('Fuel_CapGrip', 0.006, 0.040, c + n*0.030, plastic, seg=12)
    grip.rotation_euler = (n.to_track_quat('Z', 'Y') @ Euler((math.pi/2, 0, 0))).to_euler() if False else grip.rotation_euler
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1.0); bmesh.ops.scale(b, vec=(0.044, 0.010, 0.010), verts=b.verts)
    me = bpy.data.meshes.new('Fuel_CapGripBar'); b.to_mesh(me); b.free(); me.materials.append(plastic)
    gb = bpy.data.objects.new('Fuel_CapGripBar', me); gb.location = c + n*0.031; gb.rotation_euler = q; coll.objects.link(gb)
    bpy.data.objects.remove(grip, do_unlink=True)
    pts = [c - n*0.005, c - n*0.09, c - n*0.12 + Vector((0.02, 0, -0.10)), Vector((-1.24, -0.50, 0.42)), Vector((-1.12, -0.42, 0.33)), Vector((-1.08, -0.38, 0.316))]
    curve_obj('Fuel_FillerPipe', pts, coll, steel, 0.019)
    curve_obj('Fuel_VentLine', [p + Vector((0, 0, 0.035)) for p in pts[:-1]], coll, plastic, 0.005)
    def rb(name, size, loc, m, bevel=0.025):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1.0); bmesh.ops.scale(b, vec=size, verts=b.verts)
        me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(name, me); o.location = loc; coll.objects.link(o)
        bv = o.modifiers.new('round', 'BEVEL'); bv.width = bevel; bv.segments = 4; bv.limit_method = 'NONE'; return o
    rb('Fuel_Tank_LobeL', (0.38, 0.42, 0.11), (-1.01, 0.31, 0.27), plastic)
    rb('Fuel_Tank_LobeR', (0.38, 0.42, 0.11), (-1.01, -0.31, 0.27), plastic)
    rb('Fuel_Tank_Bridge', (0.38, 0.24, 0.045), (-1.01, 0.0, 0.293), plastic, 0.015)
    cylz('Fuel_PumpFlange', 0.06, 0.012, Vector((-1.01, 0.30, 0.331)), steel).rotation_euler = (0, 0, 0)

# ------------------------------------------------------------------ main
EXT = ['Body', 'Doors', 'Glass', 'Lamps', 'Trim', 'Wheels', 'Hinges']
def build():
    sc, col = scene_and_coll(); M = materials()
    for n in EXT: clear(sub(col, n))
    C = {n: sub(col, n) for n in EXT}
    tmp = sub(col, '_tmp')
    bm0 = build_shell()
    src_me = bpy.data.meshes.get('HB_NormalSource')
    if src_me: src_me.name = 'HB_NormalSource_old'
    src_me = bpy.data.meshes.new('HB_NormalSource'); bm0.to_mesh(src_me)
    for p in src_me.polygons: p.use_smooth = True
    ns = sub(col, '_normal_source'); clear(ns)
    nsrc = bpy.data.objects.new('HB_NormalSource', src_me); ns.objects.link(nsrc); nsrc.hide_render = True; nsrc.hide_viewport = True
    S = Surface(src_me)
    bm = shell_with_arches(bm0, tmp); exact_cuts(bm)
    tl = make_recesses(bm, M, C['Lamps'])
    bm.faces.ensure_lookup_table(); bm.verts.index_update(); bm.faces.index_update()
    info = classify_all(bm, tl)
    objs = split_parts(bm, info, M, tmp); bm.free()
    panel_keys = {}; seals = []
    for p, o in objs.items():
        if p.startswith(('Door_', 'Bonnet', 'Tailgate')):
            dep = 0.105 if p.startswith('Door_') else 0.05 if p == 'Bonnet' else 0.06
            bmp = bmesh.new(); bmp.from_mesh(o.data)
            for e in bmp.edges:
                if e.is_boundary:
                    for v in e.verts: panel_keys[_key(v.co)] = dep
            bmp.free()
    for p, o in objs.items():
        tmp.objects.unlink(o)
        tgt = 'Glass' if p.startswith(('Glass', 'Windscreen')) else 'Doors' if p.startswith(('Door_', 'Bonnet', 'Tailgate')) else 'Body'
        C[tgt].objects.link(o)
        if tgt == 'Doors':
            panel_gap(o, 0.0035)
            if p.startswith('Door_'):
                sl = make_solid_panel(o, lambda co: 0.03 + 0.07*float(smooth(float(belt(co.x)) + 0.005, float(belt(co.x)) - 0.06, co.z)), S)
                for i, pts in enumerate(sl): seals.append(('Seal_' + p + '_%d' % i, pts, p))
            else:
                make_solid_panel(o, (lambda co: 0.045) if p == 'Bonnet' else (lambda co: 0.055), S)
        if p == 'Body': print('apertures: edges', make_apertures(o, panel_keys, M, S))
        if tgt != 'Glass' and p != 'ArchLiners':
            dt = o.modifiers.new('smooth_normals', 'DATA_TRANSFER'); dt.object = nsrc; dt.vertex_group = 'surface'
            dt.use_loop_data = True; dt.data_types_loops = {'CUSTOM_NORMAL'}; dt.loop_mapping = 'POLYINTERP_NEAREST'
    for p, o in objs.items():
        if p.startswith(('Glass_Rear', 'Glass_Quarter', 'Glass_RL', 'Glass_RR')):
            o.data.materials[MAT_ORDER.index('glass')] = M['privacy']
    bpy.data.collections.remove(tmp)
    b_pillar_structure(S, M, C['Body']); intake_insert(S, M, C['Trim'])
    lamp_assemblies(S, M, C['Lamps'])
    spoiler(M, C['Trim']); antenna(M, C['Trim'])
    for s in (1, -1): mirror(S, M, C['Trim'], s)
    fd = bpy.data.objects.get('FuelDoor')
    if fd:
        C['Lamps'].objects.unlink(fd); C['Doors'].objects.link(fd); panel_gap(fd, 0.0015)
    mech = sub(col, 'Mechanical'); fuelc = sub(mech, 'Mech_Fuel'); clear(fuelc)
    fuel_system(M, fuelc)
    for nm, pts, door in seals:
        so = curve_obj(nm, pts + [pts[0]], C['Doors'], M['seal'], 0.006)
    tilt = math.radians(1.5)
    for s, sg in (('L', 1), ('R', -1)):
        xf = float(xz(F['front_door_cut'], 0.70)) - 0.035; xm = float(xz(F['front_rear_cut'], 0.70)) - 0.035
        for door, xh, gl, mx in (('Door_F' + s, xf, 'Glass_F' + s, 68), ('Door_R' + s, xm, 'Glass_R' + s, 72)):
            hs = S.side(xh, 0.70, sg); yy = (abs(hs[0].y) if hs else 0.88) - 0.06
            h = hinge_axis('Hinge_' + door, (xh, sg*yy, 0.70), (0, -sg*math.sin(tilt), math.cos(tilt)), C['Hinges'], -sg, mx)
            for nm in [door, gl] + [o.name for o in C['Doors'].objects if o.name.startswith('Seal_' + door)]:
                o = bpy.data.objects.get(nm)
                if o: reparent_keep(o, h)
        reparent_keep(bpy.data.objects['Mirror_' + s], bpy.data.objects['Hinge_Door_F' + s])
        for tag, (x0, x1), z, door in (('F' + s, (F['handle_f'][0][0], F['handle_f'][1][0]), F['handle_f'][0][1], 'Door_F' + s),
                                       ('R' + s, (F['handle_r'][0][0], F['handle_r'][1][0]), F['handle_r'][0][1], 'Door_R' + s)):
            hd = door_handle(S, M, C['Trim'], x0, x1, z, sg, tag)
            if hd: reparent_keep(hd, bpy.data.objects['Hinge_' + door])
    fx1 = max(p[0] for p in F['fuel_door']); hfd = S.side(fx1 - 0.008, 0.96, -1)
    for nm, loc, ax, sg, mx in (('Bonnet', (0.905, 0, 1.005), (0, 1, 0), -1, 55), ('Tailgate', (-1.512, 0, 1.383), (0, 1, 0), 1, 85),
                                ('FuelDoor', ((fx1 - 0.008), (hfd[0].y + 0.012) if hfd else -0.87, 0.96), (0, 0, 1), 1, 88)):
        o = bpy.data.objects.get(nm)
        if o: reparent_keep(o, hinge_axis('Hinge_' + nm, loc, ax, C['Hinges'], sg, mx))
    tg = bpy.data.objects.get('Hinge_Tailgate')
    if tg:
        for o in list(C['Lamps'].objects) + [bpy.data.objects.get(n) for n in ('Glass_Rear', 'Spoiler', 'Spoiler_Lip')]:
            if o and (o.name.endswith('_TG') or o.name in ('Glass_Rear', 'Spoiler', 'Spoiler_Lip')): reparent_keep(o, tg)
    for tag, x, s in (('FL', XF, 1), ('FR', XF, -1), ('RL', XR, 1), ('RR', XR, -1)):
        st = empty('Steer_' + tag, (x, s*TRACK/2, TYRE_R), C['Hinges'])
        h = empty('Hinge_Wheel_' + tag, (0, 0, 0), C['Hinges'], (0, 0, math.pi/2*s), parent=st)
        for p in build_wheel(tag, C['Wheels'], M):
            if p.type == 'MESH' and p.parent is None:
                p.data.transform(Matrix.Rotation(-math.pi/2, 4, 'Z')) if not p.name.startswith('LugNut') else None
                if p.name.startswith('LugNut'):
                    p.matrix_basis = Matrix.Rotation(-math.pi/2, 4, 'Z') @ p.matrix_basis
                p.parent = h
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1.0); bmesh.ops.scale(b, vec=(0.11, 0.05, 0.14), verts=b.verts)
        me = bpy.data.meshes.new('Caliper'); b.to_mesh(me); b.free()
        cal = bpy.data.objects.new('Caliper_' + tag, me); me.materials.append(M['caliper']); C['Wheels'].objects.link(cal)
        bv = cal.modifiers.new('round', 'BEVEL'); bv.width = 0.015; bv.segments = 4
        cal.parent = st; cal.location = (-0.11 if x > 0 else 0.11, -s*0.035, 0.10)
    print('v5 exterior:', {k: len(v.objects) for k, v in C.items()})

if __name__ == "__main__":
    build()
