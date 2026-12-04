
WING_ITEMS = ("FrontSpar", "RearSpar", "Ribs", "FuelTank_Inner", "FuelTank_Outer", "VentSurgeTank", "Servo_Aileron", "Servo_Spoiler", "FlapScrewJack", "SlatTracks")
TAIL_FIN = ("Servo_Rudder",)
TAIL_THS = ("Servo_Elevator",)
def wing_clamp(p, margin=0.015, k=0.92):
    side = 1 if p.y >= 0 else -1
    s = max(0.0, min(1.0, s_of_y(abs(p.y))))
    lx, yy, z, c = wing_sec(s, side)
    xc = (lx - p.x) / c
    xcc = min(max(xc, 0.012), 0.988)
    t = max(naca_t(xcc, wing_thick(s)) * c * k - margin, 0.004)
    zc = z + camber_z(xcc, 0.02) * c
    q = Vector((lx - xcc * c, p.y, min(max(p.z, zc - t), zc + t)))
    return q, (q - p).length
def fin_clamp(p, margin=0.01):
    # v3 fin planform (traced from the reference): LE 31.63 + 0.847 (z - 4.07), TE 35.39 + 0.238 (z - 2.06), tip 7.94
    z = min(max(p.z, 1.35), 7.94)
    le = 31.63 + 0.847 * (z - 4.07); te = 35.39 + 0.238 * (z - 2.06); c = te - le
    lx = L_NOSE - le
    xc = min(max((lx - p.x) / c, 0.012), 0.988)
    tc = 0.11 - 0.02 * min(max((z - 2.0) / 6.0, 0.0), 1.0)
    t = max(naca_t(xc, tc) * c * 0.92 - margin, 0.004)
    q = Vector((lx - xc * c, min(max(p.y, -t), t), p.z))
    return q, (q - p).length
def ths_clamp(p, margin=0.01):
    side = 1 if p.y >= 0 else -1
    Y0, YT, Z0 = 0.35, 6.225, 0.25
    s = min(max((abs(p.y) - Y0) / (YT - Y0), 0.0), 1.0)
    y = Y0 + (YT - Y0) * s
    lx = -13.45 - TAN(34) * (y - Y0); c = 3.8 - 2.45 * s; z = Z0 + TAN(6) * (y - Y0)
    xc = min(max((lx - p.x) / c, 0.012), 0.988)
    t = max(naca_t(xc, 0.11) * c * 0.92 - margin, 0.004)
    q = Vector((lx - xc * c, p.y, min(max(p.z, z - t), z + t)))
    return q, (q - p).length
def fus_clamp(p, margin=0.04):
    q = clamp_fus(p, margin)
    return q, (q - p).length
def envelope_for(name):
    if name.startswith(WING_ITEMS): return wing_clamp
    if name.startswith(TAIL_FIN): return fin_clamp
    if name.startswith(TAIL_THS): return ths_clamp
    return fus_clamp
INTERIOR = ("Structure", "Cabin", "Cockpit", "Systems")
def interior_objects():
    for cn in INTERIOR:
        for o in bpy.data.collections[cn].all_objects:
            if o.type == 'MESH' and not o.name.startswith("FlapTrack"):
                yield o
def enforce(apply=True):
    """returns (objects fixed, vertices moved, worst protrusion in metres before fixing)"""
    bpy.context.view_layer.update()
    fixed = moved = 0; worst = 0.0; worst_name = ""
    for o in list(interior_objects()):
        fn = envelope_for(o.name)
        mw = o.matrix_world; inv = mw.inverted()
        # bake modifiers so we test real geometry
        if apply and o.modifiers:
            if o.data.users > 1: o.data = o.data.copy()
            dg = bpy.context.evaluated_depsgraph_get()
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear(); old = o.data; o.data = me
        bad = []
        for v in o.data.vertices:
            p = mw @ v.co
            q, dist = fn(p)
            if dist > 1e-5: bad.append((v.index, q, dist))
        if bad:
            if apply:
                if o.data.users > 1: o.data = o.data.copy()
                for i, q, dist in bad:
                    o.data.vertices[i].co = inv @ q
                o.data.update()
            fixed += 1; moved += len(bad)
            m = max(b[2] for b in bad)
            if m > worst: worst, worst_name = m, o.name
    return fixed, moved, round(worst, 3), worst_name
