// every dummy solid against every other (except joined neighbours), sampled, at several pitches
import * as THREE from "three";
import { dummyPrims, Prim } from "../../src/volvo/dummy";
const sdOne = (p: THREE.Vector3, q: Prim): number => {
  if (q.k === "sphere") return p.distanceTo(q.c) - q.r;
  if (q.k === "capsule") { const ab = q.b.clone().sub(q.a); const t = Math.max(0, Math.min(1, p.clone().sub(q.a).dot(ab) / ab.lengthSq())); return p.distanceTo(q.a.clone().add(ab.multiplyScalar(t))) - q.r; }
  const d = p.clone().sub(q.c); const c = Math.cos(-q.rot), s = Math.sin(-q.rot);
  const lx = d.x * c - d.y * s, ly = d.x * s + d.y * c, lz = d.z;
  const qx = Math.abs(lx) - (q.h.x - q.rr), qy = Math.abs(ly) - (q.h.y - q.rr), qz = Math.abs(lz) - (q.h.z - q.rr);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - q.rr;
};
const samples = (q: Prim): THREE.Vector3[] => {
  if (q.k === "capsule") { const out: THREE.Vector3[] = []; for (let i = 0; i <= 20; i++) { const c = q.a.clone().lerp(q.b, i / 20); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const ax = q.b.clone().sub(q.a).normalize(); const u = new THREE.Vector3(0, 1, 0).cross(ax); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize(); const v = ax.clone().cross(u); out.push(c.clone().add(u.multiplyScalar(Math.cos(a) * q.r)).add(v.multiplyScalar(Math.sin(a) * q.r))); } } return out; }
  return [];
};
const names = ["pelvis", "chest", "neck", "head", "shL", "uarmL", "farmL", "thighL", "shinL", "shR", "uarmR", "farmR", "thighR", "shinR"];
const joined = new Set(["uarmL-farmL", "uarmR-farmR", "thighL-shinL", "thighR-shinR", "neck-head", "chest-neck", "pelvis-thighL", "pelvis-thighR", "shL-uarmL", "shR-uarmR", "chest-shL", "chest-shR", "chest-uarmL", "chest-uarmR", "pelvis-chest"]);
for (const pitch of [0, 0.15, 0.3, 0.55]) {
  const P = dummyPrims(pitch);
  const bad: string[] = [];
  P.forEach((q, i) => samples(q).forEach((p) => P.forEach((r, j) => { if (i === j) return; const key = [names[i], names[j]].sort().join("-"); const key2 = [names[j], names[i]].join("-"); if (joined.has(`${names[i]}-${names[j]}`) || joined.has(`${names[j]}-${names[i]}`)) return; const d = sdOne(p, r); if (d < -0.003) bad.push(`${names[i]} in ${names[j]} ${d.toFixed(3)}`); void key; void key2; })));
  const uniq = [...new Set(bad.map((x) => x.split(" ").slice(0, 3).join(" ")))];
  console.log("pitch", pitch, uniq.length ? uniq.join(", ") : "no clipping");
}
