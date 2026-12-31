import React from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { SceneCanvas } from "../common/three";
import { U } from "../common/world";
import { Morning } from "../runway/machines";
import { Film } from "../common/film";
import { A320neo } from "../common/a320neo";
import { AXIS, Reverser, Wind } from "./engine";
import { Boeing777 } from "./boeing";
const S = 1 / U, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type W = { p: THREE.Vector3; t: THREE.Vector3; f: number; k: number; cut?: boolean; air?: number };
const VIEWS: W[] = [
  { p: V(8.0, 2.6, -9.0), t: V(4.9, 2.1, -5.7), f: 32, k: 0.6 },
  { p: V(5.4, 2.5, -8.4), t: V(4.9, 2.3, -5.7), f: 32, k: 0.62 },
  { p: V(6.6, 3.0, -13.6), t: V(4.9, 2.05, -5.7), f: 32, k: 0, cut: true, air: 0 },
  { p: V(6.6, 3.0, -13.6), t: V(4.9, 2.05, -5.7), f: 32, k: 0.38, cut: true },
  { p: V(6.6, 3.0, -13.6), t: V(4.9, 2.05, -5.7), f: 32, k: 0.62, cut: true, air: 1 },
  { p: V(20, 6, -62), t: V(0, 4, -40), f: 34, k: 0.7 },
  { p: V(13, 3.2, -13.5), t: V(5.6, 2.2, -5.8), f: 36, k: 0.62, air: 1 },
  { p: V(3.6, 2.5, -8.8), t: V(4.8, 2.2, -5.4), f: 36, k: 0.62, cut: true },
];
export const ENG_L = ["EngineLEAPL", "ReverserLDoor", "IntakeLEAPL", "Exhaust2LEAPL", "Exhaust3LEAPL", "EngineLEAP.Placards"];
export const EngineTest: React.FC = () => { const v = VIEWS[useCurrentFrame() % VIEWS.length];
  return (<SceneCanvas pose={() => ({ pos: v.p.clone().multiplyScalar(S), target: v.t.clone().multiplyScalar(S), fov: v.f })} shadows env={0} near={0.01} far={4e5} logDepth>
    <Morning S={S} look={[4.5, 1, -5.6]} shadowR={8} sunAz={-2.2} /><group scale={S}><mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[600, 600]} /><meshStandardMaterial color="#8E8C84" roughness={0.9} /></mesh>
      <A320neo gear rat={0} fanBlur={0} fanSpin={0.4} reverse={v.k} hide={["Static-Elements", ...(v.cut ? ENG_L : [])]} />
      <group position={[0, AXIS.y, -AXIS.z]}><Reverser s={v.k} cut={v.cut} add={!v.cut} />{v.air !== undefined && <Wind t={3} way={v.air ? "turn" : "back"} />}</group><group position={[0, 0, -32]}><Boeing777 s={0.7} /></group></group>
    <Film focus={v.p.distanceTo(v.t) * S} ap={1} exposure={0.9} glow={0.2} streak={0} vignette={0.3} /></SceneCanvas>); };
