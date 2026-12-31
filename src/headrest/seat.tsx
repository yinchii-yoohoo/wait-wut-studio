// The hero seat with its real, sliding headrest (built by blender/headrest_seat.py). Seat-back space: +y up along the back, +x towards the driver. METRES.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
export const SEAT_TOP = 0.63, HR_LOW = 0.733; // middle of the cushion when it is all the way down
/** leather without a texture file: fine grain and, on the middle panel, rows of small holes. Works from the position, so there are no seams */
const leather = (color: string, holes: boolean) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.46, clearcoat: 0.32, clearcoatRoughness: 0.38, envMapIntensity: 1.25, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color("#C9B8A6") });
  m.onBeforeCompile = (sh) => { sh.vertexShader = "varying vec3 vL;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vL = position;");
    sh.fragmentShader = `varying vec3 vL;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cell(vec3 p){ vec3 i = floor(p), f = fract(p); float a = 1.0, b = 1.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(float(x), float(y), float(z)), o = vec3(h3(i + g), h3(i + g + 7.7), h3(i + g + 3.1)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
float grain(vec3 p){ return smoothstep(0.0, 0.22, cell(p * 980.0)); }
` + sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
 { float fade = 1.0 - smoothstep(0.6, 1.8, length(vViewPosition) * uGS); if (fade > 0.01) { vec3 dx = dFdx(vL), dy = dFdy(vL); float e = 0.00018, q = grain(vL); vec3 g = vec3(grain(vL + vec3(e,0,0)), grain(vL + vec3(0,e,0)), grain(vL + vec3(0,0,e))) - q; vec3 gv = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); mat3 J = mat3(normalize(dFdx(-vViewPosition)), normalize(dFdy(-vViewPosition)), normal); vec2 b = vec2(dot(g, normalize(dx)), dot(g, normalize(dy))); normal = normalize(normal - fade * 0.12 * smoothstep(0.12, 0.45, abs(dot(normal, normalize(vViewPosition)))) * (J[0] * b.x + J[1] * b.y)); } }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
 ${holes ? "{ vec2 u = vL.zy / vec2(0.0105, 0.0061); float row = mod(floor(u.y), 2.0); vec2 c = fract(u + vec2(row * 0.5, 0.0)) - 0.5; float r = length(c * vec2(0.0105, 0.0061)); float on = (1.0 - smoothstep(0.105, 0.110, abs(vL.z))) * step(0.02, vL.x) * smoothstep(0.03, 0.04, vL.y) * (1.0 - smoothstep(0.50, 0.505, vL.y)); diffuseColor.rgb *= 1.0 - 0.80 * on * (1.0 - smoothstep(0.0008, 0.0012, r)); }" : ""}`);
    sh.uniforms.uGS = { value: 1 / 1 }; sh.fragmentShader = "uniform float uGS;\n" + sh.fragmentShader; };
  m.customProgramCacheKey = () => `leather${holes}`; return m; };
/** a double row of thread along a seam: tiny capsules lying on the leather. `z(y)` = where the seam runs */
const stitches = (g: THREE.BufferGeometry, seams: ((y: number) => number)[], y0: number, y1: number) => {
  const P = g.attributes.position as THREE.BufferAttribute, C = 0.004, grid = new Map<string, number>(), k = (y: number, z: number) => `${Math.round(y / C)},${Math.round(z / C)}`;
  for (let i = 0; i < P.count; i++) { const q = k(P.getY(i), P.getZ(i)), x = P.getX(i); if (x > (grid.get(q) ?? -9)) grid.set(q, x); }
  const at = (y: number, z: number) => { let b = -9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) b = Math.max(b, grid.get(k(y + i * C, z + j * C)) ?? -9); return b; };
  const M: THREE.Matrix4[] = [], up = new THREE.Vector3(0, 1, 0); for (const f of seams) for (const o of [-0.0042, 0.0042]) for (let y = y0; y < y1; y += 0.0062) { const A = new THREE.Vector3(at(y, f(y) + o), y, f(y) + o), y2 = y + 0.0044, B = new THREE.Vector3(at(y2, f(y2) + o), y2, f(y2) + o); if (A.x < 0.0 || B.x < 0.0 || Math.abs(A.x - B.x) > 0.004) continue; M.push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5).add(new THREE.Vector3(-0.0002, 0, 0)), new THREE.Quaternion().setFromUnitVectors(up, B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1))); }
  const im = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.00055, 0.0036, 3, 6), new THREE.MeshStandardMaterial({ color: "#D8B58C", roughness: 0.7 }), M.length); M.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; return im;
};
export const HeroSeat: React.FC<{ /** where the head presses in: centre and radius of the head in seat-back space */ dent?: { c: THREE.Vector3; r: number }; /** how far the headrest is pulled up, metres (0 = all the way down); null = taken out */ up?: number | null; press?: number; color?: string; back?: boolean }> = ({ up = 0.03, press = 0, color = "#6E351D", back = true, dent }) => {
  const { scene } = useLoader(GLTFLoader, staticFile("models/headrest/seat.glb"));
  const o = useMemo(() => { const g: Record<string, THREE.BufferGeometry> = {}; scene.updateMatrixWorld(true); scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) g[m.name] = m.geometry.clone().applyMatrix4(m.matrixWorld); }); const cs = g.cushion.attributes.position.array.slice() as Float32Array; return { g, cs, sc: stitches(g.cushion, [1, -1].map((q) => (y: number) => q * (0.088 + 0.010 * (y / 0.09) ** 2)), -0.070, 0.070), sb: stitches(g.back, [1, -1].map((q) => () => q * 0.132), 0.02, 0.515), soft: leather(color, false), hol: leather(color, true), pl: new THREE.MeshPhysicalMaterial({ color: "#1B1C1F", roughness: 0.55, clearcoat: 0.2 }), bt: new THREE.MeshPhysicalMaterial({ color: "#2A2C30", roughness: 0.35, clearcoat: 0.6 }), st: new THREE.MeshPhysicalMaterial({ color: "#E4E7EA", metalness: 1, roughness: 0.14, envMapIntensity: 1.5 }) }; }, [scene, color]);
  return (<group>{back && <><mesh geometry={o.g.back} material={o.hol} castShadow receiveShadow /><primitive object={o.sb} /><mesh geometry={o.g.shell} material={o.pl} castShadow receiveShadow /><mesh geometry={o.g.sleeves} material={o.pl} castShadow /><mesh geometry={o.g.button} material={o.bt} position={[0, 0, -0.004 * press]} /></>}
    {up !== null && <group position={[0, HR_LOW + up, 0]}><Headrest o={o} dent={dent ? { c: dent.c.clone().sub(new THREE.Vector3(0, HR_LOW + up, 0)), r: dent.r } : undefined} /></group>}</group>);
};
type Kit = { cs: Float32Array; sc: THREE.InstancedMesh; g: Record<string, THREE.BufferGeometry>; soft: THREE.Material; st: THREE.Material };
/** the headrest on its own, middle of the cushion at the origin */
const Headrest: React.FC<{ o: Kit; dent?: { c: THREE.Vector3; r: number } }> = ({ o, dent }) => {
  const key = dent ? [dent.c.x, dent.c.y, dent.r].map((q) => q.toFixed(4)).join() : "";
  useMemo(() => { const P = o.g.cushion.attributes.position as THREE.BufferAttribute; (P.array as Float32Array).set(o.cs); if (dent) { const { c, r } = dent; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), dx = x - c.x, dy = y - c.y, dz = z - c.z, d = Math.hypot(dx, dy, dz); if (d < r + 0.02 && x > -0.045) { const k = r + 0.02 * Math.pow(d / (r + 0.02), 6) + 0.001, w = Math.max(k, d); P.setXYZ(i, Math.max(-0.045, c.x + (dx / d) * w), c.y + dy + (dy / d) * (w - d) * 0.3, z); } } } P.needsUpdate = true; o.g.cushion.computeVertexNormals(); }, [o, key]); // eslint-disable-line
  return <><mesh geometry={o.g.cushion} material={o.soft} castShadow receiveShadow />{!dent && <primitive object={o.sc} />}<mesh geometry={o.g.bars} material={o.st} castShadow /></>; };
