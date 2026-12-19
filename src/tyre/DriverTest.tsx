import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { BlenderSedan, SEDAN } from "../common/sedan3d";
import { Driver } from "./TyreBirthday";

// cut-away checks of the seated driver: 0 side (body hidden), 1 from above, 2 from the front passenger seat
const HIDE = (n: string) => /door|unibody|glass|windshield|roof|fender|hood|mirror|frame-middle|pillars/i.test(n);
const S = 1;
const PM = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
export const DriverTest: React.FC<{ view: number }> = ({ view }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const c = SEDAN.seat;
  const poses = [
    { pos: PM(c.x + 0.2, 0.85, 3.2), target: PM(c.x + 0.2, 0.75, 0.2), fov: 30 },
    { pos: PM(c.x + 0.25, 3.2, c.z + 0.01), target: PM(c.x + 0.25, 0.5, c.z), fov: 30 },
    { pos: PM(0.2, 1.1, -0.4), target: PM(0.6, 0.95, 0.38), fov: 55 },
  ];
  const p = poses[view] ?? poses[0];
  return (
    <SceneCanvas pose={() => p as never} env={0.6} near={0.01} far={50} logDepth>
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 5, 4]} intensity={1.5} />
      <group scale={S}>
        <BlenderSedan hide={view === 2 ? (n) => /door-front-r|glass/i.test(n) : HIDE} />
        <Driver t={t} />
      </group>
    </SceneCanvas>
  );
};
