// The A320neo standing on our own main wheels (they squash, deflate, glow). METRES: nose +x, up +y, left wing -z.
import React, { useMemo } from "react";
import * as THREE from "three";
import { A320Controls, A320neo } from "../common/a320neo";
import { glowTex } from "./set";
import { LOADED, PlaneWheel, PlaneWheelProps, TYRE_R } from "./wheel";
/** wheel stations: x of the axle, half the track, and half the gap between the two wheels of a leg */
export const GEAR = { x: 1.13, z: 3.87, d: 0.465 };
export type JetProps = A320Controls & { /** air left in each main tyre, 1 = full: left outer, left inner, right inner, right outer */ h?: [number, number, number, number]; spin?: number; discs?: number; S: number; at?: [number, number, number]; pitch?: number; wheels?: Partial<PlaneWheelProps>; only?: number[]; each?: Partial<PlaneWheelProps>[]; /** 0..1 warm light the hot brakes throw on what is around them */ glow?: number };
export const WHEELS: [number, number][] = [[-1, 1], [-1, -1], [1, -1], [1, 1]]; // [side, outer(1)/inner(-1)]
/** how high the leg stands: the tyre with the most air carries it */
export const legH = (a: number, b: number) => Math.max(a, b);
export const Jet: React.FC<JetProps> = ({ h = [LOADED, LOADED, LOADED, LOADED], spin = 0, discs = 20, S, at = [0, 0, 0], pitch = 0, wheels, only, each, glow = 0, ...c }) => {
  const L = legH(h[0], h[1]), R = legH(h[2], h[3]), dl = L - LOADED, dr = R - LOADED;
  const roll = Math.atan2(dr - dl, 2 * GEAR.z) * -1, y = (dl + dr) / 2; // both legs down = lower, one leg down = leaning
  const root = useMemo(() => new THREE.Matrix4(), []); const e = new THREE.Euler(roll, 0, pitch, "XYZ");
  const m = useMemo(() => new THREE.Matrix4(), []); m.compose(new THREE.Vector3(at[0], at[1], at[2]), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); root.makeScale(S, S, S).multiply(m);
  return (<group position={at}>
    <group position={[GEAR.x, y, 0]} rotation={e}><group position={[-GEAR.x, 0, 0]}><A320neo gear rat={0} {...c} hide={["Static-Elements", "MLGWheels", ...(c.hide ?? [])]} /></group></group>
    {WHEELS.map(([s, o], i) => { if (only && !only.includes(i)) return null; const H = s < 0 ? L : R, z = s * (GEAR.z + o * GEAR.d), flip = s * o < 0; const M = new THREE.Matrix4().multiplyMatrices(root, new THREE.Matrix4().makeTranslation(GEAR.x, H, z).multiply(new THREE.Matrix4().makeRotationY(flip ? Math.PI : 0)));
      return <group key={i} position={[GEAR.x, H, z]} rotation={[0, flip ? Math.PI : 0, 0]}><PlaneWheel {...wheels} {...each?.[i]} h={Math.min(H, TYRE_R)} spin={flip ? spin : -spin} discs={each?.[i]?.discs ?? discs} matrix={M} /></group>; })}
    {WHEELS.map(([s, o], i) => (only && !only.includes(i)) ? null : <Contact key={`c${i}`} at={[GEAR.x, 0.006, s * (GEAR.z + o * GEAR.d)]} flat={LOADED - (s < 0 ? L : R)} />)}
    {glow > 0.01 && [-1, 1].map((s) => <pointLight key={s} position={[GEAR.x, 0.62, s * GEAR.z]} color="#FF7330" intensity={1.5 * glow} distance={2.6} decay={2} />)}
  </group>);
};
const Contact: React.FC<{ at: [number, number, number]; flat: number }> = ({ at, flat }) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: glowTex(), color: "#000000", transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), []);
  return <mesh material={m} position={at} rotation={[-Math.PI / 2, 0, 0]} scale={[1.5 + flat * 3, 1.0 + flat, 1]}><planeGeometry /></mesh>;
};
