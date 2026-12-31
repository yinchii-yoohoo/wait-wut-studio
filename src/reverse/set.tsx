// The two places of the reverse-thrust clip: a dry, sunny airport (the runway clip two days earlier is a storm) and the sky above a cloud deck.
// METRES inside a scale-S group. The plane lands towards +x; its left side (-z) faces the camera, the terminal stands on the far side (+z).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ATMO_DEFAULT, Atmo, CloudField, CloudSpec, Ground, Ocean, PhotoSky, U, hdriSunDir, m2u, useHdri } from "../common/world";
import { A320neo } from "../common/a320neo";
import { Apron, BaggageTrain, Terminal, Tower } from "../planedoor/airport";
import { Asphalt, Grass, Trees, r01, seeded, tex } from "../planetyre/set";
import { Jetlet, Plumes } from "../runway/ground";
export const S = 1 / U;
type V3 = [number, number, number];
export const Sun: React.FC<{ dir: THREE.Vector3; look: V3; r: number; k?: number; sky?: string; ground?: string; fill?: number }> = ({ dir, look, r, k = 2.5, sky = "#CFE2F8", ground = "#8E8B78", fill = 0.42 }) => { const p = new THREE.Vector3(...look).addScaledVector(dir, 70);
  return <group scale={S}><directionalLight position={p.toArray()} intensity={k} color="#FFEBD0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-r} shadow-camera-right={r} shadow-camera-top={r} shadow-camera-bottom={-r} shadow-camera-near={1} shadow-camera-far={150} shadow-bias={-0.0005} shadow-normalBias={0.02} onUpdate={(l) => { l.target.position.set(...look); l.parent?.add(l.target); l.target.updateMatrixWorld(); }} /><hemisphereLight args={[sky, ground, fill]} /></group>; };
/** white boards with yellow signs, cones and daisies: something near the runway that rushes past */
const Signs: React.FC<{ shift: number }> = ({ shift }) => { const m = useMemo(() => ({ y: new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(256, 128, (g) => { g.fillStyle = "#F2C21A"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#15171A"; g.font = "800 92px Inter, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("A6", 128, 70); }) }), k: new THREE.MeshStandardMaterial({ color: "#1B1D20", roughness: 0.7 }), b: new THREE.MeshStandardMaterial({ color: "#D8A92A", roughness: 0.6 }), w: new THREE.MeshStandardMaterial({ color: "#F6F3E6", emissive: "#FFF4D8", emissiveIntensity: 0.3 }) }), []), md = (x: number, p: number) => ((x % p) + p) % p;
  return (<group>{Array.from({ length: 8 }, (_, i) => { const x = -640 + i * 160 + md(shift, 160); return [-31, 31].map((z) => <group key={`${i}${z}`} position={[x, 0, z]} rotation={[0, z < 0 ? Math.PI : 0, 0]}><mesh material={m.k} position={[0, 0.65, 0]} castShadow><boxGeometry args={[1.9, 0.95, 0.22]} /></mesh><mesh material={m.y} position={[0, 0.65, z < 0 ? -0.115 : -0.115]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.75, 0.8]} /></mesh></group>); })}
    {Array.from({ length: 24 }, (_, i) => { const x = -600 + i * 50 + md(shift, 50); return [-23.5, 23.5].map((z) => <group key={`e${i}${z}`} position={[x, 0, z]}><mesh material={m.b} position={[0, 0.13, 0]}><cylinderGeometry args={[0.07, 0.1, 0.26, 10]} /></mesh><mesh material={m.w} position={[0, 0.31, 0]}><sphereGeometry args={[0.09, 12, 8]} /></mesh></group>); })}</group>); };
/** tufts of long grass by the runway edge, for cameras near the ground. `lean` = how hard the air pushes them (radians along x) */
export const Tufts: React.FC<{ x: [number, number]; z: [number, number]; t: number; shift?: number; n?: number; h?: number; lean?: number }> = ({ x, z, t, shift = 0, n = 2600, h = 0.34, lean = 0.1 }) => {
  const im = useMemo(() => { const g = new THREE.PlaneGeometry(0.014, 1, 1, 4), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const u = p.getY(i) + 0.5; p.setX(i, p.getX(i) * (1 - 0.85 * u)); p.setY(i, u); c.set([0.35 + 0.65 * u, 0.35 + 0.65 * u, 0.3 + 0.5 * u], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#8E9C55", vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), n); m.frustumCulled = false; m.receiveShadow = true; const k = new THREE.Color(); for (let i = 0; i < n; i++) m.setColorAt(i, k.setHSL(0.17 + 0.06 * r01(i * 3), 0.35 + 0.2 * r01(i), 0.55 + 0.3 * r01(i * 7))); return m; }, [n]);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler(), L = x[1] - x[0]; for (let i = 0; i < n; i++) { const cl = Math.floor(r01(i * 1.7) * 160), px = x[0] + ((((r01(cl * 3.3) * L + (r01(i * 2.9) - 0.5) * 0.35 + shift) % L) + L) % L), pz = z[0] + r01(cl * 5.9) * (z[1] - z[0]) + (r01(i * 4.7) - 0.5) * 0.35, s = h * (0.4 + 0.9 * r01(i * 6.1)); P.set(px, 0, pz); E.set((r01(i * 8.3) - 0.5) * 0.7, r01(i * 9.7) * 6.3, 0); Q.setFromEuler(E); const w = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -lean * (1 + 0.35 * Math.sin(t * 23 + cl)) - 0.05 * Math.sin(t * 5 + i)); Q.premultiply(w); Z.set(1 + s, s, 1); M.compose(P, Q, Z); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; return <primitive object={im} />;
};
export type DayProps = { t: number; shift?: number; blur?: number; look?: V3; shadowR?: number; sunAz?: number; sunY?: number; env?: number; exposure?: number; planes?: boolean; signs?: boolean; children?: React.ReactNode; k?: number };
export const Day: React.FC<DayProps> = ({ t, shift = 0, blur = 0, look = [0, 0, 0], shadowR = 26, sunAz = -1.05, sunY = 0.62, env = 0.44, exposure = 0.92, planes = true, signs = true, children, k = 1.55 }) => {
  const info = useHdri("cumulus"), yaw = sunAz - (info.sunU - 0.5) * Math.PI * 2, dir = hdriSunDir(info, yaw); dir.y = sunY; dir.normalize();
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: m2u(-0.06), sun: dir, horizon: "#C9DDF0", haze: "#B4CBE0", rho: 1.6e-4, scaleH: m2u(1500) }, s = ((((shift + 600) % 1200) + 1200) % 1200) - 600;
  return (<><PhotoSky atmo={atmo} name="cumulus" yaw={yaw} env={env} exposure={exposure} /><Ground atmo={atmo} height={0} color="#7E8A5A" /><fogExp2 attach="fog" args={["#BDD2E6", 0.00055 / S]} /><Sun dir={dir} look={look} r={shadowR} k={k} />
    <group scale={S}><Asphalt shift={shift} blur={blur} /><Grass shift={shift} />{signs && <Signs shift={shift} />}<Trees />
      {[s, s < 0 ? s + 1200 : s - 1200].map((x, c) => <group key={c} position={[x, 0, 0]}><Apron center={[0, 205]} size={[640, 90]} /><Terminal position={[0, 0, 285]} length={520} /><Tower position={[-330, 0, 250]} />{planes && c === 0 && [-112, -37, 113].map((q) => <group key={q} position={[q, 0, 214]} rotation={[0, -Math.PI / 2, 0]}><A320neo gear rat={0} hide={["Static-Elements"]} /></group>)}<BaggageTrain position={[20 + ((t * 5) % 90), 0, 172]} /></group>)}
      {children}</group></>);
};

// ---------------- up there ----------------
const DECK: CloudSpec = { seed: 3, count: 700, center: [m2u(9000), 0], size: [m2u(60000), m2u(60000)], base: 900, tops: [700, 2100], width: [900, 3200], coverage: 0.36 };
export type HighProps = { t: number; /** metres above the sea */ alt: number; /** metres flown */ shift?: number; look?: V3; shadowR?: number; sunAz?: number; children?: React.ReactNode; exposure?: number; env?: number; deck?: Partial<CloudSpec> };
export const High: React.FC<HighProps> = ({ t, alt, shift = 0, look = [0, 0, 0], shadowR = 26, sunAz = -1.05, children, exposure = 0.62, env = 0.42, deck }) => {
  const info = useHdri("clear"), yaw = sunAz - (info.sunU - 0.5) * Math.PI * 2, dir = hdriSunDir(info, yaw), atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(alt), zenith: "#1E5CC0", sun: dir }; void exposure;
  return (<><PhotoSky atmo={atmo} name="clear" yaw={yaw} procedural env={env} /><Ocean atmo={atmo} time={t} shift={[-m2u(shift), 0]} full /><group position={[-m2u(shift), atmo.seaY, 0]}><CloudField atmo={atmo} spec={{ ...DECK, ...deck }} /></group><Sun dir={dir} look={look} r={shadowR} k={1.75} sky="#A9CBF2" ground="#7F9CBC" fill={0.50} /><group scale={S}>{children}</group></>);
};
let PUFF: THREE.Texture | null = null;
const puffTex = () => (PUFF = PUFF ?? tex(256, 256, (g) => { const r = seeded(44); for (let i = 0; i < 60; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 70, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, R = 20 + r() * 34, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, "rgba(255,255,255,0.20)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } }));
/** a white trail through the given points (metres), oldest last; it spreads and fades with age */
export const Trail: React.FC<{ pts: THREE.Vector3[]; size?: number; op?: number; seed?: number }> = ({ pts, size = 2, op = 0.55, seed = 0 }) => {
  const ms = useMemo(() => Array.from({ length: pts.length }, () => new THREE.SpriteMaterial({ map: puffTex(), color: "#FFFFFF", transparent: true, depthWrite: false, opacity: 0 })), [pts.length]); void useThree;
  return <group>{pts.map((p, i) => { const u = i / pts.length, s = size * (0.35 + 2.6 * Math.pow(u, 0.7)) * (0.8 + 0.4 * r01(i * 3 + seed)); ms[i].opacity = op * Math.min(1, i / 3) * Math.pow(1 - u, 0.8); ms[i].rotation = r01(i * 5 + seed) * 6.3; return <sprite key={i} material={ms[i]} position={[p.x + (r01(i * 7) - 0.5) * s * 0.3, p.y + (r01(i * 9) - 0.5) * s * 0.3, p.z + (r01(i * 11) - 0.5) * s * 0.3]} scale={[s, s, 1]} />; })}</group>;
};
/** what the open engine throws forwards: a ring of mist round the gap. at = engine centre (0, y, z) in plane space */
export const Blast: React.FC<{ t: number; z: number; k?: number; back?: number; n?: number; color?: string; size?: number; phis?: number[]; op?: number }> = ({ t, z, k = 1, back = 18, n = 26, color = "#F3F6F8", size = 0.9, phis = [20, 50, 80, 110, 140, 220, 250, 280, 310, 340], op = 0.115 }) => {
  const from: Jetlet[] = phis.map((f) => { const a = (f * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a) * (z < 0 ? -1 : 1); return { at: [4.95, 2.06 + 1.22 * c, z + 1.22 * s], v: [24, 13 * c, 13 * s], spread: 0.10 }; });
  return <Plumes t={t} from={from} back={back} n={n} life={0.42} size={size} op={op * k} g={0} color={color} grow={1.6} low={0.05} />;
};
/** dust the air drives along the dry runway ahead of the engines */
export const Dust: React.FC<{ t: number; z: number; k?: number; dir?: 1 | -1; back?: number; n?: number; size?: number }> = ({ t, z, k = 1, dir = 1, back = 8, n = 34, size = 2.6 }) => <Plumes t={t} from={[-1.6, 0, 1.6].map((d) => ({ at: [dir > 0 ? 6.2 : -1, 0.12, z + d] as V3, v: [dir * 26, 2.2, d * 2.2] as V3, spread: 0.18 }))} back={dir > 0 ? back : -back} n={n} life={0.9} size={size} op={0.34 * k} g={1.2} color="#DAD3C6" grow={1.8} />;
