"""Does the dummy pass through the cabin? Every part's own points against the real car meshes' surfaces, frame by frame.
Counts points that ended up behind a surface they started in front of (rays along the travel direction)."""
import json, sys, struct
import numpy as np
sys.path.insert(0, '/home/claude/wait-wut-studio/physics'); sys.path.insert(0, '/tmp')
import importlib, trimesh
from cabin import cabin, load, acc
C = {k[1]: v for k, v in cabin().items()}
g, b = load('public/models/dummy.glb'); parts = {n['name']: acc(g, b, g['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION'], 3).astype(float) for n in g['nodes']}
BODY = {'head': 'head_skin', 'chest': 'chest', **{f'{p}_{s}': f'{p}_{s}' for p in ('uarm', 'farm', 'thigh', 'shin') for s in 'LR'}, 'hand_L': 'hand_L', 'hand_R': 'hand_R', 'shoe_L': 'shoe_L', 'shoe_R': 'shoe_R'}
def mat(q): w, x, y, z = q / np.linalg.norm(q); return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
from scipy.spatial import cKDTree
surf = {}
for n in ('steering-wheel', 'dashboard', 'windshield', 'roof-pillars-interior', 'door-front-interior-panel-l', 'center-console'):
    T = C[n]; m = trimesh.Trimesh(T.reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3), process=False); surf[n] = trimesh.sample.sample_surface(m, 60000, seed=1)[0]
for take in sys.argv[1:]:
    D = json.load(open(f'public/physics/dummy-{take}.json')); N = D['names']; P = np.array(D['p']).reshape(len(D['p']), len(N), 7); worst = {}
    for f in range(0, len(P), 4):
        for bd, pt in BODY.items():
            v = parts['fist_L' if take == 'yank' and bd == 'hand_L' else pt]; o = P[f, N.index(bd)]; R = mat(o[3:]); T = cKDTree(v)
            for n, s in surf.items():
                q = (s - o[:3]) @ R; q = q[(q > v.min(0)).all(1) & (q < v.max(0)).all(1)]
                if not len(q): continue
                d, i = T.query(q); c = v.mean(0); inside = np.einsum('ij,ij->i', q - v[i], v[i] - c) < 0; depth = (d * inside).max()
                if depth > worst.get((bd, n), (0,))[0]: worst[(bd, n)] = (round(float(depth), 3), round(D['t0'] + f * D['dt'], 3))
    print(take, {k: v for k, v in sorted(worst.items(), key=lambda x: -x[1][0]) if v[0] > .008})
