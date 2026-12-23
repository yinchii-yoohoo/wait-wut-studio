"""The dummy's wig: a shoulder-length bob with a fringe. Guide strands are chains of points that hang, swing and collide with
the head, neck, shoulders and headrest (position-based dynamics), then the renderer fills thousands of hairs between them.
usage: PYTHONPATH=/opt/np2 python3 physics/wig.py dummy.json out.json"""
import json, sys, base64, math
import numpy as np
src, out = sys.argv[1:3]; D = json.load(open(src)); N = D['names']; P = np.array(D['p']).reshape(len(D['p']), len(N), 7); dt0 = D['dt']; t0 = D['t0']
def mat(q): w, x, y, z = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
C = np.array([.004, .148, 0]); RAD = np.array([.106, .102, .082])      # cap just outside the head skin
# roots: a grid over the scalp (azimuth 0 = front), hairline higher at the face
az = np.linspace(0, 2 * math.pi, 28, endpoint=False); rows = [.12, .5, .85, 1.18, 1.45]; roots = []
for j, th in enumerate(rows):
    for a in az + (j % 2) * math.pi / 28:
        front = max(0, math.cos(a)); lim = 1.62 - .72 * front ** 1.5; th2 = th / rows[-1] * lim; roots.append((th2, a))
roots = np.array(roots); G = len(roots); K = 13; th, a = roots.T
nrm = np.stack([np.sin(th) * np.cos(a), np.cos(th), np.sin(th) * np.sin(a)], 1); R0 = C + nrm * RAD
front = np.clip((np.cos(a) - .40) / .3, 0, 1); LEN = np.where(front > .5, .045 + .085 * (1.1 - th).clip(0), .27 - .055 * th + .03 * np.cos(3 * a)) ; seg = LEN / (K - 1)
YK = 'yank' in src; steps_per = max(5, round(dt0 / .0006)); h = dt0 / steps_per; pre = int(1.2 / h)
idx = {n: N.index(n) for n in ('head', 'chest', 'neck1')}
def pose(n, i):
    f = np.clip(i, 0, len(P) - 1.001); k = int(f); u = f - k; p = P[k, idx[n]] * (1 - u) + P[k + 1, idx[n]] * u; q = p[3:] / np.linalg.norm(p[3:]); return p[:3], mat(q)
V0, STOP = 15., .62; TP = 2 * STOP / V0; pulse = lambda t: V0 * math.pi / (2 * TP) * math.sin(math.pi * t / TP) if 0 < t < TP else 0.
hp, hR = pose('head', 0); x = np.zeros((G, K, 3)); tang = np.stack([np.cos(th) * np.cos(a), -np.sin(th), np.cos(th) * np.sin(a)], 1) + nrm * .22; tang /= np.linalg.norm(tang, axis=1)[:, None]
x[:, 0] = R0; x[:, 1] = R0 + tang * seg[:, None]
for k in range(2, K):       # start already combed down over the head
    e = np.array([0, -1., 0]); n = (x[:, k - 1] - C) / RAD ** 2; n /= np.linalg.norm(n, axis=1)[:, None]; inside = np.linalg.norm((x[:, k - 1] - C) / RAD, axis=1) < 1.12; dd = np.where((inside & (n[:, 1] > -.05))[:, None], e - n * (n @ e)[:, None] + 1e-3 * tang + n * .02, e); dd /= np.linalg.norm(dd, axis=1)[:, None]; x[:, k] = x[:, k - 1] + dd * seg[:, None]
x = hp + x @ hR.T; v = np.zeros_like(x); keep = []
def push(x, c, R, rad, m=1.0):        # out of an ellipsoid
    q = (x - c) @ R / rad; r = np.linalg.norm(q, axis=-1); ins = r < 1; f = np.where(ins, 1 / np.maximum(r, 1e-6), 1)[..., None]; return c + (q * f * rad) @ R.T, ins
def planes(x):                        # headrest + seat back front face, windscreen, roof
    y, z = x[..., 1], x[..., 2]; back = np.interp(y, [.45, .65, .8, .95, .975], [.075, .02, -.05, -.142, -.6]); rest = np.where((np.abs(z - .39) < .105) & (y > .985) & (y < 1.222), -.186, -9); fr = np.where((y < .975) & (z > .11) & (z < .67), back, rest); x[..., 0] = np.maximum(x[..., 0], np.where(x[..., 0] < fr - .06, x[..., 0], fr))
    s = np.interp(x[..., 0], [-.4, .3, .5, .6, .72, .83, .92, 1.02, 1.11], [1.45, 1.40, 1.37, 1.335, 1.285, 1.235, 1.19, 1.14, 1.09]); x[..., 1] = np.minimum(x[..., 1], s); return x
BAG = D.get('bag') if 'locked' in src else None; BR = mat([math.cos(.21), 0, 0, math.sin(.21)])
def bagstop(q, nv, t):     # hair that meets the airbag stays on it
    if not BAG: return nv
    k = float(np.clip((t - BAG[0]) / (BAG[1] - BAG[0]), 0, 1))
    if k < .05: return nv
    e = (q - np.array([.575, .955, .38]) + BR[:, 0] * -.165 * k) @ BR / (np.array([.15, .27, .27]) * k * 1.04); ins = np.linalg.norm(e, axis=-1) < 1; hv = (hp - hp_old) / h if hp_old is not None else 0; nv[ins] = nv[ins] * .15 + .85 * np.broadcast_to(hv, nv.shape)[ins] * .6; return nv
hp_old = None
total = pre + (len(P) - 1) * steps_per
for i in range(total + 1):
    fi = (i - pre) / steps_per; t = t0 + max(0, fi) * dt0; hp, hR = pose('head', max(0, fi)); cp, cR = pose('chest', max(0, fi)); np_, nR = pose('neck1', max(0, fi))
    if i == pre - 1: rest = (x - hp) @ hR                 # the wig's own set: the hair slowly finds its shape again
    if i >= pre: v += ((hp + rest @ hR.T) - x) * (np.where(front > .3, 24., 13.) ** 2)[:, None, None] * h
    g = np.array([pulse(t) if fi > 0 and not YK else 0, -9.81, 0]); drag = (3.2 if YK else 1.6) if i > pre else 14; v += g * h; v *= math.exp(-drag * h); q = x + v * h
    roots_w = hp + R0 @ hR.T; dirs = tang @ hR.T; q[:, 0] = roots_w; q[:, 1] = roots_w + dirs * seg[:, None]
    for it in range(7):
        for a0 in (1, 2):                       # red-black length constraints
            A, B = q[:, a0:K - 1:2], q[:, a0 + 1:K:2]; e = B - A; L = np.linalg.norm(e, axis=-1, keepdims=True); c = e * (1 - seg[:, None, None] / np.maximum(L, 1e-9)); wA = np.where(np.arange(a0, K - 1, 2) == 1, 0., .5)[None, :, None]; q[:, a0:K - 1:2] += c * wA; q[:, a0 + 1:K:2] -= c * (1 - wA)
        q[:, 2:K - 1] += .12 * ((q[:, 1:K - 2] + q[:, 3:K]) / 2 - q[:, 2:K - 1])        # a little bending stiffness
        b = planes(q[:, 2:].copy()); b, i1 = push(b, hp + hR @ C, hR, RAD * 1.03); b, i2 = push(b, hp + hR @ np.array([.045, .06, 0]), hR, np.array([.075, .07, .066])); b, i3 = push(b, np_, nR, np.array([.052, .09, .052])); b, i4 = push(b, cp + cR @ np.array([0, .262, 0]), cR, np.array([.095, .092, .235])); q[:, 2:] = b
    hitm = np.zeros((G, K), bool); hitm[:, 2:] = i1 | i2 | i3 | i4
    nv = (q - x) / h; nv[hitm] *= .97; nv = bagstop(q, nv, t); sp = np.linalg.norm(nv, axis=-1, keepdims=True); nv *= np.minimum(1, 22 / np.maximum(sp, 1e-6)); v = nv; x = q; hp_old = hp
    if i >= pre and (i - pre) % steps_per == 0: keep.append((x - hp) @ hR)          # stored in the head's own frame
X = np.array(keep); print('frames', X.shape, 'reach', np.abs(X).max().round(3)); b = np.round(X * 10000).astype('<i2')
json.dump({'guides': G, 'nodes': K, 'frames': len(X), 'dt': dt0, 't0': t0, 'root': np.stack([th, a], 1).round(4).reshape(-1).tolist(), 'xyz': base64.b64encode(b.tobytes()).decode()}, open(out, 'w'))
