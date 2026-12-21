// Debug views of door L1 open, outside. Frame = variant: 0 all, 1 no PlaneDoor, 2 no Doorway, 3 no cabin, 4 model only.
import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { A320neo } from "../common/a320neo";
import { Cabin } from "./cabin";
import { PlaneDoor, Doorway, doorPose } from "./door";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const DoorTest: React.FC = () => {
  const f = useCurrentFrame() % 5;
  const open = 0.55;
  return (
    <SceneCanvas pose={() => ({ pos: V(9.0, 7.2, -7.6), target: V(14.3, 5.2, -1.9), fov: 22 })} env={0.4} near={0.02} far={2000}>
      <color attach="background" args={["#9EC4EC"]} />
      <directionalLight position={[10, 20, -15]} intensity={2} />
      <ambientLight intensity={0.5} />
      <A320neo hide={["DoorL1Inner", "DoorHingeL1"]} doorL1={doorPose(open)} />
      {f !== 3 && f !== 4 && <Cabin />}
      {f !== 2 && f !== 4 && <Doorway />}
      {f !== 1 && f !== 4 && <PlaneDoor open={open} view="ground" />}
    </SceneCanvas>
  );
};
