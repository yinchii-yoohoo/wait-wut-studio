// Things that happen round the wheels: the burst, gas jets, tyre smoke, the pressure gauges, the melting plug, the tow truck
// and the gate window. METRES (the plug: millimetres).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { rbox } from "../planedoor/cabin";
import { dress, newU, TYRE_R } from "./wheel";
import { glowTex, r01 } from "./set";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** a thin fast jet of gas from a point, fading into mist */
export const GasJet: React.FC<{ t: number; at: [number, number, number]; dir: [number, number, number]; on: number; len?: number; w?: number; seed?: number; color?: string }> = ({ t, at, dir, on, len = 0.9, w = 0.03, seed = 0, color = "#F3EEEA" }) => {
  const N = 30, mats = useMemo(() => Array.from({ length: N }, () => new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, opacity: 0 })), [color]);
  if (on <= 0.01) return null; const d = new THREE.Vector3(...dir).normalize(), a = new THREE.Vector3(0, 1, 0).cross(d).normalize(), b = d.clone().cross(a);
  return (<group>{mats.map((m, i) => { const u = (t * 3.1 + i / N + r01(i + seed) * 0.03) % 1, k = u * len, s = w * (0.6 + 9 * u * u + 2 * u); m.opacity = 0.62 * on * Math.pow(1 - u, 1.5) * (0.75 + 0.25 * r01(i * 7 + Math.floor(t * 30))); const j = s * 0.35, p = new THREE.Vector3(...at).addScaledVector(d, k).addScaledVector(a, (r01(i * 3 + seed) - 0.5) * j).addScaledVector(b, (r01(i * 5 + seed) - 0.5) * j); p.y += u * u * len * 0.08; return <sprite key={i} material={m} position={p} scale={[s * 1.5, s * 1.5, 1]} />; })}</group>);
};
/** smoke torn off a braking tyre; it stays behind in the world while the plane moves on at `v` m/s */
export const SkidSmoke: React.FC<{ t: number; t0: number; v: number; x: number; zs: number[]; n?: number; op?: number }> = ({ t, t0, v, x, zs, n = 34, op = 0.34 }) => {
  const M = useMemo(() => zs.map(() => Array.from({ length: n }, () => new THREE.SpriteMaterial({ map: glowTex(), color: "#D9D2D0", transparent: true, depthWrite: false, opacity: 0 }))), [zs.length, n]); if (t < t0) return null;
  return (<group>{zs.map((z, q) => M[q].map((m, i) => { const L = 1.0, k = (t - t0 + (i / n) * L) % L; if (t - k < t0) { m.opacity = 0; return null; } m.opacity = op * Math.min(1, k * 16) * Math.exp(-k * 2.6); const r = 0.5 + 3.0 * Math.sqrt(k); return <sprite key={`${q}-${i}`} material={m} position={[x - v * k * 0.55, 0.12 + r * 0.33, z + (r01(i * 3 + q) - 0.5) * (0.5 + k * 2)]} scale={[r * 1.5, r, 1]} />; }))}</group>);
};

// ---------- the burst ----------
type Frag = { g: THREE.BufferGeometry; c: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; r: number; m: "alloy" | "rubber" };
const split = (geo: THREE.BufferGeometry, key: (c: THREE.Vector3) => string) => {
  const p = geo.attributes.position.array as Float32Array, n = geo.attributes.normal.array as Float32Array, ix = geo.index!.array, B: Record<string, number[]> = {}, c = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) { c.x += p[ix[i + k] * 3] / 3; c.y += p[ix[i + k] * 3 + 1] / 3; c.z += p[ix[i + k] * 3 + 2] / 3; } (B[key(c)] = B[key(c)] ?? []).push(ix[i], ix[i + 1], ix[i + 2]); }
  return Object.values(B).filter((v) => v.length > 300).map((v) => { const P = new Float32Array(v.length * 3), N = new Float32Array(v.length * 3); v.forEach((q, i) => { for (let a = 0; a < 3; a++) { P[i * 3 + a] = p[q * 3 + a]; N[i * 3 + a] = n[q * 3 + a]; } }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); return g; });
};
const strip = (a0: number, a1: number, z0: number, z1: number, crown: boolean, sd: number) => { // a torn piece of tread or side wall
  const S = 18, W = 6, T = 0.024, P: number[] = [], I: number[] = []; const at = (i: number, j: number, o: number) => { const a = a0 + ((a1 - a0) * i) / S, u = j / W, jag = (r01(sd + (i === 0 ? j : j + 40)) - 0.5) * 0.10 * (i === 0 || i === S ? 1 : 0), z = z0 + (z1 - z0) * u; const r = crown ? TYRE_R - 0.02 * Math.pow(Math.abs(z) / 0.17, 4) - o : 0.33 + (z - z0) * 0 + u * 0.2; const zz = crown ? z : (z0 > 0 ? 1 : -1) * (0.19 + 0.02 * Math.sin(u * 3.1) - o); return [r * Math.cos(a + jag), r * Math.sin(a + jag), zz]; };
  for (const o of [0, T]) for (let i = 0; i <= S; i++) for (let j = 0; j <= W; j++) P.push(...at(i, j, o)); const n = (S + 1) * (W + 1), id = (i: number, j: number, k: number) => k * n + i * (W + 1) + j;
  for (let i = 0; i < S; i++) for (let j = 0; j < W; j++) { I.push(id(i, j, 0), id(i + 1, j, 0), id(i, j + 1, 0), id(i, j + 1, 0), id(i + 1, j, 0), id(i + 1, j + 1, 0), id(i, j, 1), id(i, j + 1, 1), id(i + 1, j, 1), id(i, j + 1, 1), id(i + 1, j + 1, 1), id(i + 1, j, 1)); }
  const e = (a: number[], b: number[]) => I.push(id(a[0], a[1], 0), id(b[0], b[1], 0), id(a[0], a[1], 1), id(b[0], b[1], 0), id(b[0], b[1], 1), id(a[0], a[1], 1));
  for (let i = 0; i < S; i++) { e([i, 0], [i + 1, 0]); e([i, W], [i + 1, W]); } for (let j = 0; j < W; j++) { e([0, j], [0, j + 1]); e([S, j], [S, j + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
};
/** pieces of the outer left wheel, thrown out; positions come from a small bounce simulation (gravity, ground, drag) */
export const Burst: React.FC<{ tau: number; at: [number, number, number]; metal?: string }> = ({ tau, at, metal = "#5B6167" }) => {
  const { scene } = useLoader(GLTFLoader, staticFile("models/plane-wheel.glb"));
  const D = useMemo(() => {
    const G: Record<string, THREE.BufferGeometry> = {}; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) G[o.name] = (o as THREE.Mesh).geometry; }); const F: Frag[] = []; let s = 11;
    const add = (g: THREE.BufferGeometry, m: Frag["m"], v0: number, out: number) => { g.rotateY(Math.PI); g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.computeBoundingSphere(); s += 7; const e = new THREE.Vector3(c.x, c.y, 0); if (e.length() < 0.02) e.set(0.2, 0.9, 0); e.normalize(); const sp = v0 * (0.55 + 0.9 * r01(s)); const v = e.multiplyScalar(sp).add(new THREE.Vector3((r01(s + 1) - 0.5) * 10, 2 + r01(s + 2) * 8, -out * (0.4 + r01(s + 3)))); if (v.y < 0) v.y *= -0.35; F.push({ g, c: c.clone(), v, w: new THREE.Vector3(r01(s + 4) - 0.5, r01(s + 5) - 0.5, r01(s + 6) - 0.5).multiplyScalar(m === "alloy" ? 60 : 34), r: g.boundingSphere!.radius * 0.45, m }); };
    const jag = (c: THREE.Vector3, n: number, ph: number) => { const r = Math.hypot(c.x, c.y), a = Math.atan2(c.y, c.x) + 0.16 * Math.sin(r * 46 + ph) + 0.09 * Math.sin(c.z * 90 + ph * 2) + ph; return Math.floor((((a % 6.2832) + 6.2832) % 6.2832) / (6.2832 / n)); };
    for (const g of split(G.wheel_out, (c) => { const r = Math.hypot(c.x, c.y); return r < 0.118 + 0.012 * Math.sin(Math.atan2(c.y, c.x) * 5) ? "hub" : r > 0.226 ? `r${jag(c, 7, 0.4)}` : `w${jag(c, 5, 1.3)}`; })) add(g, "alloy", 15, 27);
    for (const g of split(G.wheel_in, (c) => `${jag(c, 6, 2.1)}`)) add(g, "alloy", 17, 15);
    for (let i = 0; i < 9; i++) add(strip(i * 0.698 + 0.1, i * 0.698 + 0.55 + 0.35 * r01(i), -0.16 + 0.1 * r01(i + 3), 0.02 + 0.14 * r01(i + 5), true, i * 13), "rubber", 27, 12);
    for (let i = 0; i < 8; i++) add(strip(i * 0.785, i * 0.785 + 0.5 + 0.3 * r01(i + 9), i % 2 ? 0.1 : -0.1, i % 2 ? 0.2 : -0.2, false, i * 17 + 5), "rubber", 22, 20);
    // shards: broken splinters of the rim, some of them straight at the camera
    for (let i = 0; i < 90; i++) { const q = new THREE.Vector3(r01(i * 3 + 1), r01(i * 5 + 2), r01(i * 7 + 3)), L = 0.025 + 0.075 * q.x * q.x, g = new THREE.ConeGeometry(L * 0.42, L * 1.6, 3 + (i % 3), 1); g.scale(1, 1, 0.16 + 0.14 * q.y); g.rotateZ(q.z * 6); const a = i * 2.399; g.translate(Math.cos(a) * (0.12 + 0.16 * q.y), Math.sin(a) * (0.12 + 0.16 * q.y), 0.06); add(g.toNonIndexed(), "alloy", i % 3 ? 8 : 30, i % 4 ? 32 : 60); }
    // tracks: 3 s at 240 steps a second
    const H = 1 / 240, K = 720, tr = F.map((f) => { const P = new Float32Array(K * 7), p = f.c.clone().add(new THREE.Vector3(...at)), v = f.v.clone(), q = new THREE.Quaternion(), w = f.w.clone(); for (let k = 0; k < K; k++) { P.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], k * 7); v.y -= 9.8 * H; v.multiplyScalar(1 - (f.m === "rubber" ? 0.5 : 0.12) * H); p.addScaledVector(v, H); if (p.y < f.r && v.y < 0) { p.y = f.r; v.y *= f.m === "rubber" ? -0.45 : -0.34; v.x *= 0.72; v.z *= 0.72; w.multiplyScalar(0.7); } const a = w.length() * H; if (a > 1e-5) q.premultiply(new THREE.Quaternion().setFromAxisAngle(w.clone().normalize(), a)); } return P; });
    return { F, tr, H, K, al: new THREE.MeshStandardMaterial({ color: "#5B6167", roughness: 0.55, metalness: 0.4, side: THREE.DoubleSide }), ru: new THREE.MeshStandardMaterial({ color: "#1D1E20", roughness: 0.9, side: THREE.DoubleSide }), gas: Array.from({ length: 34 }, () => new THREE.SpriteMaterial({ map: glowTex(), color: "#E9DFD8", transparent: true, depthWrite: false, opacity: 0 })), sp: new THREE.MeshBasicMaterial({ color: "#FFC46A", toneMapped: false }) };
  }, [scene]);
  D.al.color.set(metal); if (tau < 0) return null; const f = clamp(tau / D.H, 0, D.K - 2), k = Math.floor(f), m = f - k;
  return (<group>
    {D.F.map((q, i) => { const P = D.tr[i], a = k * 7, b = a + 7, Q = new THREE.Quaternion(P[a + 3], P[a + 4], P[a + 5], P[a + 6]).slerp(new THREE.Quaternion(P[b + 3], P[b + 4], P[b + 5], P[b + 6]), m); return <mesh key={i} geometry={q.g} material={q.m === "alloy" ? D.al : D.ru} position={[P[a] + (P[b] - P[a]) * m, P[a + 1] + (P[b + 1] - P[a + 1]) * m, P[a + 2] + (P[b + 2] - P[a + 2]) * m]} quaternion={Q} castShadow />; })}
    {D.gas.map((g, i) => { const a = r01(i * 3) * 6.283, el = r01(i * 5), sp = 7 + 22 * r01(i * 7), d = sp * 0.09 * (1 - Math.exp(-tau / 0.09)), R = 0.35 + 3.4 * (1 - Math.exp(-tau / 0.16)) * (0.5 + r01(i * 11)); g.opacity = 0.42 * Math.exp(-tau * 3.2) * Math.min(1, tau * 60 + 0.4); return <sprite key={`g${i}`} material={g} position={[at[0] + Math.cos(a) * d * 1.4, Math.max(R * 0.42, at[1] + Math.sin(a) * d * (0.3 + el)), at[2] - d * 0.7 * el]} scale={[R, R * 0.85, 1]} />; })}
    {Array.from({ length: 60 }, (_, i) => { const v = new THREE.Vector3(Math.cos(i * 2.4) * (18 + 40 * r01(i)), 3 + 26 * r01(i * 3), -(6 + 40 * r01(i * 5))), life = 0.12 + 0.5 * r01(i * 9); if (tau > life) return null; const p = new THREE.Vector3(...at).addScaledVector(v, tau); p.y -= 4.9 * tau * tau; if (p.y < 0.01) return null; const dir = v.clone().setY(v.y - 9.8 * tau).normalize(); return <mesh key={`s${i}`} material={D.sp} position={p} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)}><cylinderGeometry args={[0.006, 0.002, 0.10 + 0.22 * r01(i * 13), 5]} /></mesh>; })}
  </group>);
};

// ---------- gauges ----------
const dial = () => canvasTex(1024, 1024, (g) => {
  g.fillStyle = "#F4F1EA"; g.beginPath(); g.arc(512, 512, 512, 0, 7); g.fill(); const A = (p: number) => Math.PI * (0.75 + 1.5 * (p / 250));
  for (let p = 0; p <= 250; p += 5) { const a = A(p), M = p % 50 === 0, m = p % 25 === 0; g.strokeStyle = "#17191D"; g.lineWidth = M ? 15 : m ? 10 : 5; g.beginPath(); g.moveTo(512 + Math.cos(a) * 455, 512 + Math.sin(a) * 455); g.lineTo(512 + Math.cos(a) * (M ? 385 : m ? 405 : 425), 512 + Math.sin(a) * (M ? 385 : m ? 405 : 425)); g.stroke(); if (M) { g.fillStyle = "#17191D"; g.font = "700 104px Inter, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(p), 512 + Math.cos(a) * 296, 512 + Math.sin(a) * 296); } }
  g.fillStyle = "#4A4D54"; g.font = "600 72px Inter, Arial"; g.textAlign = "center"; g.fillText("PSI", 512, 800);
});
let DIAL: THREE.Texture | null = null;
/** a big shop gauge on a little stand; the same dial for both tyres */
export const Gauge: React.FC<{ psi: number; at: [number, number, number]; r?: number; hose: [number, number, number]; tilt?: number; yaw?: number }> = ({ psi, at, r = 0.24, hose, tilt = -0.12, yaw = 0 }) => {
  const m = useMemo(() => { DIAL = DIAL ?? dial(); return { face: new THREE.MeshStandardMaterial({ map: DIAL, roughness: 0.5, emissive: "#FFFFFF", emissiveMap: DIAL, emissiveIntensity: 0.06 }), ring: new THREE.MeshStandardMaterial({ color: "#B08A3C", metalness: 0.95, roughness: 0.25 }), red: new THREE.MeshStandardMaterial({ color: "#D6321A", roughness: 0.4, emissive: "#D6321A", emissiveIntensity: 0.25 }), blk: new THREE.MeshStandardMaterial({ color: "#1B1C1F", roughness: 0.55 }) }; }, []);
  const tube = useMemo(() => { const a = new THREE.Vector3(at[0], at[1] - r * 0.95, at[2] - 0.04), b = new THREE.Vector3(...hose); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, new THREE.Vector3(at[0] + 0.05, 0.03, at[2] - 0.2), new THREE.Vector3((at[0] + b.x) / 2, 0.025, (at[2] + b.z) / 2 + 0.1), new THREE.Vector3(b.x + 0.03, b.y * 0.55, b.z + 0.22), b]), 60, 0.013, 10); }, [at.join(), hose.join()]);
  const a = Math.PI * (0.75 + 1.5 * (psi / 250));
  return (<group><mesh geometry={tube} material={m.blk} castShadow /><group position={at} rotation={[tilt, yaw, 0]}>
    <mesh material={m.ring} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[r * 1.02, r * 1.02, 0.075, 72]} /></mesh><mesh material={m.ring} position={[0, 0, 0.038]}><torusGeometry args={[r, r * 0.055, 18, 90]} /></mesh>
    <mesh material={m.face} position={[0, 0, 0.0385]}><circleGeometry args={[r * 0.965, 80]} /></mesh>
    <group position={[0, 0, 0.05]} rotation={[0, 0, -a]}><mesh material={m.red} position={[r * 0.36, 0, 0]}><boxGeometry args={[r * 0.98, r * 0.052, 0.006]} /></mesh><mesh material={m.blk} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.095, r * 0.095, 0.014, 30]} /></mesh></group>
    <mesh material={m.blk} position={[0, -r * 1.05, -0.06]}><boxGeometry args={[r * 0.9, r * 0.2, 0.16]} /></mesh></group></group>);
};

// ---------- the melt plug, cut open (MILLIMETRES; axis along x, tyre gas on the left, open air on the right) ----------
export const PlugCut: React.FC<{ melt: number; out: number; t: number; matrix: THREE.Matrix4 }> = ({ melt, out, t, matrix }) => {
  const k = useMemo(() => {
    const u = newU(); u.uCut.value = 1; const M = (c: string, r: number, me: number, cap: string) => dress(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me }), u, { cap });
    const L = (p: [number, number][], seg = 96) => { const g = new THREE.LatheGeometry(p.map(([x, r]) => new THREE.Vector2(r, x)), seg); g.rotateZ(-Math.PI / 2); return g; }; // profile (x, r), closed loop
    const thread = (x0: number, x1: number, r: number, d: number): [number, number][] => { const o: [number, number][] = []; for (let x = x0, i = 0; x <= x1; x += 1.0, i++) o.push([x, r + (i % 2 ? d : 0)]); return o; };
    const wall = L([[-34, 9.2], ...thread(-31, -3, 8.2, 1.0), [0, 9.4], [0, 30], [2.5, 34], [2.5, 120], [-34, 120], [-34, 9.2]]), hex: [number, number][] = [[-36, 5.6], [-36, 7.4], ...thread(-34, -3, 7.8, 0.95), [-0.2, 8.4], [0.4, 14.6], [9.4, 14.6], [10.6, 13.2], [10.6, 5.6], [-36, 5.6]];
    return { u, wall, body: L(hex, 6 * 12), wallM: M("#7F858B", 0.5, 0.45, "#83898F"), drop: new THREE.BufferGeometry(), dropM: new THREE.MeshStandardMaterial({ color: "#B9BFC6", roughness: 0.1, metalness: 1, envMapIntensity: 1.5 }), bodyM: M("#8E6A26", 0.36, 0.85, "#8F6B28"), core: new THREE.BufferGeometry(), coreM: M("#8C9299", 0.25, 0.8, "#7C838A") };
  }, []);
  k.u.uInv.value.copy(matrix).invert(); const pl = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0).applyMatrix4(matrix)]; k.u.uP0.value.set(pl[0].normal.x, pl[0].normal.y, pl[0].normal.z, pl[0].constant); k.u.uP1.value.copy(k.u.uP0.value);
  for (const m of [k.wallM, k.bodyM, k.coreM]) m.clippingPlanes = pl; k.coreM.roughness = 0.42 - 0.34 * melt; 
  // the core: solid with a dimple, then it softens, is pushed out as a hanging drop, then it's gone
  const X = 70, A = 48, P = new Float32Array((X + 1) * A * 3), I: number[] = [], bulge = sm(melt, 0.25, 1), back = -36 + 30 * sm(melt, 0.45, 1) * 0.8, tip = 9.6 + 22 * bulge;
  for (let i = 0; i <= X; i++) { const v = i / X, x = back + (tip - back) * v, o = Math.max(0, (x - 10.6) / Math.max(0.01, tip - 10.6)), end = v > 0.985 ? (1 - v) / 0.015 : v < 0.015 ? v / 0.015 : 1; const wob = 0.25 * melt * Math.sin(x * 0.7 + t * 9); let r = x <= 10.6 ? 5.55 : 5.4 + 4.4 * bulge * Math.sin(Math.PI * Math.pow(o, 1.25) * 0.86) ; r = Math.max(0.02, r * Math.sqrt(clamp(end)) + (x > 10.6 ? wob : 0) * end); if (x > 10.6) r *= Math.sqrt(Math.max(0.0, 1 - Math.pow(o, 5))); const sag = x > 10.6 ? -9 * bulge * o * o : -0.8 * melt * v; for (let a = 0; a < A; a++) { const f = (a / A) * 6.2832; P.set([x, sag + r * Math.cos(f), r * Math.sin(f)], (i * A + a) * 3); if (i < X) { const b = (a + 1) % A, p = i * A + a, q = i * A + b; I.push(p, q, p + A, q, q + A, p + A); } } }
  k.core.setAttribute("position", new THREE.BufferAttribute(P, 3)); const cut = I.length / X, at = clamp(Math.round(X * (10.6 - back) / (tip - back)), 1, X - 1); k.core.setIndex(I.slice(0, at * cut)); k.core.computeVertexNormals(); k.drop.setAttribute("position", k.core.attributes.position); k.drop.setIndex(I.slice(at * cut)); k.drop.computeVertexNormals(); // inside the plug it's cut open, the drop outside is whole
  const drops = useMemo(() => new THREE.MeshStandardMaterial({ color: "#D9DDE2", roughness: 0.08, metalness: 0.95 }), []);
  return (<group><mesh geometry={k.wall} material={k.wallM} /><mesh geometry={k.body} material={k.bodyM} />{out <= 0 && <mesh geometry={k.core} material={k.coreM} position={[0, 0, 0.6]} renderOrder={2} />}{out <= 0 && <mesh geometry={k.drop} material={k.dropM} />}
    {out > 0 && Array.from({ length: 22 }, (_, i) => { const v = 90 + 420 * r01(i), x = 14 + v * out, y = (r01(i * 3) - 0.55) * 120 * out - 260 * out * out - 4, r = (i < 4 ? 4.2 : 1.8) * (0.5 + r01(i * 5)); return <mesh key={i} material={drops} position={[x, y, (r01(i * 7) - 0.5) * 90 * out]} scale={[r * (1 + 1.6 * clamp(out * 8)), r, r]}><sphereGeometry args={[1, 18, 14]} /></mesh>; })}</group>);
};

// ---------- the tow truck ----------
export const Tug: React.FC<{ spin: number; shake: number; t: number }> = ({ spin, shake, t }) => {
  const m = useMemo(() => ({ y: new THREE.MeshStandardMaterial({ color: "#D29A12", roughness: 0.5, metalness: 0.1 }), w: new THREE.MeshStandardMaterial({ color: "#E9E9E4", roughness: 0.45 }), k: new THREE.MeshStandardMaterial({ color: "#1D1F23", roughness: 0.7 }), g: new THREE.MeshStandardMaterial({ color: "#0E151B", roughness: 0.12, metalness: 0.2 }), t: new THREE.MeshStandardMaterial({ color: "#17181A", roughness: 0.92 }), h: new THREE.MeshStandardMaterial({ color: "#7C8187", roughness: 0.45, metalness: 0.6 }), lamp: new THREE.MeshBasicMaterial({ color: "#FFF1CF", toneMapped: false }), amber: new THREE.MeshBasicMaterial({ color: "#FFA21F", toneMapped: false }), halo: new THREE.SpriteMaterial({ map: glowTex(), color: "#FFA21F", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), red: new THREE.MeshStandardMaterial({ color: "#B3271C", roughness: 0.5 }), body: rbox(5.2, 0.72, 2.3, 0.12), nose: rbox(1.5, 0.35, 2.26, 0.1), cab: rbox(1.5, 0.95, 1.9, 0.16), rear: rbox(1.7, 0.4, 2.26, 0.1),
    stripes: new THREE.MeshStandardMaterial({ map: canvasTex(512, 64, (g) => { g.fillStyle = "#EDEDE8"; g.fillRect(0, 0, 512, 64); g.fillStyle = "#C2281C"; for (let x = -64; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 64, 0); g.lineTo(x + 96, 0); g.lineTo(x + 32, 64); g.fill(); } }), roughness: 0.5 }) }), []);
  const sh = shake * Math.sin(t * 61) * 0.012, b = 0.5 + 0.5 * Math.sin(t * 9); m.halo.opacity = 0.9 * b;
  return (<group position={[0, sh, 0]} rotation={[0, 0, shake * 0.012 + shake * Math.sin(t * 47) * 0.003]}>
    <mesh geometry={m.body} material={m.y} position={[0, 0.78, 0]} castShadow /><mesh material={m.k} position={[0, 0.42, 0]}><boxGeometry args={[4.6, 0.3, 1.9]} /></mesh><mesh geometry={m.nose} material={m.y} position={[1.75, 1.28, 0]} castShadow /><mesh geometry={m.rear} material={m.y} position={[-1.6, 1.3, 0]} castShadow />
    <mesh geometry={m.cab} material={m.w} position={[0.2, 1.72, 0]} castShadow /><mesh material={m.g} position={[0.2, 1.82, 0]}><boxGeometry args={[1.53, 0.5, 1.72]} /></mesh><mesh material={m.g} position={[0.2, 1.82, 0]}><boxGeometry args={[1.3, 0.5, 1.93]} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} material={m.stripes} position={[s * 2.615, 0.72, 0]} rotation={[0, (s * Math.PI) / 2, 0]}><planeGeometry args={[2.1, 0.24]} /></mesh>)}
    {[-1, 1].map((x) => [-0.85, 0.85].map((z) => <mesh key={`${x}${z}`} material={m.lamp} position={[x * 2.62, 1.02, z]}><boxGeometry args={[0.02, 0.12, 0.26]} /></mesh>))}
    {[-0.95, 0.95].map((z) => (<group key={`d${z}`}>{[-1.9, -0.62, 0.95].map((x) => <mesh key={x} material={m.k} position={[x, 0.86, z * 1.214]}><boxGeometry args={[0.012, 0.5, 0.004]} /></mesh>)}{[0, 1, 2, 3, 4, 5].map((i) => <mesh key={`v${i}`} material={m.k} position={[1.75, 1.0 - i * 0.045, z * 1.214]}><boxGeometry args={[0.6, 0.02, 0.006]} /></mesh>)}<mesh material={m.h} position={[0.45, 1.0, z * 1.218]}><boxGeometry args={[0.16, 0.03, 0.02]} /></mesh><mesh material={m.k} position={[0.2, 0.32, z * 1.13]}><boxGeometry args={[1.0, 0.05, 0.22]} /></mesh><mesh material={m.k} position={[0.2, 1.82, z * 1.018]}><boxGeometry args={[0.045, 0.52, 0.02]} /></mesh><mesh material={m.k} position={[1.05, 1.95, z * 1.22]}><boxGeometry args={[0.05, 0.24, 0.16]} /></mesh><mesh material={m.k} position={[0.98, 1.95, z * 1.1]}><boxGeometry args={[0.03, 0.03, 0.24]} /></mesh></group>))}
    {[-1, 1].map((s) => (<group key={`b${s}`}><mesh material={m.k} position={[s * 2.66, 0.5, 0]}><boxGeometry args={[0.14, 0.16, 2.2]} /></mesh><mesh material={m.k} position={[s * 2.72, 0.6, 0]}><boxGeometry args={[0.2, 0.09, 0.2]} /></mesh></group>))}{[-1.05, -1.5, -2.0].map((x) => <mesh key={`r${x}`} material={m.k} position={[x, 1.505, 0]}><boxGeometry args={[0.3, 0.012, 1.8]} /></mesh>)}{[-0.95, 0.95].map((z) => <mesh key={`rail${z}`} material={m.k} position={[-1.6, 1.72, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, 1.5, 10]} /></mesh>)}{[-2.3, -1.6, -0.9].map((x) => [-0.95, 0.95].map((z) => <mesh key={`rp${x}${z}`} material={m.k} position={[x, 1.61, z]}><cylinderGeometry args={[0.018, 0.018, 0.24, 8]} /></mesh>))}
    <mesh material={m.amber} position={[0.2, 2.28, 0]}><cylinderGeometry args={[0.09, 0.1, 0.16, 16]} /></mesh><sprite material={m.halo} position={[0.2, 2.3, 0]} scale={[1.6 * b + 0.2, 1.6 * b + 0.2, 1]} />
    {[-1.65, 1.65].map((x) => [-1, 1].map((s) => (<group key={`w${x}${s}`} position={[x, 0.5 - sh, s * 1.0]} rotation={[0, 0, -spin]}><mesh material={m.t} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.5, 0.5, 0.36, 40]} /></mesh>{Array.from({ length: 20 }, (_, i) => <mesh key={i} material={m.t} position={[Math.cos(i * 0.314) * 0.505, Math.sin(i * 0.314) * 0.505, 0]} rotation={[0, 0, i * 0.314]}><boxGeometry args={[0.03, 0.06, 0.34]} /></mesh>)}<mesh material={m.h} position={[0, 0, s * 0.182]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.25, 0.27, 0.02, 30]} /></mesh>{[0, 1, 2, 3, 4, 5].map((i) => <mesh key={`n${i}`} material={m.k} position={[Math.cos(i * 1.047) * 0.15, Math.sin(i * 1.047) * 0.15, s * 0.196]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.02, 10]} /></mesh>)}</group>)))}
  </group>);
};
/** the bar between tug and nose wheel */
export const TowBar: React.FC<{ a: [number, number, number]; b: [number, number, number] }> = ({ a, b }) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: "#C8372B", roughness: 0.45, metalness: 0.3 }), []); const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  return (<group><mesh material={m} position={A.clone().add(B).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())} castShadow><cylinderGeometry args={[0.06, 0.06, d.length(), 16]} /></mesh>{[A, B].map((p, i) => <mesh key={i} material={m} position={p}><sphereGeometry args={[0.1, 16, 12]} /></mesh>)}</group>);
};

// ---------- the gate: looking out through the big window ----------
export const GateWindow: React.FC = () => {
  const m = useMemo(() => ({ f: new THREE.MeshStandardMaterial({ color: "#23262C", roughness: 0.5, metalness: 0.5 }), floor: new THREE.MeshStandardMaterial({ color: "#3A3C42", roughness: 0.16, metalness: 0.35 }), seat: new THREE.MeshStandardMaterial({ color: "#23345A", roughness: 0.75 }), leg: new THREE.MeshStandardMaterial({ color: "#B7BBC0", roughness: 0.25, metalness: 0.9 }), case_: new THREE.MeshStandardMaterial({ color: "#D9502B", roughness: 0.38 }), trim: new THREE.MeshStandardMaterial({ color: "#1A1B1E", roughness: 0.5 }), back: rbox(0.52, 0.52, 0.07, 0.03), pad: rbox(0.52, 0.09, 0.48, 0.035), cs: rbox(0.42, 0.62, 0.26, 0.06), cup: new THREE.MeshStandardMaterial({ color: "#EFEDE6", roughness: 0.6 }) }), []);
  return (<group>
    <mesh material={m.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2.5]} receiveShadow><planeGeometry args={[14, 5]} /></mesh>
    {[-4.5, -2.7, -0.9, 0.9, 2.7, 4.5].map((x) => <mesh key={x} material={m.f} position={[x, 2.2, 0]}><boxGeometry args={[0.09, 4.6, 0.16]} /></mesh>)}{[0.06, 2.75, 4.4].map((y) => <mesh key={y} material={m.f} position={[0, y, 0]}><boxGeometry args={[14, y < 1 ? 0.14 : 0.09, 0.18]} /></mesh>)}
    {[-1.35, -0.77, -0.19, 0.39].map((x) => (<group key={x} position={[x, 0, 1.0]} ><mesh geometry={m.back} material={m.seat} position={[0, 0.74, 0.2]} rotation={[0.16, 0, 0]} castShadow /><mesh geometry={m.pad} material={m.seat} position={[0, 0.45, -0.04]} castShadow /></group>))}
    <mesh material={m.leg} position={[-0.48, 0.38, 1.0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 2.4, 14]} /></mesh>{[-1.4, 0.45].map((x) => <mesh key={x} material={m.leg} position={[x, 0.19, 1.0]}><cylinderGeometry args={[0.025, 0.025, 0.38, 12]} /></mesh>)}{[-1.64, -1.06, -0.48, 0.1, 0.68].map((x) => <mesh key={`a${x}`} material={m.leg} position={[x, 0.62, 0.98]}><boxGeometry args={[0.035, 0.03, 0.36]} /></mesh>)}
    <group position={[1.12, 0.38, 1.05]} rotation={[0, -0.35, 0]}><mesh geometry={m.cs} material={m.case_} castShadow />{[-0.12, -0.04, 0.04, 0.12].map((x) => <mesh key={x} material={m.trim} position={[x, 0, 0.131]}><boxGeometry args={[0.008, 0.54, 0.004]} /></mesh>)}{[-0.1, 0.1].map((x) => <mesh key={`h${x}`} material={m.leg} position={[x, 0.46, -0.08]}><cylinderGeometry args={[0.009, 0.009, 0.34, 10]} /></mesh>)}<mesh material={m.trim} position={[0, 0.635, -0.08]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.016, 0.016, 0.24, 12]} /></mesh>{[-0.15, 0.15].map((x) => <mesh key={`w${x}`} material={m.trim} position={[x, -0.34, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.04, 0.04, 0.05, 16]} /></mesh>)}</group>
  </group>);
};
