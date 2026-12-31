// The runway at dusk for the plane tyres clip: grooved asphalt with paint, tyre marks and lit edge lamps, grass, a far
// terminal with its windows on, a tower and a dark tree line, all under a photographed sunset. METRES inside a scale-S group.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import { ATMO_DEFAULT, Atmo, Ground, PhotoSky, hdriSunDir, m2u, useHdri } from "../common/world";
import { Apron } from "../planedoor/airport";
import { Airfield } from "./airfield";

export const r01 = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
export const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 12; return t; };

export const RW = { half: 22.5, len: 2600 };
/** asphalt: fine stone texture up close, big patches, the dark rubber lanes under the wheels, centre line and edges */
export const Asphalt: React.FC<{ shift: number; blur?: number }> = ({ shift, blur = 0 }) => {
  const [d, n] = useLoader(THREE.TextureLoader, [staticFile("textures/concrete_floor_03_diff_2k.jpg"), staticFile("textures/concrete_floor_03_nor_gl_2k.jpg")]);
  const { mat, paint } = useMemo(() => {
    const L = 400; // the pattern repeats every 400 m
    const dd = d.clone(), nn = n.clone(); for (const t of [dd, nn]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(4, Math.round(L / 2.2 / (1 + 34 * blur))), (RW.half * 2 + 15) / 2.2); t.anisotropy = 12; t.needsUpdate = true; } dd.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: dd, normalMap: nn, color: "#6F7278", roughness: 0.9, normalScale: new THREE.Vector2(0.9 * (1 - 0.6 * blur), 0.9 * (1 - 0.6 * blur)) });
    const W = 4096, H = 600, rs = seeded(515), y = (z: number) => ((z + 30) / 60) * H, x = (m: number) => (m / L) * W;
    const paint = tex(W, H, (g) => {
      g.clearRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${rs() < 0.5 ? "20,22,26" : "150,150,152"},${0.03 + rs() * 0.05})`; g.fillRect(rs() * W, rs() * H, 60 + rs() * 500, 4 + rs() * 30); }
      for (const z of [-3.87, 3.87, 0]) for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(12,12,14,${0.05 + rs() * 0.10})`; g.fillRect(rs() * W, y(z + (rs() - 0.5) * (z ? 2.6 : 1)) - 2, 300 + rs() * 1500, 2 + rs() * 5); }
      g.fillStyle = "rgba(226,226,220,0.88)"; for (let m = 0; m < L; m += 50) g.fillRect(x(m), y(-0.45), x(30), y(0.45) - y(-0.45));
      for (const s of [-1, 1]) g.fillRect(0, y(s * 21) - 4.5, W, 9);
      g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${rs() * 0.35})`; g.fillRect(rs() * W, rs() * H, 2 + rs() * 26, 1 + rs() * 2); }
    }); paint.wrapS = THREE.RepeatWrapping;
    return { mat, paint: new THREE.MeshStandardMaterial({ map: paint, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  }, [d, n, blur]);
  const s = ((shift % 400) + 400) % 400;
  return (<group>{[-2, -1, 0, 1, 2].map((i) => (<group key={i} position={[i * 400 + s - 200, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}><mesh material={mat} receiveShadow><planeGeometry args={[400, 60]} /></mesh><mesh material={paint} position={[0, 0, 0.003]} receiveShadow><planeGeometry args={[400, 60]} /></mesh></group>))}</group>);
};

let GLOW: THREE.Texture | null = null;
export const glowTex = () => (GLOW = GLOW ?? tex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(0.18, "rgba(255,255,255,0.55)"); q.addColorStop(0.5, "rgba(255,255,255,0.12)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
/** runway edge lamps every 50 m, each with a little halo */
export const EdgeLights: React.FC<{ shift: number; blur?: number }> = ({ shift, blur = 0 }) => {
  const m = useMemo(() => ({ body: new THREE.MeshStandardMaterial({ color: "#C9A227", roughness: 0.6 }), lens: new THREE.MeshBasicMaterial({ color: "#FFF3D2", toneMapped: false }), streak: new THREE.MeshBasicMaterial({ color: "#FFE2A6", toneMapped: false, transparent: true, opacity: 0.55 }), halo: new THREE.SpriteMaterial({ map: glowTex(), color: "#FFE2A6", transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }) }), []);
  const s = ((shift % 50) + 50) % 50;
  return (<group>{Array.from({ length: 40 }, (_, i) => [-1, 1].map((sd) => (<group key={`${i}${sd}`} position={[(i - 20) * 50 + s, 0, sd * 24]}><mesh material={m.body} position={[0, 0.14, 0]}><cylinderGeometry args={[0.07, 0.1, 0.28, 12]} /></mesh><mesh material={m.lens} position={[0, 0.34, 0]}><sphereGeometry args={[0.09, 14, 10]} /></mesh><sprite material={m.halo} position={[0, 0.36, 0]} scale={[1.7, 1.7, 1]} />{blur > 0 && <mesh material={m.streak} position={[0, 0.36, 0]}><boxGeometry args={[2.8 * blur, 0.05, 0.05]} /></mesh>}</group>)))}</group>);
};
export const Grass: React.FC<{ shift: number }> = ({ shift }) => {
  const [d, n] = useLoader(THREE.TextureLoader, [staticFile("textures/grass_ground_diff_2k.jpg"), staticFile("textures/grass_ground_nor_gl_2k.jpg")]);
  const mat = useMemo(() => { const dd = d.clone(), nn = n.clone(); for (const t of [dd, nn]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2600 / 4, 460 / 4); t.anisotropy = 8; t.needsUpdate = true; } dd.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: dd, normalMap: nn, color: "#8E9A66", roughness: 1 }); }, [d, n]);
  const s = ((shift % 4) + 4) % 4; return (<group>{[-1, 1].map((sd) => <mesh key={sd} material={mat} position={[s, -0.02, sd * 259]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[2600, 460]} /></mesh>)}</group>);
};
/** a far tree line so the horizon is never a ruler-straight edge */
export const Trees: React.FC = () => {
  const m = useMemo(() => { const t = tex(2048, 128, (g) => { g.clearRect(0, 0, 2048, 128); const r = seeded(99); for (let i = 0; i < 900; i++) { const x = r() * 2048, h = 26 + r() * 50 * (0.5 + 0.5 * Math.sin(x * 0.009)); g.fillStyle = `rgb(${26 + r() * 14},${34 + r() * 14},${34 + r() * 10})`; g.beginPath(); g.ellipse(x, 128 - h * 0.45, 9 + r() * 13, h * 0.55, 0, 0, 7); g.fill(); } g.fillStyle = "#222B2C"; g.fillRect(0, 112, 2048, 16); }); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; return new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.35 }); }, []);
  return (<group>{[-1, 1].map((s) => <mesh key={s} material={m} position={[0, 7, s * 640]} rotation={[0, s > 0 ? Math.PI : 0, 0]}><planeGeometry args={[2600, 20]} /></mesh>)}{[-1, 1].map((s) => <mesh key={`e${s}`} material={m} position={[s * 1290, 9, 0]} rotation={[0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}><planeGeometry args={[1300, 20]} /></mesh>)}</group>);
};

export type DuskProps = { S: number; /** metres the world has slid past the plane */ shift?: number; sunAz?: number; look?: [number, number, number]; shadowR?: number; far?: boolean; /** seconds, for the lights and vehicles across the field */ t?: number; planes?: boolean; /** the terminal on the other side */ flip?: boolean; /** 0..1 speed blur on the ground */ blur?: number; stand?: boolean; /** ground level (the gate looks down from the first floor) */ groundY?: number; exposure?: number; env?: number; sun?: number; dim?: number };
/** the whole place. The sun's direction turns with `sunAz`; shadows are sharp in a box of radius `shadowR` round `look` */
export const Dusk: React.FC<DuskProps> = ({ S, shift = 0, sunAz = 3.85, look = [0, 0, 0], shadowR = 8, far = true, t = 0, planes = true, flip = false, blur = 0, stand = false, groundY = 0, exposure = 0.66, env = 0.40, sun = 0.95, dim = 1 }) => {
  const info = useHdri("sunset"), yaw = sunAz - (info.sunU - 0.5) * Math.PI * 2, dir = hdriSunDir(info, yaw); const low = dir.clone(); low.y = Math.max(low.y, 0.2); low.normalize();
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: m2u(groundY - 0.05), sun: low, horizon: "#E7BFA6", haze: "#B79C9C", zenith: "#5B6EA8", rho: 1.6e-4, scaleH: m2u(1500) };
  const p = new THREE.Vector3(...look).addScaledVector(low, 60);
  return (<>
    <PhotoSky atmo={atmo} name="sunset" yaw={yaw} env={env * dim} exposure={exposure * dim} />
    <Ground atmo={atmo} height={0} color="#6D7352" />
    <group scale={S}>
      <directionalLight position={p.toArray()} target-position={look} intensity={sun * dim} color="#FFC48C" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-shadowR} shadow-camera-right={shadowR} shadow-camera-top={shadowR} shadow-camera-bottom={-shadowR} shadow-camera-near={1} shadow-camera-far={140} shadow-bias={-0.0005} shadow-normalBias={0.02} onUpdate={(l) => { l.target.position.set(...look); l.parent?.add(l.target); l.target.updateMatrixWorld(); }} />
      <hemisphereLight args={["#AEBBDD", "#5A4A40", 0.42 * dim]} />
      <group position={[0, groundY, 0]}>{stand ? <Apron center={[0, 0]} size={[420, 260]} /> : <><Asphalt shift={shift} blur={blur} /><EdgeLights shift={shift} blur={blur} /><Grass shift={shift} /></>}
      {far && <><Trees />{!stand && <group rotation={[0, flip ? Math.PI : 0, 0]}><Airfield t={t} shift={flip ? -shift : shift} planes={planes} /></group>}</>}</group>
    </group>
  </>);
};

let SOFT: THREE.Texture | null = null;
const softTex = () => (SOFT = SOFT ?? tex(256, 256, (g) => { const r = seeded(31); for (let i = 0; i < 46; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 62, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, R = 26 + r() * 38, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, "rgba(255,255,255,0.13)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } }));
/** smoke or steam rising from a point: endless, lit warm from below by the brakes */
export const Plume: React.FC<{ t: number; at: [number, number, number]; n?: number; rise?: number; size?: number; op?: number; drift?: [number, number]; seed?: number; color?: string; from?: number }> = ({ t, at, n = 26, rise = 0.55, size = 0.5, op = 0.3, drift = [-0.25, 0.1], seed = 1, color = "#CFC6C2", from = -99 }) => {
  const mats = useMemo(() => Array.from({ length: n }, () => new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, depthWrite: false, opacity: 0 })), [n, color]);
  const life = 3.4;
  return (<group>{mats.map((m, i) => {
    const k = (t + (i / n) * life + r01(i + seed) * 0.12) % life, u = k / life; if (t - k < from) return null; m.opacity = op * Math.min(1, u * 7) * Math.pow(1 - u, 1.4); m.rotation = r01(i * 3 + seed) * 6.3 + k * (r01(i * 7 + seed) - 0.5) * 0.7;
    const w = size * (0.35 + 1.9 * u); const y = rise * k * (1 - 0.12 * k);
    return <sprite key={i} material={m} position={[at[0] + drift[0] * k * (0.4 + k * 0.4) + (r01(i * 5 + seed) - 0.5) * size * 0.8 + Math.sin(k * 2.2 + i) * 0.05, at[1] + y, at[2] + drift[1] * k + (r01(i * 9 + seed) - 0.5) * size * 0.6]} scale={[w, w, 1]} />;
  })}</group>);
};
