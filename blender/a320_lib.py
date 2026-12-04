# A320 build library for Blender (run inside Blender via MCP for Blender).
# Units: metres. Axes: nose +X, left wing +Y, up +Z. Fuselage centre line z = 0.
# Ground (gear extended, static) is at z = GROUND.
# Published data used (Airbus AC A320 rev Jun 2024 + airbus.com): length 37.57,
# fuselage 3.95 wide / 4.14 tall, span 35.80 with sharklets, height 11.76,
# wheelbase 12.64, track 7.59, MLG twin spacing 0.927, NLG tyre 30x8.8R15,
# MLG tyre 46x17R20, doors (from nose): fwd cargo 8.16, overwing exit 14.43,
# aft cargo 22.69, aft passenger door 29.64; window 22.9 x 31.2 cm; frame pitch 21 in.
import bpy, bmesh, math
from mathutils import Vector, Matrix

L_NOSE, L_TAIL = 18.785, -18.785
CYL_F, CYL_B = 12.2, -8.2
RY, RZ = 1.975, 2.07
GROUND = -3.97
FRAME = 0.5334
def from_nose(d):
    return L_NOSE - d

# ---------------------------------------------------------------- materials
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
        "struct": mat("Structure_Primer", "7FA77A", 0.55),     # zinc-chromate green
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

# ---------------------------------------------------------------- collections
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

def clear(names_prefix=None, collection=None):
    for o in list(bpy.data.objects):
        if collection and collection not in [c.name for c in o.users_collection]:
            continue
        if names_prefix and not o.name.startswith(names_prefix):
            continue
        bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- fuselage
def fus(x):
    """(scale, centre-line z) of the fuselage cross-section at station x"""
    if x > CYL_F:
        k = (x - CYL_F) / (L_NOSE - CYL_F)
        s = max(0.0, 1 - k ** 2.15) ** 0.5
        return s, -0.62 * k ** 2.2
    if x < CYL_B:
        k = (CYL_B - x) / (CYL_B - L_TAIL)
        return 1 - 0.88 * k ** 1.22, 1.62 * k ** 1.55
    return 1.0, 0.0

def surf(x, z, side, off=0.0):
    """point on the fuselage skin at station x, height z, on side +1 (left) / -1 (right)"""
    s, zc = fus(x)
    u = max(-0.999, min(0.999, (z - zc) / (RZ * s)))
    y = side * RY * s * math.sqrt(1 - u * u)
    ny, nz = y / (RY * s) ** 2, (z - zc) / (RZ * s) ** 2
    l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))

def rrect(w, h, r, n=6, step=0.04):
    """rounded rectangle outline, densified so it follows a curved skin"""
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
    """filled patch following the skin: concentric rings from the outline to the centre"""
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

# ---------------------------------------------------------------- aerofoils
def naca_t(x, t):
    x = max(0.0, min(1.0, x))
    return 5 * t * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)

def camber_z(x, c):
    return c * 4 * x * (1 - x)

def chord_pts(xa, xb, n):
    """cosine-spaced chord stations between xa and xb"""
    return [xa + (xb - xa) * (1 - math.cos(math.pi * i / n)) / 2 for i in range(n + 1)]

def part_loft(name, sec_fn, s_list, xa_fn, xb_fn, thick_fn, camber, mats, c, vertical=False, n=18, gap=0.0, parent=None, edge_band=None):
    """lofted aerofoil piece covering chord fraction [xa, xb] between spanwise stations.
    sec_fn(s) -> (le_x, y_or_height, z_base, chord). Cut faces are flat (like a real
    surface split). If xa==0 the leading edge is rounded; if xb==1 the trailing edge closes."""
    bm = bmesh.new(); rings = []
    for s in s_list:
        lx, sy, sz, ch = sec_fn(s)
        xa, xb = xa_fn(s) + gap, xb_fn(s) - gap
        t = thick_fn(s)
        xs = chord_pts(xa, xb, n)
        up = [(x, camber_z(x, camber) + naca_t(x, t)) for x in xs]
        lo = [(x, camber_z(x, camber) - naca_t(x, t)) for x in reversed(xs)]
        if xa < 1e-6:
            lo = lo[:-1]           # shared leading-edge point
        if xb > 1 - 1e-6:
            lo = lo[1:]            # shared trailing-edge point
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
    """an empty on the hinge line: local X = hinge axis (p0->p1), local Z ~ up.
    Animate a surface by rotating this empty about its local X."""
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
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw
    return child

def lathe(name, prof, mats, c, seg=64, smooth=True, parent=None, axis='X'):
    """prof: list of (x, r); revolves around the X axis"""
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

# ---------------------------------------------------------------- planform
TAN = lambda d: math.tan(math.radians(d))
WING = dict(y_root=1.97, x_le_root=6.05, z_root=-1.25, c_root=5.95, y_kink=6.3, c_kink=3.85,
            y_tip=17.05, c_tip=1.5, sweep_le=27.0, dihedral=5.1)

def wing_sec(s, side=1):
    """s: 0 at the fuselage side, 1 at the tip (before the sharklet)"""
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
