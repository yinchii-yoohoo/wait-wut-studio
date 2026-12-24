// A busy airport seen across the runway at dusk: a glass terminal with its lights on, gates with parked planes, jet bridges,
// flood-light masts, a control tower, hangars, vehicles with beacons, blue taxiway lights and a city glowing behind the trees.
// METRES. Everything stands on ground y = 0; the terminal faces -z (towards the runway).
import React, { useMemo } from "react";
import * as THREE from "three";
import { A320neo } from "../common/a320neo";
import { BaggageTrain, FireTruck } from "../planedoor/airport";
import { glowTex, seeded, tex } from "./set";

/** warm rooms behind glass: floors, columns, ceiling lamps, gate signs and tiny travellers */
const hallTex = (seed: number) => tex(2048, 512, (g) => {
  const r = seeded(seed), W = 2048, H = 512; const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, "#FFD79A"); q.addColorStop(0.45, "#F3B66E"); q.addColorStop(0.58, "#8D6A48"); q.addColorStop(1, "#C98F55"); g.fillStyle = q; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "255,240,205" : "120,80,48"},${0.10 + r() * 0.22})`; g.fillRect(r() * W, (r() < 0.5 ? 20 : 300) + r() * 40, 60 + r() * 240, 60 + r() * 140); }
  g.fillStyle = "#FFF6DF"; for (let x = 16; x < W; x += 64) { g.fillRect(x, 34, 34, 7); g.fillRect(x + 20, 300, 26, 6); }
  g.fillStyle = "#4A3A2E"; g.fillRect(0, 262, W, 26); g.fillStyle = "rgba(70,52,38,0.75)"; for (let x = 0; x < W; x += 256) g.fillRect(x + 90, 0, 20, H);
  for (let i = 0; i < 7; i++) { const x = 60 + i * 290 + r() * 60; g.fillStyle = "#10243F"; g.fillRect(x, 86, 92, 34); g.fillStyle = "#F6C846"; g.fillRect(x + 6, 92, 24, 22); g.fillStyle = "#E9EEF4"; g.fillRect(x + 38, 97, 44, 5); g.fillRect(x + 38, 107, 30, 4); }
  for (const [y, n] of [[262, 90], [506, 110]] as [number, number][]) for (let i = 0; i < n; i++) { const x = r() * W, h = 38 + r() * 14; g.fillStyle = `rgb(${30 + r() * 60},${26 + r() * 40},${28 + r() * 50})`; g.fillRect(x, y - h * 0.8, 8 + r() * 4, h * 0.8); g.beginPath(); g.arc(x + 5, y - h * 0.88, 4.6, 0, 7); g.fill(); }
  g.fillStyle = "#2B2F35"; for (let x = 0; x < W; x += 32) g.fillRect(x, 0, x % 128 ? 2 : 5, H); for (const y of [0, 128, 256, 288, 400]) g.fillRect(0, y, W, 4);
});
const cityTex = () => tex(4096, 256, (g) => {
  const r = seeded(4021); g.clearRect(0, 0, 4096, 256); const glow = g.createLinearGradient(0, 40, 0, 256); glow.addColorStop(0, "rgba(255,176,110,0)"); glow.addColorStop(1, "rgba(255,176,110,0.30)"); g.fillStyle = glow; g.fillRect(0, 0, 4096, 256);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 230; i++) { const x = r() * 4096, w = 14 + r() * 40, c = Math.exp(-Math.pow(((x % 2048) - 900) / 420, 2)), h = 20 + r() * 40 + c * r() * 130; g.fillStyle = k ? "#4E4C60" : "#6F6A7C"; g.fillRect(x, 256 - h, w, h); if (h > 90 && r() < 0.4) g.fillRect(x + w / 2 - 1, 256 - h - 18, 2, 18); for (let a = x + 3; a < x + w - 3; a += 5) for (let b = 256 - h + 5; b < 250; b += 7) if (r() < 0.30) { g.fillStyle = r() < 0.8 ? "rgba(255,214,150,0.85)" : "rgba(214,230,255,0.85)"; g.fillRect(a, b, 2, 3); } }
});
/** a point light with a halo you can see from far away */
export const Lamp: React.FC<{ at: [number, number, number]; color?: string; size?: number; op?: number }> = ({ at, color = "#FFE7B8", size = 3, op = 0.9 }) => {
  const m = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [color]); m.opacity = op; return <sprite material={m} position={at} scale={[size, size, 1]} />;
};
const Mast: React.FC<{ x: number; z: number }> = ({ x, z }) => {
  const m = useMemo(() => ({ p: new THREE.MeshStandardMaterial({ color: "#7E848B", roughness: 0.6, metalness: 0.5 }), l: new THREE.MeshBasicMaterial({ color: "#FFF4DA", toneMapped: false }) }), []);
  return (<group position={[x, 0, z]}><mesh material={m.p} position={[0, 13, 0]}><cylinderGeometry args={[0.18, 0.36, 26, 10]} /></mesh><mesh material={m.p} position={[0, 26, 0]}><boxGeometry args={[5, 0.35, 0.5]} /></mesh>{[-1.9, -0.65, 0.65, 1.9].map((q) => <mesh key={q} material={m.l} position={[q, 25.7, -0.4]} rotation={[0.7, 0, 0]}><boxGeometry args={[0.85, 0.6, 0.12]} /></mesh>)}<Lamp at={[0, 25.6, -0.8]} size={13} op={0.75} /></group>);
};
/** the long building. `gates` = x of each jet bridge */
export const LitTerminal: React.FC<{ length?: number; gates: number[]; seed?: number }> = ({ length = 420, gates, seed = 5 }) => {
  const m = useMemo(() => { const h = hallTex(seed), h2 = h; h.wrapS = THREE.RepeatWrapping; h.repeat.set(length / 105, 1);
    return { hall: new THREE.MeshStandardMaterial({ map: h, emissiveMap: h2, emissive: "#FFFFFF", emissiveIntensity: 0.62, roughness: 0.2, metalness: 0.1 }), wall: new THREE.MeshStandardMaterial({ color: "#B9BABD", roughness: 0.75 }), roof: new THREE.MeshStandardMaterial({ color: "#8E959D", roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }), under: new THREE.MeshStandardMaterial({ color: "#D9A469", roughness: 0.7, emissive: "#C97B35", emissiveIntensity: 0.25 }), br: new THREE.MeshStandardMaterial({ color: "#B4B9BF", roughness: 0.5, metalness: 0.3 }), glass: new THREE.MeshStandardMaterial({ color: "#F2B871", emissive: "#F0A85A", emissiveIntensity: 0.55, roughness: 0.3 }), dark: new THREE.MeshStandardMaterial({ color: "#2E3339", roughness: 0.6 }), sign: new THREE.MeshBasicMaterial({ color: "#FFC93C", toneMapped: false }) }; }, [length, seed]);
  const roof = useMemo(() => { const s = new THREE.Shape(); const N = 28, y = (u: number) => 17.5 + 6.2 * Math.sin(Math.PI * (0.12 + 0.78 * u)); s.moveTo(-9, y(0)); for (let i = 1; i <= N; i++) s.lineTo(-9 + (i / N) * 50, y(i / N)); for (let i = N; i >= 0; i--) s.lineTo(-9 + (i / N) * 50, y(i / N) - 0.9); const g = new THREE.ExtrudeGeometry(s, { depth: length + 14, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate((length + 14) / 2, 0, 0); return g; }, [length]);
  return (<group>
    <mesh material={m.wall} position={[0, 2.4, 14]}><boxGeometry args={[length, 4.8, 28]} /></mesh><mesh material={m.hall} position={[0, 11.4, 0.4]} rotation={[0, Math.PI, 0]}><planeGeometry args={[length, 13.2]} /></mesh><mesh material={m.wall} position={[0, 11.5, 15]}><boxGeometry args={[length, 13.4, 28.8]} /></mesh>
    <mesh geometry={roof} material={m.roof} /><mesh material={m.under} position={[0, 18.6, -4]} rotation={[Math.PI / 2 + 0.18, 0, 0]}><planeGeometry args={[length, 9]} /></mesh>
    {Array.from({ length: Math.floor(length / 21) + 1 }, (_, i) => <mesh key={i} material={m.wall} position={[-length / 2 + i * 21, 9.4, -5.5]} rotation={[0.16, 0, 0]}><cylinderGeometry args={[0.28, 0.36, 18.6, 12]} /></mesh>)}
    {Array.from({ length: Math.floor(length / 14) }, (_, i) => <mesh key={`d${i}`} material={i % 3 ? m.dark : m.glass} position={[-length / 2 + 7 + i * 14, 1.9, -0.06]}><boxGeometry args={[i % 3 ? 5 : 3.2, 3.2, 0.1]} /></mesh>)}
    {gates.map((x, i) => (<group key={x} position={[x, 0, -3]}><mesh material={m.br} position={[0, 5.6, -3]}><cylinderGeometry args={[2.6, 2.6, 3.6, 20]} /></mesh><group position={[0, 5.4, -5]} rotation={[0.03, 0.32, 0]}><mesh material={m.br} position={[0, 0, -11]}><boxGeometry args={[3, 3, 21]} /></mesh><mesh material={m.glass} position={[-1.52, 0.35, -11]}><boxGeometry args={[0.05, 1.0, 18]} /></mesh><mesh material={m.glass} position={[1.52, 0.35, -11]}><boxGeometry args={[0.05, 1.0, 18]} /></mesh><mesh material={m.br} position={[0, 0.1, -22.5]}><cylinderGeometry args={[2.3, 2.3, 3.4, 16]} /></mesh><mesh material={m.dark} position={[0, -3.2, -18]}><boxGeometry args={[0.6, 4.4, 0.6]} /></mesh><mesh material={m.dark} position={[0, -5.0, -18]}><boxGeometry args={[3.2, 0.9, 1.1]} /></mesh></group><mesh material={m.dark} position={[4.4, 9.2, 2.4]}><boxGeometry args={[2.6, 2.6, 0.3]} /></mesh><mesh material={m.sign} position={[4.4, 9.2, 2.2]}><boxGeometry args={[2.0 - (i % 2) * 0.4, 0.5, 0.08]} /></mesh></group>))}
  </group>);
};
/** the tower with its lit cab and a red lamp on top */
const TowerLit: React.FC<{ at: [number, number, number]; t: number }> = ({ at, t }) => {
  const m = useMemo(() => ({ c: new THREE.MeshStandardMaterial({ color: "#C9C8C6", roughness: 0.7 }), g: new THREE.MeshStandardMaterial({ color: "#35506B", emissive: "#5FA6C8", emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.5 }), r: new THREE.MeshStandardMaterial({ color: "#7F858C", roughness: 0.5, metalness: 0.5 }), w: new THREE.MeshBasicMaterial({ color: "#FFD592", toneMapped: false }) }), []);
  return (<group position={at}><mesh material={m.c} position={[0, 24, 0]}><cylinderGeometry args={[3.0, 4.6, 48, 28]} /></mesh>{[10, 18, 26, 34].map((y) => <mesh key={y} material={m.w} position={[0, y, -4.35 + y * 0.029]}><boxGeometry args={[0.5, 1.3, 0.2]} /></mesh>)}<mesh material={m.r} position={[0, 49.2, 0]}><cylinderGeometry args={[7.2, 3.4, 3.4, 12]} /></mesh><mesh material={m.g} position={[0, 53, 0]}><cylinderGeometry args={[7.9, 6.7, 4.3, 12]} /></mesh>{Array.from({ length: 12 }, (_, i) => <mesh key={i} material={m.r} position={[Math.cos(i * 0.5236) * 7.35, 53, Math.sin(i * 0.5236) * 7.35]}><boxGeometry args={[0.24, 4.4, 0.24]} /></mesh>)}<mesh material={m.r} position={[0, 55.8, 0]}><cylinderGeometry args={[8.5, 8.5, 1.2, 12]} /></mesh><mesh material={m.r} position={[0, 60, 0]}><cylinderGeometry args={[0.1, 0.18, 8, 8]} /></mesh><Lamp at={[0, 64.2, 0]} color="#FF3B2A" size={6} op={0.35 + 0.6 * Math.max(0, Math.sin(t * 3.4))} /></group>);
};
const Hangar: React.FC<{ at: [number, number, number]; w?: number }> = ({ at, w = 70 }) => {
  const m = useMemo(() => ({ a: new THREE.MeshStandardMaterial({ color: "#8E979F", roughness: 0.6, metalness: 0.3 }), o: new THREE.MeshStandardMaterial({ color: "#F1C585", emissive: "#EFB66C", emissiveIntensity: 0.7 }), d: new THREE.MeshStandardMaterial({ color: "#6A737B", roughness: 0.6 }) }), []);
  return (<group position={at}><mesh material={m.a} position={[0, 0, 24]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.55]}><cylinderGeometry args={[w / 2, w / 2, 48, 40, 1, false, Math.PI / 2, Math.PI]} /></mesh><mesh material={m.d} position={[-w * 0.22, 6.5, -0.2]}><boxGeometry args={[w * 0.4, 13, 0.4]} /></mesh><mesh material={m.o} position={[w * 0.14, 6.2, -0.15]}><boxGeometry args={[w * 0.32, 12.4, 0.2]} /></mesh></group>);
};
/** a van with an amber beacon, driving */
const Van: React.FC<{ at: [number, number, number]; heading: number; t: number; color?: string }> = ({ at, heading, t, color = "#E8E7E2" }) => {
  const m = useMemo(() => ({ b: new THREE.MeshStandardMaterial({ color, roughness: 0.5 }), g: new THREE.MeshStandardMaterial({ color: "#1B252E", roughness: 0.2 }), k: new THREE.MeshStandardMaterial({ color: "#17181A" }) }), [color]);
  return (<group position={at} rotation={[0, heading, 0]}><mesh material={m.b} position={[-0.4, 1.35, 0]}><boxGeometry args={[4.4, 1.9, 1.95]} /></mesh><mesh material={m.b} position={[2.1, 0.95, 0]}><boxGeometry args={[0.9, 1.0, 1.9]} /></mesh><mesh material={m.g} position={[1.4, 1.75, 0]}><boxGeometry args={[0.95, 0.75, 1.98]} /></mesh>{[-1.6, 1.7].map((x) => <mesh key={x} material={m.k} position={[x, 0.36, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.36, 0.36, 2.0, 16]} /></mesh>)}<Lamp at={[2.6, 0.95, 0.6]} size={1.6} /><Lamp at={[2.6, 0.95, -0.6]} size={1.6} /><Lamp at={[0.6, 2.5, 0]} color="#FF9A1F" size={3.2} op={0.25 + 0.75 * Math.max(0, Math.sin(t * 8 + at[2]))} /></group>);
};
export type FieldProps = { t: number; /** metres the world has slid past the plane */ shift?: number; z?: number; planes?: boolean };
/** the whole place, `z` metres across from the runway's centre line */
export const Airfield: React.FC<FieldProps> = ({ t, shift = 0, z = 262, planes = true }) => {
  const m = useMemo(() => { const c = cityTex(); c.wrapS = THREE.RepeatWrapping; const apron = new THREE.MeshStandardMaterial({ color: "#7C7D80", roughness: 0.92 }), way = new THREE.MeshStandardMaterial({ color: "#5D5F63", roughness: 0.92 }), line = new THREE.MeshStandardMaterial({ color: "#D8B23A", roughness: 0.8 }); return { c: new THREE.MeshBasicMaterial({ map: c, transparent: true, depthWrite: false, toneMapped: false, color: "#C9B6B8" }), apron, way, line }; }, []);
  // the building repeats every 900 m so a plane doing 300 km/h never runs out of airport
  const s = ((((shift + 450) % 900) + 900) % 900) - 450;
  const gates = [-168, -112, -56, 0, 56, 112, 168];
  return (<group>
    {[0, 1, 2, 3].map((k) => <mesh key={k} material={m.c} position={[Math.sin(k * 1.5708) * 1250, 22, Math.cos(k * 1.5708) * 1100]} rotation={[0, k * 1.5708 + Math.PI, 0]} renderOrder={-1}><planeGeometry args={[2600, 78]} /></mesh>)}
    {[s, s < 0 ? s + 900 : s - 900].map((x, c) => (<group key={c} position={[x, 0, 0]}>
      <mesh material={m.way} position={[0, 0.012, 92]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[900, 23]} /></mesh><mesh material={m.line} position={[0, 0.03, 92]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[900, 0.35]} /></mesh>
      <mesh material={m.apron} position={[30, 0.014, z - 34]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[620, 92]} /></mesh>
      {Array.from({ length: 30 }, (_, i) => [79, 105].map((zz) => <Lamp key={`${i}${zz}`} at={[-450 + i * 30, 0.35, zz]} color="#3F74FF" size={1.5} />))}
      <group position={[40, 0, z + 12]}><LitTerminal gates={gates} /></group>
      <TowerLit at={[-215, 0, z + 30]} t={t} /><Hangar at={[-330, 0, z + 5]} /><Hangar at={[-408, 0, z + 5]} w={64} />
      {[-190, -100, -14, 72, 158, 244].map((q) => <Mast key={q} x={q} z={z - 34} />)}
      {c === 0 && planes && [[-66, 0.02], [-14, -0.03], [98, 0.04]].map(([q, a], i) => <group key={i} position={[q, 0, z - 26]} rotation={[0, -Math.PI / 2 + a, 0]}><A320neo gear rat={0} /></group>)}
      <group position={[-30 + ((t * 5) % 160), 0, z - 62]}><BaggageTrain position={[0, 0, 0]} /></group>
      <Van at={[60 - ((t * 11) % 260), 0, 112]} heading={Math.PI} t={t} /><Van at={[-190 + ((t * 9) % 240), 0, z - 70]} heading={0} t={t + 3} color="#F0C02B" />
    </group>))}
  </group>);
};
export { FireTruck };
