// Test views of the cabin + door L1 for the plane door clip. Frame = view*10 + open-step (open = step/9).
import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { A320neo } from "../common/a320neo";
import { Cabin } from "./cabin";
import { PlaneDoor, Doorway, doorPose } from "./door";
import { Man } from "./PlaneDoor";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const VIEWS = [
  { pos: V(13.45, 5.45, -0.3), tgt: V(13.8, 4.9, -1.7), fov: 50 }, // 0 over the shoulder at door L1 (hook)
  { pos: V(10.2, 5.25, 0.35), tgt: V(13.8, 4.8, -1.4), fov: 56 }, // 1 wide from the aisle (disaster)
  { pos: V(14.2, 5.35, 0), tgt: V(8, 4.9, 0), fov: 60 }, // 2 down the aisle aft
  { pos: V(13.2, 5.15, -0.75), tgt: V(13.9, 4.85, -1.7), fov: 40 }, // 3 close on the handle
  { pos: V(18, 4.5, -9), tgt: V(13.8, 4.8, -1.8), fov: 30 }, // 4 outside, on the ground
  { pos: V(13.35, 5.15, -0.9), tgt: V(13.75, 4.85, -1.55), fov: 40 }, // 5 hands on the handle
];
export const DoorTest: React.FC = () => {
  const f = useCurrentFrame();
  const v = VIEWS[Math.floor(f / 10) % VIEWS.length];
  const open = (f % 10) / 9;
  return (
    <SceneCanvas pose={() => ({ pos: v.pos, target: v.tgt, fov: v.fov })} env={0.25} near={0.02} far={2000}>
      <color attach="background" args={["#9EC4EC"]} />
      <A320neo hide={["DoorL1Inner", "DoorHingeL1"]} doorL1={doorPose(open)} gear={Math.floor(f / 10) === 4} />
      <Cabin />
      <Doorway />
      <PlaneDoor open={open} />
      {f >= 50 && <Man t={0} heave={0.5} gripAxis={f % 2 ? "z" : "x"} />}
    </SceneCanvas>
  );
};
