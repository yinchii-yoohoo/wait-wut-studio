import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { BlenderSedan } from "../common/sedan3d";
import { BlenderHatchback } from "../common/hatchback3d";
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// frame = view: 0-4 sedan inside, 5-8 hatchback inside
const P = [
  [V(0.55, 1.25, -0.55), V(0.0, 0.85, 0.55), 60], [V(1.0, 1.15, 0.05), V(-0.1, 0.85, 0.45), 58], [V(0.35, 0.95, 0.0), V(-0.15, 0.75, 0.75), 60], [V(0.6, 1.2, 1.9), V(0.1, 0.85, 0.5), 45], [V(-0.4, 1.25, 0.1), V(0.9, 0.95, 0.2), 65],
  [V(0.5, 1.2, -0.55), V(-0.15, 0.8, 0.55), 60], [V(0.75, 1.1, 0.05), V(-0.25, 0.8, 0.45), 58], [V(0.1, 0.95, 0.0), V(-0.35, 0.7, 0.75), 60], [V(-0.7, 1.2, 0.05), V(0.6, 0.9, 0.2), 65],
] as [THREE.Vector3, THREE.Vector3, number][];
export const SetTest: React.FC = () => {
  const f = useCurrentFrame(), p = P[Math.min(f, 8)];
  return (
    <SceneCanvas pose={() => ({ pos: p[0], target: p[1], fov: p[2] }) as never} env={0.9} near={0.01} far={50} logDepth>
      <ambientLight intensity={0.6} /><directionalLight position={[2, 5, 4]} intensity={1.6} />
      {f < 5 ? <BlenderSedan hide={f === 3 ? (n) => /door-front-r|door_front_r/i.test(n) : undefined} /> : <BlenderHatchback layers={{}} controls={{}} />}
    </SceneCanvas>
  );
};
