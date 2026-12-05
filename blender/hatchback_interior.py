# hatchback_interior.py — Wait Wut?! "Hatchback Car" interior (v1), our own design (no logos).
# Right-hand drive (driver on the car's right = -Y). Fuel door is right-rear, so the fuel-gauge arrow points right.
# Builds collection "Interior" (Seats, Cockpit, Console, DoorCards, Trim). Door cards ride on the door hinges.
# Run after hatchback_v5.py. Also provides containment_check() (nothing inside may cross the skin).
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

EXT = {'__name__': 'hb_ext'}
exec(open(os.path.join(os.path.dirname(bpy.data.filepath), '_build', 'hatchback_v5.py')).read(), EXT)
lerp, mat, sub, clear, loft, superellipse, curve_obj, empty, reparent_keep = (EXT[k] for k in
    ('lerp', 'mat', 'sub', 'clear', 'loft', 'superellipse', 'curve_obj', 'empty', 'reparent_keep'))
F, xz, ARCH, ARCH_ZC = EXT['F'], EXT['xz'], EXT['ARCH'], EXT['ARCH_ZC']
DRV = -1            # driver side sign (RHD: right = -Y)
ZF = 0.27           # cabin floor top

def M_int():
    return {
        'carpet':  mat('HBI_Carpet', (0.035, 0.037, 0.042), 0.95),
        'soft':    mat('HBI_SoftTrim', (0.055, 0.058, 0.065), 0.7),
        'hard':    mat('HBI_HardTrim', (0.03, 0.032, 0.036), 0.5),
        'fabric':  mat('HBI_SeatFabric', (0.07, 0.072, 0.08), 0.92),
        'leather': mat('HBI_SeatBolster', (0.025, 0.026, 0.03), 0.45),
        'accent':  mat('HBI_Accent', (1.0, 0.31, 0.16), 0.4, 0.0, 1.0, 0.6),      # brand orange piping
        'silver':  mat('HBI_Silver', (0.62, 0.64, 0.67), 0.25, 1.0),
        'screen':  mat('HBI_Screen', (0.01, 0.015, 0.025), 0.08),
        'glow':    mat('HBI_GaugeWhite', (0.95, 0.97, 1.0), 0.3, 0.0, 1.0, 4.0),
        'needle':  mat('HBI_GaugeNeedle', (1.0, 0.31, 0.16), 0.3, 0.0, 1.0, 5.0),
        'red':     mat('HBI_GaugeRed', (1.0, 0.1, 0.08), 0.3, 0.0, 1.0, 4.0),
        'ambient': mat('HBI_Ambient', (1.0, 0.45, 0.2), 0.3, 0.0, 1.0, 3.0),
        'headl':   mat('HBI_Headliner', (0.55, 0.55, 0.53), 0.95),
        'mesh':    mat('HBI_SpeakerMesh', (0.02, 0.02, 0.022), 0.8),
        'mirror':  bpy.data.materials.get('HB_MirrorGlass') or mat('HB_MirrorGlass', (0.75, 0.8, 0.85), 0.02, 1.0),
    }

def rbox(name, size, loc, coll, m, rot=(0, 0, 0), bevel=0.01, seg=3):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1.0); bmesh.ops.scale(b, vec=size, verts=b.verts)
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free()
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot; me.materials.append(m); coll.objects.link(o)
    if bevel:
        bv = o.modifiers.new('round', 'BEVEL'); bv.width = bevel; bv.segments = seg; bv.limit_method = 'NONE'
        for p in me.polygons: p.use_smooth = True
    return o

def cyl(name, r, depth, loc, coll, m, rot=(0, 0, 0), seg=32, r2=None):
    b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot; me.materials.append(m); coll.objects.link(o); return o

def torus(name, R, r, loc, coll, m, rot=(0, 0, 0)):
    b = bmesh.new(); seg, ring = 64, 14; rings = []
    for i in range(seg):
        a = 2*math.pi*i/seg; c, s = math.cos(a), math.sin(a)
        rings.append([b.verts.new(((R + r*math.cos(t))*c, (R + r*math.cos(t))*s, r*math.sin(t))) for t in np.linspace(0, 2*math.pi, ring, endpoint=False)])
    for i in range(seg):
        A, B = rings[i], rings[(i+1) % seg]
        for j in range(ring): b.faces.new((A[j], A[(j+1) % ring], B[(j+1) % ring], B[j]))
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot; me.materials.append(m); coll.objects.link(o); return o

def multi_mat(o, mats):
    o.data.materials.clear()
    for m in mats: o.data.materials.append(m)

# ------------------------------------------------------------------ floor, trunk, headliner
def floor(coll, M):
    rings = []
    for x in np.linspace(-1.62, 0.93, 60):
        sm = lambda a, b, v: float(EXT['smooth'](a, b, v))
        z = ZF + 0.06*sm(-0.80, -1.00, x) + 0.30*sm(0.70, 0.93, x)
        w = 0.71 - 0.18*(sm(-0.90, -0.98, x)*(1 - sm(-1.68, -1.72, x)))   # clear the rear wheel wells
        tun = 0.10*sm(-0.75, -0.55, x)*(1 - sm(0.80, 0.92, x))
        sec = [(-w, z + 0.05), (-w + 0.02, z), (-0.15, z), (-0.11, z + tun), (0.11, z + tun), (0.15, z), (w - 0.02, z), (w, z + 0.05),
               (w, z - 0.02), (-w, z - 0.02)]
        rings.append([(x, y, zz) for y, zz in sec])
    o = loft('Interior_Floor', rings, coll, M['carpet'])
    rbox('Trunk_Floor', (0.40, 1.00, 0.02), (-1.82, 0, 0.60), coll, M['carpet'], bevel=0.008)
    return o

def parcel_shelf(S, coll, M, z=0.998, t=0.014):
    """parcel shelf shaped to the body: each edge 35 mm inside the skin (v4's flat board poked 9 mm through)."""
    rings = []
    for x in np.linspace(-1.93, -1.56, 14):
        hw = 9.0
        for zz in (z - t, z):
            h = S.side(float(x), zz, 1); hw = min(hw, (abs(h[0].y) if h else 0.62) - 0.035)
        rings.append([(x, -hw, z - t), (x, hw, z - t), (x, hw, z), (x, -hw, z)])
    return loft('Parcel_Shelf', rings, coll, M['hard'])

def headliner(S, coll, M):
    rings = []
    for x in np.linspace(-1.55, 0.18, 40):
        zt_, zb_ = float(np.interp(x, EXT['PX'], EXT['PZT'])), float(np.interp(x, EXT['PX'], EXT['PZB']))
        ry = EXT['key_points'](float(x), zt_, zb_)[14][0]*0.93; sec = []
        for y in np.linspace(-ry, ry, 17):
            h = S.ray((x, y, 2.5), (0, 0, -1))
            sec.append((x, y, (h[0].z if h else 1.40) - 0.028))
        rings.append(sec)
    o = loft('Headliner', rings, coll, M['headl'], cap=False)
    # sun visors + rear-view mirror
    for s in (1, -1):
        h = S.ray((0.06, s*0.33, 2.5), (0, 0, -1)); z = (h[0].z if h else 1.40) - 0.055
        rbox('SunVisor_' + ('L' if s > 0 else 'R'), (0.15, 0.32, 0.018), (0.07, s*0.31, z), coll, M['headl'], rot=(0, math.radians(-6), 0), bevel=0.007)
    h = S.ray((0.20, 0, 2.5), (0, 0, -1)); z = (h[0].z if h else 1.38)
    cyl('RearViewMirror_Stem', 0.008, 0.06, (0.20, 0, z - 0.04), coll, M['hard'])
    rm = rbox('RearViewMirror', (0.035, 0.25, 0.065), (0.19, 0, z - 0.085), coll, M['hard'], bevel=0.012)
    rbox('RearViewMirror_Glass', (0.002, 0.23, 0.05), (0.172, 0, z - 0.085), coll, M['mirror'], bevel=0.0)
    return o

# ------------------------------------------------------------------ seats (our own sport-seat design)
def seat_front(name, ox, oy, coll, M):
    parts = []
    # cushion: loft along x; bolstered section across y
    rings = []
    for i, t in enumerate(np.linspace(0, 1, 14)):
        x = ox - 0.24 + 0.52*t; k = math.sin(math.pi*min(max(t, 0.05), 0.95))**0.35
        lift = 0.012*math.sin(math.pi*t) + (0.018*(t - 0.75)/0.25 if t > 0.75 else 0)
        z0 = 0.37
        sec = [(-0.26, 0.0), (-0.262, 0.09), (-0.235, 0.150), (-0.175, 0.128), (-0.08, 0.118), (0.0, 0.116), (0.08, 0.118),
               (0.175, 0.128), (0.235, 0.150), (0.262, 0.09), (0.26, 0.0), (0.0, -0.005)]
        rings.append([(x, oy + y*(0.92 + 0.08*k), z0 + max(zz*k, 0.0) + lift*(zz > 0.05)) for y, zz in sec])
    cu = loft(name + '_Cushion', rings, coll, M['fabric']); parts.append(cu)
    # backrest: loft up a reclined axis
    rec = math.radians(23); up = Vector((-math.sin(rec), 0, math.cos(rec))); fw = Vector((math.cos(rec), 0, math.sin(rec)))
    base = Vector((ox - 0.25, oy, 0.41)); rings = []
    for t in np.linspace(0, 1, 16):
        w = lerp(0.54, 0.46, t) if t < 0.8 else lerp(0.46, 0.40, (t - 0.8)/0.2)
        bol = 0.12*(1 - 0.6*t); k = math.sin(math.pi*min(max(t, 0.04), 0.96))**0.25
        sec = [(-w/2, -0.06), (-w/2, 0.04), (-w/2 + 0.04, 0.04 + bol), (-w/2 + 0.11, 0.05), (0, 0.035), (w/2 - 0.11, 0.05),
               (w/2 - 0.04, 0.04 + bol), (w/2, 0.04), (w/2, -0.06), (w/2 - 0.04, -0.085), (0, -0.095), (-w/2 + 0.04, -0.085)]
        p0 = base + up*(0.64*t)
        rings.append([tuple(p0 + Vector((0, y*k + 0*(1 - k), 0)) + fw*(d*k)) for y, d in sec])
    br = loft(name + '_Backrest', rings, coll, M['fabric']); parts.append(br)
    # headrest on posts
    top = base + up*0.67
    hr = rbox(name + '_Headrest', (0.10, 0.27, 0.19), tuple(top + up*0.13 + fw*0.0), coll, M['leather'], rot=(0, -rec, 0), bevel=0.035, seg=4)
    parts.append(hr)
    for py in (-0.07, 0.07):
        parts.append(cyl(name + '_Post%d' % (py > 0), 0.006, 0.09, tuple(top + up*0.03 + Vector((0, py, 0))), coll, M['silver'], rot=(0, -rec, 0), seg=12))
    # accent piping on the bolsters (brand orange)
    for sgn in (-1, 1):
        pts = [Vector((ox - 0.20 + 0.46*t, oy + sgn*0.205, 0.37 + 0.142 + 0.01*math.sin(math.pi*t))) for t in np.linspace(0, 1, 12)]
        parts.append(curve_obj(name + '_Piping%d' % (sgn > 0), pts, coll, M['accent'], 0.003))
    # base, rails, side shield
    parts.append(rbox(name + '_Base', (0.42, 0.42, 0.07), (ox, oy, ZF + 0.065), coll, M['hard'], bevel=0.01))
    for py in (-0.17, 0.17):
        parts.append(rbox(name + '_Rail%d' % (py > 0), (0.62, 0.03, 0.02), (ox + 0.02, oy + py, ZF + 0.012), coll, M['silver'], bevel=0.004))
    sh = 1 if oy*DRV < 0 else -1
    outer = oy + math.copysign(0.262, oy)
    parts.append(rbox(name + '_SideShield', (0.30, 0.02, 0.09), (ox - 0.05, outer, 0.40), coll, M['hard'], bevel=0.008))
    return parts

def seat_rear(coll, M):
    parts = []
    rings = []
    for t in np.linspace(0, 1, 12):
        x = -1.33 + 0.49*t; k = math.sin(math.pi*min(max(t, 0.05), 0.95))**0.35
        sec = [(-0.53, 0.0), (-0.53, 0.12), (-0.47, 0.155), (-0.20, 0.140), (0.0, 0.145), (0.20, 0.140), (0.47, 0.155), (0.53, 0.12), (0.53, 0.0), (0.0, -0.005)]
        rings.append([(x, y*(0.94 + 0.06*k), 0.40 + max(zz*k, 0)) for y, zz in sec])
    parts.append(loft('RearSeat_Cushion', rings, coll, M['fabric']))
    rec = math.radians(26); up = Vector((-math.sin(rec), 0, math.cos(rec))); fw = Vector((math.cos(rec), 0, math.sin(rec)))
    base = Vector((-1.33, 0, 0.46)); rings = []
    for t in np.linspace(0, 1, 12):
        w = lerp(0.53, 0.50, t); k = math.sin(math.pi*min(max(t, 0.04), 0.96))**0.25
        sec = [(-w, -0.05), (-w, 0.05), (-w + 0.06, 0.085), (-0.18, 0.05), (0.0, 0.055), (0.18, 0.05), (w - 0.06, 0.085), (w, 0.05), (w, -0.05), (0, -0.07)]
        p0 = base + up*(0.62*t); rings.append([tuple(p0 + Vector((0, y*k, 0)) + fw*(d*k)) for y, d in sec])
    parts.append(loft('RearSeat_Backrest', rings, coll, M['fabric']))
    top = base + up*0.63
    for i, py in enumerate((-0.36, 0.0, 0.36)):
        parts.append(rbox('RearSeat_Headrest%d' % i, (0.08, 0.22, 0.14), tuple(top + up*0.10 + Vector((0, py, 0))), coll, M['leather'], rot=(0, -rec, 0), bevel=0.03, seg=4))
    parts.append(rbox('RearSeat_Armrest', (0.26, 0.24, 0.07), (-1.10, 0, 0.62), coll, M['leather'], rot=(0, math.radians(-8), 0), bevel=0.02))
    return parts

# ------------------------------------------------------------------ dashboard, cluster with fuel gauge, steering
def dashboard(coll, M):
    rings = []
    for y in np.linspace(-0.69, 0.69, 41):
        e = abs(y)/0.69; xo = 0.04*e*e                                   # ends sweep forward into the doors
        drop = 0.06*max(0.0, (e - 0.80)/0.20)                             # tuck the top corners under the A-pillars
        sec = [(0.84 - 0.06*e*e, 1.000 - drop), (0.64, 1.030 - drop), (0.50, 1.028 - drop*0.5), (0.42, 1.002), (0.395, 0.95), (0.42, 0.86), (0.47, 0.76),
               (0.53, 0.66), (0.62, 0.58), (0.80, 0.57), (0.86 - 0.05*e*e, 0.74), (0.86 - 0.06*e*e, 0.94 - drop)]
        rings.append([(x + xo, y, z) for x, z in sec])
    d = loft('Dashboard', rings, coll, M['soft'])
    # trim strip with ambient light across the dash
    pts = [(0.405 + 0.04*(abs(y)/0.7)**2, y, 0.92) for y in np.linspace(-0.66, 0.66, 30)]
    curve_obj('Dash_AmbientStrip', pts, coll, M['ambient'], 0.0035)
    rbox('Dash_TrimInlay', (0.012, 1.25, 0.045), (0.405, 0, 0.965), coll, M['silver'], bevel=0.004)
    # vents (four): frame + slats
    for vy, w in ((-0.58, 0.16), (-0.13, 0.12), (0.13, 0.12), (0.58, 0.16)):
        vx = 0.41 + 0.04*(abs(vy)/0.7)**2
        rbox('Vent_Frame_%+.2f' % vy, (0.03, w, 0.055), (vx, vy, 0.885), coll, M['hard'], bevel=0.006)
        for k in range(4):
            rbox('Vent_Slat_%+.2f_%d' % (vy, k), (0.012, w - 0.016, 0.004), (vx - 0.012, vy, 0.866 + 0.012*k), coll, M['silver'], bevel=0.0)
    # glovebox (passenger)
    gy = -DRV*0.38
    rbox('Glovebox_Lid', (0.03, 0.36, 0.14), (0.445, gy, 0.80), coll, M['hard'], rot=(0, math.radians(-25), 0), bevel=0.01)
    return d

def cluster(coll, M):
    """driver display with a speed arc and the FUEL GAUGE (pump icon + arrow pointing to the fuel-door side)."""
    cy = DRV*0.37; cx, cz = 0.48, 1.060; tilt = math.radians(-18)
    pivot = empty('Cluster', (cx, cy, cz), coll, (0, tilt, 0), size=0.05)
    def add(o):
        o.parent = pivot; return o
    hood = rbox('Cluster_Hood', (0.08, 0.35, 0.022), (0, 0, 0.078), coll, M['soft'], bevel=0.010); add(hood); hood.location = (0.02, 0, 0.076)
    sc = rbox('Cluster_Screen', (0.012, 0.32, 0.13), (0, 0, 0), coll, M['screen'], bevel=0.006); add(sc); sc.location = (0, 0, 0)
    # display plane is local Y (left/right) x local Z (up); facing -X (towards the driver)
    def at(u, v, d=-0.0075): return Vector((d, -u, v))                 # u: + to the driver's right (= -Y)
    def arc_ticks(prefix, cu, cv, R, a0, a1, n, m_tick, m_end=None):
        for i in range(n):
            a = math.radians(lerp(a0, a1, i/(n - 1)))
            p = at(cu + R*math.cos(a), cv + R*math.sin(a))
            t = rbox('%s_Tick%d' % (prefix, i), (0.002, 0.003, 0.010 if i % 2 == 0 else 0.006), tuple(p), coll,
                     (m_end if (m_end and i == 0) else m_tick), rot=(-(a - math.pi/2), 0, 0), bevel=0.0)
            add(t); t.location = p; t.rotation_euler = (a - math.pi/2, 0, 0)
    # speed arc (left half)
    arc_ticks('Speedo', -0.07, -0.01, 0.050, 210, -30, 13, M['glow'])
    nd = rbox('Speedo_Needle', (0.002, 0.003, 0.045), (0, 0, 0), coll, M['needle'], bevel=0.0); add(nd)
    nd.location = at(-0.07, -0.01 + 0.0225, -0.009); nd.rotation_euler = (math.radians(30), 0, 0)
    # ---- FUEL GAUGE (right half): E (red) .. F
    fu, fv, R = 0.085, -0.02, 0.040
    arc_ticks('FuelGauge', fu, fv, R, 150, 30, 5, M['glow'], M['red'])
    ndl = rbox('FuelGauge_Needle', (0.002, 0.0028, 0.036), (0, 0, 0), coll, M['needle'], bevel=0.0); add(ndl)
    ang = math.radians(118)                                             # about 1/4 tank
    ndl.location = at(fu + 0.018*math.cos(ang), fv + 0.018*math.sin(ang), -0.009); ndl.rotation_euler = (ang - math.pi/2, 0, 0)
    hub = cyl('FuelGauge_Hub', 0.005, 0.003, (0, 0, 0), coll, M['glow'], rot=(0, math.pi/2, 0), seg=16); add(hub); hub.location = at(fu, fv, -0.009)
    # pump icon: body + nozzle + hose
    pb = rbox('FuelGauge_PumpIcon_Body', (0.002, 0.011, 0.016), (0, 0, 0), coll, M['glow'], bevel=0.0); add(pb); pb.location = at(fu - 0.004, fv + 0.012)
    pn = rbox('FuelGauge_PumpIcon_Nozzle', (0.002, 0.006, 0.002), (0, 0, 0), coll, M['glow'], bevel=0.0); add(pn); pn.location = at(fu + 0.005, fv + 0.018)
    ph = rbox('FuelGauge_PumpIcon_Hose', (0.002, 0.002, 0.012), (0, 0, 0), coll, M['glow'], bevel=0.0); add(ph); ph.location = at(fu + 0.007, fv + 0.012)
    # the little arrow: a triangle pointing to the driver's right (= car's right, -Y) — the fuel door side
    b = bmesh.new(); s = 0.006
    vs = [b.verts.new(at(fu + 0.020 + s, fv + 0.012)), b.verts.new(at(fu + 0.020 - s*0.6, fv + 0.012 + s*0.8)), b.verts.new(at(fu + 0.020 - s*0.6, fv + 0.012 - s*0.8))]
    b.faces.new(vs); me = bpy.data.meshes.new('FuelGauge_Arrow'); b.to_mesh(me); b.free()
    ar = bpy.data.objects.new('FuelGauge_Arrow', me); me.materials.append(M['glow']); coll.objects.link(ar); add(ar)
    ar['points_to'] = 'right (car -Y): fuel door side'
    # E / F markers as small bars (letters are added as texture/overlay in the video)
    for nm, a, m in (('FuelGauge_E', 150, M['red']), ('FuelGauge_F', 30, M['glow'])):
        p = at(fu + (R + 0.010)*math.cos(math.radians(a)), fv + (R + 0.010)*math.sin(math.radians(a)))
        o = rbox(nm, (0.002, 0.006, 0.006), (0, 0, 0), coll, m, bevel=0.0); add(o); o.location = p
    # centre screen (infotainment)
    cs = rbox('Centre_Screen', (0.015, 0.30, 0.16), (0.465, 0.0, 1.10), coll, M['screen'], rot=(0, math.radians(-14), 0), bevel=0.008)
    rbox('Centre_Screen_Bezel', (0.012, 0.315, 0.175), (0.472, 0.0, 1.10), coll, M['hard'], rot=(0, math.radians(-14), 0), bevel=0.01)
    return pivot

def steering(coll, M):
    cy = DRV*0.37; c = Vector((0.31, cy, 0.905)); tilt = math.radians(24)
    axis = Vector((math.cos(tilt), 0, math.sin(tilt)))                  # column axis, pointing into the dash
    hinge = empty('Hinge_SteeringWheel', tuple(c), coll, (0, -tilt, 0), size=0.08)   # local X = column axis: turn about local X
    rim = torus('SteeringWheel_Rim', 0.183, 0.0175, (0, 0, 0), coll, M['leather'], rot=(0, math.pi/2, 0)); rim.parent = hinge
    hub = rbox('SteeringWheel_Hub', (0.06, 0.15, 0.12), (0, 0, 0), coll, M['hard'], bevel=0.03, seg=4); hub.parent = hinge; hub.location = (0.015, 0, -0.005)
    for nm, a in (('Left', 0), ('Right', 180), ('Bottom', 270)):
        r = math.radians(a); p = Vector((0.01, 0.10*math.cos(r), 0.10*math.sin(r)))
        sp = rbox('SteeringWheel_Spoke' + nm, (0.02, 0.10 if a != 270 else 0.035, 0.035 if a != 270 else 0.10), tuple(p), coll, M['silver'] if a == 270 else M['hard'], bevel=0.008)
        sp.parent = hinge; sp.location = p
    rbox('SteeringWheel_Accent', (0.004, 0.012, 0.03), (0, 0, 0), coll, M['accent'], bevel=0.0).parent = hinge
    bpy.data.objects['SteeringWheel_Accent'].location = (-0.012, 0, 0.183)
    col = cyl('SteeringColumn', 0.033, 0.20, (0, 0, 0), coll, M['hard'], rot=(0, math.pi/2, 0)); col.parent = hinge; col.location = (0.11, 0, 0)
    for k, (dz, nm) in enumerate(((0.025, 'Wiper'), (-0.02, 'Indicator'))):
        st = cyl('Stalk_' + nm, 0.005, 0.11, (0, 0, 0), coll, M['hard'], rot=(math.pi/2, 0, 0), seg=10); st.parent = hinge
        st.location = (0.07, (0.06 if k == 0 else -0.06), dz)
    return hinge

def pedals(coll, M):
    cy = DRV*0.37
    for nm, py, w, h in (('Brake', cy + 0.06, 0.08, 0.065), ('Accelerator', cy - 0.10, 0.045, 0.13)):
        rbox('Pedal_' + nm, (0.012, w, h), (0.76, py, 0.40), coll, M['silver'], rot=(0, math.radians(-30), 0), bevel=0.004)
        rbox('Pedal_%s_Arm' % nm, (0.012, 0.012, 0.16), (0.80, py, 0.49), coll, M['hard'], rot=(0, math.radians(-15), 0), bevel=0.0)
    rbox('FootRest', (0.012, 0.07, 0.14), (0.79, cy + 0.20, 0.40), coll, M['hard'], rot=(0, math.radians(-35), 0), bevel=0.004)

# ------------------------------------------------------------------ centre console with armrest
def console(coll, M):
    rings = []
    for t in np.linspace(0, 1, 30):
        x = lerp(0.47, -0.55, t)
        ztop = np.interp(x, [-0.55, -0.20, -0.12, 0.10, 0.38, 0.47], [0.62, 0.62, 0.52, 0.50, 0.56, 0.62])
        w = np.interp(x, [-0.55, -0.15, 0.2, 0.47], [0.115, 0.115, 0.10, 0.12])
        sec = superellipse(w, (ztop - ZF)/2, 3.5, 24, 0, (ztop + ZF)/2)
        rings.append([(x, y, z) for y, z in sec])
    c = loft('Console', rings, coll, M['hard'])
    lid_h = empty('Hinge_Armrest', (-0.555, 0, 0.64), coll, (0, 0, math.pi/2), size=0.05)     # opens about local X (= Y axis)
    lid = rbox('Armrest_Lid', (0.33, 0.21, 0.05), (-0.39, 0, 0.66), coll, M['leather'], bevel=0.02, seg=4); reparent_keep(lid, lid_h)
    curve_obj('Armrest_Piping', [(-0.55 + 0.32*t, 0.106, 0.665) for t in np.linspace(0, 1, 6)], coll, M['accent'], 0.0025)
    rbox('Console_ChargeTray', (0.16, 0.12, 0.006), (0.31, 0, 0.555), coll, M['screen'], rot=(0, math.radians(-20), 0), bevel=0.003)
    rbox('GearSelector', (0.07, 0.045, 0.03), (0.12, 0, 0.515), coll, M['silver'], bevel=0.012, seg=4)
    rbox('GearSelector_Base', (0.12, 0.09, 0.008), (0.12, 0, 0.502), coll, M['hard'], bevel=0.004)
    for k, px in enumerate((-0.02, -0.10)):
        cyl('CupHolder%d' % k, 0.038, 0.012, (px, 0, 0.507), coll, M['screen'], seg=32)
    for k in range(5):
        rbox('Climate_Button%d' % k, (0.006, 0.032, 0.014), (0.425, -0.08 + 0.04*k, 0.70), coll, M['silver'], rot=(0, math.radians(-20), 0), bevel=0.003)
    return c

# ------------------------------------------------------------------ door cards (ride on the door hinges)
def door_card(name, x0, x1, s, belt_z, coll, M, driver=False, front=True):
    yin = 0.745 if front else 0.735; rings = []
    for t in np.linspace(0, 1, 26):
        x = lerp(x0, x1, t); k = math.sin(math.pi*min(max(t, 0.02), 0.98))**0.2
        bz = belt_z - (0.03 if front else 0.05)
        arm_on = 0.15 < t < (0.85 if front else 0.8)
        aw = 0.07*arm_on
        sec = [(0.0, 0.34), (0.03*k, 0.345), (0.035*k, 0.46), (0.005, 0.485), (0.0, 0.58), (aw, 0.60), (aw + 0.005, 0.645),
               (0.02, 0.665), (0.012, 0.80), (0.006, bz - 0.02), (0.0, bz), (-0.035, bz), (-0.035, 0.34)]
        rings.append([(x, s*(yin - w*k), z) for w, z in sec])
    o = loft(name, rings, coll, M['soft'])
    xs = (x1 - 0.20) if front else (x1 - 0.16)
    hz = 0.86 if front else 0.84
    rbox(name + '_HandleRecess', (0.09, 0.012, 0.035), (xs, s*(yin - 0.009), hz), coll, M['hard'], bevel=0.006)
    rbox(name + '_Handle', (0.07, 0.008, 0.012), (xs, s*(yin - 0.017), hz), coll, M['silver'], bevel=0.004)
    rbox(name + '_PullHandle', (0.12, 0.022, 0.03), (lerp(x0, x1, 0.55), s*(yin - 0.075), 0.69), coll, M['hard'], bevel=0.01)
    sp = cyl(name + '_Speaker', 0.075 if front else 0.06, 0.008, (lerp(x0, x1, 0.72), s*(yin - 0.035), 0.43), coll, M['mesh'], rot=(math.pi/2, 0, 0))
    rbox(name + '_TrimInlay', ((x1 - x0)*0.6, 0.004, 0.02), (lerp(x0, x1, 0.5), s*(yin - 0.013), 0.80), coll, M['silver'], bevel=0.0)
    if driver:
        for k in range(4):
            rbox(name + '_WindowSwitch%d' % k, (0.02, 0.018, 0.008), (lerp(x0, x1, 0.62) + 0.026*(k % 2), s*(yin - 0.045 - 0.022*(k // 2)), 0.652), coll, M['hard'], bevel=0.003)
    if front:
        rbox(name + '_SpeakerTweeter', (0.03, 0.01, 0.05), (x1 - 0.06, s*(yin - 0.005), belt_z - 0.06), coll, M['mesh'], bevel=0.005)
    return [o] + [ob for ob in coll.objects if ob.name.startswith(name + '_')]

def door_cards(coll, M):
    out = []
    for s, sx in ((1, 'L'), (-1, 'R')):
        xfr = float(xz(F['front_door_cut'], 0.6)); xmid = float(xz(F['front_rear_cut'], 0.6)); xrr = float(xz(F['rear_door_cut'], 0.6))
        bf = float(EXT['fx'](F['dlo_belt'], (xmid + xfr)/2)); br = float(EXT['fx'](F['dlo_belt'], (xrr + xmid)/2))
        fc = door_card('DoorCard_F' + sx, xmid + 0.035, xfr - 0.06, s, bf, coll, M, driver=(s == DRV), front=True)
        rc = door_card('DoorCard_R' + sx, max(xrr + 0.06, -0.95), xmid - 0.035, s, br, coll, M, front=False)
        for objs, door in ((fc, 'Door_F' + sx), (rc, 'Door_R' + sx)):
            h = bpy.data.objects.get('Hinge_' + door)
            for o in objs:
                if h: reparent_keep(o, h)
        out += fc + rc
    return out

# ------------------------------------------------------------------ containment: nothing inside may cross the skin
def containment_check(names=None, margin=0.004, apply=False):
    src = bpy.data.objects['HB_NormalSource'].data
    bm = bmesh.new(); bm.from_mesh(src); bvh = BVHTree.FromBMesh(bm); bm.free()
    coll = bpy.data.collections['Interior']; bad = {}; worst = (0.0, '')
    objs = [o for o in coll.all_objects if o.type == 'MESH'] if names is None else [bpy.data.objects[n] for n in names]
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        me = o.evaluated_get(dg).to_mesh(); mw = o.matrix_world; n = 0
        for v in me.vertices:
            p = mw @ v.co
            loc, nor, idx, dist = bvh.find_nearest(p)
            out = loc is not None and (p - loc).dot(nor) > -margin
            for xc, R in ARCH:
                if abs(p.y) > 0.55 and math.hypot(p.x - xc, p.z - ARCH_ZC) < R + 0.01: out = True
            if out:
                n += 1; pen = (p - loc).dot(nor) + margin if loc else 0
                if pen > worst[0]: worst = (pen, o.name)
        o.evaluated_get(dg).to_mesh_clear()
        if n: bad[o.name] = n
    return sum(bad.values()), len(bad), round(worst[0], 4), worst[1], bad

def build():
    sc = bpy.context.scene; col = bpy.data.collections['Hatchback Car']; M = M_int()
    root = sub(col, 'Interior'); clear(root)
    C = {k: sub(root, 'Interior_' + k) for k in ('Seats', 'Cockpit', 'Console', 'DoorCards', 'Trim')}
    S = EXT['Surface'](bpy.data.objects['HB_NormalSource'].data)
    floor(C['Trim'], M); headliner(S, C['Trim'], M); parcel_shelf(S, C['Trim'], M)
    seat_front('Seat_Driver', -0.30, DRV*0.37, C['Seats'], M); seat_front('Seat_Passenger', -0.30, -DRV*0.37, C['Seats'], M)
    seat_rear(C['Seats'], M)
    dashboard(C['Cockpit'], M); cluster(C['Cockpit'], M); steering(C['Cockpit'], M); pedals(C['Cockpit'], M)
    console(C['Console'], M); door_cards(C['DoorCards'], M)
    print('interior:', {k: len(v.objects) for k, v in C.items()})
    print('containment (verts, objects, worst, where):', containment_check()[:4])

if __name__ == "__main__":
    build()
