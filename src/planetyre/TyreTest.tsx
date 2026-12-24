import React from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { SceneCanvas } from "../common/three";
import { ATMO_DEFAULT, m2u, PhotoSky, U } from "../common/world";
import { Dusk, Plume } from "./set";
import { Jet } from "./jet";
import { FLAT, LOADED, PlaneWheel, PlaneWheelProps } from "./wheel";
const S = 1 / U, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const VIEWS: { p: number[]; g: number[]; f: number; w: Partial<PlaneWheelProps> }[] = [
  { p: [0.7, 0.75, 1.9], g: [0, 0.52, 0], f: 42, w: {} },
  { p: [0.7, 0.55, 1.9], g: [0, 0.42, 0], f: 42, w: { h: FLAT, discs: 950 } },
  { p: [1.1, 0.8, 1.5], g: [0, 0.55, 0], f: 42, w: { discs: 1050, cut: [V(1, 0.15, 0), V(0, 0.2, 1)] } },
  { p: [2.1, 0.5, 0.2], g: [0, 0.42, 0], f: 34, w: { h: 0.42, cut: [V(1, 0, 0), V(1, 0, 0.0001)] } },
  { p: [0.12, 0.72, 0.55], g: [0.12, 0.62, 0.1], f: 34, w: { discs: 700 } },
  { p: [0.24, 0.72, 0.36], g: [0.195, 0.655, 0.13], f: 30, w: { discs: 700, open: [1] } },
  { p: [0.55, 0.62, -1.1], g: [0, 0.55, -0.1], f: 36, w: { discs: 700, tyre: false } },
  { p: [0.2, 0.8, -1.9], g: [0, 0.52, 0], f: 42, w: { discs: 900 } },
  { p: [1.1, 0.8, 1.5], g: [0, 0.55, 0], f: 42, w: { therm: 1, hot: 20, cut: [V(1, 0.15, 0), V(0, 0.2, 1)] } },
];
const JV: { p: number[]; g: number[]; f: number; j: Partial<React.ComponentProps<typeof Jet>> }[] = [
  { p: [4.6, 0.75, -8.4], g: [1.0, 1.0, -3.6], f: 40, j: { discs: 1000 } },
  { p: [3.6, 0.55, -7.6], g: [1.1, 0.75, -3.9], f: 36, j: { discs: 1000, h: [0.42, 0.42, 0.54, 0.54] } },
  { p: [24, 3.2, -17], g: [4, 2.6, 0], f: 40, j: { discs: 900 } },
];
export const JetTest: React.FC = () => {
  const v = JV[Math.min(useCurrentFrame(), JV.length - 1)];
  return (<SceneCanvas pose={() => ({ pos: V(v.p[0], v.p[1], v.p[2]).multiplyScalar(S), target: V(v.g[0], v.g[1], v.g[2]).multiplyScalar(S), fov: v.f }) as never} shadows env={0} near={0.01} far={4e5} logDepth>
    <Dusk S={S} look={[1, 0, -2]} shadowR={14} /><group scale={S}><Jet S={S} {...v.j} />
      {[-1, 1].map((s) => <Plume key={s} t={5} at={[1.1, 0.9, s * 3.87]} seed={s + 3} />)}
      {[-4.33, -3.4].map((z) => <pointLight key={z} position={[1.1, 0.55, z + (z < -4 ? 0.1 : -0.1)]} color="#FF7A2A" intensity={3} distance={3} decay={2} />)}</group>
  </SceneCanvas>);
};
export const TyreTest: React.FC = () => {
  const v = VIEWS[Math.min(useCurrentFrame(), VIEWS.length - 1)], h = v.w.h ?? LOADED, M = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(0, h, 0));
  return (<SceneCanvas pose={() => ({ pos: V(v.p[0], v.p[1], v.p[2]).multiplyScalar(S), target: V(v.g[0], v.g[1], v.g[2]).multiplyScalar(S), fov: v.f }) as never} shadows env={0} near={0.005} far={4e5} logDepth>
    <PhotoSky atmo={{ ...ATMO_DEFAULT, seaY: -m2u(50) }} name="sunset" yaw={0.6} env={0.9} />
    <group scale={S}><directionalLight position={[3, 2.4, 4]} intensity={2.4} color="#FFDDB0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-1.4} shadow-camera-right={1.4} shadow-camera-top={1.4} shadow-camera-bottom={-1.4} shadow-camera-far={12} shadow-bias={-0.0006} shadow-normalBias={0.01} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[60, 60]} /><meshStandardMaterial color="#6E6F72" roughness={0.95} /></mesh>
      <group position={[0, h, 0]}><PlaneWheel {...v.w} h={h} matrix={M} /></group></group>
  </SceneCanvas>);
};
