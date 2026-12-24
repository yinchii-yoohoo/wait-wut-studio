"""The crash-test dummy in the sedan's own cabin, hitting a wall: rigid-body simulation (MuJoCo), baked for Remotion.
Same axes as the car: x nose, y up, z driver's side, METRES. Cabin colliders are fitted to the car model (rays, 23 Dec).
usage: PYTHONPATH=/opt/np2 python3 physics/dummy_crash.py free|locked|yank|loose|radio out.json"""
import json, math, sys
import numpy as np, mujoco
MODE, OUT = sys.argv[1], sys.argv[2]; LOCK = MODE == 'locked'; YANK = MODE == 'yank'; LOOSE = MODE == 'loose'; RADIO = MODE == 'radio'; FIST = YANK or LOOSE; CALM = FIST or RADIO
V0, STOP = 15.0, 0.62                    # m/s, how far the nose crushes
DT, SAVE, SETTLE, SEC = (0.0002, 0.0125, 5.6, 3.7) if YANK else (0.0002, 0.0125, 1.4, 3.6) if CALM else (0.0002, 0.002, 0.7, 0.42)
TSAVE = -4.2 if YANK else 0. if CALM else -.02      # first saved moment
TUGS = (.26, .46), (1.22, .50), (2.0, .52)          # yank: the reel locks at t = 0, then it tugs again (start, how long)
d2 = math.degrees
def rot(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
fmt = lambda v: ' '.join(f'{x:.5f}' for x in v)
qz = lambda a: fmt((math.cos(a / 2), 0, 0, math.sin(a / 2)))
def quat(M): q = np.zeros(4); mujoco.mju_mat2Quat(q, np.asarray(M, float).reshape(-1)); return q
SEATZ = 0.395
REC = math.radians(21)
HIP = np.array([0.205, 0.505, SEATZ]); SPR = {}
def box(cls, a, b, thick, z0, z1, name=''):   # a slab whose top/front face runs from a to b (x,y), solid to the right of a->b
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.hypot(*d); d /= L; n = np.array([d[1], -d[0]]); c = (a + b) / 2 + n * thick / 2
    return f'<geom class="{cls}" type="box" size="{L/2:.4f} {thick/2:.4f} {(z1-z0)/2:.4f}" pos="{c[0]:.4f} {c[1]:.4f} {(z0+z1)/2:.4f}" quat="{qz(math.atan2(d[1], d[0]))}"/>'
def cabin():
    g = [box('seat', (.02, .395), (.30, .402), .1, .13, .68), box('seat', (.30, .402), (.62, .428), .1, .13, .68), '<geom class="seat" type="capsule" size="0.05" fromto="0.655 0.375 0.18 0.655 0.375 0.63"/>',
         box('seat', (-.145, .97), (.02, .66), .1, .10, .68), box('seat', (.02, .66), (.085, .44), .1, .10, .68), box('seat', (-.185, 1.21), (-.205, 1.0), .06, .28, .50),
         box('hard', (.755, .86), (.75, 1.055), .2, .5, .74), box('hard', (.755, .86), (.75, 1.055), .2, -.7, .24), box('hard', (.80, .86), (.80, 1.06), .2, .24, .5), box('hard', (.79, .76), (.755, .86), .2, -.7, .24), box('hard', (.79, .76), (.755, .86), .2, .5, .74), box('hard', (1.05, .62), (.79, .76), .2, .15, .74), box('hard', (1.075, .24), (1.06, .66), .1, .1, .76),
         box('floor', (.3, .24), (1.1, .24), .1, .1, .76), box('hard', (-.3, .60), (1.1, .60), .3, -.15, .145), box('hard', (-.32, .665), (.22, .655), .2, -.15, .15),
         '<geom class="hard" type="box" size="1 .13 .05" pos="0.3 0.60 0.688"/>', '<geom class="hard" type="box" size="1 .6 .05" pos="0.3 0.7 0.745"/>', '<geom class="hard" type="box" size="1 .03 .3" pos="0.1 1.40 0.86" euler=".5 0 0"/>', '<geom class="hard" type="box" size=".09 .3 .05" pos="-.17 1.2 .70" euler="-.12 0 0"/>']
    a, b = (0.545, 1.365), (1.09, 1.09)
    # windscreen: solid ABOVE the line b(front, low) -> a(rear, high)
    L = math.hypot(b[0] - a[0], b[1] - a[1]); u = np.array([b[0] - a[0], b[1] - a[1]]) / L; n = np.array([-u[1], u[0]]); c = (np.array(a) + b) / 2 + n * .010
    g.append(f'<geom class="hard" name="glass" type="box" size="{L/2+.04:.4f} .025 .72" pos="{c[0]:.4f} {c[1]:.4f} 0" quat="{qz(math.atan2(u[1], u[0]))}"/>')
    g.append('<geom class="hard" type="box" size=".5 .02 .7" pos="0.05 1.436 0" quat="%s"/>' % qz(-.09))
    C, up, nrm = np.array([.575, .955, .38]), np.array([.367, .930, 0]), np.array([-.930, .367, 0]); r = .163; zz = np.array([0, 0, 1.])
    P = [C + r * (math.cos(t) * zz + math.sin(t) * up) for t in np.arange(20) * 2 * math.pi / 20]
    for i in range(20): g.append(f'<geom class="rim" type="capsule" size="0.0135" fromto="{fmt(P[i])} {fmt(P[(i+1)%20])}"/>')
    h = C - nrm * .0; g.append(f'<geom class="rim" type="ellipsoid" size="0.03 0.075 0.085" pos="{fmt(h)}" quat="{qz(math.atan2(-nrm[1], -nrm[0]))}"/>')
    g.append(f'<geom class="rim" type="capsule" size="0.045" fromto="0.63 0.93 0.38 0.95 0.80 0.38"/>')
    return ''.join(g)
def ease(u): u = min(max(u, 0), 1); return u * u * (3 - 2 * u)
def pull(t):      # 0 the belt at rest, 1 locked. Before: a slow pull and back (the reel just turns), a wind-up; then the quick yank, a dead stop, tugs that go nowhere
    if LOOSE: return .5 - .5 * math.cos(2 * math.pi * (t - .3) / 1.3) if .3 < t < 2.9 else 0.
    if t < -2.5: return .80 * ease((t + 4.05) / .72) * (1 - ease((t + 3.28) / .7)) - .08 * ease((t + 2.75) / .25)
    if t < -1.97: u = (t + 2.5) / .53; return -.08 + 1.08 * u ** 2.0          # the quick yank of the test: it locks
    if t < -1.45: q = t + 1.97; return 1 + .012 * math.exp(-q * 12) * math.cos(q * 50)
    if t < -.62: return 1 - 1.10 * ease((t + 1.45) / .72)                      # and back, ready for the yank that opens the clip
    if t < 0: u = (t + .62) / .62; return -.10 + 1.10 * u ** 2.1
    r = 1 + .012 * math.exp(-t * 12) * math.cos(t * 50)
    for a, w in TUGS: r += -.30 * math.sin((t - a) / w * math.pi) ** 2 if 0 < t - a < w else 0
    return r
def belt_at(t):
    k = pull(t)
    if LOOSE: return np.array([.300, .855, .375]) + np.array([.125, .020, -.02]) * k
    a, b = np.array([.215, .905, .565]), np.array([.330, .870, .31]); return a + (b - a) * k + np.array([.025, .0, 0]) * math.sin(math.pi * min(max(k, 0), 1))
def grip(t):      # the fist's frame: the belt crosses it along x (thumb up, towards the ring on the pillar)
    c = belt_at(t); f = c - np.array([.26, .70, -.02] if LOOSE else [.29, .68, .02]); f /= np.linalg.norm(f); th = np.array([-.12, 1.13, .655]) - c; th /= np.linalg.norm(th); th = th + (np.array([.2, .3, 0]) if LOOSE else np.array([.1, .9, 0])); th -= f * (th @ f); th /= np.linalg.norm(th); y = -f; R = np.stack([th, y, np.cross(th, y)], 1); return c - R @ np.array([0, -.088, .027]), R
def dummy():
    T = {}  # world frames of every part at the start
    Rp = rot(REC * .55); Rb = rot(REC * .8); Rc = rot(REC)
    T['pelvis'] = (HIP, Rp); T['belly'] = (HIP + Rp @ [0, .13, 0] - Rb @ [0, -.02, 0], Rb); ch = T['belly'][0] + Rb @ [0, .06, 0]; T['chest'] = (ch, Rc)
    p = ch + Rc @ [-.004, .349, 0]; a = REC
    for i in range(3): a -= REC / 3.4; R = rot(a); p = p + R @ [0, .012, 0]; T[f'neck{i}'] = (p.copy(), R); p = p + R @ [0, .0125, 0]
    a -= REC / 3.4 * .4; T['head'] = (p + rot(a) @ [0, .012, 0], rot(a))
    W, up, zz = np.array([.575, .955, .38]), np.array([.367, .930, 0]), np.array([0, 0, 1.])
    for s, z in (('L', -1), ('R', 1)):
        S = ch + Rc @ [-.002, .262, z * .205]; T['shoulder_' + s] = (S, Rc)
        # the palm rests on the outside of the rim at "9 and 3"
        hd = np.array([.80, .60, -z * .02]); hd /= np.linalg.norm(hd); palm = W + z * zz * (.163 + .0135 + .0175) + up * .035; wrist = palm - hd * .068
        if FIST and s == 'L': hd = np.array([-.18, .30, .93]); hd /= np.linalg.norm(hd); wrist = grip(-9.)[0]
        if FIST and s == 'R': hd = np.array([.95, -.22, .05]); hd /= np.linalg.norm(hd); wrist = np.array([.325, .690, .505])
        D = wrist - S; dl = np.linalg.norm(D); l1, l2 = .275, .25; dl2 = min(dl, l1 + l2 - .004); e = D / dl; ca = (l1 * l1 + dl2 * dl2 - l2 * l2) / (2 * l1 * dl2); pole = np.array([.35, -1, -.5]) if FIST and s == 'L' else np.array([-.5, -.8, -.28]) if FIST else np.array([-.25, -1, z * .45]); pole -= e * (pole @ e); pole /= np.linalg.norm(pole)
        E = S + e * l1 * ca + pole * l1 * math.sqrt(1 - ca * ca)
        def frame(d, fwd): y = -d / np.linalg.norm(d); x = fwd - y * (fwd @ y); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1)
        fw = wrist - E; ax = np.cross(E - S, fw); ax /= np.linalg.norm(ax)      # elbow hinge = local z
        def hinged(d, axis): y = -d / np.linalg.norm(d); return np.stack([np.cross(y, axis), y, axis], 1)
        T['uarm_' + s] = (S, hinged(E - S, ax)); T['farm_' + s] = (E, hinged(fw, ax)); y = -hd; zax = (np.array([-1., 0, .2]) if s == 'L' else np.array([0, 1., 0])) if FIST else zz; zax = zax - y * (zax @ y); zax /= np.linalg.norm(zax); T['hand_' + s] = (wrist, np.stack([np.cross(y, zax), y, zax], 1))
        SPR['elbow_' + s] = math.acos(np.clip((E - S) @ fw / l1 / np.linalg.norm(fw), -1, 1))
        H = HIP + Rp @ [.03, -.012, z * .092]; A = np.array([.885, .338, SEATZ + z * .135]); D = A - H; dl = np.linalg.norm(D); e = D / dl; l1, l2 = .41, .42; ca = (l1 * l1 + dl * dl - l2 * l2) / (2 * l1 * dl); pole = np.array([.2, 1, z * .12]); pole -= e * (pole @ e); pole /= np.linalg.norm(pole); K = H + e * l1 * ca + pole * l1 * math.sqrt(1 - ca * ca)
        ax = np.cross(A - K, K - H); ax /= np.linalg.norm(ax); ax = ax if ax[2] > 0 else -ax
        T['thigh_' + s] = (H, hinged(K - H, ax)); T['shin_' + s] = (K, hinged(A - K, ax)); T['shoe_' + s] = (A, rot(.17)); SPR['knee_' + s] = math.acos(np.clip((K - H) @ (A - K) / l1 / l2, -1, 1))
    return T
T = dummy()
if FIST: T['hand_L'] = grip(-9.)
def body(n, parent, joint, geoms, kids=''):
    p, R = T[n]; P, Q = T[parent] if parent else (np.zeros(3), np.eye(3)); return f'<body name="{n}" pos="{fmt(Q.T @ (p - P))}" quat="{fmt(quat(Q.T @ R))}">{joint}{geoms}{kids}</body>'
ball = lambda n, k, c, r: f'<joint name="{n}" type="ball" solreflimit="0.002 1" solimplimit=".99 .9999 .005" armature="0.006" stiffness="{k}" damping="{c}" limited="true" range="0 {r}" />'
def hinge(n, k, c, lo, hi): return f'<joint name="{n}" type="hinge" axis="0 0 1" stiffness="{k}" damping="{c}" limited="true" range="{lo:.3f} {hi:.3f}"/>'
def geom(t, size, m, extra, cls='body'): return f'<geom class="{cls}" type="{t}" size="{size}" mass="{m}" {extra}/>'
def arm(s, z):
    b = SPR['elbow_' + s]; hand = body('hand_' + s, 'farm_' + s, ball('wrist_' + s, 3, .12, 1.0), geom('box', '.034 .045 .012', .45, 'pos="0 -.058 0"', 'arm') + geom('capsule', '.012', .1, f'fromto="0 -.1 {-z*.004} 0 -.15 {-z*.014}"', 'arm'))
    f = body('farm_' + s, 'uarm_' + s, hinge('elbow_' + s, 2, .5, -b, 2.45 - b), geom('capsule', '.033', 1.6, 'fromto="0 -.05 0 0 -.225 0"', 'arm') + geom('capsule', '.034', .1, 'fromto="0 0 -.02 0 0 .02"', 'arm'), hand)
    return body('uarm_' + s, 'chest', ball('shoulder_' + s, 3, .8, 2.6), geom('capsule', '.042', 2.0, 'fromto="0 -.06 0 0 -.235 0"', 'arm'), f)
def leg(s, z):
    b = SPR['knee_' + s]; foot = body('shoe_' + s, 'shin_' + s, ball('ankle_' + s, 12, .6, .7), geom('box', '.135 .03 .042', 1.2, 'pos=".055 -.055 0"'))
    sh = body('shin_' + s, 'thigh_' + s, hinge('knee_' + s, 4, 1.2, -(2.3 - b), b), geom('capsule', '.043', 3.4, 'fromto="0 -.02 0 0 -.36 0"') + geom('sphere', '.055', .4, 'pos=".012 0 0"'), foot)
    return body('thigh_' + s, 'pelvis', ball('hip_' + s, 6, 2.5, 1.5), geom('capsule', '.068', 7, 'fromto="0 -.06 0 0 -.34 0"'), sh)
DR, AN, BU = np.array([-.12, 1.13, .655]), np.array([-.16, .36, .665]), np.array([.1, .56, .155])
head = body('head', 'neck2', ball('occ', 60, 2, .22), geom('ellipsoid', '.100 .098 .077', 3.4, 'pos=".008 .148 0" name="skull"') + geom('ellipsoid', '.062 .05 .053', 1.0, 'pos=".05 .055 0"') + geom('capsule', '.014', .1, 'fromto=".108 .118 0 .125 .085 0" name="nose"'))
neck = head
for i in (2, 1, 0): neck = body(f'neck{i}', f'neck{i-1}' if i else 'chest', ball(f'n{i}', 150, 5, .2), geom('cylinder', '.04 .009', .45, 'euler="90 0 0" contype="0" conaffinity="0"'), neck)
sites = '<site name="b1" pos=".045 .335 .095"/><site name="b2" pos=".125 .2 .0"/><site name="b3" pos=".10 .06 -.09"/>'
chest = body('chest', 'belly', ball('spine2', 520, 22, .5), geom('ellipsoid', '.116 .175 .150', 15, 'pos=".008 .175 0"') + geom('capsule', '.07', 3, 'fromto="0 .265 -.09 0 .265 .09"') + geom('capsule', '.104', .5, 'fromto=".008 .045 -.035 .008 .045 .035"') + geom('capsule', '.112', .5, 'fromto=".006 .13 -.04 .006 .13 .04"') + sites, neck + arm('L', -1) + arm('R', 1))
belly = body('belly', 'pelvis', ball('spine1', 520, 22, .5), geom('ellipsoid', '.10 .085 .135', 4, 'pos=".01 -.02 0"'), chest)
pel = body('pelvis', None, '<freejoint/>', geom('ellipsoid', '.125 .104 .176', 19, 'pos="-.02 .01 0"') + geom('sphere', '.085', 3, 'pos=".02 -.02 .085"') + geom('sphere', '.085', 3, 'pos=".02 -.02 -.085"') + '<site name="l1" pos=".075 .075 .15"/><site name="l2" pos=".12 .07 0"/><site name="l3" pos=".075 .075 -.15"/>', belly + leg('L', -1) + leg('R', 1))
W, up, zz = np.array([.575, .955, .38]), np.array([.367, .930, 0]), np.array([0, 0, 1.])
grips = '<weld name="gL" body1="hand_L" body2="target" solref="0.012 1"/><connect name="gR" body1="hand_R" body2="thigh_R" anchor="0 -.07 0" solref="0.03 1"/>' if FIST else ''.join(f'<connect name="g{s}" body1="hand_{s}" anchor="0 -.068 0" solref="0.02 1"/>' for s in 'LR')
xml = f'''<mujoco><compiler angle="radian" autolimits="true"/><option timestep="{DT}" gravity="0 -9.81 0" integrator="implicitfast" cone="elliptic"/><size memory="60M"/>
<default><default class="arm"><geom contype="5" conaffinity="10" friction="0.4 .01 .001" solref="0.006 1" condim="4"/></default><default class="body"><geom contype="1" conaffinity="6" friction="0.6 .01 .001" solref="0.006 1" condim="4"/></default><default class="seat"><geom contype="2" conaffinity="1" friction="0.7 .01 .001" solref="0.03 1.1" solimp=".5 .95 .04"/></default><default class="hard"><geom contype="2" conaffinity="1" friction=".5 .01 .001" solref="0.006 1.1"/></default><default class="floor"><geom contype="2" conaffinity="1" friction="1 .01 .001"/></default><default class="rim"><geom contype="2" conaffinity="1" friction=".6 .01 .001" solref="0.006 1.2" solimp=".95 .99 .004"/></default></default>
<worldbody>{cabin()}<geom name="bag" type="ellipsoid" size=".002 .002 .002" pos="0 -1 0" quat="{qz(.42)}" contype="8" conaffinity="0" friction=".3 .01 .001" solref=".02 1.2" solimp=".3 .9 .05"/><site name="dr" pos="{fmt(DR)}"/><site name="an" pos="{fmt(AN)}"/><site name="bu" pos="{fmt(BU)}"/>{'<body name="target" mocap="true" pos="%s" quat="%s"/>' % (fmt(T['hand_L'][0]), fmt(quat(T['hand_L'][1]))) if FIST else ''}{pel}</worldbody>
<equality>{grips}</equality>
<tendon><spatial name="shoulder"><site site="dr"/><site site="b1"/><site site="b2"/><site site="b3"/><site site="bu"/></spatial><spatial name="lap"><site site="an"/><site site="l1"/><site site="l2"/><site site="l3"/><site site="bu"/></spatial></tendon>
<actuator><motor name="fs" tendon="shoulder" gear="-1"/><motor name="fl" tendon="lap" gear="-1"/></actuator>
<contact><exclude body1="pelvis" body2="belly"/><exclude body1="uarm_L" body2="chest"/><exclude body1="uarm_R" body2="chest"/></contact></mujoco>'''
xml = xml.replace('euler="90 0 0"', 'euler="1.5708 0 0"')
m = mujoco.MjModel.from_xml_string(xml); d = mujoco.MjData(m); mujoco.mj_forward(m, d)
print('mass', m.body_mass.sum().round(1), 'contacts at start', [(m.body(m.geom_bodyid[c.geom[1]]).name, m.body(m.geom_bodyid[c.geom[0]]).name, int(min(c.geom)), round(c.dist, 3)) for c in d.contact if c.dist < -.006])
NAMES = [k for k in T if not k.startswith('shoulder')]; ids = [m.body(n).id for n in NAMES]
# the pulse: a half sine that takes the car from V0 to rest over about STOP metres
TP = 2 * STOP / V0; pulse = lambda t: V0 * math.pi / (2 * TP) * math.sin(math.pi * t / TP) if 0 < t < TP else 0.
BAG0, BAG1 = .018, .05; bagk = lambda t: 0. if not LOCK else float(np.clip((t - BAG0) / (BAG1 - BAG0), 0, 1)); BR = rot(.42); W0 = np.array([.575, .955, .38]) + rot(.42)[:, 1] * .035; PADS = [(m.body('head').id, np.array([.02, .125, 0]), .098), (m.body('head').id, np.array([.05, .055, 0]), .06), (m.body('chest').id, np.array([.02, .2, 0]), .11), (m.body('chest').id, np.array([.02, .27, .08]), .08), (m.body('chest').id, np.array([.02, .27, -.08]), .08)]
def airbag(t):   # gas cushion: pushes back along its axis, leaks (so it doesn't throw the head back)
    d.qfrc_applied[:] = 0; k = bagk(t)
    if k < .05: return 0
    BG = m.geom('bag').id; m.geom_size[BG] = [0.15 * k, .27 * k, .27 * k]; m.geom_rbound[BG] = .3 * k; m.geom_pos[BG] = W0 - BR[:, 0] * .165 * k
    w = np.array([.58, .96, .38]); c = W0 - BR[:, 0] * .165 * k; rx, ry = .15 * k, .27 * k; n = BR[:, 0]; tot = 0
    for b, o, r in PADS:
        P = d.xpos[b] + d.xmat[b].reshape(3, 3) @ o; q = BR.T @ (P - c); rho = math.hypot(q[1], q[2]) / ry
        if rho >= 1: continue
        pen = q[0] + r + rx * math.sqrt(1 - rho * rho)
        if pen <= 0: continue
        v = np.zeros(6); mujoco.mj_objectVelocity(m, d, mujoco.mjtObj.mjOBJ_BODY, b, v, 0); vn = v[3:] @ n; f = max(0, (15000 if o[1] < .15 and b == m.body('head').id else 7000) * pen * (1.0 if vn > 0 else .3) + 130 * vn) * min(1, pen / .02); mujoco.mj_applyFT(m, d, -n * f, np.zeros(3), P, b, d.qfrc_applied); tot += f
    return tot
glass = m.geom('glass').id; ev = {}; rows = []; belts = []; L0 = None; every = round(SAVE / DT)
steps = round((SETTLE + SEC) / DT); yields = 0.
for i in range(steps):
    t = i * DT - SETTLE; m.opt.gravity[0] = 0 if CALM else pulse(t)
    if FIST: gp, gR = grip(t); w_ = ease((t + SETTLE) / .5); d.mocap_pos[0] = gp * w_ + T['hand_L'][0] * (1 - w_); d.mocap_quat[0] = quat(gR); d.xfrc_applied[:] = 0; k = pull(t); on = ease((t + SETTLE) / 1.)
    if LOOSE: d.xfrc_applied[m.body('head').id, 3:] = [0, 2.5 * on, -5.0 * on]      # it looks down at the belt
    if YANK:
        d.xfrc_applied[m.body('head').id, 3:] = [0, -6.5 * on * (1 - .35 * min(max(k, 0), 1)), 0]; c = d.xfrc_applied[m.body('chest').id]
        c[:3] = [on * 25 + 55 * math.sin(math.pi * min(max((t + .62) / .62, 0), 1)) + 55 * math.sin(math.pi * min(max((t + 2.5) / .53, 0), 1)), 0, -70 * min(max(k, 0), 1) * (.5 if t < -2.5 else 1 if t < -1.97 else math.exp(-(t + 1.97) * 6) if t < -.62 else 1 if t < 0 else math.exp(-t * 6)) * on]
        for a, w in TUGS:       # every tug: it eases off, throws its weight into it, and the belt stops it dead again
            r = t - a
            if .3 * w < r < w: c[:3] += np.array([70, 0, -150]) * math.sin((r / w - .3) / .7 * math.pi)
            if w <= r < w + .4: c[:3] += np.array([-90, 0, 190]) * math.exp(-(r - w) * 14)
        for a in (-1.97, 0.):
            if t > a: j = 260 * math.exp(-(t - a) * 16); c[:3] += [-j * .5, 0, j]
    if RADIO:                   # the belt is locked; it stretches its left arm for the screen, three times, and can't get there
        d.xfrc_applied[:] = 0; go = ease((t - .15) / .8); push = go * (.55 + .45 * abs(math.sin(max(0, t - .5) * 4.2))); hb = m.body('hand_L').id; tip = d.xpos[hb] + d.xmat[hb].reshape(3, 3) @ np.array([0, -.12, 0]); v = np.zeros(6); mujoco.mj_objectVelocity(m, d, mujoco.mjtObj.mjOBJ_BODY, hb, v, 0)
        if t > .1: d.eq_active[0] = 0
        e = np.array([.80, 1.02, .0 if t > .5 else -.12]) - tip; F = np.clip(np.linalg.norm(e) * 420, 0, 62) * e / np.linalg.norm(e) * go - 9 * v[3:]; P = d.xpos[hb] + d.xmat[hb].reshape(3, 3) @ np.array([0, -.06, 0]); d.xfrc_applied[hb, :3] = F + [0, 9 * go, 0]; d.xfrc_applied[hb, 3:] = np.cross(P - d.xipos[hb], F); d.xfrc_applied[m.body('farm_L').id, 1] = 14 * go; d.xfrc_applied[m.body('uarm_L').id, 1] = 12 * go
        d.xfrc_applied[m.body('chest').id, :3] = [330 * push, 0, -60 * push]; d.xfrc_applied[m.body('head').id, 3:] = [0, 5.5 * go, -2 * push]
    if not CALM and t > .028 and d.eq_active[0]: d.eq_active[:] = 0      # the hands let go
    if not FIST and t >= -DT and L0 is None: L0 = d.ten_length.copy() - (np.array([.055, 0]) if RADIO else 0.)
    if L0 is not None:
        if LOCK or RADIO:
            F = (np.array([9000, 26000]) if RADIO else 26000) * (d.ten_length - L0) + 900 * d.ten_velocity; cap = np.array([4500., 9000.]); over = F > cap; L0 += np.where(over & (d.ten_velocity > 0), d.ten_velocity * DT, 0); d.ctrl[:] = np.clip(F, 0, cap)
        else: d.ctrl[:] = np.where(d.ten_velocity > 0, 12, 0)   # the reel just spins
    airbag(t); mujoco.mj_step(m, d)
    for c in d.contact:
        a = {c.geom1, c.geom2}
        for g in a:
            if g >= m.geom('glass').id and m.geom_bodyid[g]:
                o = (a - {g}).pop(); n = (m.body(m.geom_bodyid[g]).name, 'glass' if o == glass else m.geom_contype[o] == 2 and ('other%d' % o))
                if t > 0 and n not in ev: ev[n] = (round(t, 4), c.pos.round(3).tolist())
    if t >= TSAVE - DT / 2 and i % every == 0: rows.append([[*d.xpos[b], *d.xquat[b]] for b in ids]); belts.append([*d.ten_length, *d.ctrl])
def mujoco_rot(q): M = np.zeros(9); mujoco.mju_quat2Mat(M, q); return M.reshape(3, 3)
R = np.array(rows); print('frames', R.shape, 'max |pos|', np.abs(R[..., :3]).max().round(2))
for n in ('pelvis', 'chest', 'head'): k = NAMES.index(n); print(n, 'x', R[::15, k, 0].round(2), 'y', R[::15, k, 1].round(2))
if LOCK:
    hx = R[:, NAMES.index('head')]; bend = [math.degrees(math.acos(np.clip((np.trace(mujoco_rot(a[3:]).T @ mujoco_rot(b[3:])) - 1) / 2, -1, 1))) for a, b in zip(R[:, NAMES.index('chest')], hx)]; print('neck bend deg max', round(max(bend))); print('deepest head', max((BR.T @ (h[:3] + mujoco_rot(h[3:]) @ np.array([.02, .125, 0]) - np.array([.425, .89, .38])))[0] for h in hx).round(3))
print({f'{k[0]}>{k[1]}': v for k, v in ev.items() if k[1] == 'glass' or k[0] in ('head', 'chest', 'shin_L', 'shin_R')}); print('belt N max', np.array(belts)[:, 2:].max(0))
json.dump({'t0': TSAVE, 'dt': SAVE, 'names': NAMES, **({'hold': [np.round(belt_at(TSAVE + k * SAVE), 4).tolist() for k in range(len(R))], 'pull': [round(pull(TSAVE + k * SAVE), 4) for k in range(len(R))]} if FIST else {}), 'p': [[round(x, 4) for b in r for x in b] for r in R], 'belt': np.array(belts).round(3).tolist(), 'bag': [BAG0, BAG1], 'glass': next((v for k, v in ev.items() if k == ('head', 'glass')), None)}, open(OUT, 'w'), separators=(',', ':'))
