// The crash-test dummy (all code) as simple solids with exact distance functions, so belts can be laid ON his
// surface: a strap is first a taut line between its anchors, then every point inside or too close to the body is
// pushed out along the surface normal to `offset`. Re-computed every frame, so the belt follows him when he lurches.
// Units: metres. x forward, y up, z = his right (the pillar / outer side). Seat cushion top y = 0.45.
import * as THREE from "three";

export type Prim =
  | { k: "sphere"; c: THREE.Vector3; r: number }
  | { k: "capsule"; a: THREE.Vector3; b: THREE.Vector3; r: number }
  | { k: "box"; c: THREE.Vector3; h: THREE.Vector3; rr: number; rot: number }; // rot: about z

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const PELVIS = { c: V(-0.15, 0.565, 0), h: V(0.13, 0.1, 0.17), rr: 0.05 };
export const TORSO_PIVOT = V(-0.15, 0.64, 0);
export const LEAN = 0.26; // 15 degrees back, against the seat back
// torso-frame solids (rotated about z by LEAN - pitch around TORSO_PIVOT)
export const CHEST = { c: V(0.0, 0.28, 0), h: V(0.11, 0.25, 0.17), rr: 0.07 };
export const SHOULDER = { c: V(-0.01, 0.46, 0.19), r: 0.065 };
export const NECK = { a: V(-0.02, 0.52, 0), b: V(-0.01, 0.6, 0), r: 0.045 };
export const HEAD = { c: V(0.0, 0.71, 0), r: 0.105 };
export const ARM = { shoulder: V(-0.01, 0.44, 0.22), elbow: V(0.02, 0.19, 0.25), hand: V(0.31, -0.06, 0.21), rU: 0.048, rF: 0.04 };
// legs (world, they stay on the seat)
export const HIP = V(-0.08, 0.56, 0.1);
export const KNEE = V(0.34, 0.6, 0.11);
export const ANKLE = V(0.44, 0.14, 0.12);
export const R_THIGH = 0.075, R_SHIN = 0.055;

/** the hands rest on the thighs and slide forward along them as he pitches (never through them) */
export const handWorld = (pitch: number, sz: number) => {
  const a = LEAN, c = Math.cos(a), s = Math.sin(a);
  const rest = V(TORSO_PIVOT.x + ARM.hand.x * c - ARM.hand.y * s, TORSO_PIVOT.y + ARM.hand.x * s + ARM.hand.y * c, ARM.hand.z * sz);
  return rest.add(V(0.5 * pitch, 0.04 * pitch, 0));
};
/** torso-frame point -> world, for a forward pitch (radians) */
export const torsoToWorld = (p: THREE.Vector3, pitch: number) => {
  const a = LEAN - pitch;
  const c = Math.cos(a), s = Math.sin(a);
  return V(TORSO_PIVOT.x + p.x * c - p.y * s, TORSO_PIVOT.y + p.x * s + p.y * c, TORSO_PIVOT.z + p.z);
};
export const torsoAngle = (pitch: number) => LEAN - pitch;

/** every solid of the dummy in world space for a given pitch */
export const dummyPrims = (pitch: number): Prim[] => {
  const T = (p: THREE.Vector3) => torsoToWorld(p, pitch);
  const prims: Prim[] = [
    { k: "box", c: PELVIS.c.clone(), h: PELVIS.h.clone(), rr: PELVIS.rr, rot: 0 },
    { k: "box", c: T(CHEST.c), h: CHEST.h.clone(), rr: CHEST.rr, rot: torsoAngle(pitch) },
    { k: "capsule", a: T(NECK.a), b: T(NECK.b), r: NECK.r },
    { k: "sphere", c: T(HEAD.c), r: HEAD.r },
  ];
  for (const sz of [-1, 1]) {
    const m = (p: THREE.Vector3) => V(p.x, p.y, p.z * sz);
    prims.push({ k: "sphere", c: T(m(SHOULDER.c)), r: SHOULDER.r });
    prims.push({ k: "capsule", a: T(m(ARM.shoulder)), b: T(m(ARM.elbow)), r: ARM.rU });
    prims.push({ k: "capsule", a: T(m(ARM.elbow)), b: handWorld(pitch, sz), r: ARM.rF });
    prims.push({ k: "capsule", a: m(HIP), b: m(KNEE), r: R_THIGH });
    prims.push({ k: "capsule", a: m(KNEE), b: m(ANKLE), r: R_SHIN });
  }
  return prims;
};

const tmp = new THREE.Vector3();
const sdOne = (p: THREE.Vector3, q: Prim): number => {
  if (q.k === "sphere") return p.distanceTo(q.c) - q.r;
  if (q.k === "capsule") {
    const ab = tmp.copy(q.b).sub(q.a);
    const t = Math.max(0, Math.min(1, p.clone().sub(q.a).dot(ab) / ab.lengthSq()));
    return p.distanceTo(q.a.clone().add(ab.multiplyScalar(t))) - q.r;
  }
  // rounded box rotated about z
  const d = p.clone().sub(q.c);
  const c = Math.cos(-q.rot), s = Math.sin(-q.rot);
  const lx = d.x * c - d.y * s, ly = d.x * s + d.y * c, lz = d.z;
  const qx = Math.abs(lx) - (q.h.x - q.rr), qy = Math.abs(ly) - (q.h.y - q.rr), qz = Math.abs(lz) - (q.h.z - q.rr);
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return out + Math.min(Math.max(qx, qy, qz), 0) - q.rr;
};
export const sdf = (p: THREE.Vector3, prims: Prim[]) => {
  let m = Infinity;
  for (const q of prims) m = Math.min(m, sdOne(p, q));
  return m;
};
export const sdfGrad = (p: THREE.Vector3, prims: Prim[]) => {
  const e = 0.002;
  const g = V(
    sdf(V(p.x + e, p.y, p.z), prims) - sdf(V(p.x - e, p.y, p.z), prims),
    sdf(V(p.x, p.y + e, p.z), prims) - sdf(V(p.x, p.y - e, p.z), prims),
    sdf(V(p.x, p.y, p.z + e), prims) - sdf(V(p.x, p.y, p.z - e), prims),
  );
  return g.lengthSq() > 0 ? g.normalize() : V(0, 1, 0);
};

/**
 * A strap through fixed waypoints, laid like a real one: it starts bowed out in front of the body (`out`), then is
 * tightened step by step (each point moves to the middle of its neighbours) and, wherever it would sink in, pushed
 * back out to `offset`. Because it always settles from the outside, it never jumps between faces and comes out
 * smooth and taut. Returns the samples and, for each, the (smoothed) body normal for laying the strap flat.
 */
export const drape = (way: THREE.Vector3[], prims: Prim[], offset = 0.009, per = 22, out = V(1, 0.25, 0), pinWaypoints = true, startFace?: THREE.Vector3) => {
  const dir = out.clone().normalize();
  const pts: THREE.Vector3[] = [];
  const fixedIdx: number[] = [];
  for (let i = 0; i < way.length - 1; i++) {
    for (let k = 0; k < per; k++) {
      const u = k / per;
      if (k === 0) fixedIdx.push(pts.length);
      pts.push(way[i].clone().lerp(way[i + 1], u).add(dir.clone().multiplyScalar(0.3 * Math.sin(Math.PI * u))));
    }
  }
  fixedIdx.push(pts.length);
  pts.push(way[way.length - 1].clone());
  const fixed = new Set(pinWaypoints ? fixedIdx : [0, pts.length - 1]);
  const pushOut = (p: THREE.Vector3) => {
    for (let it = 0; it < 12; it++) {
      const d = sdf(p, prims);
      if (d >= offset) return;
      p.add(sdfGrad(p, prims).multiplyScalar(offset - d + 0.0005));
    }
  };
  // the taut target for each sample: its place on the straight line between its two waypoints
  const target = pts.map((_, i) => {
    const seg = Math.min(way.length - 2, Math.floor(i / per));
    return way[seg].clone().lerp(way[seg + 1], (i - seg * per) / per);
  });
  for (let pass = 0; pass < 60; pass++) {
    const nxt = pts.map((p) => p.clone());
    for (let i = 1; i < pts.length - 1; i++) {
      if (fixed.has(i)) continue;
      const avg = pts[i - 1].clone().add(pts[i + 1]).multiplyScalar(0.5);
      nxt[i] = avg.lerp(target[i], 0.3);
    }
    for (let i = 0; i < pts.length; i++) {
      pts[i].copy(nxt[i]);
      if (!fixed.has(i)) pushOut(pts[i]);
    }
  }
  // a strap bridges sharp creases: a few gentle smoothing passes that only keep it out of the body
  for (let pass = 0; pass < 6; pass++) {
    const nxt = pts.map((p) => p.clone());
    for (let i = 1; i < pts.length - 1; i++) if (!fixed.has(i) || !pinWaypoints) if (i !== 0 && i !== pts.length - 1) nxt[i] = pts[i - 1].clone().add(pts[i + 1]).multiplyScalar(0.25).add(pts[i].clone().multiplyScalar(0.5));
    for (let i = 1; i < pts.length - 1; i++) {
      if (pinWaypoints && fixed.has(i)) continue;
      pts[i].copy(nxt[i]);
      for (let it = 0; it < 8 && sdf(pts[i], prims) < offset * 0.7; it++) pts[i].add(sdfGrad(pts[i], prims).multiplyScalar(offset * 0.7 - sdf(pts[i], prims) + 0.0005));
    }
  }
  const raw = pts.map((p) => (sdf(p, prims) < 0.03 ? sdfGrad(p, prims) : null));
  const normals = raw.map((n, i) => {
    if (!n) return null;
    const acc = new THREE.Vector3();
    for (let j = Math.max(0, i - 8); j <= Math.min(raw.length - 1, i + 8); j++) if (raw[j]) acc.add(raw[j]!);
    return acc.normalize();
  });
  // in the air (D-ring to shoulder, buckle to hip) the strap turns gradually: blend between the nearest body normals
  // where the strap leaves a fitting (the D-ring slot), it lies the way the fitting holds it
  if (startFace && !normals[0]) normals[0] = startFace.clone().normalize();
  const on = normals.map((n, i) => (n ? i : -1)).filter((i) => i >= 0);
  if (on.length) {
    for (let i = 0; i < normals.length; i++) {
      if (normals[i]) continue;
      const prev = on.filter((j) => j < i).pop();
      const next = on.find((j) => j > i);
      if (prev === undefined) normals[i] = normals[next!]!.clone();
      else if (next === undefined) normals[i] = normals[prev]!.clone();
      else normals[i] = normals[prev]!.clone().lerp(normals[next]!, (i - prev) / (next - prev)).normalize();
    }
  }
  return { pts, normals };
};

/** how jagged a strap is: the largest bend between neighbouring samples, in degrees */
export const maxBendDeg = (pts: THREE.Vector3[]) => {
  let m = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i].clone().sub(pts[i - 1]).normalize(), b = pts[i + 1].clone().sub(pts[i]).normalize();
    m = Math.max(m, (Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180) / Math.PI);
  }
  return m;
};

/** smallest clearance between strap samples and the body (for the clipping check) */
export const minClearance = (pts: THREE.Vector3[], prims: Prim[]) => pts.slice(1, -1).reduce((m, p) => Math.min(m, sdf(p, prims)), Infinity);
