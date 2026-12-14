// hands vs thighs while he pitches forward (old belt goes to 0.55)
import * as THREE from "three";
import { ARM, HIP, KNEE, R_THIGH, handWorld } from "../../src/volvo/dummy";
for (const pitch of [0, 0.15, 0.3, 0.55]) for (const sz of [-1, 1]) {
  const h = handWorld(pitch, sz), a = new THREE.Vector3(HIP.x, HIP.y, HIP.z * sz), b = new THREE.Vector3(KNEE.x, KNEE.y, KNEE.z * sz);
  const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, h.clone().sub(a).dot(ab) / ab.lengthSq()));
  const d = h.distanceTo(a.clone().add(ab.multiplyScalar(t))) - R_THIGH - ARM.rF;
  console.log("pitch", pitch, "side", sz, "hand-thigh gap", d.toFixed(3));
}
