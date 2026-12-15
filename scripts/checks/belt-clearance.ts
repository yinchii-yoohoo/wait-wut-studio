import * as THREE from "three";
import { dummyPrims, drape, minClearance, torsoToWorld, sdf, maxBendDeg } from "../../src/volvo/dummy";
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const DRING = V(-0.38, 1.22, 0.36), BUCKLE = V(-0.03, 0.56, -0.285), ANCHOR = V(-0.12, 0.43, 0.28);
for (const pitch of [0, 0.08, 0.16, 0.24]) {
  const prims = dummyPrims(pitch);
  const sh = drape([DRING, torsoToWorld(V(-0.035, 0.545, 0.12), pitch), BUCKLE], prims);
  const lap = drape([BUCKLE, V(-0.005, 0.665, -0.12), V(-0.005, 0.665, 0.13), ANCHOR], prims, 0.009, 22, V(1, 0.4, 0), false);
  const on = (pts: THREE.Vector3[]) => pts.filter((p) => sdf(p, prims) < 0.03).length / pts.length;
  console.log("pitch", pitch, "shoulder min", minClearance(sh.pts, prims).toFixed(4), "on-body", on(sh.pts).toFixed(2), "| lap min", minClearance(lap.pts, prims).toFixed(4), "on-body", on(lap.pts).toFixed(2), "| max bend sh", maxBendDeg(sh.pts.slice(23)).toFixed(1), "lap", maxBendDeg(lap.pts).toFixed(1));
  if (pitch === 0) console.log("shoulder samples", sh.pts.filter((_, i) => i % 6 === 0).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`).join(" | "));
}
// where things sit
console.log("shoulder ball", torsoToWorld(V(-0.01, 0.46, 0.19), 0).toArray().map((v) => v.toFixed(3)), "head", torsoToWorld(V(0, 0.71, 0), 0).toArray().map((v) => v.toFixed(3)));
console.log("buckle sdf", sdf(BUCKLE, dummyPrims(0)).toFixed(3), "anchor sdf", sdf(ANCHOR, dummyPrims(0)).toFixed(3), "dring sdf", sdf(DRING, dummyPrims(0)).toFixed(3));
// where the bends are (degrees per sample), shoulder strap at rest
{
  const prims = dummyPrims(0);
  const sh = drape([DRING, torsoToWorld(V(-0.035, 0.545, 0.12), 0), BUCKLE], prims);
  const lap = drape([BUCKLE, V(-0.005, 0.665, -0.12), V(-0.005, 0.665, 0.13), ANCHOR], prims, 0.009, 22, V(1, 0.4, 0), false);
  const bends = (pts: THREE.Vector3[]) => pts.slice(1, -1).map((p, k) => { const i = k + 1; const a = p.clone().sub(pts[i - 1]).normalize(), b = pts[i + 1].clone().sub(p).normalize(); return Math.round((Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180) / Math.PI); });
  console.log("shoulder bends", bends(sh.pts).join(" "));
  console.log("lap bends", bends(lap.pts).join(" "));
}
