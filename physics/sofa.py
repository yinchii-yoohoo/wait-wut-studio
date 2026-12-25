"""The sofa of the ABS clip (MuJoCo, 120 steps a frame-second kept at 60 fps). z up here; baked as [x, up, z, qx, qy, qz, qw] for three.
fall: slides off the back of a lorry doing 11 m/s, tumbles, skids and stops in the lane.
crash: a car with locked wheels slides into it (its front is a pushed block that keeps slowing down).
Run: PYTHONPATH=/opt/np2 python3 physics/sofa.py -> public/physics/abs-sofa.json"""
import json, sys
import numpy as np, mujoco
SOFA = """<body name="sofa" pos="{p}" quat="{q}"><freejoint/>
 <geom type="box" size=".88 .33 .16" pos="0 -.02 .24" mass="24" {m}/><geom type="box" size=".86 .09 .20" pos="0 -.36 .52" mass="8" euler="8 0 0" {m}/>
 <geom type="box" size=".085 .32 .14" pos=".79 -.05 .46" mass="4" {m}/><geom type="box" size=".085 .32 .14" pos="-.79 -.05 .46" mass="4" {m}/>
 {legs}</body>"""
LEGS = ''.join(f'<geom type="cylinder" size=".03 .06" pos="{x} {y} .06" mass=".5" {{m}}/>' for x in (-.76, .76) for y in (-.32, .24))
CUSH = """<body name="c{i}" pos="{p}" quat="{e}"><freejoint/><geom type="box" size=".22 .20 .055" mass=".55" friction=".7 .02 .02" solref=".02 .6" contype="2" conaffinity="1"/></body>"""
def quat(ax, a): ax = np.array(ax, float); ax /= np.linalg.norm(ax); return np.r_[np.cos(a / 2), np.sin(a / 2) * ax]
def qm(a, b): r = np.zeros(4); mujoco.mju_mulQuat(r, a, b); return r
S = lambda v: ' '.join(f'{x:.5f}' for x in v)
def three(p, q): # z-up (x, y, z) -> three (x, z, -y)
    return [round(float(v), 4) for v in (p[0], p[2], -p[1], q[1], q[3], -q[2], q[0])]
def run(xml, names, T, step=None, init=None):
    m = mujoco.MjModel.from_xml_string(xml); d = mujoco.MjData(m); init and init(m, d); out = {n: [] for n in names}; k = int(round(1 / 60 / m.opt.timestep))
    mujoco.mj_forward(m, d)
    for f in range(int(T * 60) + 1):
        for n in names: b = m.body(n).id; out[n].append(three(d.xpos[b], d.xquat[b]))
        for _ in range(k): step and step(m, d); mujoco.mj_step(m, d)
    return out
HEAD = """<mujoco><compiler angle="degree"/><option timestep=".0008333" integrator="implicitfast" cone="elliptic"/><worldbody><geom name="road" type="plane" size="200 200 1" friction=".42 .01 .01" contype="1" conaffinity="3"/>"""
M = 'friction=".45 .01 .01" solref=".012 .7"'
def fall(v=11.0, spin=1.5, seed=0): # the back (y = -) faces the front of the lorry; it leaves the bed backwards
    q = qm(quat((0, 0, 1), np.radians(-90 + 14)), quat((1, 0, 0), np.radians(0))); xml = HEAD + SOFA.format(p='0 0 1.12', q=S(q), m=M, legs=LEGS.format(m=M)) + '</worldbody></mujoco>'
    def init(m, d): d.qvel[:] = [v - 2.6, .25, .5, .2, spin, 1.1] # body-frame spin: tips backwards over the tail
    return run(xml, ['sofa'], 4.0, init=init)['sofa']
def crash(pose, v0=9.5, T=2.6):
    x, up, z, qx, qy, qz, qw = pose; p = np.array([x, -z, up]); q = np.array([qw, qx, -qz, qy]); R = np.zeros(9); mujoco.mju_quat2Mat(R, q); R = R.reshape(3, 3)
    c = ''.join(CUSH.format(i=i, p=S(p + R @ np.array([o, -.125, .625])), e=S(qm(q, qm(quat((0, 0, 1), np.radians(5 * i - 5)), quat((1, 0, 0), np.radians(-66)))))) for i, o in enumerate((-.45, .02, .48)))
    front = """<body name="car" pos="{x} 0 0" mocap="true"><geom type="box" size=".22 .86 .20" pos="-.22 0 .42" friction=".35 .01 .01"/><geom type="box" size=".55 .80 .08" pos="-.75 0 .76" euler="0 -7 0" friction=".3 .01 .01"/><geom type="box" size=".5 .72 .05" pos="-1.75 0 1.12" euler="0 -33 0" friction=".3 .01 .01"/></body>"""
    gap = 4.2; SET = 1.5; xml = HEAD + SOFA.format(p=S(p), q=S(q), m=M, legs=LEGS.format(m=M)) + c + front.format(x=p[0] - .55 - gap) + '</worldbody></mujoco>'; st = {'x': p[0] - .55 - gap, 'v': v0, 't': 0}; car = [] # the cushions settle for SET seconds before the car starts
    def step(m, d):
        dt = m.opt.timestep; st['t'] += dt
        if st['t'] < SET: return
        a = 3.6 if st['x'] < p[0] - .55 else 5.2; st['v'] = max(0, st['v'] - a * dt); st['x'] += st['v'] * dt; d.mocap_pos[0][0] = st['x']; n = int(round((st['t'] - SET) / dt))
        if 'kick' not in st and d.qvel[0] > 1.0: # the springs of the seat throw the cushions up when the sofa is hit
            st['kick'] = 1
            for i, k in enumerate(((3.4, .7, 3.0, 2, 7, 1), (4.6, -.3, 2.3, -3, 5, -2), (2.6, -.9, 2.7, 4, -6, 2))): j = m.body(f'c{i}').dofadr[0]; d.qvel[j:j + 6] = k
        if (n - 1) % 20 == 0: car.append(round(st['x'], 4))
    o = run(xml, ['sofa', 'c0', 'c1', 'c2'], T + SET, step=step); o = {k: v[int(SET * 60):] for k, v in o.items()}; o['car'] = car; o['gap'] = gap; return o
if __name__ == '__main__':
    best = None
    for sp in np.arange(-.6, 3.4, .2):
        for v in (10.5, 11.2, 12):
            f = fall(v, sp); e = f[-1]; q = np.array([e[6], e[3], e[4], e[5]]); up = 1 - 2 * (e[3] ** 2 + e[5] ** 2); mxh = max(p[1] for p in f); still = np.abs(np.array(f[-1][:3]) - np.array(f[-20][:3])).max()
            ups = [1 - 2 * (p[3] ** 2 + p[5] ** 2) for p in f]; score = (up > .98) * 10 + min(1.2, 1 - min(ups)) * 3 - abs(e[2]) - still * 20
            if best is None or score > best[0]: best = (score, sp, v, f, up, min(ups))
    s, sp, v, f, up, mn = best; print('fall', round(s, 2), sp.round(2), v, 'end', f[-1], 'upright', round(up, 3), 'most tipped', round(mn, 2)); e = list(f[-1])
    yaw = 2 * np.arctan2(e[4], e[6]); rest = [0, 0, 0, 0, float(np.sin(yaw / 2)), 0, float(np.cos(yaw / 2))]; print('yaw', np.degrees(yaw).round(1))
    c = crash(rest); print('crash sofa end', c['sofa'][-1][:3], 'car', c['car'][0], c['car'][-1], [max(p[1] for p in c[f'c{i}']) for i in range(3)])
    json.dump({'fps': 60, 'fall': f, 'rest': rest, 'yaw': float(yaw), 'crash': c}, open('public/physics/abs-sofa.json', 'w'))
