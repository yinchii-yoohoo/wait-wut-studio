// The car, its cabin and the belted driver for the seatbelt-lock clip. METRES, sedan axes: nose +x, roof +y, driver's side +z.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { staticFile } from "remotion";
import { Act, Person, Reach } from "../common/people";
import { SEDAN } from "../common/sedan3d";
import { Tyre3D } from "../common/tyre3d";
import { Strap } from "./strap";

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const DRING = V(-0.12, 1.13, 0.655), ANCHOR = V(-0.16, 0.36, 0.665), BUCKLE = V(0.1, 0.56, 0.155), SCREEN = V(0.79, 1.0, 0.0);
const SMOOTH = /^(front-seat|front-seat-backrest|front-seat-backrest--passenger|front-seat-passenger|steering-wheel|column-wheel|door-(front|rear)-interior-panel-[lr]|roof-pillars-interior|rear-seat|rear-seat-backseat)$/;
type Part = { g: THREE.BufferGeometry; m: THREE.Material; name: string };
const TO_CAR = new THREE.Matrix4().makeScale(1, 1, -1).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
/** every mesh of a glb, moved into car space once (so one shader can crumple the whole nose) */
const bake = (root: THREE.Object3D, use: (n: string) => boolean): Part[] => {
  const out: Part[] = []; root.updateMatrixWorld(true);
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const st = (q: string) => q.replace(/_\d+$/, ""), nm = st(m.name || ""), par = st(m.parent?.name ?? ""), name = SMOOTH.test(par) || /^(door|sedan|roof|frame|steering|front-seat|column)/.test(par) ? par : nm; if (!use(name)) return; const g = m.geometry.clone().applyMatrix4(TO_CAR.clone().multiply(m.matrixWorld)); const ix = g.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } out.push({ g, m: m.material as THREE.Material, name }); });
  return out;
};
const CRUSH_GLSL = `
uniform float uCrush; varying float vCr;
float hh(vec3 p){ return fract(sin(dot(floor(p*9.0), vec3(12.99,78.23,37.72)))*43758.5); }
vec3 crumple(vec3 p){ float x0 = 1.18; float s = clamp((p.x - x0) / (2.47 - x0), 0.0, 1.0); float k = uCrush * s; vCr = clamp(uCrush * 3.0, 0.0, 1.0) * smoothstep(0.02, 0.35, s);
  p.x -= k * (0.92 + 0.16 * hh(p.yzz)); float fold = sin(p.x * 31.0 + p.z * 3.0) * 0.5 + sin(p.x * 53.0 + p.y * 9.0) * 0.3;
  p.y += k * fold * 0.11 * smoothstep(0.55, 0.95, p.y) + k * 0.16 * smoothstep(0.7, 1.0, p.y) * sin(3.1416 * s); p.z += k * fold * 0.07 * sign(p.z) * smoothstep(0.3, 0.8, abs(p.z)); return p; }`;
const crushable = (m: THREE.Material, u: { value: number }) => { m.onBeforeCompile = (sh) => { sh.uniforms.uCrush = u; sh.vertexShader = CRUSH_GLSL + "\n" + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = crumple(position);"); sh.fragmentShader = "varying float vCr;\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, fN * sign(dot(fN, normal) + 1e-5), vCr * 0.75));"); }; m.customProgramCacheKey = () => "crush"; return m; };

export const Sedan: React.FC<{ paint?: string; crush?: number; hide?: RegExp; roll?: number; wheels?: boolean; /** 0..1: the driver-side skin turns to glass */ xray?: number }> = ({ paint = "#8C1F28", crush = 0, hide, roll = 0, wheels = true, xray = 0 }) => {
  const a = useLoader(GLTFLoader, staticFile("models/sedan-car.glb")), b = useLoader(GLTFLoader, staticFile("models/sedan-interior.glb"));
  const { parts, u } = useMemo(() => {
    const u = { value: 0 };
    const mk = (p: Part) => {
      const src = p.m as THREE.MeshStandardMaterial; let m: THREE.MeshStandardMaterial;
      if (/paint/i.test(src.name)) m = new THREE.MeshPhysicalMaterial({ map: src.map, color: paint, metalness: 0.5, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 });
      else if (/glass ext/i.test(src.name)) m = new THREE.MeshPhysicalMaterial({ color: "#DCE6EA", metalness: 0, roughness: 0.03, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
      else { m = src.clone(); if (/interior/i.test(src.name)) { m.roughness = 1; m.metalness = 0; m.metalnessMap = null; m.color.multiplyScalar(1.5); m.envMapIntensity = 0.8; m.side = THREE.DoubleSide; } if (/glass/i.test(src.name)) { m.transparent = true; m.depthWrite = false; } }
      return { ...p, m: crushable(m, u) };
    };
    return { u, parts: [...bake(a.scene, (n) => !SMOOTH.test(n)), ...bake(b.scene, (n) => SMOOTH.test(n))].map(mk) };
  }, [a, b, paint]);
  u.value = crush;
  if (xray > 0) parts.forEach((p) => { if (!/door-(front|rear)(-interior-panel)?-l|unibody|roof-pillars/.test(p.name)) return; const m = p.m as THREE.MeshPhysicalMaterial; if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } m.opacity = 1 - xray * (/interior-panel|roof/.test(p.name) ? 0.97 : 0.86); m.depthWrite = xray < 0.4; });
  return (<group>
    {parts.map((p, i) => hide?.test(p.name) ? null : <mesh key={i} geometry={p.g} material={p.m} castShadow={!/glass|windshield/i.test(p.name) && !(xray > 0.5 && /-l$|unibody/.test(p.name))} receiveShadow />)}
    {xray < 0.02 ? <mesh position={[0, 0.66, 0.79]}><planeGeometry args={[2.1, 0.5]} /><meshBasicMaterial color="#0B0B0C" side={THREE.DoubleSide} /></mesh> : null}
    {wheels ? [[SEDAN.front - crush * 0.28, 1], [SEDAN.front - crush * 0.28, -1], [SEDAN.rear, 1], [SEDAN.rear, -1]].map(([x, s], i) => <group key={i} position={[x, SEDAN.wheelR, s * SEDAN.halfTrack]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><group rotation={[0, 0, (s > 0 ? -1 : 1) * roll]} scale={SEDAN.wheelR / 0.33}><Tyre3D /></group></group>) : null}
  </group>);
};

/** puts the quilted winter jacket (blender/kate_jacket.py, own work) on kate's own skeleton and takes the shirt off */
const wearJacket = (jacket: THREE.Object3D, color = "#23406E") => (scene: THREE.Object3D) => {
  const find = (r: THREE.Object3D, re: RegExp) => { let m: THREE.SkinnedMesh | null = null; r.traverse((o) => { if (!m && (o as THREE.SkinnedMesh).isSkinnedMesh && re.test(o.name)) m = o as THREE.SkinnedMesh; }); return m as THREE.SkinnedMesh | null; };
  const body = find(scene, /body/i), shirt = find(scene, /shirt/i), src = find(jacket, /jacket/i); if (!body || !shirt || !src || scene.userData.jacket) return; scene.userData.jacket = true; shirt.visible = false;
  const nm = (n: string) => n.replace(/^mixamorig\d*:?/, "").replace(/_\d+$/, ""), at = src.skeleton.bones.map((b) => Math.max(0, body.skeleton.bones.findIndex((q) => nm(q.name) === nm(b.name)))), g = src.geometry.clone(), si = g.attributes.skinIndex.clone(); for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) si.setComponent(i, k, at[si.getComponent(i, k)]); g.setAttribute("skinIndex", si);
  const m = new THREE.SkinnedMesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, sheen: 0.35, sheenRoughness: 0.4, sheenColor: new THREE.Color("#86A6D8"), side: THREE.DoubleSide })); m.name = "ShirtJacket"; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; body.parent!.add(m); m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale); m.bind(body.skeleton, body.bindMatrix); m.bindMode = body.bindMode;
};
const TORSO = /Spine|Hips|LeftShoulder|RightShoulder/, LAP = /Hips|Spine$|UpLeg/;
export type BeltState = { /** 0 = tongue in the hand, 1 = buckled */ on: boolean; hand?: THREE.Vector3; slack?: number; pay?: number; lapSlack?: number };
export const Occupant: React.FC<{ t: number; x?: number; y?: number; bend?: number; reach?: Reach; belt?: BeltState; jacket?: boolean; acts?: Act[]; shirt?: string }> = ({ t, x = 0, y = 0, bend = 0, reach, belt, jacket, acts, shirt = "#3F6F7A" }) => {
  const jk = useLoader(GLTFLoader, staticFile("models/characters/kate-jacket.glb")), tailor = useMemo(() => (jacket ? wearJacket(jk.scene) : undefined), [jacket, jk]);
  return (<Person who="kate" t={t} acts={acts ?? [{ clip: "SittingIdle", from: -2 }]} position={[0.15 + x, 0.05 + y, SEDAN.seat.z]} facing={Math.PI / 2} height={1.7} bend={bend - 0.12} shins={0.95} reach={reach} tailor={tailor} wear={jacket ? undefined : { Ch21Shirt: shirt }}
    overlay={(pts) => {
      if (!belt) return null; const torso = pts(TORSO), lap = pts(LAP); const sh = torso.filter((p) => Math.abs(p.z - (SEDAN.seat.z + 0.1)) < 0.03).reduce((a, p) => (p.y > a.y ? p : a), V(0, 0, 0)); const guide = V(sh.x + 0.1, sh.y + 0.02, sh.z - 0.02);
      const end = belt.on ? BUCKLE : belt.hand!, g2 = belt.on ? V(0.42, 0.72, 0.42) : V(0.5, 0.62, 0.62);
      return (<><Strap a={DRING} b={end} guide={guide} body={torso} slack={belt.slack} pay={belt.pay} /><Strap a={end} b={ANCHOR} guide={g2} body={lap} slack={belt.lapSlack} /><Strap a={DRING} b={V(-0.103, 0.685, 0.72)} guide={V(0.3, 0.8, 0.69)} />
        <Tongue at={end} dir={belt.on ? V(-0.12, -0.96, 0) : V(0.2, -0.5, -0.8)} /></>);
    }} />);
};
export const Tongue: React.FC<{ at: THREE.Vector3; dir: THREE.Vector3 }> = ({ at, dir }) => {
  const o = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-0.012, 0); s.lineTo(-0.011, -0.034); s.lineTo(0.011, -0.034); s.lineTo(0.012, 0); s.closePath(); const h = new THREE.Path(); h.moveTo(-0.006, -0.012); h.lineTo(0.006, -0.012); h.lineTo(0.006, -0.022); h.lineTo(-0.006, -0.022); h.closePath(); s.holes.push(h); return { grip: new RoundedBoxGeometry(0.062, 0.034, 0.013, 4, 0.005), plate: new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0004, bevelThickness: 0.0004 }), bl: new THREE.MeshPhysicalMaterial({ color: "#17191C", roughness: 0.45 }), st: new THREE.MeshPhysicalMaterial({ color: "#DADCDD", metalness: 1, roughness: 0.22 }) }; }, []);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir.clone().normalize());
  return <group position={at} quaternion={q}><mesh geometry={o.grip} material={o.bl} castShadow /><mesh geometry={o.plate} material={o.st} position={[0, -0.014, -0.001]} castShadow /></group>;
};
export const Fittings: React.FC = () => { // buckle stalk by the console, belt ring on the pillar
  const o = useMemo(() => ({ body: new RoundedBoxGeometry(0.05, 0.085, 0.03, 4, 0.007), btn: new RoundedBoxGeometry(0.036, 0.008, 0.017, 3, 0.002), stalk: new RoundedBoxGeometry(0.024, 0.16, 0.012, 3, 0.004), ring: new RoundedBoxGeometry(0.075, 0.03, 0.016, 4, 0.007), cap: new RoundedBoxGeometry(0.052, 0.075, 0.02, 4, 0.009), bl: new THREE.MeshPhysicalMaterial({ color: "#17191C", roughness: 0.5 }), rd: new THREE.MeshPhysicalMaterial({ color: "#C81E1E", roughness: 0.35, clearcoat: 0.5 }) }), []);
  return (<group><group position={[BUCKLE.x - 0.012, BUCKLE.y - 0.062, BUCKLE.z]} rotation={[0, 0, -0.12]}><mesh geometry={o.body} material={o.bl} castShadow /><mesh geometry={o.btn} material={o.rd} position={[0, 0.043, 0]} /><mesh geometry={o.stalk} material={o.bl} position={[0, -0.1, 0]} castShadow /></group>
    <group position={[DRING.x, DRING.y, DRING.z]} rotation={[0, 0.1, 0]}><mesh geometry={o.ring} material={o.bl} position={[0, 0.012, 0.004]} castShadow /><mesh geometry={o.cap} material={o.bl} position={[0, 0.05, 0.018]} castShadow /></group></group>);
};
/** the airbag coming out of the wheel: k 0..1 */
export const Airbag: React.FC<{ k: number }> = ({ k }) => {
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#EDEBE4", roughness: 0.85, sheen: 0.4 }), []);
  const g = useMemo(() => { const s = new THREE.SphereGeometry(1, 72, 48), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, z), r = Math.hypot(y, z), w = 1 + 0.018 * Math.sin(a * 22) * r ** 6, seam = 1 - 0.1 * Math.exp(-(((r - 0.55) / 0.035) ** 2)); p.setXYZ(i, x * seam * (1 - 0.16 * Math.exp(-((r / 0.16) ** 2))) * (1 + 0.03 * Math.sin(a * 11) * r), y * w, z * w); } s.computeVertexNormals(); return s; }, []);
  if (k < 0.02) return null; const w = SEDAN.wheel;
  return <group position={[w.x - 0.03 - 0.085 * k, w.y + 0.015, w.z]} rotation={[0, 0, 0.42]}><mesh geometry={g} material={m} scale={[0.115 * k, 0.29 * k, 0.29 * k]} castShadow receiveShadow /></group>;
};
