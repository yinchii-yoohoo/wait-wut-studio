# A320 v3: fuselage + features matched to an A320 side elevation (owner's reference, 2026-12-04).
# Run after a320_lib.py. d = metres from nose tip, x = L_NOSE - d. Units metres, Z up, nose +X, left +Y.
import bpy, bmesh, math
from mathutils import Vector, Matrix

OLD_TOP, OLD_BOT, OLD_HW = TOP, BOT, HW        # v2 curves from a320_lib (kept for the morph)

_T3 = pchip([0.5, 0.84, 1.05, 1.26, 1.46, 1.67, 1.88, 2.09, 2.51, 2.93, 3.35, 3.77, 4.18, 4.6, 5.02, 5.6, 6.3,
             29.6, 31.5, 33.5, 35.0, 35.94, 36.4, 36.82, 37.24, 37.57],
            [0.05, 0.26, 0.36, 0.45, 0.62, 0.81, 1.00, 1.17, 1.43, 1.60, 1.73, 1.82, 1.90, 1.97, 2.02, 2.055, 2.07,
             2.07, 2.03, 1.92, 1.80, 1.70, 1.61, 1.53, 1.46, 1.34])
_B3 = pchip([0.54, 0.75, 1.0, 1.26, 1.51, 1.76, 2.01, 2.26, 2.51, 2.76, 3.26, 4.0, 5.0, 6.5, 7.5,
             24.0, 24.8, 25.48, 26.15, 27.15, 28.16, 29.16, 30.16, 31.17, 32.17, 33.18, 34.18, 35.19, 36.19, 36.86, 37.19, 37.57],
            [-1.37, -1.45, -1.56, -1.62, -1.70, -1.75, -1.82, -1.87, -1.91, -1.95, -1.99, -2.02, -2.045, -2.065, -2.07,
             -2.07, -2.05, -1.96, -1.87, -1.75, -1.58, -1.41, -1.20, -0.99, -0.78, -0.53, -0.28, 0.01, 0.30, 0.51, 0.64, 0.77])
Z_TIP = -0.66
def TOP3(d):
    if d < 0.5: return Z_TIP + 1.0 * math.sqrt(max(d, 0.0)) * (0.71 / math.sqrt(0.5))
    return _T3(d)
def BOT3(d):
    if d < 0.54: return Z_TIP - (0.71 / math.sqrt(0.54)) * math.sqrt(max(d, 0.0))
    return _B3(d)
def HW3(d):
    return 0.954 * (TOP3(d) - BOT3(d)) / 2

def dims_old(x):
    d = min(max(L_NOSE - x, 0.0), LEN)
    zt, zb, hw = OLD_TOP(d), OLD_BOT(d), OLD_HW(d)
    return max(hw, 1e-4), max((zt - zb) / 2, 1e-4), (zt + zb) / 2
def dims_new(x):
    d = min(max(L_NOSE - x, 0.0), LEN)
    zt, zb = TOP3(d), BOT3(d)
    return max(HW3(d), 1e-4), max((zt - zb) / 2, 1e-4), (zt + zb) / 2

def surf_g(dimsfn, x, z, side, off=0.0):
    ry, rz, zc = dimsfn(x)
    u = max(-0.999, min(0.999, (z - zc) / rz))
    y = side * ry * math.sqrt(1 - u * u)
    ny, nz = y / ry ** 2, (z - zc) / rz ** 2
    l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))

def to_param(dimsfn, p):
    """world point near the skin -> (x, z on skin, side, signed offset)"""
    ry, rz, zc = dimsfn(p.x)
    Y, Z = p.y / ry, (p.z - zc) / rz
    k = math.hypot(Y, Z) or 1e-6
    s = Vector((p.x, Y / k * ry, zc + Z / k * rz))
    off = (p - s).length * (1 if k >= 1 else -1)
    return p.x, s.z, (1 if p.y >= 0 else -1), off

def morph_pt(p):
    """old skin -> new skin, for anything in the nose / tail (identity in the constant section)"""
    d = L_NOSE - p.x
    if 8.6 < d < 23.4: return p.copy()
    ry, rz, zc = dims_old(p.x); ry2, rz2, zc2 = dims_new(p.x)
    Y, Z = p.y / ry, (p.z - zc) / rz
    k = math.hypot(Y, Z)
    if k <= 1.0:
        return Vector((p.x, Y * ry2, zc2 + Z * rz2))
    s = Vector((p.x, Y / k * ry, zc + Z / k * rz)); s2 = Vector((p.x, Y / k * ry2, zc2 + Z / k * rz2))
    return p + (s2 - s)

def build_fuselage():
    """rebuild the skin from the v3 curves; navy below u = -0.56 (our livery)"""
    old = bpy.data.objects.get("Fuselage")
    mats = list(old.data.materials) if old else [bpy.data.materials["Paint_White"], bpy.data.materials["Paint_Navy"]]
    cols = list(old.users_collection) if old else [bpy.data.collections["Exterior"]]
    ds = [0.5 * (i / 40) ** 2 for i in range(1, 41)]
    d = 0.5
    while d < 7.5: d += (0.035 if d < 3.5 else 0.07); ds.append(d)
    while d < 23.5: d += 0.25; ds.append(d)
    while d < LEN - 0.02: d += (0.08 if d < 36.6 else 0.03); ds.append(d)
    ds.append(LEN)
    N = 112
    bm = bmesh.new()
    tip = bm.verts.new((L_NOSE, 0, Z_TIP))
    rings = []
    for d in ds:
        x = L_NOSE - d; ry, rz, zc = dims_new(x)
        rings.append([bm.verts.new((x, ry * math.sin(2 * math.pi * j / N), zc + rz * math.cos(2 * math.pi * j / N))) for j in range(N)])
    def navy(vs):
        z = sum(v.co.z for v in vs) / len(vs); x = sum(v.co.x for v in vs) / len(vs)
        ry, rz, zc = dims_new(x)
        return 1 if (z - zc) / rz < -0.56 else 0
    for j in range(N):
        f = bm.faces.new((tip, rings[0][(j + 1) % N], rings[0][j])); f.material_index = navy(f.verts)
    for a, b in zip(rings[:-1], rings[1:]):
        for j in range(N):
            jn = (j + 1) % N
            f = bm.faces.new((a[j], a[jn], b[jn], b[j])); f.material_index = navy(f.verts)
    end = bm.verts.new((L_NOSE - LEN, 0, (TOP3(LEN) + BOT3(LEN)) / 2))
    for j in range(N):
        f = bm.faces.new((rings[-1][j], rings[-1][(j + 1) % N], end)); f.material_index = navy(f.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Fuselage_v3"); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    if old:
        old.data = me
    else:
        old = bpy.data.objects.new("Fuselage", me)
        for c in cols: c.objects.link(old)
    return old

# ---------- stage 1: morph everything in the nose / tail from the v2 skin to the v3 skin
MORPH_SKIP_PREFIX = ("Fuselage", "CockpitWindow", "Wiper_", "Windows", "WindowGaskets", "Window_Hero",
                     "Door_1", "Door_4", "Exit_OW", "Fin", "Rudder", "DorsalFin", "Wick_Rudder", "Stabiliser_",
                     "Elevator_", "Wick_Elevator", "Servo_Rudder", "Servo_Elevator", "CAM_")
HANDLED_HINGES = ("Hinge_Door_1", "Hinge_Door_4", "Hinge_Exit_OW", "Hinge_Rudder", "Hinge_THS", "Hinge_Elevator")
def kval(p, dimsfn=None):
    ry, rz, zc = (dimsfn or dims_old)(p.x)
    return math.hypot(p.y / ry, (p.z - zc) / rz)
def morph_all():
    root = bpy.data.collections["Airplane"]
    rigid_cols = {o.name for o in bpy.data.collections["Details"].all_objects}
    rigid_cols |= {o.name for o in bpy.data.collections["LandingGear"].all_objects if "Door" not in o.name}
    cockpit = {o.name for o in bpy.data.collections["Cockpit"].all_objects}
    bpy.context.view_layer.update()
    targets = {}; hinge_mw = {}
    for o in root.all_objects:
        if o.type == 'EMPTY' and o.name.startswith("Hinge_") and not o.name.startswith(HANDLED_HINGES) and o.parent is None:
            t = o.matrix_world.translation
            n = morph_pt(t)
            if (n - t).length > 1e-6:
                m = o.matrix_world.copy(); m.translation = n; hinge_mw[o.name] = m
    for o in root.all_objects:
        if o.type != 'MESH' or o.name.startswith(MORPH_SKIP_PREFIX) or o.name in cockpit: continue
        mw = o.matrix_world
        pts = [mw @ v.co for v in o.data.vertices]
        if not pts: continue
        ds = [L_NOSE - p.x for p in pts]
        if all(8.6 < d < 23.4 for d in ds): continue
        par_rigid = o.parent is not None and o.parent.name in hinge_mw and o.name in rigid_cols
        if par_rigid:
            continue                      # moves with its hinge
        if o.name in rigid_cols:
            a = min(pts, key=lambda p: abs(kval(p) - 1.0))
            dv = morph_pt(a) - a
            targets[o.name] = [p + dv for p in pts]
        else:
            targets[o.name] = [morph_pt(p) for p in pts]
    for n, m in hinge_mw.items(): bpy.data.objects[n].matrix_world = m
    bpy.context.view_layer.update()
    for n, tg in targets.items():
        o = bpy.data.objects[n]
        if o.data.users > 1: o.data = o.data.copy()
        inv = o.matrix_world.inverted()
        for v, p in zip(o.data.vertices, tg): v.co = inv @ p
        o.data.update()
    return len(targets), len(hinge_mw)


def outward(bm):
    """orient faces away from the fuselage axis (open skin patches)"""
    for f in bm.faces:
        c = f.calc_center_median(); ry, rz, zc = dims_new(c.x)
        r = Vector((0, c.y, c.z - zc))
        if f.normal.dot(r) < 0: f.normal_flip()

# ---------- stage 2: cockpit glazing traced from the reference (per side: windshield, sliding, fixed rear)
def solve_d(y, z, lo=0.005, hi=4.5):
    """nose region: d where the skin at height z reaches half-width y"""
    def yy(d):
        ry, rz, zc = dims_new(L_NOSE - d)
        u = (z - zc) / rz
        return ry * math.sqrt(max(0.0, 1 - u * u)) if abs(u) < 1 else 0.0
    for _ in range(48):
        m = (lo + hi) / 2
        if yy(m) < y: lo = m
        else: hi = m
    return (lo + hi) / 2
def y_at(d, z):
    ry, rz, zc = dims_new(L_NOSE - d); u = (z - zc) / rz
    return ry * math.sqrt(max(0.0, 1 - u * u))

WS_Z = (0.49, 0.905)
def ws_back(z): return 1.71 + (z - 0.49) * (2.05 - 1.71) / (0.905 - 0.49)
def P_windshield(s, t, side):
    z = WS_Z[0] + t * (WS_Z[1] - WS_Z[0])
    yb = y_at(ws_back(z), z)
    y = 0.05 + s * (yb - 0.05)
    d = solve_d(max(y, 0.004), z)
    return L_NOSE - d, z
def P_quad(c, side):
    """c = (d, z) corners: bottom-front, bottom-back, top-back, top-front; bilinear"""
    (d0, z0), (d1, z1), (d2, z2), (d3, z3) = c
    def P(s, t, side):
        db = d0 + (d1 - d0) * s; zb = z0 + (z1 - z0) * s
        dt = d3 + (d2 - d3) * s; zt = z3 + (z2 - z3) * s
        return L_NOSE - (db + (dt - db) * t), zb + (zt - zb) * t
    return P
SLIDING = ((1.88, 0.465), (2.47, 0.465), (2.47, 0.905), (2.225, 0.905))
REAR = ((2.64, 0.465), (3.01, 0.465), (3.01, 0.905), (2.64, 0.905))

def rr_unit(r_bf, r_bb, r_tb, r_tf, n=5, step=0.04):
    """rounded unit square outline in (s, t), corner radii per corner (fractions)"""
    cs = [((r_bf, r_bf), 180, r_bf), ((1 - r_bb, r_bb), 270, r_bb), ((1 - r_tb, 1 - r_tb), 0, r_tb), ((r_tf, 1 - r_tf), 90, r_tf)]
    pts = []
    for (cx, cy), a0, r in cs:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return densify(pts, step)

def glaze_patch(bm, P, side, outline, off, grid=7, mat=0):
    def V(s, t):
        x, z = P(s, t, side)
        return bm.verts.new(surf_g(dims_new, x, z, side, off))
    rings = [[V(0.5 + (s - 0.5) * g / grid, 0.5 + (t - 0.5) * g / grid) for s, t in outline] for g in range(grid, 0, -1)]
    c = V(0.5, 0.5)
    fs = []
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a); fs.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    for i in range(len(rings[-1])):
        j = (i + 1) % len(rings[-1]); fs.append(bm.faces.new((rings[-1][i], rings[-1][j], c)))
    for f in fs: f.material_index = mat
    return fs
def frame_ring(bm, P, side, outline, ds, dt, off, mat=0):
    """band from the glass outline outwards by (ds, dt) in parameter units"""
    A = [bm.verts.new(surf_g(dims_new, *P(s, t, side), side, off)) for s, t in outline]
    B = []
    for s, t in outline:
        ss = 0.5 + (s - 0.5) * (1 + 2 * ds); tt = 0.5 + (t - 0.5) * (1 + 2 * dt)
        B.append(bm.verts.new(surf_g(dims_new, *P(ss, tt, side), side, off)))
    fs = []
    for i in range(len(A)):
        j = (i + 1) % len(A); fs.append(bm.faces.new((A[i], A[j], B[j], B[i])))
    for f in fs: f.material_index = mat
    return fs

def build_cockpit_glazing():
    glass, seam, dark = bpy.data.materials["Glass_Window"], bpy.data.materials["Seam_Dark"], bpy.data.materials["Engine_Dark"]
    ext = bpy.data.collections["Exterior"]
    specs = [("ws", P_windshield, rr_unit(0.10, 0.06, 0.08, 0.04), 0.055, 0.06),
             ("sl", P_quad(SLIDING, 1), rr_unit(0.07, 0.05, 0.06, 0.05), 0.045, 0.06),
             ("re", P_quad(REAR, 1), rr_unit(0.05, 0.05, 0.25, 0.05), 0.07, 0.06)]
    bmg, bmf = bmesh.new(), bmesh.new()
    for side in (1, -1):
        for name, P, outline, ds, dt in specs:
            fs = glaze_patch(bmg, P, side, outline, 0.010, grid=8 if name == "ws" else 5)
            if side < 0:
                for f in fs: f.normal_flip()
            fr = frame_ring(bmf, P, side, outline, ds, dt, 0.008)
            if side < 0:
                for f in fr: f.normal_flip()
    out = []
    for nm, bm, m in (("CockpitWindows", bmg, glass), ("CockpitWindowFrames", bmf, seam)):
        outward(bm)
        me = bpy.data.meshes.new(nm + "_v3"); bm.to_mesh(me); bm.free(); me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.get(nm)
        if o: o.data = me
        else:
            o = bpy.data.objects.new(nm, me); ext.objects.link(o)
        o.matrix_world = Matrix.Identity(4)
        out.append(o)
    # wipers parked along the bottom of each windshield
    for side, nm in ((1, "Wiper_L"), (-1, "Wiper_R")):
        bm = bmesh.new(); rows = []
        for t, off in ((0.04, 0.022), (0.10, 0.022), (0.10, 0.036), (0.04, 0.036)):
            rows.append([bm.verts.new(surf_g(dims_new, *P_windshield(s, t, side), side, off)) for s in [0.12 + 0.72 * i / 16 for i in range(17)]])
        for k in range(4):
            a, b = rows[k], rows[(k + 1) % 4]
            for i in range(16): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        bm.faces.new([r[0] for r in rows]); bm.faces.new([r[-1] for r in reversed(rows)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(nm + "_v3"); bm.to_mesh(me); bm.free(); me.materials.append(dark)
        o = bpy.data.objects.get(nm)
        if o: o.data = me; o.matrix_world = Matrix.Identity(4)
    return out

# ---------- stage 3: doors, exits and cabin windows moved to the reference positions
DOOR_MOVES = {"Door_1": (-1.405, 0.12), "Door_4": (0.105, 0.045), "Exit_OW_Fwd": (-0.03, 0.235), "Exit_OW_Aft": (-0.253, 0.235)}
def remap_pt(p, dd, dz):
    x, zs, side, off = to_param(dims_old, p)
    return surf_g(dims_new, x - dd, zs + dz, side, off)
def move_doors():
    bpy.context.view_layer.update()
    report = []
    for key, (dd, dz) in DOOR_MOVES.items():
        objs = [o for o in bpy.data.objects if o.name.startswith(key) and o.type == 'MESH']
        hinges = [o for o in bpy.data.objects if o.name.startswith("Hinge_" + key)]
        targets = {o.name: [remap_pt(o.matrix_world @ v.co, dd, dz) for v in o.data.vertices] for o in objs}
        for h in hinges:
            m = h.matrix_world.copy(); m.translation = remap_pt(m.translation, dd, dz); h.matrix_world = m
        bpy.context.view_layer.update()
        for o in objs:
            if o.data.users > 1: o.data = o.data.copy()
            inv = o.matrix_world.inverted()
            for v, p in zip(o.data.vertices, targets[o.name]): v.co = inv @ p
            o.data.update()
        report.append((key, len(objs), len(hinges)))
    return report

WIN_Z = 0.655
WIN_D = [6.02 + 0.54 * k for k in range(15)] + [14.40, 15.25] + [15.88 + 0.5395 * k for k in range(23)]
HERO_D = WIN_D[18]                     # right side, 16.42 m from the nose
def stamp_windows(old_d=20.0, old_z=0.40):
    out = {}
    for name in ("Windows", "WindowGaskets"):
        o = bpy.data.objects[name]; mw = o.matrix_world; me = o.data
        xc = L_NOSE - old_d
        pts = [mw @ v.co for v in me.vertices]
        sel = {i for i, p in enumerate(pts) if abs(p.x - xc) < 0.27 and p.y > 0 and abs(p.z - old_z) < 0.3}
        polys = [list(p.vertices) for p in me.polygons if all(i in sel for i in p.vertices)]
        used = sorted({i for pl in polys for i in pl}); idx = {i: k for k, i in enumerate(used)}
        tpl = []
        for i in used:
            x, zs, side, off = to_param(dims_old, pts[i])
            tpl.append((x - xc, zs - old_z, off))
        bm = bmesh.new()
        for side in (1, -1):
            for d in WIN_D:
                if name == "Windows" and side < 0 and abs(d - HERO_D) < 1e-6: continue
                xw = L_NOSE - d
                exit_off = 0.012 if d in (14.40, 15.25) else 0.0
                vs = [bm.verts.new(surf_g(dims_new, xw + dx, WIN_Z + dz, side, off + exit_off)) for dx, dz, off in tpl]
                for pl in polys:
                    f = [vs[idx[i]] for i in pl]
                    try: bm.faces.new(f if side > 0 else list(reversed(f)))
                    except ValueError: pass
        nm = bpy.data.meshes.new(name + "_v3"); bm.to_mesh(nm); bm.free()
        for m in me.materials: nm.materials.append(m)
        for p in nm.polygons: p.use_smooth = True
        o.data = nm; o.matrix_world = Matrix.Identity(4)
        out[name] = (len(used), len(polys), len(nm.vertices))
    # hero window (separate object, right side)
    h = bpy.data.objects["Window_Hero"]; bpy.context.view_layer.update()
    old_hd = L_NOSE - 2.5222
    tg = [remap_pt(h.matrix_world @ v.co, HERO_D - old_hd, WIN_Z - old_z) for v in h.data.vertices]
    if h.data.users > 1: h.data = h.data.copy()
    inv = h.matrix_world.inverted()
    for v, p in zip(h.data.vertices, tg): v.co = inv @ p
    h.data.update()
    return out

# ---------- stage 4: fin, rudder and dorsal fillet traced from the reference
FIN_TIP = 7.94
def FIN_LE(z):
    d = 31.63 + 0.847 * (z - 4.07)
    r = 0.15
    if z > FIN_TIP - r: d += r - math.sqrt(max(r * r - (z - (FIN_TIP - r)) ** 2, 0.0))
    return d
def FIN_TE(z): return 35.39 + 0.238 * (z - 2.06)
def FIN_H(z): return 33.70 + 0.44 * (z - 2.06)          # rudder hinge line
RUD_Z = (2.12, 7.80)
FIN_ZMAP = lambda z: 2.06 + (z - 2.06) * (FIN_TIP - 2.06) / (7.79 - 2.06)
def fin_tc(z): return 0.11 - 0.02 * min(max((z - 2.0) / 6.0, 0.0), 1.0)
def fin_y(d, z):
    le, te = FIN_LE(z), FIN_TE(z); c = te - le
    return naca_t((d - le) / c, fin_tc(z)) * c

def loft_sections(bm, secs, mat_fn=None, cap0=True, cap1=True):
    """secs: list of closed loops (lists of Vector), equal length"""
    rows = [[bm.verts.new(p) for p in s] for s in secs]
    n = len(secs[0]); fs = []
    for a, b in zip(rows[:-1], rows[1:]):
        for i in range(n):
            j = (i + 1) % n; fs.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    if cap0: fs.append(bm.faces.new(list(reversed(rows[0]))))
    if cap1: fs.append(bm.faces.new(rows[-1]))
    if mat_fn:
        for f in fs: f.material_index = mat_fn(f)
    return fs

def fin_loop(z, d0, d1, n=22, nose_round=False):
    """closed aerofoil loop between chord positions d0..d1 at height z (x = L_NOSE - d)"""
    ts = [0.5 - 0.5 * math.cos(math.pi * i / (n - 1)) for i in range(n)]
    ds = [d0 + (d1 - d0) * t for t in ts]
    up = [Vector((L_NOSE - d, max(fin_y(d, z), 0.004), z)) for d in ds]
    lo = [Vector((L_NOSE - d, -max(fin_y(d, z), 0.004), z)) for d in reversed(ds)]
    if not nose_round:
        up[0].y = 0.0; lo = lo[:-1]
    return up + lo

def build_fin():
    orange, lem = bpy.data.materials["Paint_Orange"], bpy.data.materials["Metal_LeadingEdge"]
    ext = bpy.data.collections["Exterior"]; gap = 0.025
    def zs(a, b, n): return [a + (b - a) * (0.5 - 0.5 * math.cos(math.pi * i / (n - 1))) for i in range(n)]
    bm = bmesh.new()
    # main box LE -> hinge
    Z = zs(1.35, FIN_TIP, 44)
    def lem_fn(f):
        c = f.calc_center_median(); z = c.z; le, te = FIN_LE(z), FIN_TE(z)
        return 1 if ((L_NOSE - c.x) - le) / (te - le) < 0.05 else 0
    loft_sections(bm, [fin_loop(z, FIN_LE(z), FIN_H(z) - gap) for z in Z], lem_fn)
    # filler under the rudder and tip cap behind the hinge
    loft_sections(bm, [fin_loop(z, FIN_H(z) - gap - 0.05, FIN_TE(z), n=10) for z in zs(1.35, RUD_Z[0] - gap, 6)])
    loft_sections(bm, [fin_loop(z, FIN_H(z) - gap - 0.05, FIN_TE(z), n=10) for z in zs(RUD_Z[1] + gap, FIN_TIP, 5)])
    me = bpy.data.meshes.new("Fin_v3"); bm.to_mesh(me); bm.free(); me.materials.append(orange); me.materials.append(lem)
    for p in me.polygons: p.use_smooth = True
    fin = bpy.data.objects["Fin"]; fin.data = me; fin.matrix_world = Matrix.Identity(4); harden(fin, 50)
    # rudder hinge empty: X along the hinge line (up and aft), Y = (Xz, 0, -Xx), Z = +Y world
    h = bpy.data.objects["Hinge_Rudder"]
    za, zb = RUD_Z
    pa = Vector((L_NOSE - FIN_H(za), 0, za)); pb = Vector((L_NOSE - FIN_H(zb), 0, zb))
    X = (pb - pa).normalized(); Y = Vector((X.z, 0, -X.x)); Zv = X.cross(Y)
    m = Matrix((X, Y, Zv)).transposed().to_4x4(); m.translation = (pa + pb) / 2
    h.matrix_world = m; bpy.context.view_layer.update()
    h["q0"] = list(h.matrix_basis.to_quaternion())
    bm = bmesh.new()
    loft_sections(bm, [fin_loop(z, FIN_H(z) + 0.0, FIN_TE(z), n=16, nose_round=True) for z in zs(za + 0.01, zb - 0.01, 30)])
    me = bpy.data.meshes.new("Rudder_v3"); bm.to_mesh(me); bm.free(); me.materials.append(orange)
    for p in me.polygons: p.use_smooth = True
    rud = bpy.data.objects["Rudder"]; rud.data = me; rud.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.update()
    inv = rud.matrix_world.inverted()
    for v in me.vertices: v.co = inv @ v.co
    harden(rud, 50)
    # dorsal fillet
    F = pchip([28.85, 29.16, 29.41, 29.66, 29.91, 30.16, 30.42, 30.67, 30.95, 31.2],
              [2.07, 2.10, 2.19, 2.27, 2.40, 2.52, 2.73, 2.98, 3.27, 3.565])
    secs = []
    dd = [28.85 + 0.08 * i for i in range(40)]
    for d in dd:
        za_ = F(d) if d <= 31.2 else 4.07 + (d - 31.63) / 0.847
        zb_ = TOP3(d) - 0.15
        t = min(max((d - 28.85) / 3.1, 0.0), 1.0); t = t * t * (3 - 2 * t)
        w = 0.05 + 0.32 * t
        loop = []
        S = [i / 11 for i in range(12)]
        for s in S: loop.append(Vector((L_NOSE - d, w * (1 - s) ** 1.7 + 0.015 * s, zb_ + (za_ - zb_) * s)))
        for s in reversed(S): loop.append(Vector((L_NOSE - d, -(w * (1 - s) ** 1.7 + 0.015 * s), zb_ + (za_ - zb_) * s)))
        secs.append(loop)
    bm = bmesh.new(); loft_sections(bm, secs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("DorsalFin_v3"); bm.to_mesh(me); bm.free(); me.materials.append(orange)
    for p in me.polygons: p.use_smooth = True
    dfo = bpy.data.objects["DorsalFin"]; dfo.data = me; dfo.matrix_world = Matrix.Identity(4)
    # wicks + servos follow the new planform
    OLD_TE = lambda z: 35.13 + 0.171 * (z - 2.1)
    OLD_H = lambda z: 34.44 + 0.3653 * (z - 4.87)
    for n in ("Wick_Rudder1", "Wick_Rudder2"):
        o = bpy.data.objects[n]; t = o.matrix_world.translation.copy(); z = t.z; z2 = FIN_ZMAP(z)
        m = o.matrix_world.copy(); m.translation = Vector((L_NOSE - (FIN_TE(z2) + (L_NOSE - t.x - OLD_TE(z))), 0, z2))
        o.matrix_world = m; bpy.context.view_layer.update()
        mw = o.matrix_world.copy(); o.parent = rud; o.matrix_world = mw
    for n in ("Servo_Rudder1", "Servo_Rudder2", "Servo_Rudder3"):
        o = bpy.data.objects[n]; mw = o.matrix_world
        pts = [mw @ v.co for v in o.data.vertices]; zc = sum(p.z for p in pts) / len(pts); z2 = FIN_ZMAP(zc)
        dv = Vector((-(FIN_H(z2) - OLD_H(zc)), 0, z2 - zc))
        inv = mw.inverted()
        for v, p in zip(o.data.vertices, pts): v.co = inv @ (p + dv)
        o.data.update()
    return len(fin.data.vertices), len(rud.data.vertices), len(dfo.data.vertices)

# ---------- stage 5: wing system raised and re-swept to the reference (root +0.30 m, dihedral 6.2 deg, LE sweep 29.5 deg)
KX = math.tan(math.radians(29.5)) - math.tan(math.radians(27.0))
KZ = math.tan(math.radians(6.2)) - math.tan(math.radians(5.1))
WDZ = 0.30
def wmap(p):
    e = max(abs(p.y) - 1.97, 0.0)
    return Vector((p.x - KX * e, p.y, p.z + WDZ + KZ * e))
def wjac(p):
    s = (1 if p.y >= 0 else -1) if abs(p.y) > 1.97 else 0
    return Matrix(((1, -KX * s, 0), (0, 1, 0), (0, KZ * s, 1)))
WING_PREFIX = ("FlapTrackFairing_", "NavLight_", "Wing_", "WingRoot_", "Sharklet_", "FrontSpar_", "RearSpar_", "Ribs_",
               "FuelTank_Inner", "FuelTank_Outer", "VentSurgeTank_", "FlapScrewJack", "FlapTrack", "Servo_Aileron",
               "Servo_Spoiler", "SlatTracks_", "FuelVent_", "Wick_Aileron", "Wick_Tip_", "Aileron_", "Flap_", "Slat_", "Spoiler_")
WING_HINGES = ("Hinge_Slat_", "Hinge_Flap_", "Hinge_Spoiler_", "Hinge_Aileron_")
def set_mesh_world(o, pts):
    if o.data.users > 1: o.data = o.data.copy()
    inv = o.matrix_world.inverted()
    for v, p in zip(o.data.vertices, pts): v.co = inv @ p
    o.data.update()
def transform_wing():
    bpy.context.view_layer.update()
    objs = [o for o in bpy.data.collections["Airplane"].all_objects if o.type == 'MESH' and o.name.startswith(WING_PREFIX)]
    tg = {o.name: [wmap(o.matrix_world @ v.co) for v in o.data.vertices] for o in objs}
    # centre box + centre tank: up with the root, then squeezed under the floor beams
    box = {}
    for n in ("CentreWingBox", "FuelTank_Centre"):
        o = bpy.data.objects[n]; pts = [o.matrix_world @ v.co + Vector((0, 0, WDZ)) for v in o.data.vertices]
        zb = min(p.z for p in pts); zt = max(p.z for p in pts); top = -0.60 if n == "CentreWingBox" else -0.64
        box[n] = [Vector((p.x, p.y, zb + (p.z - zb) * (top - zb) / (zt - zb))) if zt > top else p for p in pts]
    # pylons: blend from the nacelle (fixed) to the wing (moved)
    pyl = {}
    for n in ("Pylon_L", "Pylon_R"):
        o = bpy.data.objects[n]; pts = [o.matrix_world @ v.co for v in o.data.vertices]
        zl = min(p.z for p in pts); zh = max(p.z for p in pts)
        out = []
        for p in pts:
            w = min(max((p.z - zl) / (zh - zl), 0.0), 1.0); w = w * w * (3 - 2 * w)
            out.append(p + (wmap(p) - p) * w)
        pyl[n] = out
    for h in [o for o in bpy.data.objects if o.name.startswith(WING_HINGES)]:
        m = h.matrix_world; t = m.translation.copy(); J = wjac(t)
        X = (J @ m.col[0].xyz).normalized(); Y = J @ m.col[1].xyz; Y = (Y - X * Y.dot(X)).normalized(); Z = X.cross(Y)
        nm = Matrix((X, Y, Z)).transposed().to_4x4(); nm.translation = wmap(t); h.matrix_world = nm
    bpy.context.view_layer.update()
    for h in [o for o in bpy.data.objects if o.name.startswith(WING_HINGES)]:
        h["q0"] = list(h.matrix_basis.to_quaternion())
    for n, pts in list(tg.items()) + list(box.items()) + list(pyl.items()):
        set_mesh_world(bpy.data.objects[n], pts)
    # main gear: fitting and retract actuator reach up into the raised wing (pivot unchanged)
    for side in ("L", "R"):
        for n, z0 in (("MLG_%s_MainFitting" % side, -1.60), ("MLG_%s_RetractActuator" % side, -1.50)):
            o = bpy.data.objects[n]; pts = [o.matrix_world @ v.co for v in o.data.vertices]
            out = []
            for p in pts:
                w = min(max((p.z - z0) / 0.30, 0.0), 1.0)
                out.append(p + Vector((0, 0, 0.30 * w)))
            set_mesh_world(o, out)
    return len(objs)

# ---------- stage 6: sharklets traced from the reference (2.4 m tall, swept, 13 deg cant, span 35.80 m)
SH_LE = pchip([0.688, 0.78, 0.95, 2.0, 3.10, 3.17], [21.27, 21.52, 21.90, 22.93, 23.95, 24.08])
SH_TE = pchip([0.688, 0.75, 1.5, 2.5, 3.17], [22.77, 23.00, 23.47, 24.03, 24.42])
def build_sharklets():
    y0, z0, R = 17.05, 0.688, 0.40
    a0, a1 = math.radians(6.2), math.radians(77.0)
    C = (y0 - R * math.sin(a0), z0 + R * math.cos(a0))
    spine = []
    # a short run inside the wing tip, the bend, then straight to the tip
    for k in range(3):
        e = 0.12 * (1 - k / 3)
        spine.append((y0 - e * math.cos(a0), z0 - e * math.sin(a0), a0))
    for i in range(13):
        a = a0 + (a1 - a0) * i / 12
        spine.append((C[0] + R * math.sin(a), C[1] - R * math.cos(a), a))
    ye, ze = spine[-1][0], spine[-1][1]
    for i in range(1, 17):
        z = ze + (3.17 - ze) * i / 16
        spine.append((ye + (z - ze) * math.tan(math.radians(13.0)), z, a1))
    n = 18
    ts = [0.5 - 0.5 * math.cos(math.pi * i / (n - 1)) for i in range(n)]
    secs = []
    for y, z, a in spine:
        zz = max(z, 0.688)
        le, te = SH_LE(zz), SH_TE(zz)
        if z < 0.688:                      # inside the wing: follow the wing planform
            e = 17.05 - y
            le, te = 21.27 - math.tan(math.radians(29.5)) * e, 22.77 - math.tan(math.radians(29.5)) * e
        c = te - le; frac = min(max((zz - 0.688) / (3.17 - 0.688), 0.0), 1.0)
        tc = 0.11 - 0.03 * frac
        ny, nz = -math.sin(a), math.cos(a)
        up = []; lo = []
        for t in ts:
            h = max(naca_t(t, tc) * c, 0.003)
            d = le + c * t
            up.append((L_NOSE - d, y + ny * h, z + nz * h))
            lo.append((L_NOSE - d, y - ny * h, z - nz * h))
        loop = up + list(reversed(lo[1:-1]))
        secs.append(loop)
    for side, nm in ((1, "Sharklet_L"), (-1, "Sharklet_R")):
        bm = bmesh.new()
        rows = [[bm.verts.new((x, side * y, z)) for x, y, z in s] for s in secs]
        N = len(secs[0])
        for a_, b_ in zip(rows[:-1], rows[1:]):
            for i in range(N):
                j = (i + 1) % N
                f = (a_[i], a_[j], b_[j], b_[i]); bm.faces.new(f if side > 0 else tuple(reversed(f)))
        bm.faces.new(rows[-1] if side > 0 else list(reversed(rows[-1])))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = bpy.data.objects[nm]; mats = list(o.data.materials)
        me = bpy.data.meshes.new(nm + "_v3"); bm.to_mesh(me); bm.free()
        for m in mats: me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        o.data = me; o.matrix_world = Matrix.Identity(4)
    return len(secs)

# ---------- stage 7: smooth belly fairing (flush bottom, no ledge) + slat 1 run to the fuselage
FAIR_D = (11.3, 25.6)
def fairing_params(d):
    a, b = FAIR_D
    t = min(max((d - a) / 2.6, 0.0), 1.0); t2 = min(max((b - d) / 3.2, 0.0), 1.0)
    k = min(t * t * (3 - 2 * t), t2 * t2 * (3 - 2 * t2))
    W = 1.35 + (1.92 - 1.35) * k          # side bulge half-width
    zb = -1.85 + (-2.13 + 1.85) * k       # flat bottom
    return W, zb, 0.55 + 0.1 * k, k
def smax(a, b, k=0.12):
    h = max(k - abs(a - b), 0.0) / k
    return max(a, b) + h * h * k * 0.25
def build_belly_fairing(n_ang=72):
    navy, well = bpy.data.materials["Paint_Navy"], bpy.data.materials["Gear_Well"]
    o = bpy.data.objects["BellyFairing"]
    ds = []
    d = FAIR_D[0]
    while d < FAIR_D[1]: ds.append(d); d += 0.12
    ds.append(FAIR_D[1])
    secs = []
    for d in ds:
        x = L_NOSE - d; ry, rz, zc = dims_new(x)
        W, zb, rc, k = fairing_params(d)
        loop = []
        for i in range(n_ang + 1):
            th = math.radians(-100 + 200 * i / n_ang)       # from the left-up, round the bottom, to the right-up
            dy, dz = math.sin(th), -math.cos(th)            # ray from the fuselage centre
            # fuselage ellipse
            rf = 1.0 / math.sqrt((dy / ry) ** 2 + (dz / rz) ** 2)
            # rounded box |y| <= W, z >= zb (corner radius rc), measured from (0, zc)
            lo, hi = 0.0, 4.0
            for _ in range(40):
                m = (lo + hi) / 2; py, pz = abs(dy) * m, zc + dz * m
                qy, qz = max(py - (W - rc), 0.0), max((zb + rc) - pz, 0.0)
                inside = (py <= W and pz >= zb) and not (qy > 0 and qz > 0 and qy * qy + qz * qz > rc * rc)
                if inside: lo = m
                else: hi = m
            rb = lo * k + rf * (1 - k) * 0.95
            r = smax(rf - 0.03, rb, 0.10)
            loop.append(Vector((x, dy * r, zc + dz * r)))
        secs.append(loop)
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in s] for s in secs]
    for a_, b_ in zip(rows[:-1], rows[1:]):
        for i in range(n_ang):
            f = bm.faces.new((a_[i], a_[i + 1], b_[i + 1], b_[i]))
            c = f.calc_center_median(); dd = L_NOSE - c.x
            f.material_index = 1 if (16.9 < dd < 18.4 and abs(c.y) < 1.4 and c.z < -2.0) else 0
    outward(bm)
    me = bpy.data.meshes.new("BellyFairing_v3"); bm.to_mesh(me); bm.free()
    me.materials.append(navy); me.materials.append(well)
    for p in me.polygons: p.use_smooth = True
    o.data = me; o.matrix_world = Matrix.Identity(4)
    return len(me.vertices)
def reseat_on(obj_name, names, before):
    """move small parts so they keep sitting on obj (before = {name: (anchor, surface pt, normal)})"""
    from mathutils.bvhtree import BVHTree
    o = bpy.data.objects[obj_name]; dg = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(o, dg)
    inv = o.matrix_world.inverted(); mw = o.matrix_world; moved = 0
    for n in names:
        a, s, nrm = before[n]
        hit = bvh.ray_cast(inv @ (s + nrm * 1.0), (inv.to_3x3() @ -nrm).normalized(), 3.0)
        if hit[0] is None: continue
        dv = (mw @ hit[0]) - s
        ob = bpy.data.objects[n]; pts = [ob.matrix_world @ v.co + dv for v in ob.data.vertices]
        set_mesh_world(ob, pts); moved += 1
    return moved
def fairing_anchors(names):
    from mathutils.bvhtree import BVHTree
    o = bpy.data.objects["BellyFairing"]; dg = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(o, dg); inv = o.matrix_world.inverted(); mw = o.matrix_world
    out = {}
    for n in names:
        ob = bpy.data.objects[n]; pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
        best = None
        for p in pts:
            loc, nrm, i, dist = bvh.find_nearest(inv @ p)
            if loc is not None and (best is None or dist < best[3]): best = (p, mw @ loc, (mw.to_3x3() @ nrm).normalized(), dist)
        if best and best[3] < 0.15: out[n] = best[:3]
    return out
def extend_slat1():
    moved = []
    for side, nm in ((1, "Slat_1_L"), (-1, "Slat_1_R")):
        o = bpy.data.objects[nm]; pts = [o.matrix_world @ v.co for v in o.data.vertices]
        ymin = min(abs(p.y) for p in pts)
        e = ymin - 1.82
        dv = Vector((e * math.tan(math.radians(29.5)), -side * e, -e * math.tan(math.radians(6.2))))
        out = [p + dv if abs(p.y) < ymin + 0.03 else p for p in pts]
        set_mesh_world(o, out); moved.append((nm, round(e, 3)))
    return moved

# ---------- stage 8: interior follows the new nose (cockpit forward) and floor (+0.17 m, at the door sills)
def move_obj_world(o, fn):
    pts = [fn(o.matrix_world @ v.co) for v in o.data.vertices]
    set_mesh_world(o, pts)
def interior_v3():
    sh = lambda dd, dz=0.0: (lambda p: Vector((p.x - dd, p.y, p.z + dz)))
    groups = [(("MainInstrumentPanel", "Display_", "Glareshield_FCU", "RudderPedal_"), sh(-0.45, -0.12)),
              (("CentrePedestal", "SideConsole_", "ThrustLever_", "OverheadPanel", "PilotSeat_"), sh(-0.90)),
              (("Cockpit_Bulkhead", "Cockpit_Door"), sh(-1.10)),
              (("AvionicsRack_",), sh(-0.60))]
    n = 0
    for pref, fn in groups:
        for o in bpy.data.collections["Cockpit"].all_objects:
            if o.type == 'MESH' and o.name.startswith(pref): move_obj_world(o, fn); n += 1
    def floor_map(p):
        d = L_NOSE - p.x
        d2 = 1.95 + (d - 2.1) * (4.05 - 1.95) / (5.15 - 2.1)
        return Vector((L_NOSE - d2, p.y, p.z))
    move_obj_world(bpy.data.objects["CockpitFloor"], floor_map)
    # cabin up 0.17
    up = sh(0.0, 0.17)
    for o in bpy.data.collections["Cabin"].all_objects:
        if o.type == 'MESH': move_obj_world(o, up); n += 1
    for nm in ("CabinFloor", "FloorBeams"): move_obj_world(bpy.data.objects[nm], up)
    for nm in ("Galley_Fwd", "Lavatory_Fwd"): move_obj_world(bpy.data.objects[nm], sh(0.30))
    for nm in ("CabinFloor", "FloorBeams", "AisleCarpet", "CeilingPanels"):
        o = bpy.data.objects[nm]; pts = [o.matrix_world @ v.co for v in o.data.vertices]
        dmin = min(L_NOSE - p.x for p in pts); a, b = dmin, dmin + 0.5
        def m(p, a=a, b=b):
            d = L_NOSE - p.x
            if d < b: d = 4.05 + (d - a) * (b - 4.05) / (b - a)
            return Vector((L_NOSE - d, p.y, p.z))
        set_mesh_world(o, [m(p) for p in pts])
    return n
