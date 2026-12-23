"""Train on plain cylindrical wheels (no lip, no cone) meets a bend: rigid-body simulation (MuJoCo), baked to JSON for Remotion.
SI units. Sim axes: x forward, y left, z up, rail top = 0. The track is straight for x<0 and bends LEFT (radius R) for x>0.
usage: python3 physics/derail.py out.json [--kmh 82] [--R 250] [--cars 5] [--sec 6.6]"""
import json, math, sys
import numpy as np, mujoco

arg = lambda k, d: type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
KMH, R, CARS, SEC = arg("--kmh", 82.0), arg("--R", 250.0), arg("--cars", 5), arg("--sec", 6.6)
X0 = arg("--x0", -4.0)          # where the first axle starts (m before the bend)
ROLL = arg("--roll", 0.12)      # rolling-resistance arm of a wheel ploughing through stones/earth (m)
V = KMH / 3.6
L, W, H = 20.0, 2.8, 2.75       # car body (floor to roof), m
GAP = 0.7                        # between cars
FLOOR = 0.95                     # underside of the body above the rail
RW, HW = 0.43, 0.0675            # wheel radius, half width
YW = 0.7525                      # wheel / rail centre from the track centre
BW, BC = 1.25, 7.0               # half bogie wheelbase, half bogie-centre distance

def track(s):                    # centre line: x, y, heading
    if s <= 0: return s, 0.0, 0.0
    a = s / R
    return R * math.sin(a), R * (1 - math.cos(a)), a

def dist(x, y):                  # signed distance from the centre line, + = outside of the bend (right)
    x, y = np.asarray(x, float), np.asarray(y, float)
    return np.where(x <= 0, -y, np.hypot(x, y - R) - R)

def ground(x, y):                # terrain height (rail top = 0)
    d = np.abs(dist(x, y))
    h = np.interp(d, [0, 1.75, 2.75, 3.4, 7.5, 9.0, 400], [-0.20, -0.20, -0.72, -0.78, -1.75, -1.85, -1.95])
    return h

RAILS = []
def build():
    x0, x1, y0, y1, st = -130.0, 170.0, -45.0, 75.0, 0.25
    nc, nr = int((x1 - x0) / st) + 1, int((y1 - y0) / st) + 1
    xs, ys = np.linspace(x0, x1, nc), np.linspace(y0, y1, nr)
    hz = ground(*np.meshgrid(xs, ys)); lo, hi = hz.min(), hz.max()
    g = []
    s = -120.0
    while s < 130:
        for side in (-1, 1):
            a = track(s + 0.5); off = side * YW
            px, py = a[0] - math.sin(a[2]) * off, a[1] + math.cos(a[2]) * off
            RAILS.append((round(s + 0.5, 2), side)); g.append(f'<geom class="rail" name="r{len(RAILS)-1}" pos="{px:.4f} {py:.4f} -0.086" euler="0 0 {a[2]:.6f}"/>')
        s += 1.0
    s = -30.0
    while s < 110:               # sleepers: their tops stand a little above the stones, so loose wheels hammer over them
        a = track(s)
        g.append(f'<geom class="sleeper" pos="{a[0]:.4f} {a[1]:.4f} -0.245" euler="0 0 {a[2]:.6f}"/>')
        s += 0.65
    cars = ""
    for c in range(CARS):
        cx = X0 + BW - 0 - (L / 2 - (L / 2 - BC)) - c * (L + GAP)   # first axle at X0
        cz = FLOOR + H / 2
        b = f'<body name="car{c}" pos="{cx:.4f} 0 {cz:.4f}"><freejoint/>'
        b += f'<inertial pos="0 0 -0.55" mass="30000" diaginertia="42000 1050000 1050000"/>'
        b += f'<geom class="shell" size="{L/2-0.15} {W/2-0.06} {H/2-0.05}"/>'
        for k, bx in enumerate((BC, -BC)):
            b += f'<body name="c{c}b{k}" pos="{bx} 0 {0.55-cz:.4f}">'
            b += ('<joint type="slide" axis="0 0 1" stiffness="1.1e6" damping="6e4" springref="-0.134" range="-0.12 0.12" limited="true" solreflimit="0.02 1"/>'
                  '<joint type="hinge" axis="0 0 1" range="-0.21 0.21" limited="true" damping="4e4" stiffness="2e4"/>'
                  '<joint type="hinge" axis="1 0 0" range="-0.05 0.05" limited="true" damping="4e4" stiffness="1.8e6"/>'
                  '<joint type="hinge" axis="0 1 0" range="-0.09 0.09" limited="true" damping="3e4" stiffness="2e5"/>')
            b += '<geom type="box" size="1.6 1.05 0.13" mass="2600" contype="0" conaffinity="0"/>'
            for w, wx in enumerate((BW, -BW)):
                b += f'<body name="c{c}b{k}w{w}" pos="{wx} 0 {RW-0.55:.4f}"><joint name="ax{c}{k}{w}" type="hinge" axis="0 1 0" damping="2"/>'
                b += '<geom type="cylinder" size="0.08 0.95" euler="1.5707963 0 0" mass="420" contype="0" conaffinity="0"/>'
                for side in (-1, 1):
                    b += f'<geom class="wheel" name="w{c}{k}{w}{"LR"[side<0]}" pos="0 {side*YW} 0" euler="1.5707963 0 0"/>'
                b += '</body>'
            b += '</body>'
        cars += b + '</body>'
    eq = "".join(f'<connect body1="car{c}" body2="car{c+1}" anchor="{-(L+GAP)/2} 0 -1.2" solref="0.04 1"/>' for c in range(CARS - 1))
    xml = f'''<mujoco><compiler angle="radian"/><option timestep="0.0005" integrator="implicitfast" cone="elliptic" impratio="3" iterations="60"/>
    <size memory="400M"/>
    <default>
      <default class="rail"><geom type="box" size="0.505 0.036 0.086" friction="0.35 0.001 0.0001" contype="1" conaffinity="2" solref="0.004 1"/></default>
      <default class="sleeper"><geom type="box" size="0.13 1.3 0.075" friction="0.6 0.01 0.06" condim="6" contype="1" conaffinity="2" solref="0.012 0.8"/></default>
      <default class="wheel"><geom type="cylinder" size="{RW} {HW}" mass="380" friction="0.35 0.001 0.0001" condim="3" contype="2" conaffinity="1" solref="0.004 1"/></default>
      <default class="shell"><geom type="box" mass="1" friction="0.45 0.02 0.02" contype="4" conaffinity="5" solref="0.03 1"/></default>
    </default>
    <asset><hfield name="h" nrow="{nr}" ncol="{nc}" size="{(x1-x0)/2} {(y1-y0)/2} {hi-lo} 3"/></asset>
    <worldbody>
      <geom name="ground" type="hfield" hfield="h" pos="{(x0+x1)/2} {(y0+y1)/2} {lo}" friction="0.6 0.05 {ROLL}" condim="6" contype="5" conaffinity="6" solref="0.03 0.9" solimp="0.8 0.95 0.08"/>
      {"".join(g)}{cars}
    </worldbody><equality>{eq}</equality></mujoco>'''
    m = mujoco.MjModel.from_xml_string(xml)
    m.hfield_data[:] = ((hz - lo) / (hi - lo)).ravel()
    return m

m = build(); d = mujoco.MjData(m)
for c in range(CARS):
    j = m.body(f"car{c}").jntadr[0]; d.qvel[m.jnt_dofadr[j]] = V
for c in range(CARS):
    for k in range(2):
        for w in range(2): d.joint(f"ax{c}{k}{w}").qvel[0] = V / RW
names = [f"car{c}" for c in range(CARS)] + [f"c{c}b{k}" for c in range(CARS) for k in range(2)] + [f"c{c}b{k}w{w}" for c in range(CARS) for k in range(2) for w in range(2)]
ids = [m.body(n).id for n in names]
FPS = 120; per = round(1 / FPS / m.opt.timestep); frames = []; hits = []
wheel_g = {m.geom(f"w{c}{k}{w}{s}").id: (c, k, w, s) for c in range(CARS) for k in range(2) for w in range(2) for s in "LR"}
rail_id = [m.geom(f"r{i}").id for i in range(len(RAILS))]; rail_g = {g: i for i, g in enumerate(rail_id)}; tipped = {}; F6 = np.zeros(6); HOLD = arg('--hold', 90000.0)
gnd = m.geom("ground").id
for f in range(int(SEC * FPS)):
    frames.append([[round(float(v), 4) for v in (*d.xpos[i], *d.xquat[i])] for i in ids])
    seen = set()
    for q in range(d.ncon):
        a, b = d.contact[q].geom1, d.contact[q].geom2
        wg = a if a in wheel_g else b if b in wheel_g else None
        if wg is None or wg in seen: continue
        o = b if wg == a else a
        if o == gnd or m.geom_size[o][1] > 1.0:
            seen.add(wg); hits.append([f, *[round(float(v), 3) for v in d.contact[q].pos]])
    for _ in range(per):
        mujoco.mj_step(m, d)
        # a rail is held down by clips: pushed sideways too hard (wheel against its inner face) it rolls over, as in real derailments
        push = {}
        for q in range(d.ncon):
            c = d.contact[q]; o = c.geom1 if c.geom1 in rail_g else c.geom2 if c.geom2 in rail_g else None
            if o is None or o in tipped: continue
            mujoco.mj_contactForce(m, d, q, F6); n = c.frame[:3]
            if math.hypot(n[0], n[1]) > 0.5 and c.pos[2] < -0.012: push[o] = push.get(o, 0) + abs(F6[0]) * math.hypot(n[0], n[1])
        for o, p in push.items():
            if p > HOLD:
                i = rail_g[o]
                for k in range(max(0, i - 6), min(len(RAILS), i + 7), 2):      # 3 m either side goes with it
                    gid = rail_id[k]
                    if gid not in tipped: tipped[gid] = f / FPS; m.geom_contype[gid] = 0; m.geom_conaffinity[gid] = 0
    if f % 60 == 0:
        c0 = d.xpos[ids[0]]; M = d.xmat[ids[0]].reshape(3, 3)
        spd = np.linalg.norm(d.cvel[ids[0]][3:])
        print(f"t={f/FPS:4.2f} x={c0[0]:7.2f} y={c0[1]:6.2f} z={c0[2]:5.2f} off={float(dist(c0[0],c0[1])):6.2f} yaw={math.degrees(math.atan2(M[1,0],M[0,0])):6.1f} roll={math.degrees(math.atan2(M[2,1],M[2,2])):6.1f} pitch={math.degrees(-math.asin(M[2,0])):5.1f} v={spd:5.1f}",
              " | ".join(f"car{c} off={float(dist(*d.xpos[ids[c]][:2])):5.2f} roll={math.degrees(math.atan2(d.xmat[ids[c]][7],d.xmat[ids[c]][8])):5.1f}" for c in range(1, CARS)), flush=True)
json.dump({"fps": FPS, "names": names, "R": R, "kmh": KMH, "frames": frames, "hits": hits, "tipped": [[*RAILS[rail_g[g]], round(t, 3)] for g, t in tipped.items()]}, open(sys.argv[1], "w"), separators=(",", ":"))
print("rails tipped", len(tipped), "first", min(tipped.values(), default=None)); print("warnings", [int(w.number) for w in d.warning])
