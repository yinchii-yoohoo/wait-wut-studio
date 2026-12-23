// A tight bend for the explain shots (metres): same rails, sleepers, stones and grass as the main line, own radius.
import React, { useMemo } from "react";
import * as THREE from "three";
import { fbm } from "../common/world";
import { ballastMat, GRASS, grassMat, mulberry, ROCKS, STONES, stoneMat, tuftGeo, YW } from "./track";

export type Trk = { R: number; s0: number; s1: number; sd: (s: number, d: number, y?: number) => THREE.Vector3; head: (s: number) => number };
/** straight for s < 0, then a bend to the left with radius R (d + = outside) */
export const mkTrack = (R: number, s0: number, s1: number): Trk => {
  const c = (s: number) => (s <= 0 ? { x: s, z: 0, a: 0 } : { x: R * Math.sin(s / R), z: -R * (1 - Math.cos(s / R)), a: s / R });
  return { R, s0, s1, head: (s) => c(s).a, sd: (s, d, y = 0) => { const q = c(s); return new THREE.Vector3(q.x + Math.sin(q.a) * d, y, q.z + Math.cos(q.a) * d); } };
};
const PROFILE: [number, number][] = [[-0.036, -0.012], [-0.024, -0.002], [0, 0], [0.024, -0.002], [0.036, -0.012], [0.036, -0.038], [0.0085, -0.052], [0.0085, -0.13], [0.03, -0.15], [0.075, -0.16], [0.075, -0.172], [-0.075, -0.172], [-0.075, -0.16], [-0.03, -0.15], [-0.0085, -0.13], [-0.0085, -0.052], [-0.036, -0.038]];
const sweep = (trk: Trk, ds: number, pts: (side: number) => [number, number][], side: number, from: number, to: number, a = trk.s0, b = trk.s1) => {
  const n = Math.max(2, Math.round((b - a) / ds) + 1), P = pts(side), pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) { const s = a + ((b - a) * i) / (n - 1); for (const [q, y] of P) { const v = trk.sd(s, side * YW + q, y); pos.push(v.x, v.y, v.z); } }
  for (let i = 0; i < n - 1; i++) for (let j = from; j < to; j++) { const j2 = (j + 1) % P.length, A = i * P.length + j, B = i * P.length + j2, C = A + P.length, D = B + P.length; idx.push(A, B, C, B, D, C); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
};
/** height of the ground in the demo field */
const gy = (d: number) => { const a = Math.abs(d); return a < 1.75 ? -0.2 : a < 2.5 ? -0.2 - ((a - 1.75) / 0.75) * 0.24 : -0.44; };
/** `cant` leans both rails inwards so their tops lie flat against a sloping wheel, as real rails do */
export const DemoTrack: React.FC<{ trk: Trk; cant?: number; blades?: number; near?: [number, number]; t: number }> = ({ trk, cant = 0, blades = 15000, near = [trk.s0 + 2, trk.s1 - 2], t }) => {
  const o = useMemo(() => {
    const r = mulberry(17), pts = (side: number) => PROFILE.map(([q, y]) => { const a = side * cant, c = Math.cos(a), s = Math.sin(a); return [q * c - y * s, q * s + y * c] as [number, number]; });
    const rails = [1, -1].map((side) => [sweep(trk, 0.2, pts, side, 0, 4), sweep(trk, 0.2, pts, side, 4, PROFILE.length)]);
    const head = new THREE.MeshStandardMaterial({ color: "#C9CDD2", metalness: 1, roughness: 0.22, side: THREE.DoubleSide }), body = new THREE.MeshStandardMaterial({ color: "#6A4A38", metalness: 0.35, roughness: 0.75, side: THREE.DoubleSide });
    // sleepers and clips
    const sh = new THREE.Shape(); sh.moveTo(-0.15, 0); sh.lineTo(0.15, 0); sh.lineTo(0.1, 0.2); sh.lineTo(-0.1, 0.2); sh.closePath();
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }); sg.translate(0, 0, -1.3);
    const n = Math.floor((trk.s1 - trk.s0) / 0.65), sl = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: "#B4AFA6", roughness: 0.92 }), n), cl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.035, 0.07), new THREE.MeshStandardMaterial({ color: "#3E3A37", roughness: 0.6, metalness: 0.5 }), n * 4);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const s = trk.s0 + 0.3 + i * 0.65; q.setFromAxisAngle(up, trk.head(s));
      sl.setMatrixAt(i, m.compose(trk.sd(s, 0, -0.372), q, one)); sl.setColorAt(i, col.setHSL(0.09, 0.06, 0.62 + r() * 0.12));
      [-1, 1].forEach((side, a) => [-1, 1].forEach((k, b) => cl.setMatrixAt(i * 4 + a * 2 + b, m.compose(trk.sd(s, side * YW + k * 0.1, -0.155), q, one))));
    }
    sl.castShadow = sl.receiveShadow = cl.receiveShadow = true;
    // stone bed
    const D = [-2.6, -2.1, -1.75, 0, 1.75, 2.1, 2.6], ns = Math.round((trk.s1 - trk.s0) / 0.4) + 1, pos: number[] = [], uv: number[] = [], ix: number[] = [];
    for (let i = 0; i < ns; i++) for (let j = 0; j < D.length; j++) { const s = trk.s0 + i * 0.4, p = trk.sd(s, D[j], gy(D[j])); pos.push(p.x, p.y, p.z); uv.push(s / 1.6, D[j] / 1.6); if (i < ns - 1 && j < D.length - 1) { const k = i * D.length + j; ix.push(k, k + 1, k + D.length, k + 1, k + D.length + 1, k + D.length); } }
    const bed = new THREE.BufferGeometry(); bed.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); bed.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); bed.setIndex(ix); bed.computeVertexNormals();
    if (bed.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; bed.setIndex(ix); bed.computeVertexNormals(); }
    const N = Math.round((near[1] - near[0]) * 5.4 * 95), st = ROCKS.map((k) => new THREE.InstancedMesh(k, stoneMat(), Math.floor(N / 3)));
    for (let i = 0; i < Math.floor(N / 3) * 3; i++) {
      const s = near[0] + r() * (near[1] - near[0]); let d = (r() - 0.5) * 5.4; const size = 0.02 + r() * 0.03;
      const ph = (((s - trk.s0 - 0.3) % 0.65) + 0.65) % 0.65, on = (ph < 0.14 || ph > 0.51) && Math.abs(d) < 1.32;
      if (Math.abs(Math.abs(d) - YW) < 0.12) d += 0.2;
      m.compose(trk.sd(s, d, gy(d) + (on ? -0.06 : size * 0.35)), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(size, size, size));
      st[i % 3].setMatrixAt(Math.floor(i / 3), m); st[i % 3].setColorAt(Math.floor(i / 3), col.set(STONES[Math.floor(r() * STONES.length)]).multiplyScalar(0.85 + r() * 0.35));
    }
    st.forEach((x) => { x.castShadow = x.receiveShadow = true; });
    // meadow
    const pg = new THREE.PlaneGeometry(500, 500, 160, 160); pg.rotateX(-Math.PI / 2); const pp = pg.attributes.position as THREE.BufferAttribute, pu = pg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); pp.setY(i, -0.45 - 2.2 * THREE.MathUtils.smoothstep(Math.hypot(x, z), 60, 240) * (0.6 + fbm(x * 0.01, z * 0.01, 3, 2) * 0.8)); pu.setXY(i, x / 2.6, z / 2.6); }
    pg.computeVertexNormals();
    const list: { x: number; z: number; k: number; r: number }[] = [], bl = new THREE.InstancedMesh(tuftGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), Math.max(1, blades));
    for (let i = 0; i < blades; i++) { const s = near[0] - 4 + r() * (near[1] - near[0] + 8), d = (r() < 0.5 ? -1 : 1) * (2.45 + Math.pow(r(), 1.6) * 11), p = trk.sd(s, d); list.push({ x: p.x, z: p.z, k: (0.1 + r() * 0.13) * (0.55 + fbm(p.x * 0.4, p.z * 0.4, 2, 8) * 1.1), r: r() * 6.28 }); bl.setColorAt(i, col.set(GRASS[Math.floor(r() * GRASS.length)]).multiplyScalar(1.25)); }
    bl.receiveShadow = true;
    [sl, cl, bl, ...st].forEach((x) => (x.frustumCulled = false));
    return { rails, head, body, sl, cl, bed, st, pg, list, bl, bedM: ballastMat(), gm: grassMat() };
  }, []); // eslint-disable-line
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  o.list.forEach((b, i) => o.bl.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, -0.47, b.z), q.setFromEuler(e.set(0, b.r, 0.07 * Math.sin(t * 2.3 + b.x * 0.35 + b.z * 0.2))), new THREE.Vector3(b.k * 1.15, b.k * 1.35, b.k * 1.15))));
  o.bl.instanceMatrix.needsUpdate = true;
  return (<group>
    {o.rails.map((g, i) => <group key={i}><mesh geometry={g[0]} material={o.head} receiveShadow /><mesh geometry={g[1]} material={o.body} castShadow receiveShadow /></group>)}
    <primitive object={o.sl} /><primitive object={o.cl} /><mesh geometry={o.bed} material={o.bedM} receiveShadow />{o.st.map((x, i) => <primitive key={i} object={x} />)}
    <mesh geometry={o.pg} material={o.gm} receiveShadow /><primitive object={o.bl} />
  </group>);
};
/** the path one wheel has rolled, painted on top of its rail from s = a to b */
export const Trail: React.FC<{ trk: Trk; side: 1 | -1; a: number; b: number; color: string; cant?: number }> = ({ trk, side, a, b, color, cant = 0 }) => {
  if (b - a < 0.03) return null;
  const w = 0.03, pts = (sd: number) => [-w, -w / 2, 0, w / 2, w].map((q) => [q * Math.cos(cant) , 0.004 - Math.abs(q) * 0.08 + sd * q * Math.sin(cant)] as [number, number]);
  return <mesh geometry={sweep(trk, 0.1, pts, side, 0, 4, a, b)}><meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} /></mesh>;
};
/** grinding sparks from a point that moves: `src(t)` = where the wheel scrapes, `dir(t)` = which way it travels */
export const Sparks: React.FC<{ t: number; from: number; to: number; rate?: number; src: (t: number) => THREE.Vector3; dir: (t: number) => THREE.Vector3; seed?: number; floor?: number; width?: number; carry?: number }> = ({ t, from, to, rate = 420, src, dir, seed = 3, floor = -0.2, width = 0.008, carry = 0 }) => {
  const N = Math.floor((to - from) * rate), life = 0.42, pos: number[] = [], col: number[] = [];
  const i0 = Math.max(0, Math.floor((t - life - from) * rate)), i1 = Math.min(N, Math.floor((t - from) * rate));
  for (let i = i0; i < i1; i++) {
    const r = mulberry(seed * 1000 + i), t0 = from + i / rate, age = t - t0, L = life * (0.35 + 0.65 * r()); if (age > L || age < 0) continue;
    const p = src(t0), d = dir(t0), sp = 2 + r() * 4.5, v = d.clone().multiplyScalar(-sp * (0.5 + r() * 0.6)).add(new THREE.Vector3((r() - 0.5) * 2.6, 0.5 + r() * 2.6, (r() - 0.5) * 2.6)); v.x += carry; if (d.length() < 0.5) continue;
    const at = (a: number) => { const q = p.clone().addScaledVector(v, a); q.y -= 4.9 * a * a; if (q.y < floor) q.y = floor; return q; };
    const A = at(age), B = at(Math.max(0, age - 0.03)), k = 1 - age / L, u = new THREE.Vector3(0, 1, 0).cross(v).normalize().multiplyScalar(width), w = new THREE.Vector3(0, width, 0);
    for (const off of [u, w]) { const a = A.clone().add(off), b = A.clone().sub(off), c = B.clone().add(off), e = B.clone().sub(off); for (const q of [a, b, c, b, e, c]) { pos.push(q.x, q.y, q.z); col.push(2.2 * k + 0.3, 1.25 * k * k + 0.05, 0.35 * k * k * k); } }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return <mesh geometry={g} frustumCulled={false}><meshBasicMaterial vertexColors side={THREE.DoubleSide} toneMapped={false} transparent blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>;
};

/** a straight wheel with a lip, forced round a bend: the lip meets the outer rail, grinds, climbs onto it at `tc`, and the
 *  wheelset runs off over the outside. Worked out in steps: y = how far it has moved outwards, hO / hI = height of the outer and
 *  inner wheel's tread above the rail, psi = nose pointing outwards. (gap = lip to rail, 0.045 = height of the lip) */
export type Off = { s: number; y: number; psi: number; hO: number; hI: number; roll: number };
export const LIPGAP = 0.026, RAILHALF = 0.036, REST = -0.118;
export const runOff = (R: number, s0: number, v: number, tc: number, dur: number) => {
  const dt = 1 / 480, out: Off[] = []; let s = s0, y = 0, psi = 0, hO = 0, hI = 0, vO = 0, vI = 0, roll = 0, sp = v, dO = false, dI = false, land = -1;
  const drop = (h: number, u: number): [number, number] => { u -= 9.81 * dt; h += u * dt; return h < REST ? [REST, -u * 0.22] : [h, u]; };
  for (let i = 0; i * dt < dur; i++) {
    const t = i * dt; out.push({ s, y, psi, hO, hI, roll });
    const ds = sp * dt; s += ds; roll += ds / 0.43;
    if (s > 0) {
      if (t < tc) { y = Math.min(LIPGAP, y + psi * ds); psi = Math.min(0.1, psi + ds / R); } // held by the lip, nose pointing outwards
      else { const climbing = hO < 0.0449 && !dO; if (climbing) { y += 0.13 * dt; } else { psi += ds / R; y += psi * ds; } }
    }
    if (t >= tc) {
      if (!dO) { const u = Math.min(1, (t - tc) / 0.3); hO = 0.045 * u * u * (3 - 2 * u); if (y - 0.094 > RAILHALF) dO = true; } else [hO, vO] = drop(hO, vO);
      if (!dI) { if (y - 0.0675 > RAILHALF) dI = true; } else [hI, vI] = drop(hI, vI);
      if (hO <= REST + 1e-4 && land < 0) land = t;
    }
    if (land >= 0) sp = Math.max(0.25, sp - 1.5 * dt); // ploughing through the stones
  }
  return { path: out, land, at: (t: number) => out[Math.max(0, Math.min(out.length - 1, Math.round(t / dt)))] };
};
/** stones thrown up when a wheel drops into the bed and ploughs on: `src(t)` = where it is digging */
export const Chips: React.FC<{ t: number; from: number; to: number; src: (t: number) => THREE.Vector3; dir: (t: number) => THREE.Vector3; seed?: number; n?: number }> = ({ t, from, to, src, dir, seed = 9, n = 90 }) => {
  const o = useMemo(() => { const m = new THREE.InstancedMesh(ROCKS[seed % 3], stoneMat(), n); m.castShadow = true; m.frustumCulled = false; const c = new THREE.Color(), r = mulberry(seed); for (let i = 0; i < n; i++) m.setColorAt(i, c.set(STONES[Math.floor(r() * STONES.length)])); return m; }, []); // eslint-disable-line
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const r = mulberry(seed * 777 + i), t0 = from + (to - from) * Math.pow(r(), 2.6), a = t - t0, size = 0.014 + r() * 0.022;
    if (a < 0) { o.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; }
    const k = 1 - 0.6 * ((t0 - from) / (to - from)), d = dir(t0), v = d.clone().multiplyScalar(0.6 + r() * 1.6).add(new THREE.Vector3((r() - 0.5) * 2.2, 1.0 + r() * 1.9, (r() - 0.5) * 2.2)).multiplyScalar(k), p0 = src(t0).add(new THREE.Vector3((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12));
    const fall = (v.y + Math.sqrt(v.y * v.y + 2 * 9.81 * Math.max(0.001, p0.y + 0.185))) / 9.81, u = Math.min(a, fall), p = p0.addScaledVector(v, u); p.y -= 4.9 * u * u;
    o.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(r() * 6 + u * 9, r() * 6 + u * 7, r() * 6)), new THREE.Vector3(size, size, size)));
  }
  o.instanceMatrix.needsUpdate = true; return <primitive object={o} />;
};
