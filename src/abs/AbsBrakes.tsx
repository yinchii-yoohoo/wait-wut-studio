// "This driver is stamping on the brake, yet his car keeps letting go." (ABS clip, 30 Dec 2026), tyre pattern + event chain.
// One wet street at dusk; a sofa has just fallen off a lorry. Shots: hook (car dives, sofa tumbles) | the wheel stutters | frozen
// wheels | the crash that would have been | a trolley with locked wheels | the speed sensor | one wheel slows | the ring crawls |
// the valve | pads ease | the wheel rolls | the whole unit, ABS | sewing machine | pads | sewing | the pump | the pedal | the foot
// lifts | through the windscreen | foot down | round the sofa | the sofa slides off the lorry (= just before frame 1).
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps } from "../common/Explainer";
import { Pose, SceneCanvas } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { U } from "../common/world";
import { SEDAN } from "../common/sedan3d";
import { Corner, Unit } from "./brake";
import { BrakeLine, Cushion, EngineBay, Footwell, HeroCar, Lorry, Market, Sewing, Sofa, Spray, Trolley, UnitCover } from "./props";
import { Prop, Street, StreetSky, Traffic, WetGround } from "./street";
import { Lamp } from "../planetyre/airfield";
import SIM from "../../public/physics/abs-sofa.json";

const S = 1 / U, FL = 0.004 * S, E = Easing.inOut(Easing.cubic), OUT = Easing.out(Easing.cubic);
const P = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
type Shot = "hook" | "stutter" | "frozen" | "crash" | "trolley" | "sensor" | "side" | "crawl" | "valve" | "ease" | "roll" | "unit" | "sew" | "bite" | "sew2" | "line" | "pump" | "pedal" | "lift" | "pov" | "press" | "swerve" | "steer" | "slip";
const ORDER: Shot[] = ["hook", "stutter", "frozen", "crash", "trolley", "sensor", "side", "crawl", "valve", "ease", "roll", "unit", "sew", "bite", "sew2", "line", "pump", "pedal", "lift", "pov", "press", "swerve", "steer", "slip"];
const TRN: Record<Shot, Seg<Shot>["tr"]> = { hook: "none", stutter: "cut", frozen: "cut", crash: "cut", trolley: "whipL", sensor: "whipL", side: "cut", crawl: "cut", valve: "push", ease: "cut", roll: "cut", unit: "cut", sew: "cut", bite: "cut", sew2: "cut", line: "whipR", pump: "cut", pedal: "cut", lift: "cut", pov: "cut", press: "cut", swerve: "cut", steer: "cut", slip: "cut" };
type B = Record<Shot, number> & { slip0: number; end: number; hit: number; click: number; go: number };
const word = (tl: Timeline, id: string, w: string, fb = 0, nth = 0) => { const h = tl.lines.find((x) => x.id === id)?.words?.filter((x) => x.text.toLowerCase().replace(/[^a-z']/g, "").startsWith(w))[nth]; return h ? h.start : beatOf(tl, id) + fb; };
const beats = (tl: Timeline): B => {
  const d = beatOf(tl, "disaster"), f2 = beatOf(tl, "fix2"), rd = beatOf(tl, "read"), p2 = beatOf(tl, "problem2"), p3 = beatOf(tl, "problem3"), pay = beatOf(tl, "payoff"), hit = word(tl, "disaster", "sofa", 2.2) + 0.12;
  return { hook: 0, stutter: 1.65, frozen: d - 0.08, crash: hit - 0.62, trolley: beatOf(tl, "constraint") - 0.05, sensor: beatOf(tl, "fix1") - 0.05, side: beatOf(tl, "problem1") - 0.05, crawl: word(tl, "problem1", "slowing", 1.1) - 0.1, valve: f2 - 0.05, ease: word(tl, "fix2", "the", 1.4) - 0.05, roll: word(tl, "fix2", "and", 2.6) - 0.05, unit: rd - 0.05, sew: word(tl, "read", "bite", 3.3) - 0.05, bite: word(tl, "read", "let", 4.2) - 0.05, sew2: word(tl, "read", "as", 5.1, 1) - 0.05, line: p2 - 0.05, pump: word(tl, "problem2", "each", 3.0) - 0.05, pedal: word(tl, "problem2", "and", 5.6) - 0.05, lift: p3 - 0.05, pov: word(tl, "problem3", "this", 1.8) - 0.1, press: word(tl, "problem3", "not", 2.8) - 0.05, swerve: pay - 0.05, steer: word(tl, "payoff", "wheels", 2.8) - 0.55, slip: word(tl, "payoff", "which", 4.2) - 0.18,
    slip0: word(tl, "payoff", "wheels", 2.8) - 0.55, end: tl.seconds, hit, click: word(tl, "fix2", "click", 0.1), go: word(tl, "fix2", "let", 1.6) };
};
type Env = { node: (t: number) => React.ReactNode; pose: (t: number) => Pose };
const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, near = 0.02) => <AbsoluteFill style={{ filter: "contrast(1.10) saturate(1.15)" }}><SceneCanvas pose={pose} shadows env={0} near={near} far={4e5} logDepth>{kids}</SceneCanvas></AbsoluteFill>;
const key = (t: number, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, ease = E): K => ({ t, pos, tgt, fov, ease });
const FPS = SIM.fps, at = (list: number[][], q: number): number[] => { const f = clamp(q * FPS, 0, list.length - 1), i = Math.min(list.length - 2, Math.floor(f)), k = f - i, a = list[i], b = list[i + 1], A = new THREE.Quaternion(a[3], a[4], a[5], a[6]), Bq = new THREE.Quaternion(b[3], b[4], b[5], b[6]); A.slerp(Bq, k); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, A.x, A.y, A.z, A.w]; };
const XS = 16, moved = (p: number[], x: number, z = 0) => [p[0] + x, p[1], p[2] + z, p[3], p[4], p[5], p[6]], REST = moved(SIM.rest, XS), FALL = SIM.fall as number[][], X0 = XS - FALL[FALL.length - 1][0];
/** wheel angle under ABS: it slows towards locking, is let go, spins up again (slowed down for the eye: `hz` cycles a second) */
const stutter = (t: number, v: number, hz: number) => { const w = v / 0.35, c = t * hz, n = Math.floor(c), f = c - n, I = (u: number) => (u < 0.60 ? u - 0.79 * u * u : u < 0.85 ? 0.3156 + 0.052 * (u - 0.6) + 1.896 * (u - 0.6) ** 2 : 0.4471 + (u - 0.85)), full = I(1); return -(w / hz) * (n * full + I(f)); };
const grip = (t: number, hz: number) => { const f = ((t * hz) % 1 + 1) % 1; return f < 0.55 ? 1 : 1 - sm(f, 0.55, 0.62) + sm(f, 0.90, 1.0); };

const shots = (tl: Timeline, b: B): Record<Shot, Env> => {
  // ---- hook: 0 s = the sofa mid-tumble, the car already diving on its nose
  const carX = (t: number) => -2.5 + 13.2 * (1 - (1 - t / 4.6) ** 2), spin4 = (t: number, v = 9, hz = 3.2): [number, number, number, number] => [stutter(t, v, hz), stutter(t + 0.13, v, hz), stutter(t + 0.21, v, hz * 0.9), stutter(t + 0.3, v, hz * 0.9)];
  const hookPose = path([key(0, P(23.6, 0.95, -3.5), P(8, 1.30, -0.62), 37, lin), key(b.stutter, P(22.6, 0.75, -1.45), P(9, 1.05, -0.05), 36, Easing.inOut(Easing.sin))], FL);
  const cam = (t: number, p: [number, number, number], q: [number, number, number], fov: number): Pose => ({ pos: P(carX(t) + p[0], p[1], p[2]), target: P(carX(t) + q[0], q[1], q[2]), fov } as Pose);
  const W0: [number, number, number] = [SEDAN.front, 0.35, -SEDAN.halfTrack];
  const stutPose = (t: number) => { const u = sm(t, b.stutter, b.frozen); return cam(t, [W0[0] + 0.62 - 0.16 * u, 0.44 + 0.004 * Math.sin(t * 31), -2.05 + 0.20 * u], [W0[0] + 0.02, 0.36, W0[2]], 36); };
  const carHook = (t: number, extra = {}) => <HeroCar x={carX(t)} dive={0.026 + 0.003 * Math.sin(t * 26)} spin={spin4(t)} squeeze={grip(t, 3.2)} t={t} {...extra} />;
  const spray = (t: number, x: number, v: number, z = 0) => <group position={[x, 0, z]}><Spray t={t} v={v} at={[[SEDAN.front, 0, -SEDAN.halfTrack], [SEDAN.front, 0, SEDAN.halfTrack], [SEDAN.rear, 0, -SEDAN.halfTrack], [SEDAN.rear, 0, SEDAN.halfTrack]]} /></group>;
  // ---- frozen + crash (imagined): wheels turned and still, the car goes straight on
  const CR = SIM.crash as { sofa: number[][]; c0: number[][]; c1: number[][]; c2: number[][]; car: number[]; gap: number };
  const qT = (t: number) => { const h = 0.47, q = t - b.hit; return q < 0 ? h + q : h + (q < 0.9 ? 0.55 * q : 0.495 + (q - 0.9) * 0.8); }; // slows down a little at the hit
  const crashNose = (q: number) => q <= 0 ? CR.car[0] + 9.5 * q : CR.car[Math.min(CR.car.length - 1, Math.round(q * FPS))], cx = (t: number) => { const q = qT(t), f = clamp(q * FPS, 0, CR.car.length - 1), i = Math.floor(f), n = q <= 0 ? crashNose(q) : CR.car[i] + ((CR.car[i + 1] ?? CR.car[i]) - CR.car[i]) * (f - i); return XS + n - 2.42; };
  const FZ: [number, number, number, number] = [0.4, 0.9, 0.2, 1.4], ST = 0.50;
  const frozX = (t: number) => cx(b.crash) - 8.6 * (b.crash - t);
  const frozPose = (t: number): Pose => { const u = sm(t, b.frozen, b.crash), x = frozX(t); return { pos: P(x + 4.1 - 0.5 * u, 0.40, -2.5), target: P(x + W0[0] - 0.05, 0.46, -0.72), fov: 37 } as Pose; };
  const crashPose = path([key(b.crash, P(18.9, 1.70, -6.6), P(15.3, 0.80, 0.0), 44, lin), key(b.trolley, P(20.2, 1.55, -5.8), P(16.7, 0.85, -0.2), 46, OUT)], FL);
  // ---- trolley
  const tq = (t: number) => t - b.trolley, tx = (t: number) => { const q = tq(t); return -2.6 + 2.35 * q - 0.29 * q * q; };
  const trPose = (t: number): Pose => { const u = sm(t, b.trolley, b.sensor); return { pos: P(tx(t) * 0.75 + 2.35 - 0.5 * u, 0.42 + 0.05 * u, 2.45 - 0.35 * u), target: P(tx(t) * 0.95 + 0.05, 0.50 - 0.10 * u, 0), fov: 38 } as Pose; };
  // ---- behind the wheel: car space camera; the car rides at x = 0 and the street slides
  const drive = (t: number, v: number) => v * t, cs = (p: [number, number, number]) => P(...p); // car at x = 0
  const inboard = path([key(b.sensor, cs([1.30, 0.62, -0.235]), cs([1.60, 0.415, -0.735]), 40, lin), key(b.side, cs([1.395, 0.540, -0.420]), cs([1.598, 0.402, -0.700]), 34, Easing.inOut(Easing.sin))], FL * 0.06);
  const crawlPose = path([key(b.crawl, cs([1.415, 0.520, -0.455]), cs([1.600, 0.398, -0.700]), 32, lin), key(b.valve, cs([1.450, 0.500, -0.500]), cs([1.604, 0.400, -0.702]), 30, lin)], FL * 0.04);
  const slowSpin = (t: number) => { const q = t - b.side; return -(16 * Math.min(q, 0.55) + (q > 0.55 ? 2.6 * (1 - Math.exp(-(q - 0.55) * 4.5)) : 0)); };
  const sidePose = path([key(b.side, cs([3.70, 0.46, -3.05]), cs([1.05, 0.52, -0.85]), 38, lin), key(b.crawl, cs([3.45, 0.44, -2.85]), cs([1.18, 0.48, -0.85]), 35, lin)], FL);
  const Arch = <group position={[SEDAN.front, 0, -0.60]}><mesh position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.44, 0.44, 0.62, 48, 1, true, -Math.PI / 2 - 0.15, Math.PI + 0.3]} /><meshStandardMaterial color="#15161A" roughness={0.9} side={THREE.DoubleSide} /></mesh></group>;
  // ---- the unit in the engine bay (unit space, metres)
  const UN = (x: number, y: number, z: number) => P(x, y, z);
  const op = (t: number) => sm(t, b.click, b.click + 0.10), fill = (t: number) => sm(t, b.click + 0.05, b.click + 0.9);
  const valvePose = path([key(b.valve, UN(-0.024, 0.050, 0.155), UN(-0.028, 0.034, 0), 36, lin), key(b.ease, UN(-0.036, 0.034, 0.096), UN(-0.0385, 0.0275, 0), 33, OUT)], FL * 0.004);
  const unitPose = path([key(b.unit, UN(-0.030, 0.040, 0.125), UN(-0.030, 0.030, 0), 34, lin), key(b.unit + 1.25, UN(0.090, 0.160, 0.420), UN(0.004, 0.022, 0.0), 46, E), key(b.sew, UN(0.070, 0.145, 0.360), UN(0.002, 0.028, 0.0), 45, lin)], FL * 0.008);
  const gapU = (t: number) => 0.045 * (1 - sm(t, b.unit + 0.82, b.unit + 1.03)), dropU = (t: number) => 0.34 * (1 - OUT(clamp((t - b.unit - 0.42) / 0.46))); // the cover comes down in front of the unit, then closes: it never crosses the camera
  // ---- the brake line in one picture: he presses, the fluid runs down to the brake; the brake lets go, the box shoves it back up, the pedal kicks
  const linePose = path([key(b.line, P(0.10, 0.10, -2.02), P(0.060, 0.045, 0), 36, lin), key(b.pump, P(0.10, 0.09, -1.80), P(0.080, 0.078, 0), 36, Easing.inOut(Easing.sin))], FL * 0.05), pumpPose = path([key(b.pump, P(0.17, 0.09, -1.76), P(0.105, 0.080, 0), 36, lin), key(b.pedal, P(0.16, 0.17, -1.46), P(0.115, 0.150, 0), 36, Easing.inOut(Easing.sin))], FL * 0.05);
  const w2 = (w: string, fb: number, n = 0) => word(tl, "problem2", w, fb, n), LT = { push: w2("pushes", 0.5) - 0.05, a0: w2("fluid", 0.9), a1: w2("to", 2.1), b1: w2("brakes", 2.8), let: w2("let", 4.6), box: w2("a", 5.2, 1) };
  const PH = 1.9, TR = 0.60, pq = (t: number) => (t - w2("pump", 5.2) - 0.02) * PH, pf = (t: number) => (pq(t) < 0 ? 0 : pq(t) % 1), kickAt = (t: number) => { if (pq(t) < 0) return 0; const f = pf(t); return sm(f, TR - 0.02, TR + 0.08) * (1 - sm(f, TR + 0.14, 0.99)); };
  const Line = (children: React.ReactNode) => (<><StreetSky S={S} env={0.55} exposure={0.6} sun={0} /><group scale={S}>{children}<directionalLight position={[0.5, 1.1, -1.0]} intensity={1.05} color="#E6EDFF" castShadow shadow-mapSize={[1536, 1536]} shadow-camera-left={-0.8} shadow-camera-right={0.8} shadow-camera-top={0.8} shadow-camera-bottom={-0.8} shadow-camera-near={0.05} shadow-camera-far={4} shadow-bias={-0.0006} /><pointLight position={[-0.30, 0.45, -0.5]} intensity={0.12} color="#FFCF9A" distance={2} decay={2} /><hemisphereLight args={["#C9D3EA", "#3A3230", 0.6]} /></group></>);
  const Bay = (children: React.ReactNode) => (<><StreetSky S={S} env={0.55} exposure={0.7} sun={0.0} /><group scale={S}><EngineBay />{children}<directionalLight position={[0.3, 0.8, 0.9]} intensity={0.62} color="#F2F5FF" /><pointLight position={[-0.22, 0.16, 0.25]} intensity={0.045} color="#FFC98A" distance={1.2} decay={2} /></group></>);
  // ---- pads (corner space of the left wheel, car at 0): looking down on the disc's edge
  const CC = new THREE.Vector3(1.440, 0.398, -0.793), padPose = (a: number, z: number) => path([key(a, cs([CC.x + 0.090, CC.y + 0.330, CC.z - 0.012]), cs([CC.x - 0.004, CC.y, CC.z - 0.004]), 34, lin), key(z, cs([CC.x + 0.085, CC.y + 0.305, CC.z - 0.006]), cs([CC.x - 0.004, CC.y, CC.z - 0.004]), 32, lin)], FL * 0.03);
  const padM = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(SEDAN.front, SEDAN.wheelR, -SEDAN.halfTrack)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  const padNode = (t: number, sq: number, sp: number, a: number) => (<Street S={S} t={t} shift={6 * (t - a)} look={[1.5, 0.4, -0.8]} shadowR={2.2} people={false} traffic={false}><group position={[SEDAN.front, SEDAN.wheelR, -SEDAN.halfTrack]} rotation={[0, Math.PI, 0]}><Corner slice={padM} spin={sp} squeeze={sq * 4.2 - 3.2} rim={false} tyre={false} hide={["hose", "banjo", "bracket"]} /></group><pointLight position={[1.62, 0.85, -0.95]} intensity={0.035} color="#FFE2BC" distance={4} decay={2} /></Street>);
  const easePose = padPose(b.ease, b.roll), bitePose = padPose(b.bite, b.sew2);
  const rollPose = path([key(b.roll, cs([2.55, 0.33, -2.0]), cs([1.57, 0.36, -0.81]), 34, lin), key(b.unit, cs([2.30, 0.30, -2.15]), cs([1.57, 0.36, -0.81]), 34, lin)], FL * 0.4);
  // ---- sewing
  const HZ = 7.5, ph = (t: number) => t * HZ * Math.PI * 2; // four frames a stitch, so the needle never strobes
 
  const sewPose = path([key(b.sew, P(0.066, 0.052, 0.088), P(-0.002, 0.014, 0), 36, lin), key(b.bite, P(0.060, 0.047, 0.080), P(-0.002, 0.013, 0), 35, lin)], FL * 0.004), sew2Pose = path([key(b.sew2, P(-0.092, 0.075, 0.140), P(0.0, 0.040, -0.01), 38, lin), key(b.line, P(-0.080, 0.066, 0.120), P(0.0, 0.034, -0.01), 37, lin)], FL * 0.004);
  const Tailor = ({ t }: { t: number }) => (<><StreetSky S={S} env={0.55} exposure={0.5} sun={0} /><group scale={S}><mesh position={[0, 0.2, -1.4]}><planeGeometry args={[6, 4]} /><meshBasicMaterial color="#2A1E18" toneMapped={false} /></mesh>{[[-0.42, 0.34, "#FFB866", 0.24], [-0.16, 0.45, "#FF8A4A", 0.17], [0.22, 0.40, "#FFD49A", 0.26], [0.48, 0.26, "#7FB0E8", 0.20], [0.05, 0.62, "#FFC27A", 0.20], [-0.62, 0.56, "#D84E3A", 0.17], [0.66, 0.55, "#FFCB88", 0.24]].map(([x, y, c, z], i) => <Lamp key={i} at={[x as number, y as number, -1.1]} color={c as string} size={z as number} op={0.6} />)}
    <mesh position={[0, -0.066, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[3, 2]} /><meshStandardMaterial color="#5B3A24" roughness={0.45} /></mesh><Sewing phase={ph(t)} feed={0.003 * HZ * t} t={t} /><directionalLight position={[0.35, 0.6, 0.5]} intensity={1.5} color="#FFE3BD" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-0.2} shadow-camera-right={0.2} shadow-camera-top={0.2} shadow-camera-bottom={-0.2} shadow-camera-near={0.05} shadow-camera-far={3} shadow-bias={-0.0004} /><hemisphereLight args={["#FFE9CF", "#4A3426", 0.55]} /></group></>);
  // ---- footwell
  const Foot = (p: { t: number; press: number; lift: number; shake: number }) => (<><StreetSky S={S} env={0.45} exposure={0.5} sun={0} /><group scale={S}><Footwell {...p} /><directionalLight position={[-0.6, 1.0, 0.35]} intensity={0.85} color="#DCE6FF" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-0.6} shadow-camera-right={0.6} shadow-camera-top={0.6} shadow-camera-bottom={-0.6} shadow-camera-near={0.05} shadow-camera-far={3} shadow-bias={-0.0006} /><pointLight position={[-0.25, 0.42, 0.22]} intensity={0.07} color="#FFCF9A" distance={1.6} decay={2} /><hemisphereLight args={["#C9D3EA", "#3A3230", 0.5]} /></group></>);
  const pedPose = path([key(b.pedal, P(-0.27, 0.27, -0.56), P(-0.008, 0.150, -0.01), 38, lin), key(b.lift, P(-0.24, 0.25, -0.50), P(-0.006, 0.152, -0.01), 37, lin)], FL * 0.03), liftPose = path([key(b.lift, P(-0.30, 0.125, -0.47), P(-0.045, 0.170, 0.02), 37, lin), key(b.pov, P(-0.26, 0.130, -0.44), P(-0.045, 0.180, 0.02), 36, lin)], FL * 0.03), prsPose = path([key(b.press, P(-0.36, 0.20, -0.46), P(-0.010, 0.155, -0.01), 37, lin), key(b.swerve, P(-0.32, 0.19, -0.42), P(-0.010, 0.155, -0.01), 36, lin)], FL * 0.03);
  // ---- through the windscreen
  const pvX = (t: number) => { const q = t - b.pov; return 2.6 + 5.2 * q - 0.5 * 1.1 * q * q; }, povPose = (t: number): Pose => ({ pos: P(pvX(t) + 0.10, 1.215 + 0.004 * Math.sin(t * 37), 0.30), target: P(pvX(t) + 5, 0.86 + 0.012 * Math.sin(t * 29), 0.05), fov: 54 } as Pose);
  // ---- round the sofa
  const sw = (t: number) => { const q = clamp((t - b.swerve) / (b.slip0 - b.swerve + 0.1)), DX = 14.2, u = 1 - (1 - q) ** 1.45, x = 4.2 + DX * u, ss = (a: number) => { const s = clamp((a + 0.06) / 0.74); return s * s * s * (s * (6 * s - 15) + 10); }, z = -2.95 * (ss(u) - ss(0)) / (1 - ss(0)), dz = -2.95 * (ss(u + 0.005) - ss(u - 0.005)) / 0.01, s1 = clamp((u + 0.06) / 0.74); return { x, z, yaw: Math.atan2(-dz, DX), steer: 0.40 * Math.sin(s1 * Math.PI * 2), v: 1 - q, d: DX * u }; };
  const swPose = path([key(b.swerve, P(26.2, 2.5, -1.9), P(9.0, 0.75, -1.2), 40, lin), key(b.slip0, P(25.4, 2.0, -2.2), P(16.0, 0.72, -1.45), 42, Easing.inOut(Easing.sin))], FL);
  // ---- wheels that roll can steer: the frozen wheel's shot again, now turned AND rolling, and the car really turns
  const stT = (t: number) => b.swerve + (b.slip0 - b.swerve) * (0.08 + 0.13 * clamp((t - b.steer) / (b.slip - b.steer))), steerPose = (t: number): Pose => { const q = sw(stT(t)), u = sm(t, b.steer, b.slip); const c = Math.cos(q.yaw), n = Math.sin(q.yaw), R = (x: number, y: number, z: number) => P(q.x + x * c + z * n, y, q.z - x * n + z * c); return { pos: R(3.75 - 0.35 * u, 0.40, -2.15), target: R(W0[0] + 0.02, 0.46, -0.74), fov: 38 } as Pose; };
  // ---- the last second = the second BEFORE frame 1: same street, same clock, same camera; the lorry rushes past and the sofa tumbles off it into frame 1
  const TAU = (t: number) => t - b.end, slQ = (t: number) => 1.02 + TAU(t) * 0.95, run = b.end - b.slip, slP = path([key(-run, P(24.9, 1.75, -5.4), P(9.5, 1.15, -0.2), 41, lin), key(0, P(23.6, 0.95, -3.5), P(8, 1.30, -0.62), 37, Easing.out(Easing.sin))], FL), slipPose = (t: number) => slP(TAU(t)), lorryX = (q: number) => X0 + 0.05 + 11 * q + 3.4 * Math.max(0, q) ** 2;
  const st = { look: [10, 0, 0] as [number, number, number], shadowR: 13 };
  return {
    hook: { pose: hookPose, node: (t) => canvas(hookPose, <Street S={S} t={t} {...st}>{carHook(t)}{spray(t, carX(t), 10)}<Sofa p={moved(at(FALL, 1.02 + t * 0.95), X0)} /></Street>) },
    stutter: { pose: stutPose, node: (t) => canvas(stutPose, <Street S={S} t={t} look={[carX(t) + 1.5, 0, -1]} shadowR={5}>{carHook(t, { driver: false, spin: spin4(t, 4.4) })}<pointLight position={[carX(t) + W0[0] + 0.9, 1.15, -2.3]} intensity={1.1} color="#FFD7A6" distance={5} decay={2} />{spray(t, carX(t), 6)}<Sofa p={REST} /></Street>) },
    frozen: { pose: frozPose, node: (t) => canvas(frozPose, <Street S={S} t={t} look={[frozX(t) + 1, 0, -1]} shadowR={6}><HeroCar x={frozX(t)} dive={0.028} steer={ST} spin={FZ} t={t} driver={false} />{spray(t, frozX(t), 8)}<Sofa p={REST} /></Street>) },
    crash: { pose: crashPose, node: (t) => { const q = qT(t); return canvas(crashPose, <Street S={S} t={t} look={[16, 0, 0]} shadowR={9}><HeroCar x={cx(t)} dive={0.028} steer={ST} spin={FZ} t={t} />{spray(t, cx(t), 7)}<Sofa p={moved(at(CR.sofa, q), XS)} />{[CR.c0, CR.c1, CR.c2].map((c, i) => <Cushion key={i} i={i} p={moved(at(c, q), XS)} />)}</Street>); } },
    trolley: { pose: trPose, node: (t) => canvas(trPose, <><StreetSky S={S} look={[0, 0, 0]} shadowR={6} /><group scale={S}><WetGround S={S} size={[120, 70]} at={[0, 0, -8]} puddle={0.62} />{Array.from({ length: 15 }, (_, i) => <mesh key={i} position={[-17.5 + i * 2.6, 0.004, -6.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.11, 4.8]} /><meshStandardMaterial color="#D9DAD6" roughness={0.6} /></mesh>)}<Market at={[-7.5, 0, -17.5]} />
      {([[-9.7, "#7C2A2A", 1], [-4.5, "#C9CED4", -1], [3.3, "#2D3F57", 1], [8.5, "#B8862E", -1]] as [number, string, 1 | -1][]).map(([x, c, d], i) => <group key={i} position={[x, 0, -6.3]} rotation={[0, Math.PI / 2, 0]}><Traffic x={0} z={0} dir={d} paint={c} /></group>)}{[-9, 3.4, 13].map((x) => <group key={x} position={[x, 0, -11.5]}><Prop n="street_lamp_01" k={1.4} /><Lamp at={[0, 4.6, 0]} size={4} op={0.8} color="#FFD6A0" /></group>)}
      <group position={[tx(t), 0, 0]} rotation={[0, 0.10 * Math.sin(tq(t) * 1.2), 0]}><Trolley castor={1.25} rattle={0.004 * Math.sin(t * 70) * clamp(1 - tq(t) / 4)} /></group><group position={[tx(t) + 0.5, 0, 0]}><Spray t={t} v={1.2} op={0.10} size={0.22} n={10} drip={9} dk={0.45} at={[[0, 0, 0.17], [0, 0, -0.17], [-0.8, 0, 0.24]]} /></group></group></>) },
    sensor: { pose: inboard, node: (t) => canvas(inboard, <Street S={S} t={t} shift={drive(t - b.sensor, 9)} look={[1.5, 0.4, -0.6]} shadowR={2.2} people={false} traffic={false}>{Arch}<HeroCar x={0} body={false} spin={[-(t - b.sensor) * 5.2, 0, 0, 0]} t={t} blur={0.5} squeeze={0} /><pointLight position={[1.05, 0.75, -0.25]} intensity={0.28} color="#FFE6C4" distance={3} decay={2} /><pointLight position={[1.9, 0.5, -0.1]} intensity={0.16} color="#BFD4FF" distance={3} decay={2} /></Street>, 0.004) },
    side: { pose: sidePose, node: (t) => canvas(sidePose, <Street S={S} t={t} shift={drive(t - b.side, 10)} look={[0, 0, -1]} shadowR={5} behind={false}><HeroCar x={0} driver={false} dive={0.026} spin={[slowSpin(t), -t * 26, -t * 26, -t * 26]} blur={0} t={t} />{spray(t, 0, 10)}</Street>) },
    crawl: { pose: crawlPose, node: (t) => canvas(crawlPose, <Street S={S} t={t} shift={drive(t - b.side, 10)} look={[1.5, 0.4, -0.6]} shadowR={2.2} people={false} traffic={false}>{Arch}<HeroCar x={0} body={false} spin={[-0.9 - 0.62 * (1 - Math.exp(-(t - b.crawl) * 1.6)), 0, 0, 0]} t={t} squeeze={1} /><pointLight position={[1.05, 0.75, -0.25]} intensity={0.28} color="#FFE6C4" distance={3} decay={2} /><pointLight position={[1.9, 0.5, -0.1]} intensity={0.16} color="#BFD4FF" distance={3} decay={2} /></Street>, 0.004) },
    valve: { pose: valvePose, node: (t) => canvas(valvePose, Bay(<><Unit open={op(t)} shut={sm(t, b.valve, b.valve + 0.15)} fill={fill(t)} coil={op(t)} flow={2.2 * fill(t)} t={t} /></>), 0.002) },
    ease: { pose: easePose, node: (t) => canvas(easePose, padNode(t, 1 - sm(t, b.go, b.go + 0.25), -0.35 * sm(t, b.go, b.go + 0.5) - Math.max(0, t - b.go) * 1.6, b.ease), 0.004) },
    roll: { pose: rollPose, node: (t) => canvas(rollPose, <Street S={S} t={t} shift={drive(t - b.roll, 9)} look={[1.5, 0, -1]} shadowR={5} behind={false}><HeroCar x={0} dive={0.018} spin={[-(t - b.roll) * 9 - 2 * (t - b.roll) ** 2, -t * 26, -t * 26, -t * 26]} squeeze={0} t={t} driver={false} /><pointLight position={[2.5, 1.1, -2.4]} intensity={1.1} color="#FFD7A6" distance={5} decay={2} />{spray(t, 0, 9)}</Street>) },
    unit: { pose: unitPose, node: (t) => canvas(unitPose, Bay(<><Unit open={1 - sm(t, b.unit, b.unit + 0.2)} fill={1} coil={1 - sm(t, b.unit, b.unit + 0.3)} flow={2.2} t={t} /><group position={[0, dropU(t), 0]}><UnitCover gap={gapU(t)} /></group></>), 0.002) },
    sew: { pose: sewPose, node: (t) => canvas(sewPose, Tailor({ t }), 0.002) },
    bite: { pose: bitePose, node: (t) => canvas(bitePose, padNode(t, grip(t - b.bite + 0.2, 5), stutter(t, 2.4, 5), b.bite), 0.004) },
    sew2: { pose: sew2Pose, node: (t) => canvas(sew2Pose, Tailor({ t }), 0.002) },
    line: { pose: linePose, node: (t) => { const u = sm(t, LT.push, LT.push + 0.75), qa = (t - LT.a0) / (LT.a1 - LT.a0), qb = (t - LT.a1) / (LT.b1 - LT.a1), sq = sm(t, LT.b1 - 0.04, LT.b1 + 0.16), d = Math.min(t, LT.b1) - b.line; return canvas(linePose, Line(<BrakeLine t={t} press={0.05 + 0.95 * u} down={0.9 * sm(t, LT.push, LT.b1)} up={0} slug={qa >= 0 && qa < 1 ? { on: "a", u: qa } : qb >= 0 && qb < 1 ? { on: "b", u: qb } : null} spin={-d * 6 - 0.35 * sm(t, LT.b1, LT.b1 + 0.3)} squeeze={sq} />), 0.01); } },
    pump: { pose: pumpPose, node: (t) => { const q = Math.max(0, pq(t)), f = pf(t), qb = (t - LT.let) / (LT.box - LT.let); return canvas(pumpPose, Line(<BrakeLine t={t} press={1} down={-0.4 * sm(t, LT.let, LT.box)} up={0.30 * (Math.floor(q) + sm(f, 0.02, TR)) - 0.4 * sm(t, LT.let, LT.box)} kick={kickAt(t)} slug={qb >= 0 && qb < 1 ? { on: "b", u: 1 - qb } : pq(t) >= 0 && f < TR ? { on: "a", u: 1 - f / TR } : null} spin={-Math.max(0, t - LT.let) * 6 * sm(t, LT.let, LT.let + 0.3)} squeeze={1 - sm(t, LT.let - 0.05, LT.let + 0.12)} />), 0.01); } },
    pedal: { pose: pedPose, node: (t) => canvas(pedPose, Foot({ t: t, press: 1, lift: 0, shake: 1 }), 0.004) },
    lift: { pose: liftPose, node: (t) => canvas(liftPose, Foot({ t: t, press: 1 - 0.75 * sm(t, b.lift + 0.75, b.pov), lift: sm(t, b.lift + 0.85, b.pov + 0.15), shake: 1 - sm(t, b.lift + 0.7, b.lift + 1.2) }), 0.004) },
    pov: { pose: povPose, node: (t) => canvas(povPose, <Street S={S} t={t} look={[pvX(t) + 5, 0, 0]} shadowR={11} behind={false}><HeroCar x={pvX(t)} driver={false} brakeLights={false} spin={[0, 0, 0, 0]} t={t} /><Sofa p={REST} /></Street>, 0.01) },
    press: { pose: prsPose, node: (t) => canvas(prsPose, Foot({ t: t, press: 0.25 + 0.75 * sm(t, b.press + 0.05, b.press + 0.28), lift: 1 - sm(t, b.press, b.press + 0.22), shake: sm(t, b.press + 0.3, b.press + 0.45) }), 0.004) },
    swerve: { pose: swPose, node: (t) => { const q = sw(t); return canvas(swPose, <Street S={S} t={t} {...st}><HeroCar x={q.x} z={q.z} yaw={q.yaw} steer={q.steer} dive={0.026 * Math.min(1, q.v * 3)} spin={[-q.d / 0.35, -q.d / 0.35 - 1, -q.d / 0.35, -q.d / 0.35]} t={t} />{q.v > 0.05 && spray(t, q.x, 9 * q.v, q.z)}<Sofa p={REST} /></Street>); } },
    steer: { pose: steerPose, node: (t) => { const q = sw(stT(t)), d = (t - b.steer); return canvas(steerPose, <Street S={S} t={t} look={[q.x + 1, 0, q.z - 1]} shadowR={6}><HeroCar x={q.x} z={q.z} yaw={q.yaw} steer={0.44 - 0.14 * sm(t, b.steer, b.slip)} dive={0.02} spin={[-d * 11, -d * 11, -d * 11, -d * 11]} t={t} driver={false} />{spray(t, q.x, 8, q.z)}<Sofa p={REST} /></Street>); } },
    slip: { pose: slipPose, node: (t) => { const q = slQ(t), T = TAU(t), sp = moved(at(FALL, q), X0 + Math.min(0, q) * 11); return canvas(slipPose, <Street S={S} t={T} {...st}>{carHook(T)}{spray(T, carX(T), 10)}<Lorry x={lorryX(q)} wheel={11 * q / 0.4} /><Sofa p={sp} /></Street>); } },
  };
};
export const AbsBrakesClip: React.FC<ExplainerProps> = (props) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, tl = props.timeline, b = beats(tl), sh = shots(tl, b), segs: Seg<Shot>[] = ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w], tr: TRN[w] }));
  const shotOf = (q: number) => { let r: Shot = "hook"; for (const s of segs) if (q >= s.a) r = s.w; return r; }, on = word(tl, "hook", "on", 1.9);
  const titles = [{ from: 0, to: on, lines: ["His brakes keep", "[letting go]."] }, { from: on - 0.02, to: tl.lines[1].start, lines: ["On [purpose]."] }];
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#2A2B36" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["His brakes keep", "[letting go]."]} titles={titles} question={["", ""]} labels={[]} brightLines={[]} />;
};
