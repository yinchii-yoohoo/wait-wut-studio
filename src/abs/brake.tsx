// The front brake corner of the ABS clip (wheel, vented disc, floating caliper, knuckle, toothed speed ring and its sensor) and the
// ABS unit cut open. Shapes: physics/brake_model.py. METRES. Corner: axle z, outboard +z, nose -x (a left wheel seen from outside).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Tyre3D } from "../common/tyre3d";
import { seeded, tex } from "../planetyre/set";

const useGeo = (url: string) => { const { scene } = useLoader(GLTFLoader, staticFile(url)); return useMemo(() => { const g: Record<string, { g: THREE.BufferGeometry; m: string }> = {}; scene.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) g[o.name] = { g: x.geometry, m: (x.material as THREE.Material).name }; }); return g; }, [scene]); };
/** small-scale dirt: brake dust and road film, in object space */
const grime = (m: THREE.MeshStandardMaterial, amt: number, scale = 60, tint = "#1E1B18") => {
  const c = new THREE.Color(tint); m.customProgramCacheKey = () => `grime-${amt}-${scale}-${tint}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOb;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vOb = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vOb; float gh(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n float gd = smoothstep(0.32, 0.8, 0.5 * gn(vOb * ${scale.toFixed(1)}) + 0.3 * gn(vOb * ${(scale * 3.1).toFixed(1)}) + 0.2 * gn(vOb * ${(scale * 9).toFixed(1)})) * ${amt.toFixed(2)}; roughnessFactor = mix(roughnessFactor, 0.95, gd);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n metalnessFactor *= 1.0 - gd; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}), gd);`);
  }; return m;
};
const discMaps = () => { // fine circular wear lines, in the disc's own (r, angle) baked to a square
  const N = 1024, map = tex(N, N, (g) => { g.fillStyle = "#9A9DA1"; g.fillRect(0, 0, N, N); const r = seeded(91); for (let i = 0; i < 900; i++) { const R = 280 + r() * 232; g.strokeStyle = `rgba(${r() < 0.5 ? "60,62,66" : "225,228,232"},${0.04 + r() * 0.16})`; g.lineWidth = 0.5 + r() * 1.6; g.beginPath(); g.arc(N / 2, N / 2, R, r() * 6.3, r() * 6.3 + 1 + r() * 5); g.stroke(); } }); return map;
};
const M = (color: string, roughness: number, metalness: number, x: object = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
export type CornerProps = { spin?: number; /** 0 = pads off the disc, 1 = clamped */ squeeze?: number; rim?: boolean; tyre?: boolean; /** the fine wheel, for close-ups */ fine?: boolean; upper?: boolean; hide?: string[]; blur?: number; /** world matrix of the corner: slices caliper, pads and bracket through the piston's middle (upper half removed) */ slice?: THREE.Matrix4 };
const CTH = (20 * Math.PI) / 180;
const TURN = ["rim", "lug", "cap", "disc", "hat", "hub", "tone", "joint", "boot", "clips", "shaft"], RIM = ["rim", "lug", "cap"], UPPER = ["strut", "spring", "arm", "ballboot", "tierod"];
export const Corner: React.FC<CornerProps> = ({ spin = 0, squeeze = 0, rim = true, tyre = true, fine = true, upper = true, hide = [], blur = 0, slice }) => {
  const G = useGeo("models/abs/corner.glb");
  const mats = useMemo(() => {
    const disc = M("#C9CCD0", 0.34, 0.92, { map: discMaps() });
    return { alloy: grime(M("#A9AEB5", 0.36, 0.72), 0.22, 14), hat: grime(M("#8B8E92", 0.5, 0.7), 0.7, 40, "#5A4030"), steel: grime(M("#8F9398", 0.36, 0.9), 0.45, 45, "#5B544C"), dark: grime(M("#2A2D31", 0.5, 0.45), 0.4, 30, "#4A4138"), disc, cast: grime(M("#74797F", 0.55, 0.55), 0.6, 45, "#3A322B"), iron: grime(M("#54504C", 0.72, 0.45), 0.6, 40, "#4B3427"), pad: M("#3B3633", 0.95, 0.05), black: grime(M("#17191C", 0.6, 0.3), 0.35), rubber: M("#1A1B1D", 0.75, 0), ring: M("#B9BEC4", 0.32, 0.95), plastic: M("#141517", 0.42, 0.05), spring: M("#23262B", 0.45, 0.4) } as Record<string, THREE.Material>;
  }, []);
  useMemo(() => { const g = G.disc.g, p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = 0.5 + p.getX(i) / 0.33; uv[i * 2 + 1] = 0.5 + p.getY(i) / 0.33; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }, [G]);
  const cutM = useMemo(() => { /* the cut face lies ON the cutting plane, so nothing behind it shows through */ const mk = (c: string, cap: string, r = 0.5, k = 0.3, front = false) => { const m = M(c, r, k, { side: THREE.DoubleSide }), q = new THREE.Color(cap); m.customProgramCacheKey = () => `slice-${cap}-${front}`; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <logdepthbuf_fragment>", `#include <logdepthbuf_fragment>\n #if defined(USE_LOGARITHMIC_DEPTH_BUFFER) && NUM_CLIPPING_PLANES > 0\n if (${front} && !gl_FrontFacing) { float kk = clippingPlanes[0].w / dot(vClipPosition, clippingPlanes[0].xyz); gl_FragDepth = log2(1.0 + clamp(kk, 0.0, 1.0) * vClipPosition.z) * logDepthBufFC * 0.5; }\n #endif`); s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(${q.r.toFixed(3)}, ${q.g.toFixed(3)}, ${q.b.toFixed(3)});`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n if (!gl_FrontFacing) normal = normalize((viewMatrix * vec4(${Math.sin(CTH).toFixed(4)}, ${Math.cos(CTH).toFixed(4)}, 0.0, 0.0)).xyz);`); }; return m; };
    return { caliper: mk("#74797F", "#7E858C"), bracket: mk("#54504C", "#5E5A56"), pad_in: mk("#3B3633", "#A3551F", 0.9, 0, true), pad_out: mk("#3B3633", "#A3551F", 0.9, 0, true), back_in: mk("#17191C", "#3B4046"), back_out: mk("#17191C", "#3B4046"), piston: mk("#8F9398", "#8296A8") } as Record<string, THREE.MeshStandardMaterial>; }, []);
  if (slice) { const pl = new THREE.Plane(new THREE.Vector3(Math.sin(CTH), -Math.cos(CTH), 0), 0.006).applyMatrix4(slice); Object.values(cutM).forEach((m) => { m.clippingPlanes = [pl]; }); }
  const off = 0.0011 * (1 - squeeze), dz: Record<string, number> = { pad_in: -off, back_in: -off - 0.0005, piston: -off - 0.001, pad_out: off, back_out: off + 0.0005, caliper: slice ? 0 : off * 0.5 };
  const skip = (n: string) => hide.includes(n) || (!rim && RIM.includes(n)) || (!upper && UPPER.includes(n));
  const X = (n: string) => skip(n) ? null : <mesh key={n} geometry={G[n === "rim" && !fine ? "rim_lo" : n].g} material={(slice && cutM[n]) || (mats[G[n].m] ?? mats.steel)} position={[0, 0, dz[n] ?? 0]} scale={RIM.includes(n) ? [1.045, 1.045, 1.02] : 1} castShadow={!slice} receiveShadow={!slice} />;
  return (<group>
    <group rotation={[0, 0, spin]}>{TURN.map(X)}{tyre && <group scale={0.35 / 0.3353}><Tyre3D wordsRight noRim blur={blur} spin={0} /></group>}</group>
    {Object.keys(G).filter((n) => !TURN.includes(n) && n !== "rim_lo").map(X)}
  </group>);
};

// ---------------- the ABS unit, cut open ----------------
/** the little spring that holds the outlet ball on its seat */
const COIL = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * Math.PI * 12; return new THREE.Vector3(0.0441 + 0.0090 * (i / 96), 0.0125 + 0.0021 * Math.sin(a), 0.0004 + 0.0021 * Math.cos(a)); })), 300, 0.00034, 8);
export type UnitProps = { /** 0..1 the outlet valve lifts off its seat */ open?: number; /** 0..1 inlet valve shut */ shut?: number; /** 0..1 fluid stored in the low-pressure chamber */ fill?: number; /** motor angle */ crank?: number; /** metres the front half is pulled away; undefined = not drawn */ front?: number; t?: number; coil?: number; flow?: number; pump?: number };
const FL = "#E2A63A";
export const Unit: React.FC<UnitProps> = ({ open = 0, shut = 0, fill = 0, crank = 0, front, t = 0, coil = 0, flow = 0, pump = 0 }) => {
  const G = useGeo("models/abs/unit.glb");
  const mats = useMemo(() => {
    const brushed = tex(1024, 512, (g) => { g.fillStyle = "#C3C7CB"; g.fillRect(0, 0, 1024, 512); const r = seeded(5); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "120,124,128" : "250,250,250"},${0.03 + r() * 0.09})`; g.fillRect(r() * 1024, r() * 512, 40 + r() * 400, 1); } });
    const alu = M("#B9BEC4", 0.45, 0.6, { map: brushed });
    const fluid = new THREE.MeshPhysicalMaterial({ color: FL, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.80, clearcoat: 1, clearcoatRoughness: 0.05, emissive: "#8A5410", emissiveIntensity: 0.2 });
    return { alu, bore: M("#8D9297", 0.45, 0.75, { side: THREE.DoubleSide }), fluid, steel: M("#8F9499", 0.32, 0.85), iron: M("#7E8287", 0.4, 0.8), iron2: M("#A9B8C8", 0.3, 0.8), brass: M("#D2A648", 0.3, 0.85), copper: M("#C8703A", 0.35, 0.8, { emissive: "#FF7A2A", emissiveIntensity: 0 }), bobbin: M("#8C8678", 0.6, 0), plastic: M("#1D1F23", 0.5, 0.05), plastic2: M("#3C4148", 0.5, 0.1), pcb: M("#1F5C3C", 0.5, 0.1), black: M("#121316", 0.4, 0.1), motor: M("#8F949A", 0.38, 0.8), magnet: M("#3B3D42", 0.6, 0.4), bronze: M("#B58A54", 0.4, 0.8), chrome: M("#EEF1F4", 0.15, 0.95), cave: M("#4A4138", 0.7, 0.2) } as Record<string, THREE.MeshStandardMaterial>;
  }, []);
  useMemo(() => { for (const n of ["block", "skin"]) { const g = G[n].g, p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = 0.5 + (p.getX(i) + p.getZ(i) * 0.7) / 0.11; uv[i * 2 + 1] = p.getY(i) / 0.055; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); } }, [G]);
  mats.copper.emissiveIntensity = 0.35 * coil;
  const ex = 0.0011 * Math.cos(crank); // eccentric throw as it shows in the cut
  const mv: Record<string, [number, number, number]> = { armature: [0, 0.0034 * open, 0.00008], armature_i: [0, -0.0030 * shut, 0.00008], acc: [0, -0.0024 * fill, 0.00008], plug_r: [0, 0, 0.00006], ecc: [ex, 0, 0.00008], bearing: [ex, 0, 0.00006], needles: [ex, 0, 0.0001], pump_r: [ex, 0, 0.00012], pump_l: [ex, 0, 0.00012], bush: [0, 0, 0.0001], seat_o: [0, 0, 0.00012], seat_i: [0, 0, 0.00012] };
  const names = Object.keys(G).filter((n) => !n.startsWith("fl_") && n !== "plug_r");
  return (<group>
    {names.map((n) => <mesh key={n} geometry={G[n].g} material={mats[G[n].m] ?? mats.steel} position={mv[n] ?? [0, 0, 0]} castShadow receiveShadow />)}
    {["fl_wheel", "fl_low", "fl_ret"].map((n) => <mesh key={n} geometry={G[n].g} material={mats.fluid} position={[0, 0, 0.00003]} renderOrder={2} />)}
    {front !== undefined && null}
    <mesh material={mats.chrome} position={[0.0418, 0.0125, 0]}><sphereGeometry args={[0.0024, 28, 20]} /></mesh><mesh geometry={COIL} material={mats.steel} /><mesh position={[0.0487, 0.0125, 0.00005]} material={mats.cave}><planeGeometry args={[0.0100, 0.0092]} /></mesh><mesh position={[0.0546, 0.0125, 0.00007]} material={mats.brass}><planeGeometry args={[0.0022, 0.0092]} /></mesh>
    <Bubbles t={t} flow={flow} pump={pump} />
  </group>);
};
/** specks carried along by the fluid: they show which way it runs */
const PATHS: [number, number][][] = [[[-0.058, 0.0275], [-0.049, 0.0275], [-0.0435, 0.0262], [-0.0415, 0.0235], [-0.0415, 0.016], [-0.0415, 0.0075]], [[0.0325, 0.0125], [0.0395, 0.0128], [0.0402, 0.018], [0.0402, 0.0285], [0.0430, 0.0300], [0.0580, 0.0300]]];
const along = (p: [number, number][], u: number) => { const L = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); let d = u * L.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) { if (d <= L[i]) { const k = d / L[i]; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k]; } d -= L[i]; } return p[p.length - 1]; };
const Bubbles: React.FC<{ t: number; flow: number; pump: number }> = ({ flow, pump }) => {
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#FFF6DF", roughness: 0.1, transparent: true, opacity: 0.9, emissive: "#FFE7B0", emissiveIntensity: 0.5 }), []), g = useMemo(() => new THREE.SphereGeometry(1, 12, 10), []);
  return (<group>{PATHS.map((p, k) => Array.from({ length: 15 }, (_, i) => { const f = k ? pump : flow, u = (i / 15 + f * 0.37 + Math.sin(i * 7.3) * 0.02 + 1) % 1, [x, y] = along(p, u), j = Math.sin(i * 12.9) * 0.0008; return <mesh key={`${k}-${i}`} geometry={g} material={m} position={[x + j * 0.6, y + j, 0.00015]} scale={0.00022 + 0.00020 * Math.abs(Math.sin(i * 5.1))} />; }))}</group>);
};
