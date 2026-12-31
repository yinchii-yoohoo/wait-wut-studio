// The three scenes that took the place of wheel shots (owner, 29 Dec: "too many shots of aircraft wheel"): a windsock in the storm, a
// passenger's window seat behind the wing, and the control tower. METRES.
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BlenderCabinWindow } from "../common/models";
import { Person } from "../common/people";
import { r01, seeded, tex } from "../planetyre/set";
import { Me, rb, rod } from "./props";
type V3 = [number, number, number];
const M = (color: string, roughness = 0.5, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });

/** an airport windsock, five bands, standing straight out in the gale. It streams towards `dir` (radians round y, 0 = +x) */
export const Windsock: React.FC<{ t: number; dir?: number }> = ({ t, dir = 0 }) => {
  const NU = 60, NR = 28, L = 3.7, o = useMemo(() => { const g = new THREE.CylinderGeometry(1, 1, 1, NR, NU, true), map = tex(1024, 256, (c) => { const r = seeded(9); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#E9E6DE" : "#E2571B"; c.fillRect((i * 1024) / 5, 0, 1024 / 5 + 1, 256); } for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(30,26,24,${r() * 0.07})`; c.fillRect(r() * 1024, r() * 256, 2 + r() * 40, 1 + r() * 2); } c.fillStyle = "rgba(40,30,25,0.35)"; for (let i = 1; i < 5; i++) c.fillRect((i * 1024) / 5 - 2, 0, 3, 256); }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i)); return { g, m: new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.55, emissive: "#5A2A12", emissiveMap: map, emissiveIntensity: 0.25 }), pole: M("#C9CDD0", 0.4, 0.3), red: M("#B8321E", 0.5) }; }, []);
  const p = o.g.attributes.position as THREE.BufferAttribute; for (let j = 0; j <= NU; j++) for (let i = 0; i <= NR; i++) { const u = j / NU, a = (i / NR) * 6.2832, R = 0.46 - 0.24 * u, w = Math.pow(u, 1.4), y = -0.35 * u * u + w * (0.16 * Math.sin(u * 7 - t * 15) + 0.05 * Math.sin(u * 17 - t * 31)), z = w * (0.13 * Math.sin(u * 6 - t * 12 + 1)), rr = R * (1 + 0.07 * Math.sin(a * 3 + u * 9 - t * 18) * u + 0.03 * Math.sin(a * 5 - t * 26 + u * 20)); p.setXYZ(j * (NR + 1) + i, u * L, y + Math.sin(a) * rr, z + Math.cos(a) * rr); } p.needsUpdate = true; o.g.computeVertexNormals(); o.g.computeBoundingSphere();
  return (<group><Me g={rod([0, 0, 0], [0, 5.6, 0], 0.06, 18)} m={o.pole} />{[0.6, 1.8, 3.0].map((y) => <Me key={y} g={rod([0, y, 0], [0, y + 0.6, 0], 0.063, 18)} m={o.red} />)}<mesh position={[0, 5.68, 0]}><sphereGeometry args={[0.09, 16, 12]} /><meshBasicMaterial color={new THREE.Color("#FF3A22").multiplyScalar(3)} toneMapped={false} /></mesh>
    <group position={[0, 5.1, 0]} rotation={[0, -dir, 0]}><mesh position={[0.10, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={o.pole}><torusGeometry args={[0.46, 0.022, 10, 40]} /></mesh><Me g={rod([0, 0.44, 0], [0.12, 0.44, 0], 0.02)} m={o.pole} /><Me g={rod([0, -0.44, 0], [0.12, -0.44, 0], 0.02)} m={o.pole} /><group position={[0.12, 0, 0]}><mesh geometry={o.g} material={o.m} castShadow receiveShadow /></group></group></group>);
};

/** drops creeping backwards over the outer pane, each with its tail. Pane in x/y, `back` = -1 or 1 along x */
const Trails: React.FC<{ t: number; w: number; h: number; back: number; n?: number }> = ({ t, w, h, back, n = 130 }) => {
  const o = useMemo(() => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(1, 1, 0.3); const im = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ color: "#CBD6E0", roughness: 0.03, transparent: true, opacity: 0.5, envMapIntensity: 1.8, clearcoat: 1 }), n * 2); im.frustumCulled = false; return im; }, [n]), X = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), ax = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < n; i++) { const mv = i % 3 === 0, sp = mv ? 0.10 + 0.32 * r01(i * 3.3) : 0, c = r01(i * 1.7) + (sp * t) / w, k = Math.floor(c), u = c - k, x = (u - 0.5) * w * back, y = (r01(i * 2.9 + k * 1.3) - 0.5) * h - (mv ? u * 0.05 : 0), s = 0.0009 + 0.0026 * Math.pow(r01(i * 7.3 + k), 2); Q.setFromAxisAngle(ax, back * -0.14); P.set(x, y, 0); Z.set(s * (mv ? 1.5 : 1), s, s); X.compose(P, Q, Z); o.setMatrixAt(i * 2, X); const L = mv ? 0.016 + 0.05 * sp : 0; P.set(x - back * L, y + L * 0.14, 0); Z.set(L, s * 0.42, s * 0.5); X.compose(P, Q, Z); o.setMatrixAt(i * 2 + 1, X); } o.instanceMatrix.needsUpdate = true; return <primitive object={o} />;
};
/** the seat by the window, left side of the cabin. Put it at the window's centre; the cabin is towards +z */
export const WindowSeat: React.FC<{ t: number; /** no rain on the glass */ dry?: boolean; children?: React.ReactNode }> = ({ t, dry, children }) => {
  const o = useMemo(() => { const cloth = tex(512, 512, (g) => { const r = seeded(4); g.fillStyle = "#26364C"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { const v = 26 + r() * 46; g.fillStyle = `rgba(${v},${v + 14},${v + 36},0.5)`; g.fillRect(r() * 512, r() * 512, 2, 1 + r() * 2); } }); cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(3, 3); return { cloth: new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.92 }), wall: M("#D9D7D1", 0.75), shell: M("#8F9499", 0.6), head: M("#C8CDD2", 0.8) }; }, []);
  const ref = useRef<THREE.Group>(null); useLayoutEffect(() => { ref.current?.traverse((q) => { if ((dry ? /^(Pane_|Seal)/ : /^Pane_/).test(q.name)) q.visible = false; }); }); // the milky panes: the rain on the glass is enough
  return (<group><group ref={ref} rotation={[0, Math.PI, 0]}><BlenderCabinWindow shade={-0.75} />{!dry && <group position={[0, 0, 0.083]}><Trails t={t} w={0.27} h={0.37} back={1} /></group>}</group>
    {[-1, 1].map((q) => <mesh key={q} material={o.wall} position={[q * 1.06, 0, 0.055]}><boxGeometry args={[0.8, 2.4, 0.02]} /></mesh>)}{[-1, 1].map((q) => <mesh key={`v${q}`} material={o.wall} position={[0, q * 1.1, 0.055]}><boxGeometry args={[3, 0.8, 0.02]} /></mesh>)}
    {[-1, 1].map((q) => <group key={`b${q}`}><mesh material={o.wall} position={[q * 0.42, 0, -0.015]}><boxGeometry args={[0.5, 1.2, 0.01]} /></mesh><mesh material={o.wall} position={[0, q * 0.47, -0.015]}><boxGeometry args={[1.2, 0.5, 0.01]} /></mesh></group>)}
    <group position={[0.46, -0.42, 0.36]} rotation={[0, 0, -0.10]}><Me g={rb(0.11, 1.02, 0.45, 0.05, [0, 0, 0])} m={o.cloth} /><Me g={rb(0.03, 0.62, 0.40, 0.014, [-0.062, 0.02, 0])} m={o.shell} /><Me g={rb(0.125, 0.22, 0.34, 0.05, [0, 0.42, 0])} m={o.head} /></group>
    {children}<pointLight position={[-0.25, 0.75, 0.75]} intensity={0.10} color="#FFE2B8" distance={2.4} decay={2} /></group>);
};

const radarTex = () => tex(512, 384, (g) => { const r = seeded(18); g.fillStyle = "#04110F"; g.fillRect(0, 0, 512, 384); g.strokeStyle = "rgba(70,220,170,0.6)"; g.lineWidth = 2; for (const q of [50, 100, 150]) { g.beginPath(); g.arc(230, 200, q, 0, 7); g.stroke(); } g.strokeStyle = "rgba(120,255,210,0.9)"; g.lineWidth = 4; g.beginPath(); g.moveTo(60, 230); g.lineTo(420, 160); g.stroke(); g.fillStyle = "#F4C14A"; g.font = "600 20px Inter, Arial"; for (let i = 0; i < 6; i++) { const x = 60 + r() * 360, y = 50 + r() * 290; g.fillRect(x, y, 9, 9); g.fillRect(x + 16, y - 2, 46, 4); g.fillRect(x + 16, y + 8, 30, 4); } });
/** inside the control tower, eye level = 1.62 above the floor at the origin, looking +z through the slanted glass */
export const Tower: React.FC<{ t: number }> = ({ t }) => {
  const o = useMemo(() => ({ fr: M("#2A3036", 0.55, 0.3), desk: M("#1C2126", 0.6), top: M("#343B42", 0.45), scr: new THREE.MeshBasicMaterial({ map: radarTex(), toneMapped: false, color: new THREE.Color(0.85, 0.85, 0.85) }), rim: M("#0D0F12", 0.5), key: M("#C9502A", 0.5), glass: new THREE.MeshPhysicalMaterial({ color: "#9DB4BF", transparent: true, opacity: 0.06, roughness: 0.04, depthWrite: false, side: THREE.DoubleSide }) }), []);
  const lean = 0.26, Z0 = 2.3, post = (x: number) => <Me key={x} g={rb(0.075, 3.2, 0.10, 0.015, [x, -0.05, 0])} m={o.fr} />;
  return (<group><group position={[0, 2.0, Z0 + 0.25]} rotation={[lean, 0, 0]}>{[-2.55, -0.62, 1.31, 3.2].map(post)}<Me g={rb(7, 0.11, 0.12, 0.015, [0, -1.24, 0])} m={o.fr} /><Me g={rb(7, 0.5, 0.2, 0.03, [0, 1.48, 0])} m={o.fr} /><mesh material={o.glass}><planeGeometry args={[7, 2.8]} /></mesh></group>
    <Me g={rb(7, 0.06, 0.95, 0.02, [0, 0.69, Z0 - 0.55])} m={o.top} /><Me g={rb(7, 0.85, 0.7, 0.02, [0, 0.25, Z0 - 0.45])} m={o.desk} />
    {([[-0.95, 0.10], [-0.30, -0.02], [0.62, -0.14], [1.28, -0.24]] as [number, number][]).map(([x, ry], i) => <group key={x} position={[x, 0.93, Z0 - 0.42]} rotation={[-0.28, Math.PI + ry, 0]}><Me g={rb(0.58, 0.40, 0.035, 0.012)} m={o.rim} /><mesh material={o.scr} position={[0, 0, 0.0185]} scale={[i % 2 ? -1 : 1, 1, 1]}><planeGeometry args={[0.54, 0.36]} /></mesh><Me g={rb(0.05, 0.18, 0.03, 0.01, [0, -0.24, -0.02])} m={o.rim} /></group>)}
    <Person who="remy" t={t + 1.2} acts={[{ clip: "LookingAround", from: 0 }]} position={[-0.53, 0, 1.12]} facing={0.12} height={1.80} />
    <pointLight position={[0.2, 1.35, Z0 - 0.9]} intensity={0.10} color="#58E0B8" distance={2.6} decay={2} /></group>);
};
void (0 as unknown as V3);
