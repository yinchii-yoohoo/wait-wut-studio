// "This plane just let its own tyres go flat, on purpose." (plane tyres clip, 25 Dec 2026), tyre pattern + event chain.
// One place, one evening: a jet that stopped hard on a runway at dusk, brakes glowing. Shots:
// hook tyres sink one leg after the other | burst (slow motion, then wide) | race down the runway | the brakes bite | brakes from
// the front | brake stack cut open, glowing | thermal camera: the heat creeps on | two gauges | a plug in the wheel | the plug cut
// open, melting | the tyre sinks | the tow truck can't move it | waiting at the gate | rolling to a stop (= frame 1).
// Everything in METRES inside a group scaled 1/U; the plane stands still and the world slides.
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps } from "../common/Explainer";
import { Pose, SceneCanvas } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { U } from "../common/world";
import { BaggageTrain, FireTruck } from "../planedoor/airport";
import { Cabin } from "../planedoor/cabin";
import { Car as Sedan } from "../tyre/props";
import { Lamp, LitTerminal } from "./airfield";
import { Dusk, DuskProps, Plume } from "./set";
import { GEAR, Jet, WHEELS } from "./jet";
import { FLAT, LOADED, PlaneWheel } from "./wheel";
import { Burst, Candle, GasJet, GateBoard, GateWindow, Gauge, PlugCore, SkidSmoke, TowBar, Tug, sm } from "./props";

const S = 1 / U;
const P = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const FL = 0.004 * S, E = Easing.inOut(Easing.cubic), OUT = Easing.out(Easing.cubic);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
type Shot = "hook" | "burst" | "scatter" | "cabin" | "bite" | "bright" | "stack" | "thermal" | "gauges" | "find" | "melt" | "candle" | "hiss" | "sink" | "stuck" | "gate" | "stop";
const ORDER: Shot[] = ["hook", "burst", "scatter", "cabin", "bite", "bright", "stack", "thermal", "gauges", "find", "melt", "candle", "hiss", "sink", "stuck", "gate", "stop"];
const TRN: Record<Shot, Seg<Shot>["tr"]> = { hook: "none", burst: "cut", scatter: "cut", cabin: "whipL", bite: "cut", bright: "cut", stack: "push", thermal: "glitch", gauges: "whipR", find: "whipL", melt: "push", candle: "cut", hiss: "cut", sink: "cut", stuck: "whipR", gate: "whipL", stop: "cut" };
type B = Record<Shot, number> & { bang: number; brake: number; six: number; soft: number; pop: number; end: number; soak: number };
const word = (tl: Timeline, id: string, w: string, fb = 0) => { const h = tl.lines.find((x) => x.id === id)?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z]/g, "").startsWith(w)); return h ? h.start : beatOf(tl, id) + fb; };
const beats = (tl: Timeline): B => {
  const d = beatOf(tl, "disaster"), c = beatOf(tl, "constraint"), f2 = beatOf(tl, "fix2"), pay = beatOf(tl, "payoff"), bang = word(tl, "disaster", "burst", 1.3) + 0.05;
  return { hook: 0, burst: d - 0.05, scatter: word(tl, "disaster", "thrown", 2.1) - 0.06, cabin: c - 0.05, bite: word(tl, "constraint", "cancel", 1.2) - 0.05, bright: word(tl, "constraint", "almost", 2.3) + 0.3, stack: beatOf(tl, "fix1") - 0.05, thermal: beatOf(tl, "problem1") + 0.25, gauges: beatOf(tl, "read") - 0.05, find: f2 - 0.05, melt: word(tl, "fix2", "with", 1.7) + 0.1, candle: word(tl, "fix2", "like", 3.3) - 0.06, hiss: word(tl, "fix2", "the", 3.9) + 0.30, sink: word(tl, "fix2", "and", 6) - 0.05, stuck: beatOf(tl, "problem2") - 0.05, gate: pay - 0.05, stop: word(tl, "payoff", "because", 4) - 0.1,
    bang, brake: word(tl, "constraint", "cancel", 1.2), six: word(tl, "read", "six", 1), soft: word(tl, "fix2", "melts", 3), pop: word(tl, "fix2", "hisses", 5), soak: beatOf(tl, "problem1") + 0.5, end: tl.seconds };
};

type Env = { node: (t: number) => React.ReactNode; pose: (t: number) => Pose };
const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, near = 0.02) => <SceneCanvas pose={pose} shadows env={0} near={near} far={4e5} logDepth>{kids}</SceneCanvas>;
const World: React.FC<Partial<DuskProps> & { children: React.ReactNode }> = ({ children, ...d }) => (<><Dusk S={S} {...d} /><group scale={S}>{children}</group></>);
/** a leg settling as its tyres empty: slow start, quick middle, a small bounce on the rims */
const settle = (t: number, a: number, dur: number) => { const u = (t - a) / dur; if (u <= 0) return LOADED; const k = u < 1 ? Math.pow(u, 1.5) * (1 + 0.5 * (1 - u)) : 1 - 0.035 * Math.exp(-(u - 1) * 5) * Math.sin((u - 1) * 16); return LOADED + (FLAT - LOADED) * clamp(k, 0, 1.01); };
const key = (t: number, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, ease = E): K => ({ t, pos, tgt, fov, ease });
const M4 = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(ry));
/** the airport's fire crew racing over, far behind the plane (the same at the end of the clip and at the start: it loops) */
const Trucks: React.FC<{ t: number; x?: number }> = ({ t, x = 0 }) => (<>{[0, 1].map((i) => <group key={i} position={[-26 + x + 13 * t - i * 17, 0, 90 + i * 4]}><FireTruck position={[0, 0, 0]} t={t + 5 + i * 0.07} /><Lamp at={[4.4, 3.6, 0]} color={Math.floor((t + 5) * 7 + i) % 2 ? "#FF3322" : "#3D7BFF"} size={6} op={0.85} /></group>)}</>);
/** outer face of the outer left wheel */
const WZ = -(GEAR.z + GEAR.d);

/** where a melt plug sits on wheel i at height h, and which way its gas leaves. `a` = its angle on that wheel */
const plugAt = (i: number, h: number, a: number) => { const [s, o] = WHEELS[i], f = s * o < 0 ? -1 : 1, z = s * (GEAR.z + o * GEAR.d), c = Math.cos(a), q = Math.sin(a), r = 0.2235 - 0.0047, w = 0.131 + 0.0068; return { at: [GEAR.x + f * r * c, h + r * q, z + f * w] as [number, number, number], dir: [-0.572 * f * c, -0.572 * q, 0.82 * f] as [number, number, number] }; };
const A1 = Math.PI * 5 / 6, TOP = Math.PI / 3; // plug 2 as the wheel stands; the turn that brings plug 1 to the top
const shots = (tl: Timeline, b: B): Record<Shot, Env> => {
  const HOT = 960;
  // ---- hook: frame 1 = the end of `stop`
  const F1 = { pos: P(2.7, 0.6, -8.7), tgt: P(1.02, 1.0, -1.6), fov: 41 };
  const hookPose = path([key(0, F1.pos, F1.tgt, F1.fov, lin), key(b.burst, P(3.0, 0.85, -11.4), P(0.95, 1.35, -1.0), 42, Easing.inOut(Easing.sin))], FL);
  const smoke = (t: number, op = 0.26) => <>{[-1, 1].map((s) => <Plume key={s} t={t + 20} at={[GEAR.x - 0.1, 0.95, s * GEAR.z]} op={op} size={0.55} seed={s + 3} />)}</>;
  // ---- burst
  const slow = (t: number) => { const q = t - b.bang; return q < 0 ? -1 : t < b.scatter ? q * 0.085 : 0; };
  const burstPose = path([key(b.burst, P(3.3, 0.62, -7.0), P(1.1, 0.72, -4.1), 34, lin), key(b.bang, P(2.95, 0.58, -6.6), P(1.1, 0.66, -4.2), 33, E), key(b.scatter, P(3.8, 0.75, -9.4), P(1.1, 1.05, -4.8), 42, OUT)], FL);
  const scTau = (t: number) => 0.050 + (t - b.scatter) * 0.075;
  const scatPose = (t: number): Pose => { const q = scTau(t); return { pos: P(1.75 + 1.6 * q, 0.62 + 1.0 * q, WZ - 2.5 - 21 * q), target: P(1.05, 1.02 + 1.6 * q, WZ), fov: 50 } as Pose; }; // flies backwards among the pieces
  // ---- the rejected take-off: 83 m/s until the brakes, then 5.5 m/s2 of braking
  const V0 = 83, A = 5.5, dist = (t: number) => { const q = Math.max(0, t - b.brake); return V0 * (t - b.cabin) - 0.5 * A * q * q; }, spd = (t: number) => V0 - A * Math.max(0, t - b.brake), roll = (t: number) => dist(t) / LOADED;
  const nose = (t: number) => { const q = t - b.brake; return q <= 0 ? 0.004 : -0.030 * (1 - Math.exp(-q * 5) * Math.cos(q * 9)); };
  const cabPose = (t: number): Pose => { const q = t - b.cabin, k = 0.0035; return { pos: P(9.93 - 0.03 * q, 5.03 + k * Math.sin(q * 61) + 0.002 * Math.sin(q * 97), -1.00 - 0.09 * q), target: P(9.355, 4.95 + k * Math.sin(q * 57 + 1), -1.74), fov: 39 } as Pose; };
  const bitePose = path([key(b.bite, P(44, 1.5, -12.5), P(6, 4.6, -0.6), 30, lin), key(b.bright, P(24, 1.0, -10.4), P(4, 3.6, -1.4), 38, Easing.in(Easing.quad))], 0.022 * S);
  const brightPose = path([key(b.bright, P(3.3, 0.7, -6.7), P(1.05, 0.72, -4.0), 38, lin), key(b.stack, P(2.2, 0.62, -6.15), P(1.1, 0.6, -4.2), 34, lin)], 0.010 * S);
  // ---- the brake cut open (same wheel on the same jet, spinning down)
  const d0 = b.stack - 0.4, d1 = b.stack + 2.7, wSp = (t: number) => { const u = clamp((t - d0) / (d1 - d0)); return 46 * (d1 - d0) * (u - u * u / 2) * 0.62; }, stackT = (t: number) => 260 + 860 * sm(t, b.stack - 0.1, b.stack + 2.5);
  const CUT: [THREE.Vector3, THREE.Vector3] = [V(-0.85, 0.52, 0), V(-0.55, -0.83, 0)]; // the wedge facing the camera (wheel space: +x is towards the tail for this wheel)
  const stackPose = path([key(b.stack, P(3.3, 1.05, -6.0), P(1.20, 0.60, -4.33), 30, lin), key(b.thermal, P(2.95, 0.92, -5.95), P(1.19, 0.59, -4.35), 29, lin)], FL);
  const thermPose = path([key(b.thermal, P(2.95, 0.92, -5.95), P(1.19, 0.59, -4.35), 29, lin), key(b.gauges, P(2.62, 0.84, -5.95), P(1.17, 0.58, -4.37), 29, lin)], FL);
  // ---- gauges
  const gPose = path([key(b.gauges, P(-0.15, 1.12, 6.0), P(-0.06, 0.80, 0), 37, lin), key(b.find, P(0.0, 1.02, 5.5), P(-0.03, 0.76, 0), 37, lin)], FL);
  const psiCar = (t: number) => 35 * sm(t, b.gauges + 0.15, b.six - 0.1), psiJet = (t: number) => { const u = sm(t, b.six - 0.35, b.six + 0.95); return 200 * u + 3 * Math.sin(t * 34) * u * Math.exp(-Math.max(0, t - b.six - 0.7) * 3); };
  // ---- the plug in the real wheel, then cut open
  const PL = V(GEAR.x, LOADED + 0.2188, WZ - 0.1378);
  const findPose = path([key(b.find, P(2.5, 0.85, -6.2), P(1.1, 0.6, -4.3), 32, lin), key(b.melt, P(PL.x + 0.10, PL.y + 0.05, PL.z - 0.30), P(PL.x + 0.004, PL.y - 0.012, PL.z), 30, Easing.in(Easing.sin))], FL * 0.4);
  // the same wheel cut in half through that plug, seen from the front: tyre and its air above, brake on the left, open air on the right
  const HALF: [THREE.Vector3, THREE.Vector3] = [V(-1, 0, 0), V(-1, 0, 0.0001)], wheelM = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(GEAR.x, LOADED, WZ)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  const C = V(GEAR.x, PL.y + 0.012, WZ - 0.118);
  const meltPose = path([key(b.melt, P(C.x + 0.82, C.y + 0.02, C.z + 0.05), P(C.x, C.y - 0.02, C.z + 0.035), 28, lin), key(b.candle, P(C.x + 0.34, C.y + 0.012, C.z - 0.015), P(C.x, C.y - 0.004, C.z - 0.010), 27, Easing.out(Easing.cubic))], FL * 0.05);
  const hissPose = path([key(b.hiss, P(C.x + 0.31, C.y + 0.004, C.z - 0.030), P(C.x, C.y - 0.012, C.z - 0.026), 27, lin), key(b.pop, P(C.x + 0.29, C.y, C.z - 0.034), P(C.x, C.y - 0.014, C.z - 0.030), 27, lin), key(b.sink, P(C.x + 0.37, C.y - 0.002, C.z - 0.046), P(C.x, C.y - 0.020, C.z - 0.038), 29, OUT)], FL * 0.03);
  const candlePose = path([key(b.candle, P(0.05, 0.062, 0.262), P(0.002, -0.004, 0), 27, lin), key(b.hiss, P(0.036, 0.044, 0.215), P(0.006, -0.012, 0), 27, lin)], FL * 0.03);
  const sinkPose = path([key(b.sink, P(2.5, 0.42, -6.6), P(1.1, 0.52, -4.3), 31, lin), key(b.stuck, P(2.15, 0.36, -6.35), P(1.1, 0.40, -4.3), 31, lin)], FL);
  const stuckPose = path([key(b.stuck, P(-6.6, 0.55, -3.15), P(6, 1.15, -3.25), 41, lin), key(b.gate, P(-5.7, 0.50, -3.0), P(6, 1.10, -3.0), 41, lin)], FL);
  const gatePose = path([key(b.gate, P(-0.2, 1.52, 5.2), P(0.1, 1.42, 0), 47, lin), key(b.stop, P(-0.05, 1.50, 4.2), P(0.15, 1.36, 0), 46, lin)], FL);
  // ---- the stop that becomes frame 1
  const v1 = (b.end - b.stop) * 5.2, left = (t: number) => { const u = clamp((b.end - t) / (b.end - b.stop)); return v1 * u * u * 0.5; };
  const stopPose = path([key(b.stop, P(2.3, 0.50, -7.7), P(1.05, 0.9, -1.8), 41, lin), key(b.end, F1.pos, F1.tgt, F1.fov, Easing.out(Easing.sin))], FL);
  const near = { look: [1.1, 0.5, -3] as [number, number, number], shadowR: 9 };
  const cutWheel = (t: number, th: number, hot: number, T: number, sp: number) => ({ each: [{ cut: CUT, discs: T, squeeze: sm(t, b.stack - 0.3, b.stack + 0.25), therm: th, hot }], spin: sp });
  const plugScene = (t: number, melt: number, out: number) => { const j = plugAt(0, LOADED, Math.PI / 2); return (<World {...near} shadowR={5} t={t}><Jet S={S} spin={TOP} discs={760} glow={0.12} each={[{ cut: HALF, cutAll: true, open: [0], children: <PlugCore melt={melt} out={out} t={t} wheel={wheelM} spin={TOP} /> }]} />{out > 0 && <GasJet t={t * 1.4} {...j} on={sm(out, 0, 0.06)} len={0.20} w={0.0062} />}</World>); };
  return {
    hook: { pose: hookPose, node: (t) => { const L = settle(t, 0.0, 1.55), R = settle(t, 1.15, 1.35), on = (a: number, z: number) => Math.min(sm(t, a - 0.1, a + 0.05), 1 - sm(t, z, z + 0.7)); return canvas(hookPose, <World {...near} shadowR={14} t={t}><Jet S={S} h={[L, L, R, R]} discs={HOT} glow={1} wheels={{ open: [0, 1] }} />{smoke(t)}<GasJet t={t} {...plugAt(0, L, A1)} on={0.8 * on(-0.2, 1.7)} len={1.0} w={0.036} /><GasJet t={t + 3} {...plugAt(1, L, A1)} on={0.8 * on(-0.1, 1.6)} len={1.0} w={0.036} seed={4} /><GasJet t={t + 1} {...plugAt(2, R, Math.PI / 6)} on={on(1.15, 2.7)} len={1.1} w={0.036} seed={8} /><Trucks t={t} /></World>); } },
    burst: { pose: burstPose, node: (t) => { const q = slow(t), gone = q >= 0, pre = sm(t, b.burst, b.bang), sh = gone ? 0 : 0.0016 * pre * Math.sin(t * 190); return canvas(burstPose, <World {...near}><group position={[0, sh, 0]}><Jet S={S} discs={HOT + 90 * pre} glow={gone ? 0.45 : 1.1} only={gone ? [1, 2, 3] : undefined} h={[LOADED + 0.004 * pre, LOADED + 0.004 * pre, LOADED, LOADED]} /></group>{smoke(t, 0.32)}{gone && <Burst tau={q} at={[GEAR.x, LOADED, WZ]} />}{gone && <pointLight position={[1.1, 0.8, -5.2]} color="#FFD9A8" intensity={1.8 * Math.exp(-(t - b.bang) * 9)} distance={9} decay={2} />}</World>); } },
    scatter: { pose: scatPose, node: (t) => { const q = scTau(t); return canvas(scatPose, <World look={[4, 0, -8]} shadowR={24}><Jet S={S} discs={HOT} glow={1} only={[1, 2, 3]} />{smoke(t)}<Burst tau={q} at={[GEAR.x, LOADED, WZ]} metal="#83888D" /></World>); } },
    cabin: { pose: cabPose, node: (t) => canvas(cabPose, <World look={[8, 3, -4]} shadowR={14} shift={-dist(t)} blur={1} t={t} planes={false} flip sunAz={2.4} sun={0.35} env={0.22}><Jet S={S} spin={-roll(t)} fanBlur={1} pitch={0} hide={["Fuselage", "Door", "Cockpit", "Antenna", "Glass", "Window"]} /><Cabin k={S} sky="open" dim={0.16} skip={[3]} /></World>, 0.004) },
    bite: { pose: bitePose, node: (t) => canvas(bitePose, <World look={[8, 0, 0]} shadowR={26} shift={-dist(t)} blur={0.8} t={t}><Jet S={S} spin={-roll(t)} discs={40 + 420 * sm(t, b.brake, b.brake + 1.6)} fanBlur={1} pitch={nose(t)} spoilers={0.85 * sm(t, b.brake - 0.02, b.brake + 0.3)} elevator={0.1} /><SkidSmoke t={t} t0={b.brake + 0.02} v={spd(t)} x={0.7} zs={[-3.87, 3.87]} n={54} op={0.75} /></World>) },
    bright: { pose: brightPose, node: (t) => canvas(brightPose, <World {...near} shift={-dist(t)} blur={1} t={t}><Jet S={S} spin={-roll(t)} discs={420 + 330 * sm(t, b.bright, b.stack)} glow={0.5 * sm(t, b.bright, b.stack)} fanBlur={1} pitch={nose(t)} spoilers={0.85} /><SkidSmoke t={t} t0={b.brake} v={spd(t) * 0.7} x={0.6} zs={[-3.4, -4.33, 3.87]} n={20} op={0.2} /></World>) },
    stack: { pose: stackPose, node: (t) => canvas(stackPose, <World {...near} shift={-wSp(t) * LOADED}><Jet S={S} discs={stackT(t)} glow={0.16 * sm(t, b.stack + 0.5, b.stack + 2.5)} {...cutWheel(t, 0, 0, stackT(t), -wSp(t))} spoilers={0.85} /></World>) },
    thermal: { pose: thermPose, node: (t) => { const u = clamp((t - b.soak) / (b.gauges - b.soak)); return (<AbsoluteFill><svg width={0} height={0} style={{ position: "absolute" }}><filter id="iron" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix type="matrix" values=".33 .34 .33 0 0 .33 .34 .33 0 0 .33 .34 .33 0 0 0 0 0 1 0" /><feComponentTransfer><feFuncR type="table" tableValues="0.03 0.16 0.42 0.70 0.90 0.98 1 1 1" /><feFuncG type="table" tableValues="0.02 0.03 0.03 0.10 0.28 0.50 0.72 0.90 1" /><feFuncB type="table" tableValues="0.16 0.42 0.58 0.52 0.22 0.06 0.05 0.35 0.88" /></feComponentTransfer></filter></svg><AbsoluteFill style={{ filter: "url(#iron)" }}>{canvas(thermPose, <World {...near} env={0.16} sun={0.35} exposure={0.10} shift={-wSp(d1) * LOADED}><Jet S={S} discs={20} wheels={{ therm: 1, hot: 4 + 40 * Math.pow(u, 1.15) }} {...cutWheel(t, 1, 4 + 40 * Math.pow(u, 1.15), 20, -wSp(d1))} /></World>)}</AbsoluteFill></AbsoluteFill>); } },
    gauges: { pose: gPose, node: (t) => canvas(gPose, <World look={[0, 0, 0]} shadowR={5} sunAz={0.9} env={0.55} sun={1.5} t={t} planes={false} flip shift={12}><group position={[0.50, LOADED + 0.025, -0.05]} rotation={[0, -0.18, 0]}><PlaneWheel h={LOADED + 0.025} matrix={M4(0.50, LOADED + 0.025, -0.05, -0.18)} /></group><group position={[-0.62, 0, -1.72]} rotation={[0, (240 * Math.PI) / 180, 0]}><Sedan distance={0.2} paint="#2F5D8C" /></group><Gauge psi={psiCar(t)} at={[-0.52, 0.26, 1.05]} r={0.235} hose={[-0.60, 0.17, 0.16]} yaw={0.10} /><Gauge psi={psiJet(t)} at={[0.34, 0.26, 1.05]} r={0.235} hose={[0.44, 0.34, 0.14]} yaw={-0.06} /></World>) },
    find: { pose: findPose, node: (t) => canvas(findPose, <World {...near} t={t}><Jet S={S} spin={TOP} discs={880} glow={0.5} />{smoke(t, 0.18)}</World>, 0.004) },
    melt: { pose: meltPose, node: (t) => canvas(meltPose, plugScene(t, 0.62 * sm(t, b.soft - 0.55, b.candle + 0.1), -1), 0.002) },
    candle: { pose: candlePose, node: (t) => canvas(candlePose, <World stand look={[0, 0, 0]} shadowR={0.5} groundY={-3} far={false} sunAz={5.6} env={0.10} exposure={0.10} sun={0.05} dim={0.7}><mesh position={[0, -0.3, -1.1]}><planeGeometry args={[4, 3]} /><meshBasicMaterial color="#16100F" toneMapped={false} /></mesh><Candle t={t} run={0.25 + 0.75 * sm(t, b.candle - 0.1, b.hiss + 0.1)} /><mesh position={[0, -0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.6, 60]} /><meshStandardMaterial color="#3A2418" roughness={0.35} /></mesh>{[[-5, 1.4, "#FFB866", 1.5], [-2.6, 0.7, "#FF9A50", 1.1], [1.9, 1.5, "#FFC980", 1.7], [4.4, 0.5, "#FF8A45", 1.3], [0.2, 2.6, "#FFD9A6", 1.0], [-3.9, 3.3, "#8FB4FF", 0.9], [3.2, 3.5, "#FFB866", 1.2]].map(([x, y, c, z], i) => <Lamp key={i} at={[(x as number) * 0.07, (y as number) * 0.075 - 0.34, -0.95]} color={c as string} size={(z as number) * 0.10} op={0.55} />)}</World>, 0.004) },
    hiss: { pose: hissPose, node: (t) => canvas(hissPose, plugScene(t, 0.72 + 0.28 * sm(t, b.hiss, b.pop - 0.04), t - b.pop), 0.002) },
    sink: { pose: sinkPose, node: (t) => { const h = settle(t, b.sink - 0.35, 1.7); return canvas(sinkPose, <World {...near} t={t}><Jet S={S} spin={TOP} h={[h, h, LOADED, LOADED]} discs={820} glow={0.7} wheels={{ open: [0] }} />{smoke(t, 0.2)}<GasJet t={t} {...plugAt(0, h, Math.PI / 2)} on={1 - 0.8 * sm(t, b.sink + 0.9, b.stuck)} len={0.9} w={0.034} /></World>); } },
    stuck: { pose: stuckPose, node: (t) => { const q = t - b.stuck, pull = sm(q, 0.15, 0.7), rock = pull * (0.05 * Math.sin(q * 5.2) + 0.03), tx = 19.4 + rock * 1.2 + 0.10 * pull; return canvas(stuckPose, <World look={[8, 0, -1]} shadowR={20} t={t}><Jet S={S} h={[FLAT, FLAT, FLAT, FLAT]} discs={560} glow={0.15} at={[rock * 0.35, 0, 0]} pitch={-0.0112 - 0.002 * rock * 10} /><group position={[tx, 0, 0]}><Tug spin={-3.2 * Math.max(0, q - 0.35) * 6} shake={pull} t={t} /></group><group position={[37 + 62 * Math.pow(Math.max(0, 1 - q / 2.5), 1.9), 0, -1.75]}><FireTruck position={[0, 0, 0]} heading={Math.PI} t={t} /><Lamp at={[-4.4, 3.5, 0.6]} color={Math.floor(t * 7) % 2 ? "#FF3322" : "#3D7BFF"} size={5} op={0.85} /></group><TowBar a={[13.75 + rock * 0.35, 0.42, 0]} b={[tx - 2.65, 0.6, 0]} /><SkidSmoke t={t} t0={b.stuck + 0.4} v={5} x={tx - 1.7} zs={[-1, 1]} n={18} op={0.24} /><SkidSmoke t={t + 7} t0={b.stuck + 7.4} v={5} x={tx + 1.6} zs={[-1, 1]} n={18} op={0.2} /></World>); } },
    gate: { pose: gatePose, node: (t) => canvas(gatePose, <World stand groundY={-4.2} look={[0, 0, -10]} shadowR={34} sunAz={2.1} sun={1.5}><GateWindow /><GateBoard flip={t > b.gate + 0.95 ? 1 : 0} at={[0.05, 1.93, 0.55]} /><group position={[10, -4.2, -150]} rotation={[0, Math.PI, 0]}><LitTerminal length={300} gates={[-112, -56, 0, 56, 112]} seed={9} /></group>{[-60, -8, 44].map((x) => <Lamp key={x} at={[x, 20, -112]} size={8} op={0.5} />)}<group position={[-34, -4.2, -112]} rotation={[0, Math.PI / 2, 0]}><Jet S={S} /></group><pointLight position={[0.5, 3.6, 3.2]} color="#FFE3C0" intensity={9} distance={9} decay={2} /><group position={[6.5, -4.2, -35]} rotation={[0, -Math.PI / 2 - 0.62, 0]}><Jet S={S} discs={760} glow={1} />{[-1, 1].map((q) => <Plume key={q} t={t + 9} at={[GEAR.x, 0.9, q * GEAR.z]} size={0.9} op={0.4} />)}</group><group position={[0, -4.2, 0]}><BaggageTrain position={[-9 + (t - b.gate) * 1.6, 0, -17]} heading={0.1} /></group></World>) },
    stop: { pose: stopPose, node: (t) => canvas(stopPose, <World {...near} shadowR={14} shift={left(t)} t={t - b.end}><Jet S={S} spin={left(t) / LOADED} discs={HOT} glow={1} pitch={-0.012 * sm(b.end - t, 0, 0.6)} />{smoke(t, 0.26)}<Trucks t={t - b.end} x={left(t)} /></World>) },
  };
};
export const PlaneTyresFlatClip: React.FC<ExplainerProps> = (props) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, tl = props.timeline, b = beats(tl), sh = shots(tl, b), segs: Seg<Shot>[] = ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w], tr: TRN[w] }));
  const shotOf = (q: number) => { let r: Shot = "hook"; for (const s of segs) if (q >= s.a) r = s.w; return r; }, on = word(tl, "hook", "on", 1.9);
  const titles = [{ from: 0, to: on, lines: ["This plane just let", "its own tyres go [flat]"] }, { from: on - 0.02, to: tl.lines[1].start, lines: ["on [purpose]"] }];
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#6E6A78" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["This plane just let", "its own tyres go [flat]"]} titles={titles} question={["", ""]} labels={[]} brightLines={["constraint", "fix2"]} />;
};
