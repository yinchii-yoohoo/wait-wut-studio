// The car, its cabin and the belted driver for the seatbelt-lock clip. METRES, sedan axes: nose +x, roof +y, driver's side +z.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { staticFile } from "remotion";
import { SEDAN } from "../common/sedan3d";
import { Tyre3D } from "../common/tyre3d";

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
const crushable = (m: THREE.Material, u: { value: number }, well = 0) => { m.onBeforeCompile = (sh) => { sh.uniforms.uCrush = u; sh.uniforms.uWell = { value: well }; sh.vertexShader = CRUSH_GLSL + "\nvarying vec3 vCar;\n" + sh.vertexShader.replace("#include <begin_vertex>", "vCar = position; vec3 transformed = crumple(position);"); sh.fragmentShader = "varying float vCr; varying vec3 vCar; uniform float uWell;\n" + sh.fragmentShader.replace("void main() {", `void main() {\n if (uWell > 0.5 && abs(vCar.z) > 0.40 && min(distance(vCar.xy, vec2(${SEDAN.front}, 0.37)), distance(vCar.xy, vec2(${SEDAN.rear}, 0.37))) < 0.42) discard;`).replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, fN * sign(dot(fN, normal) + 1e-5), vCr * 0.75));"); }; m.customProgramCacheKey = () => "crush"; return m; };

export const Sedan: React.FC<{ paint?: string; crush?: number; hide?: RegExp; roll?: number; wheels?: boolean; /** 0..1: the driver-side skin turns to glass */ xray?: number; /** how strongly the paint mirrors its surroundings */ shine?: number; /** keep the cabin parts out of the wheel arches */ wells?: boolean; /** plain bright paint (a yellow car in the sun) */ solid?: boolean; /** cut the car open above this height (scene units): the roof is gone, the sky shows */ topY?: number }> = ({ topY = 0, solid = false, wells = false, paint = "#8C1F28", crush = 0, hide, roll = 0, wheels = true, xray = 0, shine = 1 }) => {
  const a = useLoader(GLTFLoader, staticFile("models/sedan-car.glb")), b = useLoader(GLTFLoader, staticFile("models/sedan-interior.glb"));
  const { parts, u } = useMemo(() => {
    const u = { value: 0 };
    const mk = (p: Part) => {
      const src = p.m as THREE.MeshStandardMaterial; let m!: THREE.MeshStandardMaterial;
      if (/paint/i.test(src.name)) m = new THREE.MeshPhysicalMaterial({ map: src.map, color: solid ? new THREE.Color(paint).multiplyScalar(2.1) : paint, metalness: solid ? 0.05 : shine < 1 ? 0.25 : 0.5, roughness: shine < 1 ? 0.42 : 0.32, clearcoat: shine < 1 ? 0.4 : 1, clearcoatRoughness: 0.05 });
      else if (/glass ext/i.test(src.name)) m = new THREE.MeshPhysicalMaterial({ color: "#DCE6EA", metalness: 0, roughness: 0.03, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
      else { m = src.clone(); if (/interior/i.test(src.name)) { m.roughness = 1; m.metalness = 0; m.metalnessMap = null; m.color.multiplyScalar(1.5); m.envMapIntensity = 0.8; m.side = THREE.DoubleSide; } if (/glass/i.test(src.name)) { m.transparent = true; m.depthWrite = false; } }
      return { ...p, m: crushable(m, u, wells && !/paint|glass|light/i.test(src.name) ? 1 : 0) };
    };
    return { u, parts: [...bake(a.scene, (n) => !SMOOTH.test(n)), ...bake(b.scene, (n) => SMOOTH.test(n))].map(mk) };
  }, [a, b, paint, shine, wells, solid]);
  u.value = crush;
  const { gl } = useThree(); if (topY > 0) gl.localClippingEnabled = true; parts.forEach((p) => { p.m.clippingPlanes = topY > 0 ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), topY)] : null; });
  if (xray > 0) parts.forEach((p) => { if (!/door-(front|rear)(-interior-panel)?-l|unibody|roof-pillars/.test(p.name)) return; const m = p.m as THREE.MeshPhysicalMaterial; if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } m.opacity = 1 - xray * (/interior-panel|roof/.test(p.name) ? 0.97 : 0.86); m.depthWrite = xray < 0.4; if (xray > 0.5) { m.clearcoat = 0; m.roughness = 1; m.metalness = 0; m.envMapIntensity = 0; m.opacity *= 0.5; } });
  return (<group>
    {parts.map((p, i) => hide?.test(p.name) ? null : <mesh key={i} geometry={p.g} material={p.m} castShadow={!/glass|windshield/i.test(p.name) && !(xray > 0.5 && /-l$|unibody/.test(p.name))} receiveShadow />)}
    {xray < 0.02 ? <mesh position={[0, 0.66, 0.79]}><planeGeometry args={[2.1, 0.5]} /><meshBasicMaterial color="#0B0B0C" side={THREE.DoubleSide} /></mesh> : null}
    {wheels ? [[SEDAN.front - crush * 0.28, 1], [SEDAN.front - crush * 0.28, -1], [SEDAN.rear, 1], [SEDAN.rear, -1]].map(([x, s], i) => <group key={i} position={[x, SEDAN.wheelR, s * SEDAN.halfTrack]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><group rotation={[0, 0, (s > 0 ? -1 : 1) * roll]} scale={SEDAN.wheelR / 0.33}><Tyre3D /></group></group>) : null}
  </group>);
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
