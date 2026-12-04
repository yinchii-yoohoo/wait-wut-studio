# A320 build library for Blender (run inside Blender via MCP for Blender).
# Units: metres. Axes: nose +X, left wing +Y, up +Z. Fuselage centre line z = 0.
import bpy, bmesh, math
from mathutils import Vector, Matrix

L_NOSE, L_TAIL = 18.785, -18.785
CYL_F, CYL_B = 12.2, -8.2
RY, RZ = 1.975, 2.07
GROUND = -3.97
FRAME = 0.5334
def from_nose(d):
    return L_NOSE - d

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

def mat(name, hexc, rough=0.35, metal=0.0, coat=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(hexc), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.15
    b.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    return m

def materials():
    return {
        "paint": mat("Paint_White", "F5F5F2", 0.28, 0, 0.6),
        "navy": mat("Paint_Navy", "13203F", 0.32, 0, 0.6),
        "orange": mat("Paint_Orange", "FF4F28", 0.3, 0, 0.6),
        "wing": mat("Paint_WingGrey", "E4E7EC", 0.38, 0, 0.3),
        "surface": mat("Paint_ControlSurface", "D9DDE3", 0.4, 0, 0.3),
        "edge": mat("Metal_LeadingEdge", "C3C8D0", 0.3, 0.6),
        "glass": mat("Glass_Window", "1C2A4A", 0.08, 0.0, 0.0),
        "frame": mat("Trim_Grey", "C9CED6", 0.4),
        "seam": mat("Seam_Dark", "8E96A3", 0.5),
        "dark": mat("Engine_Dark", "161C2C", 0.6),
        "metal": mat("Metal_Bright", "B8BDC6", 0.25, 0.9),
        "steel": mat("Metal_Steel", "8A9099", 0.35, 0.9),
        "tyre": mat("Rubber_Tyre", "1E2026", 0.85),
        "hub": mat("Metal_Hub", "A9AFB8", 0.3, 0.8),
        "gearwell": mat("Gear_Well", "6D7682", 0.6),
        "struct": mat("Structure_Primer", "7FA77A", 0.55),
        "struct2": mat("Structure_Alu", "B9C0C9", 0.45, 0.5),
        "fuel": mat("Fuel_Tank", "F2B544", 0.5, 0, 0, 0.45),
        "hyd": mat("Hydraulic_Actuator", "3E6FB5", 0.4, 0.4),
        "cabin": mat("Cabin_Panel", "EFEAE2", 0.55),
        "seat": mat("Seat_Fabric", "2B3A67", 0.8),
        "seat2": mat("Seat_Shell", "D9D4CC", 0.5),
        "carpet": mat("Cabin_Carpet", "4A5163", 0.9),
        "cockpit": mat("Cockpit_Grey", "5C6470", 0.6),
        "screen": mat("Cockpit_Screen", "0E1A2E", 0.2),
        "hot": mat("Engine_Hot", "C9873A", 0.4, 0.8),
    }

def M(name):
    return bpy.data.materials[name]

def coll(name, parent=None):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    return c

def link(ob, c):
    for u in list(ob.users_collection):
        u.objects.unlink(ob)
    c.objects.link(ob)
    return ob

def mesh_obj(name, bm, mats, c, smooth=True, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    for m in mats:
        me.materials.append(M(m) if isinstance(m, str) else m)
    o = bpy.data.objects.new(name, me)
    c.objects.link(o)
    if parent:
        o.parent = parent
    return o

def wipe(c):
    for o in list(c.all_objects):
        bpy.data.objects.remove(o, do_unlink=True)

def fus(x):
    if x > CYL_F:
        k = (x - CYL_F) / (L_NOSE - CYL_F)
        s = max(0.0, 1 - k ** 2.15) ** 0.5
        return s, -0.62 * k ** 2.2
    if x < CYL_B:
        k = (CYL_B - x) / (CYL_B - L_TAIL)
        return 1 - 0.88 * k ** 1.22, 1.62 * k ** 1.55
    return 1.0, 0.0

def surf(x, z, side, off=0.0):
    s, zc = fus(x); s = max(s, 0.0004)
    u = max(-0.999, min(0.999, (z - zc) / (RZ * s)))
    y = side * RY * s * math.sqrt(1 - u * u)
    ny, nz = y / (RY * s) ** 2, (z - zc) / (RZ * s) ** 2
    l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))

def rrect(w, h, r, n=6, step=0.04):
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    corners = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        corners.append([(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)])
    pts = []
    for k in range(4):
        arc = corners[k]; nxt = corners[(k + 1) % 4][0]
        pts += arc
        a, b = arc[-1], nxt
        L = math.hypot(b[0] - a[0], b[1] - a[1]); m = max(1, int(L / step))
        pts += [(a[0] + (b[0] - a[0]) * t / m, a[1] + (b[1] - a[1]) * t / m) for t in range(1, m)]
    return pts

def skin_patch(bm, outline, cx, cz, side, off, grid=6):
    rings = []
    for g in range(grid, 0, -1):
        f = g / grid
        rings.append([bm.verts.new(surf(cx + px * f, cz + pz * f, side, off)) for px, pz in outline])
    c = bm.verts.new(surf(cx, cz, side, off))
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            q = (a[i], a[j], b[j], b[i])
            bm.faces.new(q if side < 0 else tuple(reversed(q)))
    last = rings[-1]
    for i in range(len(last)):
        j = (i + 1) % len(last)
        t = (last[i], last[j], c)
        bm.faces.new(t if side < 0 else tuple(reversed(t)))

def skin_ring(bm, outer, inner, cx, cz, side, off):
    A = [bm.verts.new(surf(cx + px, cz + pz, side, off)) for px, pz in outer]
    B = [bm.verts.new(surf(cx + px, cz + pz, side, off)) for px, pz in inner]
    for i in range(len(A)):
        j = (i + 1) % len(A)
        q = (A[i], A[j], B[j], B[i])
        bm.faces.new(q if side < 0 else tuple(reversed(q)))

def naca_t(x, t):
    x = max(0.0, min(1.0, x))
    return 5 * t * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)

def camber_z(x, c):
    return c * 4 * x * (1 - x)

def chord_pts(xa, xb, n):
    return [xa + (xb - xa) * (1 - math.cos(math.pi * i / n)) / 2 for i in range(n + 1)]

def part_loft(name, sec_fn, s_list, xa_fn, xb_fn, thick_fn, camber, mats, c, vertical=False, n=18, gap=0.0, parent=None, edge_band=None):
    bm = bmesh.new(); rings = []
    for s in s_list:
        lx, sy, sz, ch = sec_fn(s)
        xa, xb = xa_fn(s) + gap, xb_fn(s) - gap
        t = thick_fn(s)
        xs = chord_pts(xa, xb, n)
        up = [(x, camber_z(x, camber) + naca_t(x, t)) for x in xs]
        lo = [(x, camber_z(x, camber) - naca_t(x, t)) for x in reversed(xs)]
        # keep the same point count on every section (pieces can change cut along the span);
        # coincident points at a closed leading/trailing edge just make zero-width faces
        ring = []
        for (xc, zc) in up + lo:
            px = lx - xc * ch
            if vertical:
                ring.append(bm.verts.new((px, zc * ch, sz + sy)))
            else:
                ring.append(bm.verts.new((px, sy, sz + zc * ch)))
        rings.append((ring, [p[0] for p in up + lo]))
    N = len(rings[0][0])
    for i in range(len(rings) - 1):
        r0, xs0 = rings[i]; r1, _ = rings[i + 1]
        for k in range(N):
            f = bm.faces.new((r0[k], r0[(k + 1) % N], r1[(k + 1) % N], r1[k]))
            if edge_band is not None and max(xs0[k], xs0[(k + 1) % N]) < edge_band:
                f.material_index = 1
    bm.faces.new(rings[0][0]); bm.faces.new(list(reversed(rings[-1][0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, mats, c, parent=parent)

def hinge(name, p0, p1, up, c, props=None, parent=None):
    p0, p1 = Vector(p0), Vector(p1)
    x = (p1 - p0).normalized()
    z = Vector(up); z = (z - x * z.dot(x)).normalized()
    y = z.cross(x)
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = 'SINGLE_ARROW'; e.empty_display_size = 0.4
    c.objects.link(e)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = (p0 + p1) / 2
    e.matrix_world = m
    if parent:
        mw = e.matrix_world.copy(); e.parent = parent; e.matrix_world = mw
    for k, v in (props or {}).items():
        e[k] = v
    return e

def attach(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw
    return child

def lathe(name, prof, mats, c, seg=64, smooth=True, parent=None):
    bm = bmesh.new(); rings = []
    for (x, r) in prof:
        rings.append([bm.verts.new((x, r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg))) for j in range(seg)])
    for i in range(len(rings) - 1):
        for j in range(seg):
            bm.faces.new((rings[i][j], rings[i][(j + 1) % seg], rings[i + 1][(j + 1) % seg], rings[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, mats, c, smooth=smooth, parent=parent)

def cyl_between(name, a, b, r, mats, c, seg=24, parent=None):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=d.length)
    o = bpy.context.active_object; o.name = name
    o.location = (a + b) / 2
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    for m in mats:
        o.data.materials.append(M(m))
    link(o, c)
    for p in o.data.polygons: p.use_smooth = True
    if parent: attach(o, parent)
    return o

def box(name, center, size, mats, c, bevel=0.0, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=rot)
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    for m in mats:
        o.data.materials.append(M(m))
    link(o, c)
    if bevel:
        bv = o.modifiers.new("bevel", 'BEVEL'); bv.width = bevel; bv.segments = 3
    if parent: attach(o, parent)
    return o

TAN = lambda d: math.tan(math.radians(d))
WING = dict(y_root=1.97, x_le_root=6.05, z_root=-1.25, c_root=5.95, y_kink=6.3, c_kink=3.85,
            y_tip=17.05, c_tip=1.5, sweep_le=27.0, dihedral=5.1)

def wing_sec(s, side=1):
    W = WING
    y = W["y_root"] + (W["y_tip"] - W["y_root"]) * s
    x_le = W["x_le_root"] - TAN(W["sweep_le"]) * (y - W["y_root"])
    z = W["z_root"] + TAN(W["dihedral"]) * (y - W["y_root"])
    if y <= W["y_kink"]:
        k = (y - W["y_root"]) / (W["y_kink"] - W["y_root"])
        c = W["c_root"] + (W["c_kink"] - W["c_root"]) * k
    else:
        k = (y - W["y_kink"]) / (W["y_tip"] - W["y_kink"])
        c = W["c_kink"] + (W["c_tip"] - W["c_kink"]) * k
    return x_le, side * y, z, c

def s_of_y(y):
    return (abs(y) - WING["y_root"]) / (WING["y_tip"] - WING["y_root"])

S_KINK = s_of_y(WING["y_kink"])
wing_thick = lambda s: 0.152 - 0.042 * s

def stations(s0, s1, n):
    return [s0 + (s1 - s0) * i / n for i in range(n + 1)]

def surf_a(x, th, off=0.0):
    """skin point by angle round the body (0 = top, +90 = left, -90 = right)"""
    s, zc = fus(x); s = max(s, 0.0004); a = math.radians(th)
    y = math.sin(a) * RY * s; z = zc + math.cos(a) * RZ * s
    ny, nz = y / (RY * s) ** 2, (z - zc) / (RZ * s) ** 2; l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))

def harden(o, angle=40.0):
    """keep smooth shading on curves but crisp edges where faces meet at a sharp angle"""
    if o.type != 'MESH': return
    bm = bmesh.new(); bm.from_mesh(o.data)
    lim = math.radians(angle)
    sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim]
    sharp += [e for e in bm.edges if len(e.link_faces) != 2]
    bmesh.ops.split_edges(bm, edges=list(set(sharp)))
    bm.to_mesh(o.data); bm.free()

def shell(name, outer, inner, mats, c, a0=0.0, a1=360.0, seg=72, parent=None):
    full = abs(a1 - a0) >= 359.9
    n = seg if full else max(8, int(seg * abs(a1 - a0) / 360))
    angs = [math.radians(a0 + (a1 - a0) * j / n) for j in range(n if full else n + 1)]
    bm = bmesh.new()
    def ring(prof):
        return [[bm.verts.new((x, r * math.sin(a), r * math.cos(a))) for a in angs] for (x, r) in prof]
    loop = ring(outer) + ring(list(reversed(inner)))
    J = len(angs)
    for i in range(len(loop)):
        a, b = loop[i], loop[(i + 1) % len(loop)]
        for j in range(J if full else J - 1):
            jn = (j + 1) % J
            bm.faces.new((a[j], a[jn], b[jn], b[j]))
    if not full:
        bm.faces.new([r[0] for r in loop]); bm.faces.new([r[-1] for r in reversed(loop)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, mats, c, parent=parent)

# ---- fuselage v2: profile curves measured from side-on A320 photos (d = metres from nose tip)
def pchip(xs, ys):
    n = len(xs); h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    dl = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = dl[0], dl[-1]
    for i in range(1, n - 1):
        if dl[i - 1] * dl[i] <= 0: m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i])
    def f(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        i = max(k for k in range(n - 1) if xs[k] <= x)
        t = (x - xs[i]) / h[i]
        h00, h10, h01, h11 = 2*t**3 - 3*t**2 + 1, t**3 - 2*t**2 + t, -2*t**3 + 3*t**2, t**3 - t**2
        return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]
    return f
LEN = 37.57
TOP = pchip([0, 0.12, 0.35, 0.65, 1.42, 2.05, 3.44, 4.84, 6.47, 31.0, 31.93, 34.39, 36.5, 37.57],
            [-0.38, -0.12, 0.16, 0.41, 0.77, 1.15, 1.69, 1.94, 2.07, 2.07, 2.05, 1.54, 1.10, 0.86])
BOT = pchip([0, 0.06, 0.19, 0.65, 1.58, 2.6, 3.6, 5.0, 6.6, 24.6, 25.59, 29.11, 31.58, 34.39, 36.5, 37.57],
            [-0.38, -0.62, -0.80, -1.09, -1.30, -1.56, -1.78, -1.98, -2.07, -2.07, -2.01, -1.63, -1.04, -0.38, 0.15, 0.44])
HW = pchip([0, 0.06, 0.19, 0.65, 1.4, 2.05, 3.44, 4.84, 6.47, 25.6, 29.0, 31.5, 34.4, 36.5, 37.57],
           [0.0, 0.32, 0.56, 0.95, 1.35, 1.58, 1.83, 1.94, 1.975, 1.975, 1.78, 1.45, 0.95, 0.50, 0.22])
def dims(x):
    d = min(max(L_NOSE - x, 0.0), LEN)
    zt, zb, hw = TOP(d), BOT(d), HW(d)
    return max(hw, 1e-4), max((zt - zb) / 2, 1e-4), (zt + zb) / 2
def fus(x):
    ry, rz, zc = dims(x)
    return rz / RZ, zc
def surf(x, z, side, off=0.0):
    ry, rz, zc = dims(x)
    u = max(-0.999, min(0.999, (z - zc) / rz))
    y = side * ry * math.sqrt(1 - u * u)
    ny, nz = y / ry ** 2, (z - zc) / rz ** 2
    l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))
def surf_a(x, th, off=0.0):
    ry, rz, zc = dims(x); a = math.radians(th)
    y = math.sin(a) * ry; z = zc + math.cos(a) * rz
    ny, nz = y / ry ** 2, (z - zc) / rz ** 2; l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))
def inside_fus(p, margin=0.0):
    ry, rz, zc = dims(p.x)
    ry, rz = ry - margin, rz - margin
    if ry <= 0 or rz <= 0: return False
    return (p.y / ry) ** 2 + ((p.z - zc) / rz) ** 2 <= 1.0
def clamp_fus(p, margin=0.04):
    ry, rz, zc = dims(p.x)
    ry, rz = max(ry - margin, 0.01), max(rz - margin, 0.01)
    k = (p.y / ry) ** 2 + ((p.z - zc) / rz) ** 2
    if k <= 1.0: return p
    s = 1 / math.sqrt(k)
    return Vector((p.x, p.y * s, zc + (p.z - zc) * s))
def chaikin(poly, it=3):
    for _ in range(it):
        out = []
        for i in range(len(poly)):
            a, b = poly[i], poly[(i + 1) % len(poly)]
            out += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        poly = out
    return poly
def densify(poly, step=0.05):
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    return out

def box2(name, center, size, mats, c, bevel=0.0, parent=None, rot=(0, 0, 0)):
    """box without operators (works in any context)"""
    from mathutils import Euler
    bm = bmesh.new(); g = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=g["verts"])
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler(rot).to_matrix(), verts=g["verts"])
    bmesh.ops.translate(bm, vec=center, verts=g["verts"])
    o = mesh_obj(name, bm, mats, c, smooth=False)
    if bevel:
        bv = o.modifiers.new("bevel", 'BEVEL'); bv.width = bevel; bv.segments = 3
    if parent: attach(o, parent)
    return o
box = box2

# ---- fuselage v3 (2026-12-04): traced from the owner's A320 side elevation; wing raised/re-swept to match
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

TOP, BOT, HW = TOP3, BOT3, HW3
WING.update(z_root=-0.95, sweep_le=29.5, dihedral=6.2)
