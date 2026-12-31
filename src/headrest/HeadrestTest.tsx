// look pictures: frame = view
import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { U } from "../common/world";
import { Film } from "../common/film";
import { Sedan } from "../belt/car";
import { Street, Traffic } from "../abs/street";
import { Rain } from "../runway/ground";
import { GlassBody, bend } from "./glass";
import { HeroSeat } from "./seat";
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), S = 1 / U;
export const LEAN = 0.35, HIP = V(-0.02, 0.50, 0.38);
/** the figure sitting in the seat (seat-back space) */
export const Sitter: React.FC<{ a: number[]; hot?: number[]; dx?: number }> = ({ a, hot, dx = 0 }) => <group position={[0.172 + dx, 0.10 - 1.0, 0]}><GlassBody a={a} hot={hot} /></group>;
type View = { p: THREE.Vector3; t: THREE.Vector3; f: number; up: number | null; a: number[] | null; hot?: number[]; hide: RegExp; ap: number; ex: number; near?: number; car?: number; rim: number };
const DRV = /^(front-seat-backrest|door-(front|rear)-(window|trim)-glass-l|windshield.*|Windshield.*|steering-wheel|column-wheel)$/i;
const SIDE = { p: V(0.16, 1.17, 2.25), t: V(-0.12, 1.06, 0.38), f: 25, hide: DRV, ap: 8, ex: 1.0, car: -5.2, rim: 1.5, x: 1 };
const W: (View & { x?: number })[] = [
  { p: V(0.80, 1.27, 0.47), t: V(-0.5, 1.075, 0.29), f: 44, up: 0.03, a: bend(0.05, -0.02), hide: DRV, ap: 4, ex: 1.15, car: -6.4, rim: 1.0 },
  { ...SIDE, up: null, a: bend(0.60, 0.0), hot: [0.8, 1, 1, 0.8, 0.5, 0.2, 0, 0] },
  { ...SIDE, up: 0.03, a: bend(0.04, -0.02) },
  { p: V(0.52, 1.30, 0.12), t: V(-0.24, 1.16, 0.38), f: 34, up: 0.055, a: null, hide: DRV, ap: 6, ex: 1.2, car: -6.4, rim: 1.2 },
  { p: V(0.62, 1.34, 0.62), t: V(-0.5, 1.10, 0.27), f: 44, up: 0.045, a: null, hide: DRV, ap: 4, ex: 1.15, car: -6.4, rim: 1.0 },
  { p: V(1.9, 1.35, 2.3), t: V(-0.7, 0.98, 0.1), f: 36, up: 0.03, a: bend(0.05, -0.02), hide: DRV, ap: 5, ex: 1.05, car: -5.4, rim: 1.0, x: 1 },
];
const Beam: React.FC<{ k: number }> = ({ k }) => { const tg = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0.1, 1.05, 0.38); return o; }, []); return <><primitive object={tg} /><spotLight position={[-3.4, 0.95, 0.7]} target={tg} intensity={k} angle={0.13} penumbra={0.7} color="#FFE9C4" decay={2} distance={14} /></>; };
const glare = (() => { if (typeof document === "undefined") return new THREE.SpriteMaterial(); const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!, q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, "rgba(255,250,235,1)"); q.addColorStop(0.06, "rgba(255,240,210,.95)"); q.addColorStop(0.2, "rgba(255,225,175,.32)"); q.addColorStop(0.5, "rgba(255,210,150,.08)"); q.addColorStop(1, "rgba(255,200,140,0)"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }); })();
export const HeadrestTest: React.FC = () => { const v = W[useCurrentFrame() % W.length];
  const lit = useMemo(() => <><Street S={S} t={2} env={0.34} exposure={0.30} sun={0} look={[0, 1, 0]} shadowR={2.5} traffic={false}>
      <Traffic x={14} z={-3.4} dir={1} paint="#7C2A2A" /></Street></>, []);
  return (<SceneCanvas pose={() => ({ pos: v.p.clone().multiplyScalar(S), target: v.t.clone().multiplyScalar(S), fov: v.f })} shadows env={0} near={0.01 * S} far={4e5} logDepth>{lit}
    <group scale={S}><Sedan paint="#12324A" shine={0.6} hide={v.hide} xray={v.x ?? 0} /><group position={[v.car ?? -7, 0, 0.05]} scale={1.36}><Traffic x={0} z={0} dir={1} paint="#3A3D42" /></group>
      <group position={HIP} rotation={[0, 0, LEAN]}><HeroSeat up={v.up} />{v.a && <Sitter a={v.a} hot={v.hot} />}</group>
      <Beam k={v.rim * 5} />{[-0.85, 0.95].map((z) => <sprite key={z} material={glare} position={[(v.car ?? -7) + 3.32, 0.97, z]} scale={[2.2, 2.2, 1]} />)}
      <pointLight position={[0.75, 1.05, 0.75]} intensity={0.55} color="#8FB8FF" distance={3} decay={2} /><pointLight position={[0.2, 1.5, 1.6]} intensity={0.5} color="#BFD2F2" distance={4} decay={2} />
    </group><Rain S={S} t={2} vel={[0.4, -9.5, 0.3]} n={1400} box={[14, 6, 9]} /><Film focus={v.p.distanceTo(V(-0.1, 1.12, 0.38)) * S} ap={v.ap} exposure={v.ex} glow={0.55} streak={0.4} vignette={0.6} /></SceneCanvas>); };