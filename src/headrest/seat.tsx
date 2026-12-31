// The hero seat with its real, sliding headrest (built by blender/headrest_seat.py). Seat-back space: +y up along the back, +x towards the driver. METRES.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
export const SEAT_TOP = 0.63, HR_LOW = 0.733; // middle of the cushion when it is all the way down
/** leather without a texture file: fine grain and, on the middle panel, rows of small holes. Works from the position, so there are no seams */
const leather = (color: string, holes: boolean) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.5, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color("#C9B8A6") });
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
export const HeroSeat: React.FC<{ /** how far the headrest is pulled up, metres (0 = all the way down); null = taken out */ up?: number | null; press?: number; color?: string; back?: boolean }> = ({ up = 0.03, press = 0, color = "#7A3B22", back = true }) => {
  const { scene } = useLoader(GLTFLoader, staticFile("models/headrest/seat.glb"));
  const o = useMemo(() => { const g: Record<string, THREE.BufferGeometry> = {}; scene.updateMatrixWorld(true); scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) g[m.name] = m.geometry.clone().applyMatrix4(m.matrixWorld); }); return { g, soft: leather(color, false), hol: leather(color, true), pl: new THREE.MeshPhysicalMaterial({ color: "#1B1C1F", roughness: 0.55, clearcoat: 0.2 }), bt: new THREE.MeshPhysicalMaterial({ color: "#2A2C30", roughness: 0.35, clearcoat: 0.6 }), st: new THREE.MeshPhysicalMaterial({ color: "#E4E7EA", metalness: 1, roughness: 0.14, envMapIntensity: 1.5 }) }; }, [scene, color]);
  return (<group>{back && <><mesh geometry={o.g.back} material={o.hol} castShadow receiveShadow /><mesh geometry={o.g.shell} material={o.pl} castShadow receiveShadow /><mesh geometry={o.g.sleeves} material={o.pl} castShadow /><mesh geometry={o.g.button} material={o.bt} position={[0, 0, -0.004 * press]} /></>}
    {up !== null && <group position={[0, HR_LOW + up, 0]}><Headrest o={o} /></group>}</group>);
};
type Kit = { g: Record<string, THREE.BufferGeometry>; soft: THREE.Material; st: THREE.Material };
const Headrest: React.FC<{ o: Kit }> = ({ o }) => <><mesh geometry={o.g.cushion} material={o.soft} castShadow receiveShadow /><mesh geometry={o.g.bars} material={o.st} castShadow /></>;
