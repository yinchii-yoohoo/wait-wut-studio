// Hand-grip test on the door handle: frame = offset variant.
import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { A320neo } from "../common/a320neo";
import { Cabin } from "./cabin";
import { PlaneDoor, Doorway } from "./door";
import { Man } from "./PlaneDoor";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const OFF: [number, number, number][] = [
  [0, -0.07, 0.08],
  [0, -0.08, 0.1],
  [0, -0.06, 0.07],
  [0, -0.075, 0.06],
  [0, -0.07, 0.08],
];
export const DoorTest: React.FC = () => {
  const f = useCurrentFrame() % OFF.length;
  return (
    <SceneCanvas pose={() => ({ pos: V(14.35, 5.05, -0.85), target: V(13.7, 4.88, -1.6), fov: 40 })} env={0.1} near={0.02} far={2000}>
      <color attach="background" args={["#9EC4EC"]} />
      <A320neo hide={["DoorL1Inner", "DoorHingeL1"]} />
      <Cabin />
      <Doorway />
      <PlaneDoor handle={0.05} />
      <Man t={0} heave={0.7} grip={1} off={OFF[f]} />
    </SceneCanvas>
  );
};
