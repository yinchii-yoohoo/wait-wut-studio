// An airliner main wheel: alloy wheel halves, tie bolts, melt plugs, carbon brake stack and a tyre that really squashes on
// the ground (cross-sections and heat solved in physics/wheel_model.py). METRES; axle along z, OUTBOARD +z, origin = wheel centre.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import TY from "../../public/physics/plane-tyre.json";
import HT from "../../public/physics/plane-heat.json";

export const TYRE_R = 0.572, LOADED = 0.545, FLAT = 0.345; // wheel-centre height: free, standing, on its rim
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- heat field: temperature at (r, z) after the stop, 48 moments ----------
let HEAT: THREE.DataArrayTexture | null = null;
const heatTex = () => {
  if (HEAT) return HEAT;
  const raw = atob(HT.b), N = HT.t.length, out = new Uint8Array(HT.nr * HT.nz * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < HT.nr; i++) for (let j = 0; j < HT.nz; j++) out[k * HT.nr * HT.nz + j * HT.nr + i] = raw.charCodeAt(k * HT.nr * HT.nz + i * HT.nz + j);
  HEAT = new THREE.DataArrayTexture(out, HT.nr, HT.nz, N); HEAT.format = THREE.RedFormat; HEAT.minFilter = HEAT.magFilter = THREE.LinearFilter; HEAT.unpackAlignment = 1; HEAT.needsUpdate = true;
  return HEAT;
};
export type WheelU = { uInv: { value: THREE.Matrix4 }; uStack: { value: number }; uTherm: { value: number }; uHot: { value: number }; uCut: { value: number }; uP0: { value: THREE.Vector4 }; uP1: { value: THREE.Vector4 }; uHeat: { value: THREE.DataArrayTexture } };
const HEAD = `uniform mat4 uInv; uniform float uStack, uTherm, uHot, uCut; uniform vec4 uP0, uP1; uniform mediump sampler2DArray uHeat; varying vec3 vWw;
float degAt(vec3 l){ vec2 q = vec2(length(l.xy) / ${(HT.nr * HT.h).toFixed(3)}, (l.z - (${HT.z0})) / ${(HT.nz * HT.h).toFixed(3)}); float k = clamp(uHot, 0.0, ${(HT.t.length - 1).toFixed(1)}); float a = floor(k); float b = mix(texture(uHeat, vec3(q, a)).r, texture(uHeat, vec3(q, min(a + 1.0, ${(HT.t.length - 1).toFixed(1)}))).r, k - a); return 30.0 + 6.0 * pow(186.7, b); }
vec3 ember(float T){ float x = clamp((T - 480.0) / 720.0, 0.0, 1.3); return vec3(1.0, 0.13 + 0.40 * x * x, 0.015 + 0.12 * x * x * x) * pow(x, 1.6) * 2.1; }
`;
/** wheel shading: glow of the discs, thermal view, and solid-looking cut faces */
export const dress = (m: THREE.MeshStandardMaterial, u: WheelU, o: { disc?: boolean; cap?: string } = {}) => {
  m.side = THREE.DoubleSide;
  m.customProgramCacheKey = () => `wheel-${o.disc ? 1 : 0}-${o.cap ?? ""}`; // each variant needs its own shader program
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWw;").replace("#include <project_vertex>", "#include <project_vertex>\n vWw = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    const cap = new THREE.Color(o.cap ?? "#B9BDC2");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + HEAD)
      .replace("#include <color_fragment>", `#include <color_fragment>\n bool capF = uCut > 0.5 && !gl_FrontFacing; if (capF) diffuseColor.rgb = vec3(${cap.r.toFixed(4)}, ${cap.g.toFixed(4)}, ${cap.b.toFixed(4)});`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  if (capF) { vec3 rd = normalize(vWw - cameraPosition); float t0 = -(dot(uP0.xyz, cameraPosition) + uP0.w) / dot(uP0.xyz, rd), t1 = -(dot(uP1.xyz, cameraPosition) + uP1.w) / dot(uP1.xyz, rd); vec3 n = t0 < t1 && t0 > 0.0 ? uP0.xyz : uP1.xyz; if (dot(n, rd) > 0.0) n = -n; normal = normalize((viewMatrix * vec4(n, 0.0)).xyz); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  vec3 wl = (uInv * vec4(vWw, 1.0)).xyz; ${o.disc ? "float rr = length(wl.xy); float Td = uStack * (0.80 + 0.20 * smoothstep(0.10, 0.165, rr) - 0.16 * smoothstep(0.18, 0.225, rr) + 0.03 * sin(atan(wl.y, wl.x) * 12.0 + wl.z * 90.0)); totalEmissiveRadiance += ember(Td);" : ""}`)
      .replace("#include <opaque_fragment>", `if (uTherm > 0.001) { float T = degAt(wl); float g = pow(clamp(log((T - 20.0) / 14.0) / log(1130.0 / 14.0), 0.0, 1.0), 0.95); float nv = abs(dot(normalize(vViewPosition), normal)); outgoingLight = mix(outgoingLight, vec3(g * (0.80 + 0.20 * nv)), uTherm); }\n#include <opaque_fragment>`);
  };
  return m;
};
export const newU = (): WheelU => ({ uInv: { value: new THREE.Matrix4() }, uStack: { value: 20 }, uTherm: { value: 0 }, uHot: { value: 0 }, uCut: { value: 0 }, uP0: { value: new THREE.Vector4(1, 0, 0, 0) }, uP1: { value: new THREE.Vector4(0, 1, 0, 0) }, uHeat: { value: heatTex() } });

// ---------- tyre ----------
const NP = TY.thick.length, NL = NP * 2 - 1, SEG = 176;
/** the outside line of the wall at one amount of squash, bead (+z) over the crown to bead (-z), then back along the inside */
const LOOPS = TY.p.map((half) => {
  const o: number[][] = []; for (let i = 0; i < NP; i++) o.push([half[i][0], half[i][1], TY.thick[i]]); for (let i = NP - 2; i >= 0; i--) o.push([half[i][0], -half[i][1], TY.thick[i]]);
  const inn = o.map((p, i) => { const a = o[Math.max(0, i - 1)], b = o[Math.min(NL - 1, i + 1)]; const dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; return [p[0] + (dz / l) * p[2], p[1] - (dr / l) * p[2]]; });
  return Float32Array.from([...o.map((p) => [p[0], p[1]]), ...inn.reverse()].flat());
});
const NT = NL * 2; // points round one full loop
const tyreTexture = () => {
  const W = 4096, H = 1024, c = document.createElement("canvas"), b = document.createElement("canvas"); c.width = b.width = W; c.height = b.height = H; const g = c.getContext("2d")!, h = b.getContext("2d")!;
  let sd = 77; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#26272A"; g.fillRect(0, 0, W, H); h.fillStyle = "#808080"; h.fillRect(0, 0, W, H);
  const v = (i: number) => (i / (NL - 1)) * H; const cr = NP - 1; // crown row
  // the tread: worn grey, five straight grooves (airliner tyres have no pattern)
  g.fillStyle = "#35363A"; g.fillRect(0, v(cr - 15), W, v(cr + 15) - v(cr - 15));
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "20,20,22" : "92,92,96"},${0.05 + r() * 0.1})`; g.fillRect(r() * W, v(cr - 15) + r() * (v(cr + 15) - v(cr - 15)), 30 + r() * 220, 1 + r() * 2); }
  for (const k of [-11, -5.5, 0, 5.5, 11]) { g.fillStyle = "#101113"; g.fillRect(0, v(cr + k) - 7, W, 14); h.fillStyle = "#101010"; h.fillRect(0, v(cr + k) - 7, W, 14); }
  // walls: fine rings, scuffs, moulded letters
  for (const s of [1, -1]) {
    for (const k of [18, 21, 40, 46]) { h.fillStyle = "#B4B4B4"; h.fillRect(0, v(cr + s * k) - 2, W, 4); }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,116,108,${r() * 0.05})`; g.beginPath(); g.ellipse(r() * W, v(cr + s * (17 + r() * 34)), 20 + r() * 120, 3 + r() * 10, 0, 0, 7); g.fill(); }
    for (let rep = 0; rep < 3; rep++) for (const q of [g, h]) {
      q.save(); q.translate((rep + 0.5) * (W / 3), v(cr + s * 31)); q.scale(s, s); q.font = "700 78px Inter, Arial, sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = q === g ? "#47484C" : "#F0F0F0"; q.fillText("46x17R20   TUBELESS   225 MPH", 0, 0); q.restore();
    }
  }
  const t = new THREE.CanvasTexture(c), t2 = new THREE.CanvasTexture(b); t.colorSpace = THREE.SRGBColorSpace; for (const x of [t, t2]) { x.wrapS = THREE.RepeatWrapping; x.anisotropy = 8; }
  return { map: t, bumpMap: t2 };
};
let TT: ReturnType<typeof tyreTexture> | null = null;
export const Tyre: React.FC<{ u: WheelU; h: number; spin: number; planes?: THREE.Plane[] }> = ({ u, h, spin, planes }) => {
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.BufferGeometry(), n = (SEG + 1) * NT; geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const ix: number[] = []; for (let a = 0; a < SEG; a++) for (let i = 0; i < NT; i++) { const j = (i + 1) % NT, p = a * NT + i, q = a * NT + j, r = p + NT, s = q + NT; ix.push(p, r, q, q, r, s); } geo.setIndex(ix);
    TT = TT ?? tyreTexture();
    const mat = dress(new THREE.MeshStandardMaterial({ ...TT, bumpScale: 1.6, roughness: 0.86, metalness: 0 }), u, { cap: "#17181A" }); return { geo, mat };
  }, [u]);
  const P = geo.attributes.position.array as Float32Array, N = geo.attributes.normal.array as Float32Array, T = geo.attributes.uv.array as Float32Array, L = TY.levels;
  for (let a = 0; a <= SEG; a++) {
    // more slices near the ground, where the shape changes
    const w = (a / SEG) * 2 - 1, f = Math.PI * (0.45 * w + 0.55 * w * w * w), c = Math.cos(f), g = c > 0.05 ? Math.min(TYRE_R, h / c) : TYRE_R; // f = angle from straight down
    let k = 0; while (k < L.length - 2 && L[k + 1] > g) k++; const m = clamp((L[k] - g) / (L[k] - L[k + 1])), A = LOOPS[k], B = LOOPS[k + 1], th = f - Math.PI / 2, ct = Math.cos(th), st = Math.sin(th);
    for (let i = 0; i < NT; i++) { const o = (a * NT + i) * 3, r = A[i * 2] * (1 - m) + B[i * 2] * m, z = A[i * 2 + 1] * (1 - m) + B[i * 2 + 1] * m; P[o] = r * ct; P[o + 1] = r * st + 0.003; P[o + 2] = z; const t = (a * NT + i) * 2; T[t] = (th - spin) / (2 * Math.PI) + 4; T[t + 1] = 1 - (i < NL ? i : NT - 1 - i) / (NL - 1); }
  }
  geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = true; geo.computeVertexNormals();
  for (let i = 0; i < NT * 3; i++) { const e = SEG * NT * 3 + i, s = N[i] + N[e]; N[i] = N[e] = s / 2; } geo.attributes.normal.needsUpdate = true; geo.computeBoundingSphere();
  mat.clippingPlanes = planes ?? null; mat.clipIntersection = true; mat.clipShadows = false;
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
};

// ---------- the wheel ----------
const URL = staticFile("models/plane-wheel.glb");
export type PlaneWheelProps = {
  h?: number; // wheel-centre height above the ground (LOADED .. FLAT)
  spin?: number; discs?: number; // degrees C of the brake discs (visible glow from about 500)
  squeeze?: number; // 0..1 pistons press the stack together
  therm?: number; hot?: number; // thermal view, and the moment after the stop (0..47)
  /** remove the wedge between two planes given in the wheel's own space (normals point into the removed wedge) */
  cut?: [THREE.Vector3, THREE.Vector3]; cutAll?: boolean;
  tyre?: boolean; axle?: boolean; hide?: string[]; matrix: THREE.Matrix4; // the wheel's world matrix
};
export const PlaneWheel: React.FC<PlaneWheelProps> = ({ h = LOADED, spin = 0, discs = 20, squeeze = 0, therm = 0, hot = 0, cut, cutAll = false, tyre = true, axle = false, hide = [], matrix }) => {
  const { scene } = useLoader(GLTFLoader, URL);
  const { u, g, mats } = useMemo(() => {
    const u = newU(), g: Record<string, THREE.BufferGeometry> = {}; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) g[o.name] = (o as THREE.Mesh).geometry; });
    const M = (c: string, r: number, k: number, o = {}) => dress(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }), u, o);
    return { u, g, mats: { alloy: M("#8D9297", 0.5, 0.45, { cap: "#D5D8DB" }), dark: M("#7E848A", 0.42, 0.6), steel: M("#8E9298", 0.32, 0.9, { cap: "#9A9EA4" }), bolt: M("#9A9EA4", 0.3, 0.9, { cap: "#A9ADB2" }), brass: M("#C79A3E", 0.3, 0.9, { cap: "#D9AC4E" }), paint: M("#6F7F86", 0.5, 0.3, { cap: "#8FA0A8" }), rotor: M("#232427", 0.62, 0.15, { disc: true, cap: "#3A3B3F" }), stator: M("#2C2D31", 0.7, 0.1, { disc: true, cap: "#55565B" }) } };
  }, [scene]);
  u.uInv.value.copy(matrix).invert(); u.uStack.value = discs; u.uTherm.value = therm; u.uHot.value = hot; u.uCut.value = cut ? 1 : 0;
  const planes = cut?.map((n) => new THREE.Plane(n.clone().negate(), 0).applyMatrix4(matrix)); // clipped where BOTH are negative
  if (planes) { u.uP0.value.set(planes[0].normal.x, planes[0].normal.y, planes[0].normal.z, planes[0].constant); u.uP1.value.set(planes[1].normal.x, planes[1].normal.y, planes[1].normal.z, planes[1].constant); }
  for (const [k, m] of Object.entries(mats)) { m.clippingPlanes = cutAll || /alloy|dark|bolt|brass/.test(k) ? planes ?? null : null; m.clipIntersection = true; } // the brake itself stays whole
  const X = (n: string, m: THREE.Material, z = 0) => hide.includes(n) ? null : <mesh key={n + z} geometry={g[n]} material={m} position={[0, 0, z]} castShadow receiveShadow />;
  const pitch = 0.0208 - 0.0024 * squeeze, z0 = -0.0275;
  return (<group>
    <group rotation={[0, 0, spin]}>{X("wheel_out", mats.alloy)}{X("wheel_in", mats.alloy)}{X("bolts", mats.bolt)}{X("cap", mats.dark)}{[0, 1, 2].map((i) => X(`plug${i}`, mats.brass))}{[0, 1, 2, 3].map((i) => X("rotor", mats.rotor, z0 - pitch * (i * 2 + 1)))}</group>
    {[0, 1, 2, 3, 4].map((i) => X("stator", mats.stator, z0 - pitch * i * 2))}{X("tube", mats.steel)}{X("housing", mats.paint)}{X("pistons", mats.steel, 0.006 * squeeze)}{axle && X("axle", mats.steel)}
    {tyre && <Tyre u={u} h={h} spin={spin} planes={planes} />}
  </group>);
};
