// Everything round the glass figure in the headrest clip: the waiting car at night, the car behind, the red light, the side window. METRES, car axes.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { U } from "../common/world";
import { ANCHOR, BUCKLE, Sedan, Tongue } from "../belt/car";
import { Strap } from "../belt/strap";
import { Street, StreetProps, Traffic } from "../abs/street";
import { Rain } from "../runway/ground";
import { glowTex, r01, seeded, tex } from "../planetyre/set";
import { GlassBody, bend, headAt, useSkin } from "./glass";
import { HeroSeat } from "./seat";

/** owner, 31 Dec: no dark scenes, a sunny day instead */ export const DAY = true;
export const YELLOW = "#FFB400"; // the car behind, the same one in every shot
export const S = 1 / U, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const HIP = V(-0.02, 0.50, 0.38), LEAN = 0.35, SIT = V(0.172, -0.83, 0); // the figure in seat-back space
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const TOP = 0.126; // cushion level with the top of the head (the seat leans, so the head sits a little higher than its place along the back)
export const LEVEL = TOP;

// ---------------- the hit, in slow motion ----------------
export type Hit = { /** how far car and seat have moved, metres */ d: number; a: number[]; hot: number[]; dent: number };
const START = [-0.10, -0.06];
/** q 0..1: from the first push to the end of it. The head keeps its place at first: the neck makes an S, then bends all the way back */
export const hit = (q: number, caught: boolean): Hit => { const d = 0.17 * Math.pow(clamp(q), 1.5);
  if (caught) { const c = sm(q, 0.12, 0.50); return { d, a: bend(START[0] + 0.17 * c, START[1] + 0.04 * c), hot: Array(8).fill(0), dent: 0.010 * sm(q, 0.42, 0.60) }; }
  const low = START[0] + 0.72 * sm(q, 0.10, 0.95), high = START[1] - 0.34 * Math.sin(Math.PI * clamp(q / 0.62)) * (q < 0.62 ? 1 : 0) + 0.28 * sm(q, 0.55, 1), h = sm(q, 0.30, 0.95); return { d, a: bend(low, high), hot: [0.75, 1, 1, 0.8, 0.5, 0.2, 0, 0].map((k) => k * h), dent: 0 }; };
export const REST = bend(0.07, -0.02), READY = bend(...(START as [number, number]));

// ---------------- the belt on the glass chest ----------------
// the belt comes out of the shoulder of the seat itself, as in many open cars: nothing hangs in front of the neck or the headrest
const seatP = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(V(0, 0, 1), LEAN).add(HIP), OUTLET = seatP(-0.012, 0.633, 0.118), INSIDE = seatP(-0.024, 0.575, 0.118);
const Belt: React.FC = React.memo(() => { const skin = useSkin(); const o = useMemo(() => { const m = new THREE.Matrix4().makeTranslation(HIP.x, HIP.y, HIP.z).multiply(new THREE.Matrix4().makeRotationZ(LEAN)).multiply(new THREE.Matrix4().makeTranslation(SIT.x, SIT.y, SIT.z)); return { body: skin.filter((p) => p.y < 1.43 && p.y > 0.96 && Math.abs(p.z) < 0.21).map((p) => p.clone().applyMatrix4(m)), a: INSIDE.clone(), b: BUCKLE.clone(), g: V(0.9, 1.0, 0.4) }; }, [skin]);
  return <group><Strap a={o.a} b={o.b} guide={o.g} body={o.body} /><group position={OUTLET} rotation={[0, 0, LEAN]}><mesh castShadow><boxGeometry args={[0.030, 0.016, 0.074]} /><meshPhysicalMaterial color="#1B1C1F" roughness={0.5} /></mesh></group><Tongue at={o.b} dir={V(-0.02, -1, 0)} /></group>; });
void ANCHOR;

const NOWIN = "roof-pillars-interior|windshield.*|steering-wheel|column-wheel|front-seat-backrest|front-seat--none";
export type CabinProps = { up: number | null; h?: Hit; a?: number[] | null; /** the driver's side turned to glass */ side?: number; press?: number; belt?: boolean; sitY?: number; hide?: string; low?: boolean };
/** the waiting car with the hero seat and the glass figure in it */
export const Cabin: React.FC<CabinProps> = ({ up, h, a = REST, side = 0, press = 0, belt = true, sitY = 0, hide }) => {
  const re = useMemo(() => new RegExp(`^(${NOWIN}${side ? "|door-(front|rear)-(window|trim)-glass-l" : ""}${hide ? "|" + hide : ""})$`, "i"), [side, hide]);
  const an = h ? h.a : a, H = an ? headAt(an, [-0.008, 1.625, 0]).add(SIT).add(V(0, sitY, 0)) : null;
  return (<group position={[h?.d ?? 0, 0, 0]}><Sedan paint="#12324A" shine={0.6} hide={re} xray={side} topY={DAY && !side && a ? 1.37 * S : 0} />
    <group position={HIP} rotation={[0, 0, LEAN]}><HeroSeat up={up} press={press} dent={H && up !== null && (!h || h.dent > 0) ? { c: H, r: 0.100 } : undefined} />
      {an && <group position={[SIT.x, SIT.y + sitY, 0]}><GlassBody a={an} hot={h?.hot} /></group>}</group>{an && belt && <Belt />}{DAY && <mesh castShadow position={[-0.35, 1.50, 0]}><boxGeometry args={[1.7, 0.02, 1.9]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>}{!DAY && !side && <mesh position={[0.62, 1.462, 0]}><boxGeometry args={[1.5, 0.03, 1.5]} /><meshStandardMaterial color={DAY ? "#8B8F95" : "#2A2C31"} roughness={0.95} /></mesh>}</group>);
};

// ---------------- light ----------------
const glare = (() => { let m: THREE.SpriteMaterial | null = null; return () => { if (m) return m; const t = tex(256, 256, (g) => { const q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, "rgba(255,250,235,1)"); q.addColorStop(0.06, "rgba(255,240,210,.95)"); q.addColorStop(0.2, "rgba(255,225,175,.32)"); q.addColorStop(0.5, "rgba(255,210,150,.08)"); q.addColorStop(1, "rgba(255,200,140,0)"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }); return (m = new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); }; })();
const Spot: React.FC<{ from: [number, number, number]; to: [number, number, number]; k: number; angle: number; color: string; dist?: number }> = ({ from, to, k, angle, color, dist = 14 }) => { const tg = useMemo(() => new THREE.Object3D(), []); tg.position.set(...to); return <><primitive object={tg} /><spotLight position={from} target={tg} intensity={k} angle={angle} penumbra={0.7} color={color} decay={2} distance={dist} /></>; };
/** the car behind; x = its middle. `big` = how wide its lights glare */
export const Behind: React.FC<{ x: number; z?: number; big?: number }> = ({ x, z = 0, big = 1.6 }) => (<group position={[x, 0, z]}><Traffic x={0} z={0} dir={1} solid={DAY} paint={DAY ? YELLOW : "#3A3D42"} day={DAY} />{!DAY && [-0.66, 0.66].map((s) => <sprite key={s} material={glare()} position={[2.52, 0.70, s]} scale={[big, big, 1]} />)}</group>);
/** what lights the seat and the figure: beams from behind through the rear window, a red lamp from in front, a cool fill */
export const Inside: React.FC<{ rim?: number; red?: number; fill?: number; soft?: number }> = ({ rim = 1.5, fill = 1, soft = 0 }) => (<><Spot from={[1.9, 2.3, 2.3]} to={[-0.2, 1.05, 0.38]} k={3.2} angle={0.30} color="#FFEBCB" dist={8} /><Spot from={[-3.4, 1.35, -0.4]} to={[-0.1, 1.15, 0.38]} k={1 + rim * 0.8} angle={0.16} color="#EAF3FF" />
  <pointLight position={[0.9, 1.25, 0.15]} intensity={0.16 * fill} color="#E8F0FA" distance={4} decay={2} /><pointLight position={[0.2, 1.4, 1.6]} intensity={(0.16 + 0.3 * soft) * fill} color="#F3F6FA" distance={4} decay={2} /></>);
/** the street at night in the rain. `shade` puts dark window glass between the seat and the far side of the street */
export const Night: React.FC<Partial<StreetProps> & { t: number; children?: React.ReactNode; shade?: number; rain?: number; /** no drops nearer than this (metres): keeps the rain out of the cabin */ dry?: number }> = ({ t, children, shade = 0, rain = 1400, dry = 0.9, env, exposure, ...p }) => (<><Street S={S} t={t} look={[0, 1, 0]} shadowR={3} traffic={false} {...p} day={DAY} env={DAY ? 0.95 : env ?? 0.34} exposure={DAY ? 0.95 : exposure ?? 0.30} sun={DAY ? 5.0 : 0}><Traffic day={DAY} x={16 - 6 * ((t * 0.7) % 9)} z={3.5} dir={-1} paint="#7C2A2A" />{children}{shade > 0 && <mesh position={[0, 1.2, -0.84]} renderOrder={2}><planeGeometry args={[9, 1.6]} /><meshBasicMaterial color="#14202C" transparent opacity={DAY ? shade * 0.45 : shade} depthWrite={false} /></mesh>}</Street>{!DAY && rain > 0 && <Rain S={S} t={t} vel={[0.4, -9.5, 0.3]} n={rain} near={dry} box={[14, 6, 9]} />}</>);

// ---------------- the red light ----------------
/** a signal on a mast over the lane, seen from the waiting cars; its face looks towards -x */
export const Signal: React.FC<{ x: number; z?: number; red?: number }> = ({ x, z = -0.1, red = 1 }) => {
  const o = useMemo(() => { const lens = tex(256, 256, (g) => { const q = g.createRadialGradient(128, 128, 10, 128, 128, 128); q.addColorStop(0, "#FFD9C8"); q.addColorStop(0.35, "#FF5A3A"); q.addColorStop(1, "#E01A10"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); g.fillStyle = "rgba(90,0,0,0.35)"; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.beginPath(); g.arc(i * 16 + 8, j * 16 + 8, 2.2, 0, 7); g.fill(); } });
    return { box: new THREE.MeshStandardMaterial({ color: "#14171B", roughness: 0.55, metalness: 0.2 }), pole: new THREE.MeshStandardMaterial({ color: "#4A5056", roughness: 0.45, metalness: 0.5 }), hood: new THREE.CylinderGeometry(0.128, 0.128, 0.20, 32, 1, true, Math.PI * 0.62, Math.PI * 1.76), hm: new THREE.MeshStandardMaterial({ color: "#0D0F12", roughness: 0.7, side: THREE.DoubleSide }), on: new THREE.MeshBasicMaterial({ map: lens, toneMapped: false, color: "#FFFFFF" }), off: ["#3A2A08", "#0A2A18"].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1 })), h: new THREE.SpriteMaterial({ map: glowTex(), color: "#FF2A1A", transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), white: new THREE.MeshStandardMaterial({ color: "#D8DBDD", roughness: 0.6 }) }; }, []);
  const Head = ({ at }: { at: [number, number, number] }) => (<group position={at}><mesh material={o.white} position={[0.03, 0, 0]}><boxGeometry args={[0.02, 1.24, 0.60]} /></mesh><mesh material={o.box} position={[0.015, 0, 0]}><boxGeometry args={[0.02, 1.18, 0.54]} /></mesh><mesh material={o.box} castShadow><boxGeometry args={[0.20, 0.98, 0.32]} /></mesh>
    {[0.31, 0, -0.31].map((y, i) => <group key={y} position={[-0.11, y, 0]}><mesh material={i === 0 ? o.on : o.off[i - 1]} rotation={[0, -Math.PI / 2, 0]}><circleGeometry args={[0.112, 40]} /></mesh><mesh geometry={o.hood} material={o.hm} position={[-0.09, 0, 0]} rotation={[0, 0, Math.PI / 2]} /></group>)}<sprite material={o.h} position={[-0.30, 0.31, 0]} scale={[(DAY ? 0.62 : 2.6) * red, (DAY ? 0.62 : 2.6) * red, 1]} /></group>);
  return (<group position={[x, 0, 0]}><mesh material={o.pole} position={[0.2, 2.9, -5.9]} castShadow><cylinderGeometry args={[0.07, 0.10, 5.8, 20]} /></mesh><mesh material={o.pole} position={[0.2, 5.55, (-5.9 + z) / 2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.065, 5.9 + z + 0.5, 18]} /></mesh><Head at={[0, 5.05, z]} /><Head at={[0, 2.75, -5.9]} /><pointLight position={[-0.7, 4.8, z]} intensity={(DAY ? 0.08 : 0.9) * red} color="#FF2A18" distance={16} decay={1.6} /></group>);
};

// ---------------- bits of plastic and lamp glass thrown out by the crash, and a puff of dust ----------------
export const Bits: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const o = useMemo(() => { const R = seeded(12), n = 46, m = ["#15171A", "#E8EDF0", "#D01A12"].map((c, i) => new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: c, roughness: i ? 0.15 : 0.6, side: THREE.DoubleSide }), n)); m.forEach((x) => { x.frustumCulled = false; x.castShadow = true; });
    return { m, n, p: m.flatMap((_, k) => Array.from({ length: n }, () => ({ k, p: V(R() * 0.1, 0.45 + 0.35 * R(), (R() < 0.65 ? -1 : 1) * (0.35 + 0.5 * R())), v: V(-0.6 + 2.4 * R(), 0.6 + 2.6 * R(), 0), s: 0.010 + 0.030 * R() ** 2, a: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), w: 6 + 18 * R(), side: 0.4 + 2.4 * R() }))), dust: new THREE.SpriteMaterial({ map: glowTex(), color: "#C9C2B6", transparent: true, depthWrite: false }) }; }, []);
  if (t < 0) return null; const M = new THREE.Matrix4(), c = [0, 0, 0], q = Math.min(t, 1.4);
  o.p.forEach((b) => { const fl = (b.v.y + Math.sqrt(b.v.y ** 2 + 19.6 * (b.p.y - 0.01))) / 9.8, e = Math.min(q, fl), after = Math.max(0, q - fl), sl = 0.35 * (1 - Math.exp(-after * 5)); M.compose(V(-2.55 + b.p.x + b.v.x * (e + sl), Math.max(0.01, b.p.y + b.v.y * e - 4.9 * e * e), b.p.z + Math.sign(b.p.z) * b.side * (e + sl)), new THREE.Quaternion().setFromAxisAngle(b.a, b.w * (e + sl * 0.5)), V(b.s, b.s * 0.35, b.s * 0.8)); o.m[b.k].setMatrixAt(c[b.k]++, M); }); o.m.forEach((x) => (x.instanceMatrix.needsUpdate = true));
  o.dust.opacity = 0.34 * Math.exp(-t * 3.2); const g = 0.7 + 1.5 * (1 - Math.exp(-t * 4)); return <>{o.m.map((x, i) => <primitive key={i} object={x} />)}<sprite material={o.dust} position={[at, 0.45, -0.75]} scale={[g * 1.3, g, 1]} /></>;
};

// ---------------- the side window ----------------
const PANE = "door-front-window-glass-l";
/** the driver's side window with rain on it; `r` = how far (metres) the crazing has run from the two points where the steel hit */
export const SideWindow: React.FC<{ at: THREE.Vector3[]; r: number; t: number }> = ({ at, r, t }) => {
  const { scene } = useLoader(GLTFLoader, staticFile("models/sedan-car.glb"));
  const o = useMemo(() => { let g: THREE.BufferGeometry | null = null; scene.updateMatrixWorld(true); scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh && ((m.name || "").startsWith(PANE) || m.parent?.name.startsWith(PANE))) g = m.geometry.clone().applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(m.matrixWorld)); }); const G = g!;
    const u = { uR: { value: 0 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() } }, m = new THREE.MeshPhysicalMaterial({ color: "#EAF3F8", roughness: 0.18, transparent: true, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6, clearcoat: 1, emissive: "#CFE4F2", emissiveIntensity: 0.10 });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = "varying vec3 vG;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vG = position;");
      sh.fragmentShader = `varying vec3 vG; uniform float uR; uniform vec3 uA, uB; float gEdge, gCell; vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0; vec2 mr = vec2(0.0), mg = vec2(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h2(i + g), r = g + o - f; float d = dot(r, r); if (d < a) { a = d; mr = r; mg = g; } } float b = 9.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(float(x), float(y)), o = h2(i + g), r = g + o - f; vec2 e = r - mr; if (dot(e, e) > 1e-5) b = min(b, dot(0.5 * (mr + r), normalize(e))); } return vec3(b, h2(i + mg)); }\n` + sh.fragmentShader
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
 { vec2 p = vG.xy, a = p - uA.xy, b = p - uB.xy; float da = length(a), db = length(b), d = min(da, db); vec2 c = da < db ? a : b; float an = atan(c.y, c.x); vec2 pw = p + 0.004 * vec2(sin(p.y * 61.0), sin(p.x * 47.0)), q = pw / 0.0100; float nr = 1.0 - smoothstep(0.022, 0.034, d + 0.010 * sin(an * 5.0 + 1.0)); if (nr > 0.5) q = pw / 0.0045; vec3 v = vor(q); float on = 1.0 - smoothstep(uR - 0.03, uR, d); float w = fwidth(q.x) + fwidth(q.y); gEdge = (1.0 - smoothstep(0.03, 0.03 + 0.05 + w * 0.6, v.x)) * on; gCell = on * (0.25 + 0.75 * v.y); normal = normalize(normal + on * vec3(v.y - 0.5, v.z - 0.5, 0.0) * 0.9); float hole = (1.0 - smoothstep(0.0065, 0.008, d)) * step(0.005, uR); diffuseColor.a = mix(0.05, clamp(0.07 + 0.20 * gCell + 0.55 * gEdge + 0.25 * (1.0 - smoothstep(0.008, 0.05, d)), 0.0, 0.95), on) * (1.0 - hole); diffuseColor.rgb = mix(vec3(0.55, 0.66, 0.74) * (0.55 + 0.7 * v.z), vec3(1.0), gEdge); }`); }; m.customProgramCacheKey = () => "craze";
    const P = G.attributes.position, ix = G.index!, tri: number[] = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let sum = 0; for (let i = 0; i < ix.count; i += 3) { A.fromBufferAttribute(P, ix.getX(i)); B.fromBufferAttribute(P, ix.getX(i + 1)); C.fromBufferAttribute(P, ix.getX(i + 2)); sum += B.clone().sub(A).cross(C.clone().sub(A)).length(); tri.push(sum); }
    const R = seeded(31), n = DAY ? 0 : 420, dg = new THREE.SphereGeometry(1, 12, 8); const im = new THREE.InstancedMesh(dg, new THREE.MeshPhysicalMaterial({ color: "#C9D8E4", roughness: 0.02, transparent: true, opacity: 0.30, clearcoat: 1, envMapIntensity: 2, depthWrite: false }), n); im.frustumCulled = false; im.renderOrder = 12;
    const drops = Array.from({ length: n }, () => { const s = R() * sum, i = tri.findIndex((q) => q >= s) * 3; let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; } A.fromBufferAttribute(P, ix.getX(i)); B.fromBufferAttribute(P, ix.getX(i + 1)); C.fromBufferAttribute(P, ix.getX(i + 2)); return { p: A.clone().addScaledVector(B.clone().sub(A), a).addScaledVector(C.clone().sub(A), b).add(V(0, 0, 0.003)), k: 0.0008 + 0.0024 * R() ** 3 }; });
    return { G, m, u, im, drops }; }, [scene]);
  o.u.uR.value = r; o.u.uA.value.copy(at[0]); o.u.uB.value.copy(at[1]); const M = new THREE.Matrix4(); o.drops.forEach((d, i) => { const run = i % 9 === 0 ? 0.03 * ((t * (0.3 + r01(i)) + r01(i * 3)) % 1) : 0; M.compose(d.p.clone().add(V(0, -run, run * 0.36)), new THREE.Quaternion(), V(d.k, d.k * (i % 9 === 0 ? 2.2 : 1.1), d.k * 0.5)); o.im.setMatrixAt(i, M); }); o.im.instanceMatrix.needsUpdate = true;
  return <group><mesh geometry={o.G} material={o.m} renderOrder={11} /><primitive object={o.im} /></group>;
};
