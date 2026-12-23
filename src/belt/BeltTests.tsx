// Moving tests for the owner (23 Dec): A the hand yanks the belt of an empty seat, B the dummy without the lock, C with it.
import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SceneCanvas } from "../common/three";
import { U } from "../common/world";
import { CrashFx, Wall } from "./crash";
import { World } from "./SeatbeltLock";
import { ANCHOR, BUCKLE, DRING, Fittings, Sedan, Tongue, V } from "./car";
import { Strap } from "./strap";
import { bodyAt, ClothBag, Dummy, Take, useRun } from "./dummy";
const S = 1 / U, sm = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
export const TESTS = { hand: 3.4, free: 2.6, locked: 3.0 };
const LOCKED = 0.62;
/** the dummy pulls its own belt across and it locks: ring -> fist -> floor end, lying over the chest, lap and right arm */
export const Yank: React.FC<{ q: number; eye: THREE.Vector3; wig?: string | null }> = ({ q, eye, wig }) => { const run = useRun("yank"), h = bodyAt(run, "hand_L", q), at = V(0, -0.088, 0.027).applyQuaternion(h.rot).add(h.pos), ch = bodyAt(run, "chest", q), i = clamp(q / run.dt, 0, run.pull!.length - 1.001), k = Math.floor(i), pl = run.pull![k] + (run.pull![k + 1] - run.pull![k]) * (i - k), g1 = V(0.2, 0.3, 0.12).applyQuaternion(ch.rot).add(ch.pos), g2 = V(0.4, 0.78, 0.56);
  return <Dummy take="yank" q={q} eye={eye} wig={wig} overlay={(pts) => <><Strap a={DRING} b={at} guide={g1} body={pts(["chest", "uarm_R"])} pay={pl * 0.3} pinchB /><Strap a={at} b={ANCHOR} guide={g2} body={pts(["chest", "belly", "pelvis", "thigh_R*", "uarm_R", "farm_R"])} pay={pl * 0.3} pinchA slack={0.01 * (1 - sm(pl, 0.2, 0.8))} /><Strap a={DRING} b={V(-0.103, 0.685, 0.72)} guide={V(0.3, 0.8, 0.69)} /><Tongue at={at.clone().lerp(ANCHOR, 0.4).add(V(0.06, 0.02, 0))} dir={ANCHOR.clone().sub(at).normalize()} /></>} />; };
export const BeltOn: React.FC<{ take: Take; q: number; eye: THREE.Vector3; wig?: string | null }> = ({ take, q, eye, wig }) => { const run = useRun(take), ch = bodyAt(run, "chest", q), pv = bodyAt(run, "pelvis", q); return (
  <Dummy take={take} q={q} eye={eye} wig={wig} overlay={(pts) => { const g = V(0.17, 0.3, 0.09).applyQuaternion(ch.rot).add(ch.pos), g2 = V(0.2, 0.085, 0).applyQuaternion(pv.rot).add(pv.pos);
    return (<><Strap a={DRING} b={BUCKLE} guide={g} body={pts(["chest", "belly"])} /><Strap a={BUCKLE} b={ANCHOR} guide={g2} body={pts(["pelvis", "belly", "thigh_L", "thigh_R"])} /><Strap a={DRING} b={V(-0.103, 0.685, 0.72)} guide={V(0.3, 0.8, 0.69)} /><Tongue at={BUCKLE} dir={V(-0.12, -0.96, 0)} /></>); }} />); };
/** the star the head leaves in the windscreen, drawn on the glass: `k` 0..1 how far it has spread */
export const GlassStar: React.FC<{ at: THREE.Vector3; k: number }> = ({ at, k }) => {
  const m = useMemo(() => { const N = 1024, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d")!; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.lineCap = "round"; const arms = 23, P: [number, number][][] = [];
    for (let i = 0; i < arms; i++) { let a = (i / arms) * Math.PI * 2 + (r() - 0.5) * 0.2; const L = N * (0.24 + 0.24 * r()), p: [number, number][] = [[N / 2, N / 2]]; for (let j = 1; j <= 14; j++) { a += (r() - 0.5) * 0.09; const d = (L * j) / 14; p.push([N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d]); } P.push(p); g.strokeStyle = "rgba(255,255,255,.95)"; for (let j = 1; j < p.length; j++) { g.lineWidth = 3.4 * (1 - j / 15) + 0.7; g.beginPath(); g.moveTo(...p[j - 1]); g.lineTo(...p[j]); g.stroke(); } }
    for (const j of [1, 2, 3, 5, 7, 10]) for (let i = 0; i < arms; i++) { if (r() < 0.12 + j * 0.055) continue; const a = P[i][j], b = P[(i + 1) % arms][Math.min(14, j + (r() < 0.3 ? 1 : 0))]; g.lineWidth = 1.7; g.strokeStyle = "rgba(245,250,255,.85)"; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2 + (r() - 0.5) * 14, (a[1] + b[1]) / 2 + (r() - 0.5) * 14, ...b); g.stroke(); if (j < 4 && r() < 0.6) { g.fillStyle = `rgba(255,255,255,${0.1 + 0.25 * r()})`; g.beginPath(); g.moveTo(...P[i][j - 1]); g.lineTo(...a); g.lineTo(...b); g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshPhysicalMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.25, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.25 }); }, []);
  // it lies on the glass and stops at its top edge (3 cm above the hit), as real glass cracks do
  const top = 0.028, W = 0.62, g = useMemo(() => { const h = W / 2, q = new THREE.BufferGeometry(), v = 0.5 + top / W; q.setAttribute("position", new THREE.Float32BufferAttribute([-h, -h, 0, h, -h, 0, h, top, 0, -h, top, 0], 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, v, 0, v], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); return q; }, []);
  if (k <= 0) return null; const rot = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(-0.893, 0.45, 0), V(-0.45, -0.893, 0))); m.opacity = Math.min(1, k * 1.5); return <mesh position={at} quaternion={rot} material={m} geometry={g} />;
};
const V0 = 15, crushAt = (q: number) => (q < 0 ? 0 : 0.62 * (1 - Math.exp(-q / 0.041)));
const HIDE = /passenger/;
export const BeltTests: React.FC = () => {
  const f = useCurrentFrame(), t = f / 30, B0 = TESTS.hand, C0 = B0 + TESTS.free, part = t < B0 ? 0 : t < C0 ? 1 : 2, u = part === 0 ? t : part === 1 ? t - B0 : t - C0;
  let eye: THREE.Vector3, tg: THREE.Vector3, fov: number, node: React.ReactNode;
  if (part === 0) { const z = sm(u, 0, 3.4), q = Math.max(0, u - LOCKED), j = q > 0 ? 0.005 * Math.exp(-q * 8) * Math.sin(q * 75) : 0; eye = V(1.0 - 0.06 * z, 1.27 + j, -0.2 + 0.03 * z); tg = V(0.05, 0.92 + j, 0.415); fov = 48 - 2 * z; node = <><Sedan hide={/passenger|windshield$|side-mirror|Wiper/} wheels={false} /><Fittings /><Yank q={u} eye={eye} /></>; }
  else { const take: Take = part === 1 ? "free" : "locked", q = part === 1 ? -0.012 + 0.132 * (u / TESTS.free) ** 0.92 : -0.012 + 0.2 * (u / TESTS.locked) ** 0.95, z = sm(u, 0, 2.4), sh = q > 0 ? 0.01 * Math.exp(-q * 16) : 0, j = sh * Math.sin(q * 420); if (part === 1) { eye = V(1.62 - 0.1 * z, 1.5 + j, -0.12); tg = V(0.35 + 0.1 * z, 1.12 + j, 0.36); fov = 38; } else { eye = V(0.36 + 0.02 * z, 1.12 + j, -0.62); tg = V(0.29 + 0.0 * z, 0.96 + j, 0.42); fov = 70; }
    node = <><Sedan hide={HIDE} wheels={false} crush={crushAt(q)} /><Fittings /><BeltOn take={take} q={q} eye={eye} />{part === 1 ? <GlassStar at={V(0.52, 1.371, 0.38)} k={sm(q, 0.076, 0.0785)} /> : <ClothBag q={q} />}<Wall x={2.45 - crushAt(q)} z={0} /><CrashFx q={q} x={2.45 - crushAt(q)} z={0} t={t} /></>; }
  void V0;
  return (<AbsoluteFill style={{ background: "#BFD3E2" }}><SceneCanvas pose={() => ({ pos: eye.clone().multiplyScalar(S), target: tg.clone().multiplyScalar(S), fov }) as never} shadows env={0} near={0.01} far={4e5} logDepth><World cabin={0.95} at={V(0.2, 0.8, 0.3)} size={3}>{node}</World></SceneCanvas></AbsoluteFill>);
};
