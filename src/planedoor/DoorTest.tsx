// Hand-grip test on the door handle: frame = offset variant.
import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { A320neo } from "../common/a320neo";
import { Cabin } from "./cabin";
import { PlaneDoor, Doorway } from "./door";
import { Crew } from "./PlaneDoor";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const VAR: Partial<React.ComponentProps<typeof Crew>>[] = [{}, { over: false }, { f: [0.6, 0, -1] }, { back: 0.07, off: 0.03 }];
export const DoorTest: React.FC = () => {
  const f = useCurrentFrame();
  const lift = [0, 0.5, 1][f % 3];
  return (
    <SceneCanvas pose={() => ({ pos: V(14.5, 5.4, -0.45), target: V(13.65, 4.98, -1.6), fov: 34 })} env={0.1} near={0.02} far={2000}>
      <color attach="background" args={["#9EC4EC"]} />
      <A320neo hide={["DoorL1Inner", "DoorHingeL1"]} />
      <Cabin />
      <Doorway />
      <PlaneDoor handle={lift} />
      <Crew t={0} lift={lift} {...VAR[Math.floor(f / 3)]} />
    </SceneCanvas>
  );
};
