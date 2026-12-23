// Test views of the dummy in the real cabin. Frames 0-29: stills (one view each); from 30: the crash in slow motion.
import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { CabinEnv } from "./light";
import { ANCHOR, BUCKLE, DRING, Fittings, Sedan, Tongue, V } from "./car";
import { Strap } from "./strap";
import { Dummy, Take, bodyAt, ClothBag, useRun } from "./dummy";
const VIEWS: [THREE.Vector3, THREE.Vector3, number, number, Take][] = [
  [V(0.95, 1.2, -0.45), V(0.12, 0.9, 0.38), 50, -0.02, "free"], [V(0.62, 1.2, 0.02), V(-0.02, 1.13, 0.39), 36, -0.02, "free"], [V(0.42, 1.12, -0.62), V(0.4, 0.95, 0.4), 62, 0.05, "free"], [V(0.42, 1.12, -0.62), V(0.45, 0.95, 0.4), 62, 0.066, "free"], [V(0.42, 1.12, -0.62), V(0.45, 0.95, 0.4), 62, 0.08, "free"], [V(0.42, 1.12, -0.62), V(0.45, 0.95, 0.4), 62, 0.1, "free"],
  [V(0.42, 1.12, -0.62), V(0.4, 0.95, 0.4), 62, 0.05, "locked"], [V(0.42, 1.12, -0.62), V(0.4, 0.95, 0.4), 62, 0.08, "locked"], [V(0.42, 1.12, -0.62), V(0.4, 0.95, 0.4), 62, 0.12, "locked"],
];
export const BeltOn: React.FC<{ take: Take; q: number; eye: THREE.Vector3; wig?: string | null }> = ({ take, q, eye, wig }) => { const run = useRun(take), ch = bodyAt(run, "chest", q), pv = bodyAt(run, "pelvis", q); return (
  <Dummy take={take} q={q} eye={eye} wig={wig} overlay={(pts) => { const torso = pts(["chest", "belly"]), lap = pts(["pelvis", "belly", "thigh_L", "thigh_R"]); const g = V(0.17, 0.3, 0.09).applyQuaternion(ch.rot).add(ch.pos), g2 = V(0.2, 0.085, 0).applyQuaternion(pv.rot).add(pv.pos);
    return (<><Strap a={DRING} b={BUCKLE} guide={g} body={torso} /><Strap a={BUCKLE} b={ANCHOR} guide={g2} body={lap} /><Strap a={DRING} b={V(-0.103, 0.685, 0.72)} guide={V(0.3, 0.8, 0.69)} /><Tongue at={BUCKLE} dir={V(-0.12, -0.96, 0)} /></>); }} />); };
export const DummyTest: React.FC = () => {
  const f = useCurrentFrame(), [p, g, fov, q, take] = VIEWS[Math.min(f, VIEWS.length - 1)];
  return (<SceneCanvas pose={() => ({ pos: p, target: g, fov }) as never} shadows env={0} near={0.01} far={50} logDepth>
    <CabinEnv level={0.95} yaw={-Math.PI / 2} /><hemisphereLight args={["#CFE2F5", "#5A6B48", 0.4]} /><directionalLight position={[3, 5, 5]} intensity={2.8} color="#FFF1DC" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-2} shadow-camera-right={2} shadow-camera-top={2} shadow-camera-bottom={-2} shadow-bias={-0.0003} shadow-normalBias={0.01} />
    <color attach="background" args={["#BFD3E2"]} /><Sedan hide={/passenger/} wheels={false} /><Fittings /><BeltOn take={take} q={q} eye={p} />{take === "locked" ? <ClothBag q={q} /> : null}
  </SceneCanvas>);
};
