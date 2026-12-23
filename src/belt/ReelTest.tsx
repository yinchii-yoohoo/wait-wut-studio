// Close-up check of the reel in its place inside the door pillar.
import React from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { SceneCanvas } from "../common/three";
import { ATMO_DEFAULT, m2u, PhotoSky, U, useHdri } from "../common/world";
import { CabinEnv } from "./light";
import { Reel, ReelPose } from "./reel";
import { PillarBay } from "./pillar";
const S = 1 / U;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).multiplyScalar(0.001 * S);
const Light: React.FC = () => {
  useHdri("cumulus");
  return (<><PhotoSky atmo={{ ...ATMO_DEFAULT, seaY: -m2u(50) }} name="cumulus" yaw={0.6} env={0.75} exposure={0.95} /><CabinEnv level={0.85} />
    <hemisphereLight args={["#DCE8F5", "#4A4640", 0.25]} />
    <group scale={0.001 * S}><directionalLight position={[260, 420, 520]} intensity={2.6} color="#FFF1DC" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-150} shadow-camera-right={150} shadow-camera-top={150} shadow-camera-bottom={-150} shadow-camera-near={10} shadow-camera-far={1600} shadow-bias={-0.0004} shadow-normalBias={0.4} /></group></>);
};
const VIEWS: { p: [number, number, number]; g: [number, number, number]; f: number; r: ReelPose; bay?: boolean; mirror?: boolean; channel?: boolean }[] = [
  { p: [120, 60, 300], g: [0, 0, 0], f: 34, r: {}, bay: true },
  { p: [70, 26, 175], g: [2, -6, 20], f: 34, r: { a: 0.6 }, bay: true },
  { p: [70, 26, 175], g: [2, -6, 20], f: 34, r: { a: 0.9, hook: 1 }, bay: true },
  { p: [30, -14, 130], g: [2, -34, 32], f: 32, r: { a: 0.9 }, bay: true },
  { p: [30, -14, 130], g: [2, -34, 32], f: 32, r: { a: 0.9, ball: 1 }, bay: true },
  { p: [-30, 10, 230], g: [-12, -8, 36], f: 34, r: { flash: 0.9, fire: 0.3, openBack: true }, bay: true, mirror: true },
  { p: [190, 36, 34], g: [0, 4, 0], f: 30, r: { ghost: 1, twist: 2.4 }, bay: true, channel: true },
  { p: [120, 60, 300], g: [0, 0, 0], f: 34, r: { cover: true }, bay: true },
];
export const ReelTest: React.FC = () => {
  const v = VIEWS[Math.min(useCurrentFrame(), VIEWS.length - 1)];
  return (<SceneCanvas pose={() => ({ pos: V(...v.p), target: V(...v.g), fov: v.f }) as never} shadows env={0} near={0.0005} far={4e5} logDepth>
    <Light /><group scale={0.001 * S}>{v.bay ? <PillarBay channel={v.channel} /> : null}<group scale={[1, 1, v.mirror ? -1 : 1]}><Reel {...v.r} /></group></group>
  </SceneCanvas>);
};
