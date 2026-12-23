// A seatbelt lying on a real body. A tight belt between two points is the shortest way round whatever is in between, so
// for each edge of the belt we slice the body with the belt's own plane and take the outside of that slice (a hull).
import React, { useMemo } from "react";
import * as THREE from "three";
import { webbingMaps } from "./reel";
const N = 72;
/** path from A to B, tight over `body`, on the side where `guide` lies; off = across the belt; slack = loose loop (metres) */
export const tight = (A: THREE.Vector3, B: THREE.Vector3, guide: THREE.Vector3, body: THREE.Vector3[], off = 0, slack = 0, lift = 0.004): THREE.Vector3[] => {
  const u = B.clone().sub(A), L = u.length(); u.divideScalar(L);
  const n = u.clone().cross(guide.clone().sub(A)).normalize(), v = n.clone().cross(u).normalize(); // v points to the guide side
  const pts: [number, number][] = [[0, 0], [L, 0]], q = new THREE.Vector3();
  for (const p of body) { q.copy(p).sub(A); if (Math.abs(q.dot(n) - off) > 0.013) continue; const x = q.dot(u), y = q.dot(v) + lift; if (x > 0.004 && x < L - 0.004 && y > 0) pts.push([x, y]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const h: [number, number][] = []; for (const p of pts) { while (h.length > 1) { const [a, b] = [h[h.length - 2], h[h.length - 1]]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0) h.pop(); else break; } h.push(p); }
  let c = h; for (let k = 0; k < 2; k++) { const d: [number, number][] = [c[0]]; for (let i = 0; i < c.length - 1; i++) { const [a, b] = [c[i], c[i + 1]]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.012) d.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); else d.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); } d.push(c[c.length - 1]); c = d; }
  const s = [0]; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  const T = s[s.length - 1], out: THREE.Vector3[] = []; let j = 0;
  for (let i = 0; i <= N; i++) { const g = (i / N) * T; while (j < s.length - 2 && s[j + 1] < g) j++; const f = (g - s[j]) / Math.max(1e-9, s[j + 1] - s[j]), x = c[j][0] + (c[j + 1][0] - c[j][0]) * f, y = c[j][1] + (c[j + 1][1] - c[j][1]) * f + slack * Math.sin((Math.PI * i) / N) ** 2; out.push(A.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, off)); }
  return out;
};
let shared: { map: THREE.Texture; bump: THREE.Texture } | null = null;
export const useBeltMat = (along: number) => useMemo(() => { shared ??= webbingMaps(); const m = shared.map.clone(), b = shared.bump.clone(); [m, b].forEach((t) => { t.repeat.set(1, along / 0.024); t.needsUpdate = true; }); return new THREE.MeshPhysicalMaterial({ map: m, bumpMap: b, bumpScale: 1.2, roughness: 0.75, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color("#8FA0B5"), side: THREE.DoubleSide }); }, []); // eslint-disable-line
/** `pay` moves the weave along the belt (metres) */
export const Strap: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; guide: THREE.Vector3; body?: THREE.Vector3[]; slack?: number; pay?: number; width?: number; /** the belt bunches up where a fist holds it: at its start / its end */ pinchA?: boolean; pinchB?: boolean }> = ({ a, b, guide, body = [], slack = 0, pay = 0, width = 0.047, pinchA, pinchB }) => {
  const mat = useBeltMat(1), w = width / 2, rows = [-w, -w / 2, 0, w / 2, w].map((o) => tight(a, b, guide, body, o, slack));
  if (pinchA || pinchB) { const T = rows[2][0].distanceTo(rows[2][N]); rows.forEach((r, k) => { if (k !== 2) r.forEach((p, i) => { const u = i / N, d = Math.min(pinchA ? u : 9, pinchB ? 1 - u : 9) * T, w1 = 0.3 + 0.7 * THREE.MathUtils.smoothstep(d, 0.012, 0.085); p.lerp(rows[2][i], 1 - w1); }); }); }
  const pos: number[] = [], uv: number[] = [], ix: number[] = []; let L = 0;
  for (let i = 0; i <= N; i++) { if (i) L += rows[2][i].distanceTo(rows[2][i - 1]); rows.forEach((r, k) => { pos.push(r[i].x, r[i].y, r[i].z); uv.push(k / 4, L - pay); }); }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const o = i * 5 + k; ix.push(o, o + 5, o + 1, o + 1, o + 5, o + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return <mesh geometry={g} material={mat} castShadow receiveShadow />;
};
