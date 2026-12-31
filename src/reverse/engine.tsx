// The thrust reverser of the A320neo's engine (Safran cascade type: https://www.safran-group.com/products-services/airbus-a320neo-nacelles).
// Layout after US 9784214 / 10041443 / 10208708: the rear cover ("translating sleeve") slides back and uncovers a ring of curved vanes ("cascades");
// small doors hinged on the sleeve are pulled inwards by drag links fixed to the core and shut the fan duct, so the fan air leaves through the vanes.
// METRES, engine space: x as on the plane (nose +x), the engine's axis is y = 0, z = 0. phi = 0 up, PI/2 outboard (-z on the left engine), PI down.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { r01, seeded, tex } from "../planetyre/set";
import { rb, rod } from "../runway/props";

export const AXIS = { y: 2.06, z: 5.63 }, TRAVEL = 0.62;
type XR = [number, number];
const D = Math.PI / 180, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const at = (x: number, r: number, phi: number): [number, number, number] => [x, r * Math.cos(phi), -r * Math.sin(phi)];
/** spin a profile round the axis from phi a to b. closed = also draw the two cut faces (group 1) */
const lathe = (pr: XR[], a: number, b: number, o: { closed?: boolean; seg?: number; crease?: number } = {}) => {
  const n = o.seg ?? Math.max(4, Math.ceil((b - a) / (4 * D))), p = o.closed ? [...pr, pr[0]] : pr, pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], cap: number[] = [];
  const area = o.closed ? pr.reduce((s, q, i) => { const w = pr[(i + 1) % pr.length]; return s + q[0] * w[1] - w[0] * q[1]; }, 0) : 1, sg = area > 0 ? 1 : -1; let len = 0;
  const en = (i: number): XR => { const u = p[i], v = p[i + 1], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [((v[1] - u[1]) / l) * sg, (-(v[0] - u[0]) / l) * sg]; }, cr = Math.cos((o.crease ?? 35) * D);
  const vn = (i: number, e: number): XR => { const q = o.closed && (e === 0 || e === p.length - 2) ? (i === 0 ? p.length - 2 : i === p.length - 1 ? 0 : i === e ? e - 1 : e + 1) : i === e ? e - 1 : e + 1, m = en(e); if (q < 0 || q > p.length - 2) return m; const w = en(q); if (w[0] * m[0] + w[1] * m[1] < cr) return m; const x = m[0] + w[0], y = m[1] + w[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  for (let e = 0; e < p.length - 1; e++) { const A = p[e], B = p[e + 1], na = vn(e, e), nb = vn(e + 1, e), base = pos.length / 3, L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 1e-6) continue;
    for (let i = 0; i <= n; i++) { const f = a + ((b - a) * i) / n, c = Math.cos(f), s = Math.sin(f); for (const [q, m, l] of [[A, na, len], [B, nb, len + L]] as [XR, XR, number][]) { pos.push(q[0], q[1] * c, -q[1] * s); nor.push(m[0], m[1] * c, -m[1] * s); uv.push(l, f); } }
    for (let i = 0; i < n; i++) { const k = base + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } len += L; }
  const main = ix.length; if (o.closed && b - a < 6.28) { const tri = THREE.ShapeUtils.triangulateShape(pr.map((q) => new THREE.Vector2(...q)), []); for (const [f, d] of [[a, -1], [b, 1]]) { const k = pos.length / 3, c = Math.cos(f), s = Math.sin(f); for (const q of pr) { pos.push(q[0], q[1] * c, -q[1] * s); nor.push(0, -s * d, -c * d); uv.push(q[0] * 14, q[1] * 14); } for (const t of tri) cap.push(k + t[0], k + t[1], k + t[2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([...ix, ...cap]); g.addGroup(0, main, 0); g.addGroup(main, cap.length, 1); return g;
};

// ---------------- the vanes ----------------
export const CAS = { x0: 4.57, x1: 5.175, r0: 1.088, r1: 1.150 };
/** boxes of curved vanes from phi a to b */
const cascade = (a: number, b: number, n: number, vanes = 13) => {
  const out: THREE.BufferGeometry[] = [], { x0, x1, r0, r1 } = CAS, gap = 0.9 * D, w = (b - a) / n;
  for (let k = 0; k < n; k++) { const p = a + k * w + gap / 2, q = p + w - gap, bar = (u: number, v: number, f0: number, f1: number, h0 = r0, h1 = r1) => out.push(lathe([[u, h0], [v, h0], [v, h1], [u, h1]], f0, f1, { closed: true, seg: Math.max(1, Math.ceil((f1 - f0) / (4 * D))) }));
    bar(x0, x0 + 0.022, p, q); bar(x1 - 0.022, x1, p, q); const rib = 0.35 * D; for (let i = 0; i <= 4; i++) { const f = p + ((q - p) * i) / 4; bar(x0, x1, Math.max(p, f - rib), Math.min(q, f + rib), r0 + (i % 4 ? 0.008 : 0), r1 - (i % 4 ? 0.004 : 0)); }
    // one vane: scoops air coming from inside, moving back, and lets it out moving forward
    for (let i = 1; i < vanes; i++) { const x = x0 + 0.022 + ((x1 - x0 - 0.044) * i) / vanes, c: XR[] = [], m = 6; for (let j = 0; j <= m; j++) { const u = j / m; c.push([x + 0.030 * u * u - 0.012 * u, r0 + 0.004 + (r1 - r0 - 0.008) * u]); } const t = 0.0022, back = c.map(([X, R], j) => [X - t * (1 + Math.sin((j / m) * Math.PI)), R] as XR).reverse(); out.push(lathe([...c, ...back], p, q, { closed: true, crease: 60 })); } }
  const g = mergeGeometries(out.map((h) => { h.clearGroups(); return h; }))!; out.forEach((h) => h.dispose()); return g;
};

// ---------------- the doors and their links ----------------
const HX = 5.10, HR = 1.070, DL = 0.365, PK = 0.22, A0: XR = [4.826, 0.64], LK = Math.hypot(A0[0] - (HX - PK), A0[1] - HR);
/** how far a door has swung in (radians) once the cover has slid back by s: the link keeps its length */
export const doorAngle = (s: number) => { const h = HX - s, d = (a: number) => Math.hypot(h - PK * Math.cos(a) - A0[0], HR - PK * Math.sin(a) - A0[1]) - LK; if (s < 1e-4) return 0; let lo = 0, hi = 1.75; if (d(lo) < 0) { /* swings through the straight position */ } for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (d(m) > 0) lo = m; else hi = m; } return clamp((lo + hi) / 2, 0, 1.48); };

const mat = (color: string, roughness = 0.5, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...o });
const honey = () => { const t = tex(256, 256, (g) => { g.fillStyle = "#C9CBC8"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(70,74,78,0.75)"; g.lineWidth = 5; const s = 32; for (let j = -1; j < 10; j++) for (let i = -1; i < 6; i++) { const x = i * s * 1.732 + (j % 2 ? s * 0.866 : 0), y = j * s * 1.5; g.beginPath(); for (let k = 0; k <= 6; k++) { const a = (k * 60 + 30) * D; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/** panel lines, rivets and light dirt of a painted cowl; u = metres along the skin, v = phi */
const cowlTex = () => { const t = tex(1024, 2048, (g) => { const r = seeded(77); g.fillStyle = "#F1F2F1"; g.fillRect(0, 0, 1024, 2048); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(70,74,80,${r() * 0.030})`; g.fillRect(r() * 1024, r() * 2048, 40 + r() * 400, 1 + r() * 5); } g.fillStyle = "rgba(60,64,70,0.55)"; for (const y of [512, 1536]) g.fillRect(0, y, 1024, 3); g.fillStyle = "rgba(70,74,80,0.40)"; for (const y of [506, 520, 1530, 1544]) for (let x = 8; x < 1024; x += 14) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1 / 6.283); return t; };
const useMats = () => useMemo(() => ({ paint: mat("#F2F3F2", 0.32, 0.05, { map: cowlTex() }), cut: mat("#FFFFFF", 0.7, 0, { map: honey(), color: "#DDDCD6" }), vane: mat("#565C63", 0.42, 0.45), alu: mat("#B9BEC4", 0.34, 0.75), lip: mat("#D9DDE1", 0.16, 0.95), liner: mat("#8D949B", 0.55, 0.25), door: mat("#C7CCD0", 0.40, 0.45), rib: mat("#8A9198", 0.5, 0.5), core: mat("#A9AFB5", 0.30, 0.75), dark: mat("#23262A", 0.7, 0.3), hot: mat("#8B7A6B", 0.38, 0.85), rod: mat("#E3E7EA", 0.14, 1), green: mat("#7E8F6A", 0.6, 0.1) }), []);

export type RevProps = { /** metres the cover has slid back, 0..0.62 */ s: number; /** remove the sector phi 14..166 deg on the outboard side */ cut?: boolean; /** only the vanes, rods and doors, for the plane's own engine */ add?: boolean; fine?: boolean; /** delay each door a little (radians of lag per door); 0 = all together, as in life */ side?: 1 | -1; /** 0..1 warm light on the doors */ glow?: number };
const COWL: XR[] = [[7.43, 1.09], [7.40, 1.135], [7.28, 1.185], [7.05, 1.235], [6.6, 1.275], [6.0, 1.292], [5.5, 1.283], [5.20, 1.262], [5.20, 1.092], [5.7, 1.082], [6.1, 1.045], [6.25, 1.0], [6.75, 0.995], [7.0, 0.985], [7.25, 1.01], [7.38, 1.045]];
const SLEEVE: XR[] = [[5.19, 1.262], [5.0, 1.236], [4.8, 1.205], [4.4, 1.123], [4.0, 1.028], [3.7, 0.962], [3.7, 0.952], [4.0, 0.982], [4.4, 1.035], [4.72, 1.062], [4.72, 1.080], [4.53, 1.080], [4.53, 1.140], [4.8, 1.186], [5.0, 1.216], [5.19, 1.243]];
const CORE: XR[] = [[6.02, 0.545], [5.98, 0.575], [5.8, 0.590], [5.4, 0.605], [5.0, 0.640], [4.6, 0.690], [4.3, 0.703], [4.0, 0.690], [3.7, 0.650], [3.4, 0.590], [3.15, 0.545]];
export const Reverser: React.FC<RevProps> = ({ s, cut = false, add = false, side = 1, glow = 0 }) => {
  const m = useMats(), g = useMemo(() => {
    const K = 14 * D, a = cut ? 166 * D : K, halves: [number, number][] = cut ? [[a, 180 * D - 4 * D], [180 * D + 4 * D, 360 * D - K]] : [[K, 176 * D], [184 * D, 360 * D - K]];
    const vane = mergeGeometries(halves.filter(([p, q]) => q - p > 12 * D).map(([p, q]) => cascade(p, q, Math.max(1, Math.round((q - p) / (23 * D))))))!, full: [number, number] = cut ? [166 * D, 374 * D] : [K, 360 * D - K];
    const doors: number[] = []; for (const h0 of [K, 184 * D]) for (let i = 0; i < 6; i++) { const w = (162 * D) / 6, f = h0 + w * (i + 0.5); if (!cut || f > 168 * D || f < 12 * D) doors.push(f); }
    const dw = 26 * D, panel = lathe([[0, HR + 0.004], [-DL, HR + 0.004], [-DL, HR - 0.018], [0, HR - 0.018]], -dw / 2, dw / 2, { closed: true, seg: 8 }); panel.translate(0, -HR, 0); const ribs = mergeGeometries([-0.32, -0.02, 0.28].map((q) => { const h = rb(DL * 0.86, 0.016, 0.022, 0.005, [-DL / 2, 0.006, q * HR * dw]); return h; }))!;
    const rods = mergeGeometries((cut ? [205, 325] : [35, 145, 215, 325]).map((f) => rod(at(5.2, 1.205, f * D), at(5.2 - 1, 1.205, f * D), 0.013, 14)))!, tubes = mergeGeometries((cut ? [205, 325] : [35, 145, 215, 325]).map((f) => rod(at(5.62, 1.205, f * D), at(5.17, 1.205, f * D), 0.027, 18)))!;
    const base = { vane, doors, panel, ribs, rods, tubes, frame: lathe([[CAS.x0 - 0.03, CAS.r0 - 0.012], [CAS.x0, CAS.r0 - 0.012], [CAS.x0, CAS.r1 + 0.004], [CAS.x0 - 0.03, CAS.r1 + 0.004]], ...full, { closed: true }) }; if (add) return base;
    const ogv = (() => { const q: THREE.BufferGeometry[] = []; for (let i = 0; i < 40; i++) { const h = new THREE.BoxGeometry(0.20, 0.52, 0.010, 4, 1, 1), p = h.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 0.10; p.setZ(k, p.getZ(k) * (1 - 0.6 * u * u) + 0.028 * u * u * Math.sign(1)); } h.translate(5.80, 0.84, 0); h.rotateX(-(i / 40) * Math.PI * 2); q.push(h); } const r = mergeGeometries(q)!; r.computeVertexNormals(); return r; })();
    return { ...base, cowl: lathe(COWL, ...full, { closed: true, seg: 96 }), lip: lathe([[7.36, 1.030], [7.41, 1.055], [7.436, 1.088], [7.41, 1.133], [7.30, 1.182], [7.22, 1.202]], ...full, { seg: 96, crease: 80 }), sleeve: lathe(SLEEVE, ...full, { closed: true, seg: 96 }), core: lathe(CORE, 0, 360 * D, { seg: 96, crease: 60 }), split: lathe([[6.02, 0.545], [6.03, 0.525], [5.9, 0.50], [5.5, 0.46]], 0, 360 * D, { seg: 72, crease: 80 }), bands: mergeGeometries([5.55, 5.05, 4.2, 3.72].map((x) => { const c = CORE.findIndex((q) => q[0] < x), p = CORE[c - 1], q = CORE[c], r = p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]); return lathe([[x - 0.02, r], [x - 0.016, r + 0.007], [x + 0.016, r + 0.007], [x + 0.02, r]], 0, 360 * D, { seg: 96 }); }))!, noz: lathe([[3.2, 0.56], [2.95, 0.49], [2.93, 0.47], [3.2, 0.50]], 0, 360 * D, { seg: 72 }), plug: lathe([[3.3, 0.40], [2.9, 0.33], [2.5, 0.20], [2.2, 0.08], [2.1, 0]], 0, 360 * D, { seg: 72, crease: 80 }), ogv };
  }, [cut, add]);
  const ang = doorAngle(s), c = g as typeof g & Record<string, THREE.BufferGeometry>; m.door.emissive.set("#FF8A3A"); m.door.emissiveIntensity = 0.22 * glow;
  const me = (k: string, q: THREE.Material | THREE.Material[]) => c[k] && <mesh geometry={c[k]} material={q} castShadow receiveShadow />;
  return (<group scale={[1, 1, side]}>
    <mesh geometry={g.vane} material={m.vane} castShadow receiveShadow /><mesh geometry={g.frame} material={m.alu} castShadow receiveShadow />{!add && <mesh geometry={g.tubes} material={m.dark} castShadow />}<group position={[TRAVEL - s - 0.2 + 0.2 - TRAVEL, 0, 0]}><mesh geometry={g.rods} material={m.rod} castShadow /></group>
    {g.doors.map((f, i) => { const P: [number, number, number] = [HX - s - PK * Math.cos(ang), HR - PK * Math.sin(ang), 0], q = Math.atan2(P[1] - A0[1], P[0] - A0[0]); return (<group key={i} rotation={[-f, 0, 0]}><group position={[HX - s, HR, 0]} rotation={[0, 0, ang]}><mesh geometry={g.panel} material={[m.door, m.door]} castShadow receiveShadow /><mesh geometry={g.ribs} material={m.rib} castShadow receiveShadow /></group>
      {!add && <><mesh position={[(P[0] + A0[0]) / 2, (P[1] + A0[1]) / 2, 0]} rotation={[0, 0, q - Math.PI / 2]} material={m.rod} castShadow><cylinderGeometry args={[0.010, 0.010, LK, 12]} /></mesh><mesh position={[A0[0], A0[1] + 0.012, 0]} material={m.rib}><boxGeometry args={[0.06, 0.035, 0.05]} /></mesh></>}</group>); })}
    {!add && <>{me("cowl", [m.paint, m.cut])}{me("lip", m.lip)}{me("core", m.core)}{me("bands", m.alu)}{me("split", m.alu)}{me("noz", m.hot)}{me("plug", m.hot)}{me("ogv", m.rib)}<group position={[-s, 0, 0]}>{me("sleeve", [m.paint, m.cut])}</group></>}
  </group>);
};

// ---------------- air ----------------
const lerpPath = (p: XR[], u: number): XR => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const d = clamp(u) * L[L.length - 1]; let i = 1; while (i < p.length - 1 && L[i] < d) i++; const k = (d - L[i - 1]) / (L[i] - L[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]; };
const smooth = (p: XR[], n = 60) => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal").getPoints(n).map((v) => [v.x, v.y] as XR);
/** thin threads of air through the fan duct. turn = 0 straight out of the back, 1 = out through the vanes. phi range in degrees */
export const Air: React.FC<{ t: number; turn: number; n?: number; phi?: [number, number]; speed?: number; op?: number; w?: number; only?: "duct" | "out" }> = ({ t, turn, n = 700, phi = [10, 350], speed = 1, op = 0.5, w = 0.0042 }) => {
  const o = useMemo(() => { const g = new THREE.CylinderGeometry(1, 0.15, 1, 6, 1), im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color("#EAF6FF").multiplyScalar(1.5), transparent: true, opacity: op, depthWrite: false, toneMapped: false }), n); im.frustumCulled = false; im.renderOrder = 8; const back = [0, 0.5, 1].map((v) => smooth([[7.9, 0.72 + 0.30 * v], [7.1, 0.66 + 0.28 * v], [6.2, 0.62 + 0.34 * v], [5.6, 0.66 + 0.36 * v], [4.9, 0.71 + 0.30 * v], [4.3, 0.76 + 0.24 * v], [3.7, 0.74 + 0.19 * v], [2.9, 0.68 + 0.22 * v], [1.6, 0.66 + 0.30 * v]])), out = [0, 0.5, 1].map((v) => smooth([[7.9, 0.72 + 0.30 * v], [7.1, 0.66 + 0.28 * v], [6.2, 0.62 + 0.34 * v], [5.6, 0.66 + 0.34 * v], [5.05 - 0.1 * (1 - v), 0.74 + 0.26 * v], [4.66 + 0.30 * v, 0.90 + 0.14 * v], [4.66 + 0.40 * v, 1.09], [4.72 + 0.42 * v, 1.17], [5.15 + 0.40 * v, 1.42], [5.9 + 0.35 * v, 1.72], [6.9 + 0.3 * v, 2.0]])); return { im, back, out }; }, [n, op]);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) { const v = Math.floor(r01(i * 3.1) * 3), isOut = r01(i * 5.7) < turn, path = (isOut ? o.out : o.back)[v], f = (phi[0] + (phi[1] - phi[0]) * r01(i * 1.9)) * D, u = (((t * speed * (0.42 + 0.10 * r01(i * 7.7)) + r01(i * 2.3)) % 1) + 1) % 1, du = 0.022 + 0.018 * r01(i * 4.4), a = lerpPath(path, u - du), b = lerpPath(path, u + du), j = (r01(i * 9.1) - 0.5) * 0.10, A = new THREE.Vector3(...at(a[0], a[1] + j * 0.6, f)), B = new THREE.Vector3(...at(b[0], b[1] + j * 0.6, f)), L = A.distanceTo(B), k = Math.min(1, u * 8, (1 - u) * 5); P.copy(A).add(B).multiplyScalar(0.5); Q.setFromUnitVectors(Y, B.sub(A).normalize()); Z.set(w * k * (0.6 + 0.8 * r01(i)), L, w * k); M.compose(P, Q, Z); o.im.setMatrixAt(i, M); }
  o.im.instanceMatrix.needsUpdate = true; void useFrame; return <primitive object={o.im} />;
};
