"""Prepares the cloth (icosphere laid flat as two round panels), runs airbag.c, bakes the result.
usage: PYTHONPATH=/opt/np2 python3 physics/airbag.py dummy-locked.json out.json   (needs /tmp/airbag: gcc -O3 -march=native -ffast-math -o /tmp/airbag physics/airbag.c -lm)"""
import base64, json, math, subprocess, sys
import numpy as np
D = json.load(open(sys.argv[1])); N = D['names']; P = np.array(D['p']).reshape(len(D['p']), len(N), 7); RP = .37
def mat(q): w, x, y, z = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
g = (1 + 5 ** .5) / 2; X = np.array([[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]], float); X /= np.linalg.norm(X, axis=1)[:, None]; X = list(X)
T = [(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
for _ in range(4):
    C, T2 = {}, []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in C: m = X[a] + X[b]; X.append(m / np.linalg.norm(m)); C[k] = len(X) - 1
        return C[k]
    for a, b, c in T: ab, bc, ca = mid(a, b), mid(b, c), mid(c, a); T2 += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
    T = T2
X = np.array(X); T = np.array(T, 'i4'); E = np.unique(np.sort(np.concatenate([T[:, :2], T[:, 1:], T[:, ::2]]), 1), axis=0).astype('i4')
th = np.arccos(np.clip(-X[:, 0], -1, 1)); az = np.arctan2(X[:, 2], X[:, 1]); rho = np.minimum(th, np.pi - th) / (np.pi / 2) * RP     # -x = the driver's side
flat = np.stack([rho * np.cos(az), rho * np.sin(az)], 1); side = X[:, 0] < 0; a, b = E.T
L = np.where(side[a] == side[b], np.linalg.norm(flat[a] - flat[b], axis=1), 0); cr = side[a] != side[b]; L[cr] = np.linalg.norm(X[a[cr]] - X[b[cr]], axis=1) * RP * .9
R = np.array([[math.cos(.42), -math.sin(.42), 0], [math.sin(.42), math.cos(.42), 0], [0, 0, 1]]); W = np.array([.575, .955, .38])
loc = np.stack([np.where(side, -.034 - .02 * (1 - rho / RP), -.026), flat[:, 0] * .12, flat[:, 1] * .12], 1); x0 = W + loc @ R.T
pin = ((~side) & (rho < .05)).astype('i4'); hub = W + np.stack([np.full(len(X), -.026), flat[:, 0], flat[:, 1]], 1) @ R.T; x0[pin == 1] = hub[pin == 1]
# tethers: straps inside that keep the front panel from ballooning too far
fr = np.where(side & (rho > .08) & (rho < .11))[0]; bk = np.where((~side) & (rho < .05))[0]; te = np.array([(i, bk[np.argmin(np.linalg.norm(flat[bk] - flat[i], axis=1))]) for i in fr], 'i4'); E = np.concatenate([E, te]); L = np.concatenate([L, np.full(len(te), .30)])
CAPS = [('head', (.0, .150, 0), (.02, .150, 0), .098), ('head', (.045, .06, 0), (.07, .05, 0), .058), ('head', (.108, .118, 0), (.12, .09, 0), .014), ('neck1', (0, -.05, 0), (0, .05, 0), .045), ('chest', (.0, .02, .06), (.0, .02, -.06), .108), ('chest', (.004, .15, .06), (.004, .15, -.06), .118), ('chest', (0, .255, .12), (0, .255, -.12), .078), ('belly', (0, 0, .05), (0, 0, -.05), .1)]
for s in 'LR': CAPS += [('uarm_' + s, (0, -.03, 0), (0, -.24, 0), .049), ('farm_' + s, (0, 0, 0), (0, -.10, 0), .043), ('farm_' + s, (0, -.1, 0), (0, -.235, 0), .035), ('hand_' + s, (0, -.03, 0), (.0, -.09, 0), .034), ('hand_' + s, (-.01, -.09, 0), (-.01, -.15, 0), .022), ('hand_' + s, (.015, -.09, 0), (.015, -.15, 0), .022), ('thigh_' + s, (0, -.05, 0), (0, -.36, 0), .076), ('shin_' + s, (0, 0, 0), (0, -.1, 0), .057)]
F = len(P); S = np.zeros((F, len(CAPS), 7))
for f in range(F):
    for i, (n, p, q, r) in enumerate(CAPS): o = P[f, N.index(n)]; M = mat(o[3:] / np.linalg.norm(o[3:])); S[f, i] = [*(o[:3] + M @ p), *(o[:3] + M @ q), r + .004 + (.034 if n[:4] in ('ches', 'uarm') else .024 if n[:4] == 'farm' else 0)]
t = D['t0'] + np.arange(F) * D['dt']; k = np.clip((t - .012) / .026, 0, 1) ** .7
with open('/tmp/bag.in', 'wb') as f: np.array([len(X), len(E), len(T), len(CAPS), F, 10], 'i4').tofile(f); np.array([D['dt']]).tofile(f); [np.ascontiguousarray(q).tofile(f) for q in (x0, hub, pin, E, L.astype(float), T, S, k.astype(float))]
subprocess.run(['/tmp/airbag', '/tmp/bag.in', '/tmp/bag.out'], check=True); Y = np.fromfile('/tmp/bag.out', '<f4').reshape(F, -1, 3)
for f in (25, 35, 50, 70, 120): q = (Y[f] - W) @ R; print(round(t[f], 3), 'size', np.ptp(q, 0).round(3), 'front', q[:, 0].min().round(3), 'nan', np.isnan(q).any())
json.dump({'n': len(X), 'frames': F, 'dt': D['dt'], 't0': D['t0'], 'tri': T.reshape(-1).tolist(), 'uv': np.concatenate([flat, side[:, None]], 1).round(4).reshape(-1).tolist(), 'xyz': base64.b64encode(np.round(np.nan_to_num(Y) * 10000).astype('<i2').tobytes()).decode()}, open(sys.argv[2], 'w'), separators=(',', ':'))
