// Hand-grip test on the door handle: frame = offset variant.
import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { A320neo } from "../common/a320neo";
import { Cabin } from "./cabin";
import { PlaneDoor, Doorway } from "./door";
import { Lifter } from "./PlaneDoor";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const VAR: Partial<React.ComponentProps<typeof Lifter>>[] = [{}, { f: [-0.6, 0, -1] }, { x: 14.15, z: -0.95 }, { x: 14.1, z: -0.85, f: [-0.8, 0, -0.8] }];
export const DoorTest: React.FC = () => {
  const f = useCurrentFrame();
  const lift = [0, 0.5, 1][f % 3];
  return (
    <SceneCanvas pose={() => ({ pos: V(12.95, 5.5, -0.35), target: V(13.75, 5.02, -1.62), fov: 46 })} env={0.1} near={0.02} far={2000}>
      <color attach="background" args={["#9EC4EC"]} />
      <A320neo hide={["DoorL1Inner", "DoorHingeL1"]} />
      <Cabin />
      <Doorway />
      <PlaneDoor handle={lift} view="ground" />
      <Lifter t={0} lift={lift} {...VAR[Math.floor(f / 3)]} />
    </SceneCanvas>
  );
};
