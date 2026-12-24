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
float h31(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 ember(float T){ float x = clamp((T - 480.0) / 720.0, 0.0, 1.3); return vec3(1.0, 0.13 + 0.40 * x * x, 0.015 + 0.12 * x * x * x) * pow(x, 1.6) * 2.1; }
`;
/** wheel shading: glow of the discs, thermal view, and solid-looking cut faces */
export const dress = (m: THREE.MeshStandardMaterial, u: WheelU, o: { disc?: boolean; cap?: string; dust?: number } = {}) => {
  m.side = THREE.DoubleSide;
  m.customProgramCacheKey = () => `wheel-${o.disc ? 1 : 0}-${o.cap ?? ""}-${o.dust ?? 0}`; // each variant needs its own shader program
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWw;").replace("#include <project_vertex>", "#include <project_vertex>\n vWw = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    const cap = new THREE.Color(o.cap ?? "#B9BDC2");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + HEAD)
      .replace("#include <color_fragment>", `#include <color_fragment>\n bool capF = uCut > 0.5 && !gl_FrontFacing; if (capF) diffuseColor.rgb = vec3(${cap.r.toFixed(4)}, ${cap.g.toFixed(4)}, ${cap.b.toFixed(4)});
  ${o.dust ? `else { vec3 dl = (uInv * vec4(vWw, 1.0)).xyz; float dr = length(dl.xy), da = atan(dl.y, dl.x); float dn = 0.5 * ns(dl * 38.0) + 0.3 * ns(dl * 110.0) + 0.2 * ns(vec3(da * 26.0, dr * 14.0, dl.z * 40.0));
    float dd = smoothstep(0.30, 0.78, dn) * 0.55 + 0.35 * smoothstep(0.20, 0.236, dr) * (1.0 - smoothstep(0.244, 0.252, dr)) + 0.25 * smoothstep(0.045, 0.028, abs(dr - 0.146)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.047, 0.041), clamp(dd * ${o.dust.toFixed(2)}, 0.0, 0.85)); }` : ""}`)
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
  const k0 = half.findIndex((p) => p[0] >= 0.296); for (let i = 0; i < k0; i++) { o[i] = [...o[k0]]; o[NL - 1 - i] = [...o[NL - 1 - k0]]; } // below that, the solid foot (bead) takes over
  const inn = o.map((p, i) => { const a = o[Math.max(0, i - 1)], b = o[Math.min(NL - 1, i + 1)]; const dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; if (i < k0 || i > NL - 1 - k0) return [p[0], p[1]]; return [p[0] + (dz / l) * p[2], p[1] - (dr / l) * p[2]]; });
  return Float32Array.from([...o.map((p) => [p[0], p[1]]), ...inn.reverse()].flat());
});
const NT = NL * 2; // points round one full loop
const tyreTexture = () => {
  const W = 4096, H = 1024, c = document.createElement("canvas"), b = document.createElement("canvas"); c.width = b.width = W; c.height = b.height = H; const g = c.getContext("2d")!, h = b.getContext("2d")!;
  let sd = 77; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#26272A"; g.fillRect(0, 0, W, H); h.fillStyle = "#808080"; h.fillRect(0, 0, W, H);
  const v = (i: number) => (i / (NL - 1)) * H; const cr = NP - 1; // crown row
  // the tread: worn grey, four straight grooves (airliner tyres have no pattern)
  g.fillStyle = "#35363A"; g.fillRect(0, v(cr - 15), W, v(cr + 15) - v(cr - 15));
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "20,20,22" : "92,92,96"},${0.05 + r() * 0.1})`; g.fillRect(r() * W, v(cr - 15) + r() * (v(cr + 15) - v(cr - 15)), 30 + r() * 220, 1 + r() * 2); }
  for (const k of [-9.6, -3.2, 3.2, 9.6]) { g.fillStyle = "#101113"; g.fillRect(0, v(cr + k) - 7, W, 14); h.fillStyle = "#101010"; h.fillRect(0, v(cr + k) - 7, W, 14); }
  // walls: fine rings, scuffs, moulded letters
  for (const s of [1, -1]) {
    for (const k of [18, 21, 40, 46]) { h.fillStyle = "#B4B4B4"; h.fillRect(0, v(cr + s * k) - 2, W, 4); }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,116,108,${r() * 0.05})`; g.beginPath(); g.ellipse(r() * W, v(cr + s * (17 + r() * 34)), 20 + r() * 120, 3 + r() * 10, 0, 0, 7); g.fill(); }
    for (let rep = 0; rep < 2; rep++) for (const q of [g, h]) for (const [tx, dx, px, dv] of [["46x17R20   30 PR", 0, 62, 31], ["TUBELESS   225 MPH", 0.25, 40, 32], ["AIRCRAFT", 0.115, 34, 29.5], ["REINFORCED TREAD", 0.38, 30, 29.5]] as [string, number, number, number][]) {
      q.save(); q.translate((rep / 2 + dx + 0.06) * W, v(cr + s * dv)); q.scale(s, s); q.font = `700 ${px}px Inter, Arial, sans-serif`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = q === g ? "#3E3F43" : "#E8E8E8"; q.fillText(tx, 0, 0); q.restore();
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
  // the bead: a solid rubber foot sitting on the rim against the flange, 
  const bd = useMemo(() => { const lz = (p: [number, number][]) => { const g = new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), 160); g.rotateX(Math.PI / 2); const q = g.attributes.position, ix = g.index!.array as unknown as number[], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let vol = 0; for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(q, ix[i]); b.fromBufferAttribute(q, ix[i + 1]); c.fromBufferAttribute(q, ix[i + 2]); vol += a.dot(b.cross(c)); } if (vol < 0) { for (let i = 0; i < ix.length; i += 3) { const k = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = k; } g.computeVertexNormals(); } return g; }; const foot: [number, number][] = [[0.2568, 0.112], [0.2568, 0.1440], [0.2590, 0.1482], [0.2650, 0.1510], [0.2760, 0.1560], [0.2900, 0.1640], [0.3000, 0.1700], [0.3020, 0.1480], [0.2880, 0.1300], [0.2720, 0.1160], [0.2620, 0.1095], [0.2568, 0.112]];
    const neg = (p: [number, number][]) => p.map(([r, z]) => [r, -z] as [number, number]).reverse();
    return { foot: [lz(foot), lz(neg(foot))], fm: dress(new THREE.MeshStandardMaterial({ color: "#1C1D20", roughness: 0.9 }), u, { cap: "#17181A" }) }; }, [u]);
  mat.clippingPlanes = planes ?? null; mat.clipIntersection = true; mat.clipShadows = false; bd.fm.clippingPlanes = planes ?? null; bd.fm.clipIntersection = true;
  return <group><mesh geometry={geo} material={mat} castShadow receiveShadow />{[0, 1].map((i) => <mesh key={i} geometry={bd.foot[i]} material={bd.fm} receiveShadow />)}</group>;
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
  tyre?: boolean; axle?: boolean; /** plugs whose metal core has melted out */ open?: number[]; hide?: string[]; matrix: THREE.Matrix4; /** drawn turning with the wheel */ children?: React.ReactNode; // matrix = the wheel's world matrix
};
export const PlaneWheel: React.FC<PlaneWheelProps> = ({ h = LOADED, spin = 0, discs = 20, squeeze = 0, therm = 0, hot = 0, cut, cutAll = false, tyre = true, axle = false, open = [], hide = [], matrix, children }) => {
  const { scene } = useLoader(GLTFLoader, URL);
  const { u, g, mats } = useMemo(() => {
    const u = newU(), g: Record<string, THREE.BufferGeometry> = {}; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) g[o.name] = (o as THREE.Mesh).geometry; });
    const M = (c: string, r: number, k: number, o = {}) => dress(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }), u, o);
    return { u, g, mats: { alloy: M("#A3A7AB", 0.52, 0.35, { cap: "#D5D8DB", dust: 0.8 }), dark: M("#8A8F94", 0.42, 0.6, { dust: 0.5 }), steel: M("#8E9298", 0.32, 0.9, { cap: "#9A9EA4" }), key: M("#6F7378", 0.42, 0.85, { cap: "#8E9297", dust: 0.9 }), bolt: M("#9A9EA4", 0.3, 0.9, { cap: "#A9ADB2" }), brass: M("#C79A3E", 0.3, 0.9, { cap: "#D9AC4E" }), paint: M("#2E3134", 0.55, 0.35, { cap: "#55595E" }), foil: M("#8C8579", 0.38, 0.9, { cap: "#B9B2A4", dust: 0.9 }), tin: M("#A9AEB2", 0.5, 0.55, { cap: "#C6CACD" }), rotor: M("#232427", 0.62, 0.15, { disc: true, cap: "#3A3B3F" }), stator: M("#2C2D31", 0.7, 0.1, { disc: true, cap: "#55565B" }) } };
  }, [scene]);
  u.uInv.value.copy(matrix).invert(); u.uStack.value = discs; u.uTherm.value = therm; u.uHot.value = hot; u.uCut.value = cut ? 1 : 0;
  const planes = cut?.map((n) => new THREE.Plane(n.clone().negate(), 0).applyMatrix4(matrix)); // clipped where BOTH are negative
  if (planes) { u.uP0.value.set(planes[0].normal.x, planes[0].normal.y, planes[0].normal.z, planes[0].constant); u.uP1.value.set(planes[1].normal.x, planes[1].normal.y, planes[1].normal.z, planes[1].constant); }
  for (const [k, m] of Object.entries(mats)) { m.clippingPlanes = cutAll || /alloy|dark|bolt|brass|foil|tin|key/.test(k) ? planes ?? null : null; m.clipIntersection = true; } // the brake itself stays whole
  const X = (n: string, m: THREE.Material, z = 0) => hide.includes(n) ? null : <mesh key={n + z} geometry={g[n]} material={m} position={[0, 0, z]} castShadow receiveShadow />;
  const pitch = 0.0208 - 0.0024 * squeeze, z0 = -0.0275;
  return (<group>
    <group rotation={[0, 0, spin]}>{X("wheel_out", mats.alloy)}{X("wheel_in", mats.alloy)}{X("keys", mats.key)}{X("shield", mats.foil)}{X("bolts", mats.bolt)}{X("cap", mats.dark)}{X("capbolts", mats.bolt)}{X("valve_boss", mats.alloy)}{X("valve", mats.bolt)}{[0, 1, 2].map((i) => X(`plug${i}`, mats.brass))}{[0, 1, 2].map((i) => open.includes(i) ? null : X(`core${i}`, mats.tin))}{[0, 1, 2, 3].map((i) => X("rotor", mats.rotor, z0 - pitch * (i * 2 + 1)))}{[0, 1, 2, 3].map((i) => X("clips", mats.steel, z0 - pitch * (i * 2 + 1)))}{children}</group>
    {[0, 1, 2, 3, 4].map((i) => X("stator", mats.stator, z0 - pitch * i * 2))}{X("tube", mats.steel)}{X("housing", mats.paint)}{X("pistons", mats.steel, 0.006 * squeeze)}{axle && X("axle", mats.steel)}
    {tyre && <Tyre u={u} h={h} spin={spin} planes={planes} />}
  </group>);
};
