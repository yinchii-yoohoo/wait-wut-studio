import React from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { SceneCanvas } from "../common/three";
import { Corner, Unit } from "./brake";
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const VIEWS = [
  { p: V(-0.35, 0.18, 1.1), t: V(0, 0, 0), f: 34, n: () => <Corner tyre rim squeeze={1} /> },
  { p: V(0.42, 0.25, -0.62), t: V(0.0, 0.03, -0.06), f: 40, n: () => <Corner tyre rim squeeze={0} /> },
  { p: V(-0.22, 0.20, -0.42), t: V(-0.03, 0.04, -0.10), f: 30, n: () => <Corner tyre rim squeeze={0} /> },
  { p: V(0.0, 0.045, 0.34), t: V(0, 0.012, 0), f: 34, n: () => <Unit open={0} fill={0} /> },
  { p: V(-0.018, 0.034, 0.12), t: V(-0.020, 0.026, 0), f: 34, n: () => <Unit open={1} fill={1} coil={1} /> },
  { p: V(0.17, 0.12, 0.30), t: V(0, 0.01, 0), f: 34, n: () => <Unit front={0} /> },
];
export const AbsTest: React.FC = () => { const v = VIEWS[Math.min(VIEWS.length - 1, useCurrentFrame())];
  return (<SceneCanvas pose={() => ({ pos: v.p.clone().multiplyScalar(4), target: v.t.clone().multiplyScalar(4), fov: v.f })} shadows env={0.7} near={0.02} far={200}><color attach="background" args={["#7A8792"]} /><directionalLight position={[3, 6, 5]} intensity={1.6} castShadow /><hemisphereLight args={["#DCE6F2", "#6A5A4A", 0.6]} /><group scale={4}>{v.n()}</group></SceneCanvas>); };

import { Street, Prop } from "./street";
import { U } from "../common/world";
const S = 1 / U;
const SV = [
  { p: V(9, 1.0, -2.2), t: V(-3, 1.3, 0.6), f: 46 },
  { p: V(-7, 1.7, -1.0), t: V(14, 1.5, 0), f: 46 },
  { p: V(4, 0.35, -3.6), t: V(0.5, 0.7, 0), f: 40 },
];
export const StreetTest: React.FC = () => { const v = SV[useCurrentFrame() % 3];
  return (<SceneCanvas pose={() => ({ pos: v.p.clone().multiplyScalar(S), target: v.t.clone().multiplyScalar(S), fov: v.f })} shadows env={0} near={0.02} far={4e5} logDepth><Street S={S} t={0}><Prop n="sofa_02" at={[7, 0, 0.4]} ry={-0.9} /><Prop n="sofa_03" at={[14, 0, 0]} ry={-1.7} /><Prop n="Sofa_01" at={[3.5, 0, -3]} /><Prop n="throw_pillows_01" at={[3.2, 0.3, -1.2]} /></Street></SceneCanvas>); };

import { HeroCar } from "./props";
export const DriverTest: React.FC = () => { const f = useCurrentFrame(), v = [{ p: V(2.6, 1.7, -0.7), t: V(0.35, 1.0, 0.3), f: 32 }, { p: V(0.4, 1.35, 2.6), t: V(0.3, 1.0, 0.3), f: 32 }, { p: V(4.8, 1.3, -2.6), t: V(0.8, 0.7, 0), f: 40 }][f % 3];
  return (<SceneCanvas pose={() => ({ pos: v.p.clone().multiplyScalar(S), target: v.t.clone().multiplyScalar(S), fov: v.f })} shadows env={0} near={0.02} far={4e5} logDepth><Street S={S} t={0} traffic={false} people={false}><HeroCar x={0} spin={[0, 0, 0, 0]} t={1} steer={f % 3 === 2 ? 0.5 : 0} /></Street></SceneCanvas>); };
