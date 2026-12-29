// "This plane has landed. It can't stop." (runway grooves clip, 1 Jan 2027): danger first, hydroplaning named, the answer (thin lines
// cut across the runway) late. One stormy runway by the sea at blue hour; a motorway in the rain; a dry morning with the saw; NASA's track.
// Everything in METRES inside a group scaled 1/U. The plane runs towards +x; the runway ends at x = 0, the sea starts 42 m later.
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps } from "../common/Explainer";
import { Pose, SceneCanvas } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { U } from "../common/world";
import { Film, FilmLook } from "../common/film";
import { HeroCar } from "../abs/props";
import { GEAR, Jet, WHEELS } from "../planetyre/jet";
import { Dusk } from "../planetyre/set";
import { LOADED, PlaneWheel, TYRE_R } from "../planetyre/wheel";
import { Coast, CoastProps, Jetlet, Hot, Lamp, Plumes } from "./ground";
import { LineJets, LineWater, Lines3D, PaintBars, Slab, Spouts, Squirt, Wedge } from "./props";
import { Cockpit } from "./cockpit";
import { Motorway } from "./motorway";
import { Tower, WindowSeat, Windsock } from "./scenes";
import { Saw } from "./machines";

export const S = 1 / U, FL = 0.004 * S, E = Easing.inOut(Easing.cubic), OUT = Easing.out(Easing.cubic), IOS = Easing.inOut(Easing.sin);
export const P = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
type Shot = "hook" | "chase" | "cockpit" | "sock" | "lift" | "ride" | "seat" | "cartop" | "tower" | "bare" | "saw" | "across" | "lines" | "roll" | "shoot" | "jets" | "stop" | "split";
const ORDER: Shot[] = ["hook", "chase", "cockpit", "sock", "lift", "ride", "seat", "cartop", "tower", "bare", "saw", "across", "lines", "roll", "shoot", "jets", "stop", "split"];
const TRN: Partial<Record<Shot, Seg<Shot>["tr"]>> = { hook: "none", lift: "push", cartop: "whipL", tower: "whipR", saw: "cut", jets: "push" };
type B = Record<Shot, number> & { end: number };
const word = (tl: Timeline, id: string, w: string, fb = 0, nth = 0) => { const h = tl.lines.find((x) => x.id === id)?.words?.filter((x) => x.text.toLowerCase().replace(/[^a-z']/g, "").startsWith(w))[nth]; return h ? h.start : beatOf(tl, id) + fb; };
const beats = (tl: Timeline): B => { const a = (id: string) => beatOf(tl, id) - 0.05; return {
  hook: 0, chase: word(tl, "hook", "it", 1.2) - 0.05, cockpit: a("disaster"), sock: a("problem1"), lift: word(tl, "problem1", "water", 1.1) + 0.1, ride: a("problem2"), seat: word(tl, "problem2", "the", 2.1) - 0.05, cartop: a("problem3") + 0.1, tower: a("constraint2"), bare: word(tl, "constraint2", "the", 1.6) - 0.05,
  saw: a("fix1"), across: word(tl, "fix1", "thousands", 2) - 0.05, lines: a("fix2"), roll: a("fix3"), shoot: word(tl, "fix3", "and", 2.6) - 0.05, jets: a("fix4") - 0.25, stop: word(tl, "fix4", "and", 2) - 0.05, split: a("payoff"), end: tl.seconds }; };

type Env = { node: (t: number) => React.ReactNode; pose: (t: number) => Pose };
type Opt = Partial<FilmLook> & { /** what is sharp, metres from the lens (default: what the camera looks at) */ fm?: number }; // the lens and the film of one shot
export const STORM: Opt = { exposure: 1.25, glow: 0.42, streak: 0.22, vignette: 0.55, sat: 1.05, shadow: "#15303F", high: "#FFD9B0" }, DAY: Opt = { exposure: 1.15, glow: 0.22, streak: 0.05, vignette: 0.45, sat: 0.95, shadow: "#24404A", high: "#FFE0B8" };
const Lens: React.FC<{ pose: (t: number) => Pose; o: Opt }> = ({ pose, o }) => { const f = useCurrentFrame(), { fps } = useVideoConfig(), p = pose(f / fps); return <Film {...o} focus={o.fm ? o.fm * S : p.pos.distanceTo(p.target)} />; };
export const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, near = 0.02, o: Opt = {}, mood: Opt = STORM) => <AbsoluteFill><SceneCanvas pose={pose} shadows env={0} near={near} far={4e5} logDepth>{kids}<Lens pose={pose} o={{ ...mood, ...o }} /></SceneCanvas></AbsoluteFill>;
const key = (t: number, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, ease = E): K => ({ t, pos, tgt, fov, ease });
export const World: React.FC<Partial<CoastProps> & { t: number; children?: React.ReactNode }> = (p) => <Coast S={S} {...p} />;
const NOSE = 13.77;
/** the water the plane throws up: fans off the outer wheels, a rooster tail between them, the nose wheel's own fan, mist behind */
export const Wash: React.FC<{ t: number; v?: number; op?: number; k?: number; x?: number; n?: number; clear?: [number, number, number, number] }> = ({ t, v = 24, op = 1, k = 1, x = 0, n = 44, clear }) => {
  const side: Jetlet[] = [-1, 1].flatMap((s) => [{ at: [GEAR.x + 0.4, 0.05, s * 4.6] as [number, number, number], v: [3, 5.0, s * 9.5] as [number, number, number], spread: 0.20 }, { at: [GEAR.x + 0.4, 0.05, s * 4.6] as [number, number, number], v: [3, 2.2, s * 11] as [number, number, number], spread: 0.16 }]), mid: Jetlet[] = [-1, 1].map((s) => ({ at: [GEAR.x - 0.1, 0.1, s * 3.6], v: [2, 7.0, -s * 2.2], spread: 0.28 })), nose: Jetlet[] = [-1, 1].map((s) => ({ at: [NOSE, 0.05, s * 0.4], v: [3, 3.0, s * 5.2], spread: 0.22 }));
  return (<group position={[x, 0, 0]}><Plumes clear={clear} t={t} from={side} back={v} n={n} life={1.0} size={1.7 * k} op={0.62 * op} grow={1.6} /><Plumes clear={clear} t={t + 3} from={mid} back={v} n={n} life={1.25} size={1.9 * k} op={0.55 * op} grow={1.8} /><Plumes clear={clear} t={t + 5} from={nose} back={v} n={30} life={0.75} size={0.9 * k} op={0.55 * op} grow={1.3} /></group>);
};
/** landing lights on the wings, taxi light on the nose leg, beacon under the belly */
export const Beams: React.FC<{ t: number; k?: number }> = ({ t, k = 1 }) => (<group>{[-1, 1].map((q) => <Hot key={q} at={[6.2, 2.75, q * 3.0]} size={4.0 * k} k={3.4} />)}<Hot at={[14.3, 1.75, 0]} size={2.6 * k} k={3} /><Lamp at={[3, 1.75, 0]} size={2.6} color="#FF3020" op={(t * 1.1) % 1 < 0.18 ? 0.9 : 0} />{[-1, 1].map((q) => <Lamp key={`n${q}`} at={[-3.2, 3.6, q * 17.6]} size={1.3} color={q < 0 ? "#FF3A2A" : "#3BE07A"} op={0.8} />)}</group>);
export const A1 = WHEELS[0], WZ = A1[0] * (GEAR.z + A1[1] * GEAR.d); // the outer left wheel

const shots = (tl: Timeline, b: B): Record<Shot, Env> => {
  // ---- the hook: from over the sea, looking back at the end of the runway. x(t) = where the plane is
  const X0 = -66, hx = (t: number) => X0 + 23 * t, F0 = { pos: P(47, 2.0, -12.0), tgt: P(-30, 2.7, -0.6), fov: 27 };
  const hookPose = path([key(0, F0.pos, F0.tgt, F0.fov, lin), key(b.chase, P(44.5, 1.7, -11.3), P(-20, 3.0, -0.6), 29, lin)], FL);
  const HookWorld = (t: number, x: number, extra?: React.ReactNode, field = true, rainNear?: number) => <World t={t} field={field} rainNear={rainNear} look={[x + 5, 0, 0]} shadowR={26} rainN={1900}><group position={[x, 0, 0]}><Jet S={S} at={[0, 0, 0]} fanBlur={1} spoilers={0.85} spin={0.4} pitch={-0.012} /><Wash t={t} n={60} /><Beams t={t} /></group>{extra}</World>;
  const hookLens = (fm: number): Opt => ({ fm, ap: 3.2, exposure: 1.15, streak: 0.5, glow: 0.36 });
  // ---- from behind: how little runway is left
  const cx = (t: number) => -98 + 24 * (t - b.chase), chasePose = (t: number): Pose => { const q = t - b.chase; return { pos: P(cx(t) - 66 + 3 * q, 15.5 - 0.8 * q, -9), target: P(cx(t) + 60, -3.0, 1), fov: 40 } as Pose; };
  const RIDE = 55, sh = (t: number, a: number, v = RIDE) => -v * (t - a); // ground slides back under a plane that stays at 0
  const kx = (t: number) => -172 + 33 * (t - b.cockpit), ck = (t: number): Pose => { const q = t - b.cockpit, j = 0.0022, x = kx(t); return { pos: P(x + 15.78 + 0.05 * q, 5.10 + j * Math.sin(t * 71), -0.47 + j * Math.sin(t * 53)), target: P(x + 17.6, 4.72 + 0.002 * Math.sin(t * 61), -0.47), fov: 62 } as Pose; };
  // ---- cut open: the runway in section just outside the tyre's shoulder
  const ZC = WZ - 0.235, liftK = (t: number) => sm(t, word(tl, "problem1", "under", 2) - 0.2, word(tl, "problem1", "ground", 3.5) + 0.2);
  const liftPose = path([key(b.lift, P(GEAR.x + 0.10, 0.17, ZC - 1.50), P(GEAR.x + 0.06, 0.13, WZ), 31, lin), key(b.ride, P(GEAR.x + 0.15, 0.135, ZC - 0.72), P(GEAR.x + 0.125, 0.082, WZ), 31, IOS)], FL * 0.10); // ends on the front edge, where the water goes in
  const Section = (t: number, o: { a: number; v: number; lift: number; depth: number; bow: number; tilt: number; spin: number; groove?: boolean; h?: number }) => { const s = -o.v * (t - o.a), h = o.h ?? LOADED, M = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(GEAR.x, h + o.lift, WZ)); return (
    <World t={t} shift={s} blur={0} sea={null} groove={o.groove} flood={o.groove ? 0.0 : 0.9} mid={o.groove ? GEAR.x : undefined} look={[GEAR.x, 0, WZ]} shadowR={3} rainN={300} lights={false} env={0.9} zcut={ZC} splash={0}>
      <Slab shift={s} groove={o.groove} z={ZC} x={[GEAR.x - 1.3, GEAR.x + 1.3]} /><pointLight position={[GEAR.x + 0.5, -0.05, ZC - 1.0]} intensity={0.55} color="#F2F6FF" distance={4} decay={2} />
      <group position={[GEAR.x, h + o.lift, WZ]} rotation={[0, Math.PI, 0]}><group rotation={[0, 0, -o.tilt]}><PlaneWheel h={h} spin={o.spin} matrix={M} /></group></group><Jet S={S} at={[0, o.lift, 0]} only={[1]} spin={o.spin} spoilers={0.8} />
    </World>); };
  // ---- hydroplaning
  const ridePose = (t: number): Pose => { const q = t - b.ride; return { pos: P(-46 + 2 * q, 25 - 1.6 * q, -21 + 1.0 * q), target: P(4, 1.0, -0.5), fov: 38 } as Pose; };
  // ---- the storm over the airport; the window seat behind the wing; the tower
  const sockPose = path([key(b.sock, P(-55, 1.05, -21.0), P(-70, 4.3, -28.2), 42, lin), key(b.lift, P(-56, 0.95, -21.2), P(-70, 4.2, -28.0), 41, lin)], 0.010 * S);
  const SEAT: [number, number, number] = [-5.0, 4.93, -1.86], seatPose = (t: number): Pose => { const q = t - b.seat, j = 0.0016; return { pos: P(SEAT[0] - 0.36 + 0.02 * q, SEAT[1] + 0.12 + j * Math.sin(t * 63), SEAT[2] + 0.78 - 0.05 * q), target: P(SEAT[0] + 0.02, SEAT[1] - 0.02 + j * Math.sin(t * 47), SEAT[2]), fov: 50 } as Pose; };
  const TW: [number, number, number] = [-70, 26, -165], TA = 0.14, twx = (t: number) => -66 + 21 * (t - b.tower), towerPose = (t: number): Pose => { const q = t - b.tower; return { pos: P(TW[0] - 0.25, TW[1] + 1.66, TW[2] - 0.55 + 0.10 * q), target: P(-48 + 5 * q, -1, 0), fov: 41 } as Pose; };
  // ---- the car: his seat, then from above
  const carX = (t: number) => { const q = t - b.cartop + 1.6; return -14 + 13.5 * q - 0.5 * 1.0 * q * q; }, QUEUE = 40;
  const topPose = (t: number): Pose => { const q = t - b.cartop, x = carX(t); return { pos: P(x - 12.8 + 1.6 * q, 8.4 - 0.5 * q, -3.0), target: P(x + 8.0, 0.2, -0.3), fov: 46 } as Pose; };
  const sawZ = (t: number) => -0.22 * (t - b.saw), sawPose = path([key(b.saw, P(-0.24, 0.155, 0.92), P(0.05, 0.135, -0.1), 56, lin), key(b.across, P(-0.42, 0.30, 1.85), P(0.0, 0.10, -0.25), 50, lin)], FL * 0.05);
  const AX = -118, acrossPose = (t: number): Pose => { const q = t - b.across, u = q / (b.lines - b.across), y = 0.13 + 0.42 * u * u, z = -19.2 + 7.6 * q, dx = 0.30 * q; return { pos: P(AX + dx, y, z), target: P(AX + dx + 0.28, y - 0.13 - 0.35 * u * u, z + 3.2), fov: 52 } as Pose; };
  const OZ = -21;   // to the right of the caption, so its lights never sit behind a word
  const overX = (t: number) => -150 - 66 * (b.roll - 0.75 - t); // a plane comes in to land, right over the camera
  const linesPose = (t: number): Pose => { const q = t - b.lines, u = E(clamp(q / (b.roll - b.lines))); return { pos: P(-150 + 0.24 * q, 0.13 + 0.30 * u, 3.0 - 0.7 * q / 3.6), target: P(-153.2 + 0.24 * q, 0.015 + 0.13 * u, 2.5 - 0.7 * q / 3.6), fov: 50 } as Pose; };
  // ---- a wheel rolls over the lines; the water leaves through them, towards us
  const RV = 0.62, rollX = (t: number) => -1.45 + RV * (t - b.roll), shX = (t: number) => -0.30 + 0.34 * (t - b.shoot);
  const rollPose = path([key(b.roll, P(GEAR.x + 0.60, 0.46, WZ - 4.7), P(GEAR.x - 0.10, 0.66, WZ), 42, lin), key(b.shoot, P(GEAR.x + 0.10, 0.34, WZ - 3.9), P(GEAR.x - 0.12, 0.50, WZ), 42, lin)], FL * 0.4);
  const shootPose = path([key(b.shoot, P(GEAR.x - 0.52, 0.13, WZ - 1.70), P(GEAR.x - 0.20, 0.020, WZ - 0.3), 42, lin), key(b.jets, P(GEAR.x - 0.14, 0.11, WZ - 1.50), P(GEAR.x + 0.10, 0.015, WZ - 0.3), 42, lin)], FL * 0.12);
  const Rolling = (t: number, x: number, v: number, x0: number, o: { life: number; r: number; mist: number }) => { const c = GEAR.x + x; return (<World t={t} sea={null} lights={false} groove flood={0} sun={1.6} az={Math.PI / 2 + 0.42} look={[c, 0, WZ]} shadowR={4} env={0.9} splash={0} rainN={900}><group position={[0, 0.007, 0]}><Lines3D x={[-7, 9]} z={[WZ - 4.5, WZ + 20]} /><LineWater x={[c + 0.05, c + 8]} z={[WZ - 4.5, WZ + 20]} t={t} level={-0.0008} /><LineWater x={[c - 8, c]} z={[WZ - 4.5, WZ - 0.1]} t={-t} flow={1.6} level={-0.0042} />
    <LineJets t={t} cam={(o.life > 0.7 ? rollPose : shootPose)(t).pos.clone().divideScalar(S)} x0={x0 + GEAR.x} v={v} half={0.17} z={WZ - 0.20} life={o.life} r={o.r} /></group>
    <Jet S={S} at={[x, 0.007, 0]} spin={x / LOADED} spoilers={0.85} /><Plumes t={t} from={[-0.15, -0.10, -0.05, 0, 0.05, 0.10, 0.15].map((d) => ({ at: [c + d, 0.012, WZ - 0.24] as [number, number, number], v: [0, 0.42, -2.3] as [number, number, number], spread: 0.09 }))} back={0} n={30} life={0.6} size={0.09} op={o.mist} grow={2.4} color="#DCE7EC" /></World>); };
  // ---- the lines at work
  const touch = word(tl, "fix4", "ground", 1.4) - 0.22, drain = (t: number) => sm(t, b.jets + 0.45, touch); // 0 = riding on water, 1 = rubber on the ground
  const jetsPose = path([key(b.jets, P(GEAR.x + 0.14, 0.235, ZC - 0.98), P(GEAR.x + 0.02, -0.030, WZ), 31, lin), key(touch, P(GEAR.x + 0.09, 0.185, ZC - 0.66), P(GEAR.x + 0.01, -0.034, WZ), 31, IOS), key(b.stop, P(GEAR.x + 0.06, 0.175, ZC - 0.60), P(GEAR.x, -0.034, WZ), 31, lin)], FL * 0.06);
  const VJ = 0.42, jetsFrom = (s: number): Jetlet[] => { const ph = ((s % 0.038) + 0.038) % 0.038, l: Jetlet[] = []; for (let i = -5; i <= 5; i++) { const x = GEAR.x + i * 0.038 + ((ph - (GEAR.x % 0.038) + 0.076) % 0.038) + 0.003; if (Math.abs(x - GEAR.x) < 0.17) l.push({ at: [x, -0.0025, ZC - 0.002], v: [0, 0.05, -0.85] }); } return l; };
  const stX = (t: number) => { const D = b.split - b.stop + 0.25, u = clamp((t - b.stop) / D); return -52 - 15 * D * (1 - u) ** 2 * 0.62; }, stV = (t: number) => { const D = b.split - b.stop + 0.25; return 1 - clamp((t - b.stop) / D); };
  const stopPose = path([key(b.stop, P(8.4, 1.35, -15.5), P(-42, 3.0, -4.0), 38, lin), key(b.split, P(7.0, 1.15, -14.2), P(-40, 2.9, -3.4), 36, OUT)], FL);
  // ---- the loop: a runway without lines, then the second before frame 1
  const barePose = (t: number): Pose => { const q = t - b.bare; return { pos: P(-60 + 0.9 * q, 0.30 + 0.05 * q, -5.2), target: P(-72 + 0.9 * q, -0.55, -3.6), fov: 46 } as Pose; };
  // ---- same plane, same rain, one lens: above, a runway with the lines, below, one without. Both arrive together; one stops, one slides past the red lights
  const V0 = 31, X1 = -88, halt = word(tl, "payoff", "stops", 2.5) + 0.12, open = word(tl, "payoff", "without", 3) - 0.08, HD = halt - b.split, LD = b.end - b.split, topX = (t: number) => { const u = clamp((t - b.split) / HD); return X1 + V0 * HD * (u - u * u / 2); }, topV = (t: number) => 1 - clamp((t - b.split) / HD), lowX = (t: number) => { const q = t - b.split; return X1 + V0 * q - 0.5 * (2 * (V0 * LD - 86) / (LD * LD)) * q * q; };
  const splitPose = path([key(b.split, P(33.5, 8.8, -36.5), P(-37, 1.6, 0), 52, lin), key(halt, P(33.0, 8.5, -36), P(-25, 1.6, 0), 52, IOS), key(b.end, P(32.6, 8.3, -35.6), P(-15, 1.6, 0), 52, lin)], FL * 0.6);
  const Split = (t: number) => { const D = 960 * (1 - sm(t, open, b.end - 0.12)), x = topX(t), v = topV(t), y = lowX(t), on = sm(t, b.split + 0.15, b.split + 0.4), lens: Opt = { fm: 60, ap: 3, exposure: 1.2, streak: 0.4 };
    const lab = (text: string, at: React.CSSProperties, o: number) => <div style={{ position: "absolute", ...at, fontFamily: "Inter Tight, Inter, sans-serif", fontWeight: 700, fontSize: 54, letterSpacing: "-0.01em", color: "#fff", opacity: o, textShadow: "0 2px 5px rgba(0,0,0,.55), 0 3px 22px rgba(0,0,0,.6)" }}>{text}</div>;
    const world = (g: boolean, px: number, k: number) => <World t={t} groove={g} flood={g ? 0 : 1} look={[px + 4, 0, 0]} shadowR={26} rainN={1900}><group position={[px, 0, 0]}><Jet S={S} at={[0, 0, 0]} fanBlur={1} spoilers={0.85} spin={g ? -px / LOADED : 0.4} pitch={g ? -0.014 * Math.min(1, k * 4) : -0.012} />{k > 0.1 && <Wash t={t} v={12 + 12 * k} op={g ? 0.5 * k : 1} k={g ? 0.65 : 1} n={g ? 44 : 60} />}<Beams t={t} /></group></World>;
    return (<AbsoluteFill style={{ background: "#0E1530" }}>
      <div style={{ position: "absolute", left: 0, top: D, width: 1080, height: 1920 - D, overflow: "hidden" }}><div style={{ position: "absolute", left: 0, top: -D * 0.58, width: 1080, height: 1920 }}>{canvas(splitPose, world(false, y, 1), 0.02, lens)}</div></div>
      {D > 2 && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: D, overflow: "hidden" }}><div style={{ position: "absolute", left: 0, top: D - 960 - 375, width: 1080, height: 1920 }}>{canvas(splitPose, world(true, x, v), 0.02, lens)}</div></div>}
      {D > 2 && <div style={{ position: "absolute", left: 0, top: D - 3, width: 1080, height: 6, background: "#fff" }} />}
      {lab("With the lines", { left: 80, top: D - 96 }, on * clamp((D - 740) / 200))}{lab("Without the lines", { left: 80, top: D + 24 }, on * clamp((D - 780) / 150))}
    </AbsoluteFill>); };
  return {
    hook: { pose: hookPose, node: (t) => canvas(hookPose, HookWorld(t, hx(t)), 0.02, hookLens(30 - hx(t))) },
    chase: { pose: chasePose, node: (t) => canvas(chasePose, HookWorld(t, cx(t), null, false), 0.02, { fm: 66, ap: 3.2 }) },
    cockpit: { pose: ck, node: (t) => canvas(ck, <World t={t} field={false} look={[kx(t) + 16, 4.5, 0]} shadowR={3} rel={[-34, -8, 0]} rainNear={2.2}><group position={[kx(t), 0, 0]}><Cockpit t={t} speed={118 - 1.2 * (t - b.cockpit)} /></group></World>, 0.004, { fm: 40, ap: 2.6, exposure: 1.3 }) },
    sock: { pose: sockPose, node: (t) => canvas(sockPose, <World t={t} look={[-70, 0, -30]} shadowR={12} rainN={5200} wind={[0.6, -9.2, 5.2]}><group position={[-70, 0, -30.5]}><Windsock t={t} dir={Math.PI / 2 - 0.25} /></group></World>, 0.02, { fm: 13.5, ap: 5, exposure: 1.1 }) },
    lift: { pose: liftPose, node: (t) => { const k = liftK(t), o = { a: b.lift, v: 0.9, lift: 0.026 * k, depth: 0.020, bow: 0.055 + 0.03 * k, tilt: 0.035 * k, spin: 0.6 * (t - b.lift) * (1 - 0.7 * k) }; return canvas(liftPose, <>{Section(t, o)}<group scale={S}><group position={[GEAR.x, 0, 0]}><Wedge t={t} h={LOADED} R={TYRE_R} lift={o.lift} tilt={o.tilt} depth={o.depth} bow={o.bow} z={ZC} back={WZ + 0.3} flow={0.9 * (t - b.lift)} /></group></group></>, 0.004, { ap: 5, exposure: 1.3 }); } },
    ride: { pose: ridePose, node: (t) => canvas(ridePose, <World t={t} sea={null} shift={sh(t, b.ride)} blur={1} look={[2, 0, 0]} shadowR={24} wind={[-20, -9, 0]}><Jet S={S} spin={0.9} fanBlur={1} spoilers={0.85} pitch={-0.012} /><Wash t={t} v={36} n={60} /></World>, 0.02, { fm: 46, ap: 3 }) },
    seat: { pose: seatPose, node: (t) => canvas(seatPose, <World t={t} sea={null} shift={sh(t, b.ride)} blur={1} look={[2, 0, -8]} shadowR={24} rel={[-34, -8, 0]} rainNear={1.6} rainN={900} fog={0.0022}><Jet S={S} spin={0.9} fanBlur={1} spoilers={0.85} pitch={-0.012} hide={["Fuselage", "Door", "Cargo", "Antenna"]} /><Wash t={t} v={24} n={70} k={1.25} clear={[SEAT[0], SEAT[1], SEAT[2], 9]} /><group position={SEAT}><WindowSeat t={t} /></group></World>, 0.004, { fm: 9, ap: 4, exposure: 1.2, contrast: 1.5 }) },
    cartop: { pose: topPose, node: (t) => canvas(topPose, <Motorway S={S} t={t} look={[carX(t) + 4, 0, 0]} shadowR={14} queue={QUEUE}><HeroCar x={carX(t)} dive={0.028} spin={[0.4, 0.9, 0.2, 1.4]} t={t} driver={false} /><group position={[carX(t), 0, 0]}><Plumes t={t} from={[-1, 1].flatMap((s) => [1.57, -1.33].map((x) => ({ at: [x + 0.2, 0.04, s * 0.92] as [number, number, number], v: [2, 1.7, s * 3.0] as [number, number, number], spread: 0.22 })))} back={11} n={44} life={0.75} size={0.75} op={0.62} /></group></Motorway>, 0.02, { fm: 17, ap: 4.5, exposure: 1.2, glow: 0.3 }) },
    tower: { pose: towerPose, node: (t) => canvas(towerPose, <>{HookWorld(t, twx(t), <group position={TW} rotation={[0, TA, 0]}><Tower t={t} /></group>, true, 4.2)}</>, 0.02, { fm: 150, ap: 5, exposure: 1.3 }) },
    saw: { pose: sawPose, node: (t) => canvas(sawPose, <><Dusk S={S} look={[0, 0, 0]} shadowR={3} sunAz={1.05} exposure={0.85} env={0.55} sun={1.5} t={t} /><group scale={S}><group position={[0, 0.0072, 0]}><Lines3D x={[-90 * 0.038 + 0.016, 12 * 0.038 + 0.016]} z={[sawZ(b.across), 5]} wet={0.7} color="#8E8F8F" /><LineWater x={[-90 * 0.038 + 0.016, 12 * 0.038 + 0.016]} z={[0.05, 5]} t={t} level={-0.002} /><group position={[0, 0, sawZ(t)]}><Saw t={t} /></group><Plumes t={t} from={[-0.4, -0.2, 0, 0.2, 0.4].map((x) => ({ at: [x, 0.04, 0.14 + sawZ(t)] as [number, number, number], v: [0.05, 0.35, 0.5] as [number, number, number], spread: 0.4 }))} back={-0.0} n={14} life={0.8} size={0.17} op={0.16} color="#C9C6BC" /></group></group></>, 0.004, { ap: 5, exposure: 1.5, glow: 0.3 }, DAY) },
    across: { pose: acrossPose, node: (t) => canvas(acrossPose, <World t={t} groove flood={0} sun={0.6} az={Math.PI / 2 + 0.05} look={[AX, 0, -19.2 + 7.6 * (t - b.across) + 2]} shadowR={6} splash={0}><group position={[0, 0.007, 0]}><Lines3D x={[AX - 9, AX + 9]} z={[-22, 29]} /><LineWater x={[AX - 9, AX + 9]} z={[-22, 29]} t={t} level={-0.0008} /><PaintBars x={[AX - 9, AX + 9]} bars={[[-13.4, -11.6], [-0.45, 0.45], [9.0, 10.8], [15.6, 17.4]]} /></group></World>, 0.004, { fm: 1.6, ap: 3, exposure: 1.3 }) },
    lines: { pose: linesPose, node: (t) => canvas(linesPose, <World t={t} groove flood={0} sun={0.5} look={[-153, 0, 2]} shadowR={6} mid={-151.5} shadowNear={24} splash={0}><group position={[0, 0.007, 0]}><Lines3D x={[-166, -148]} z={[-14, 14]} cuts={28} /><LineWater x={[-166, -148]} z={[-14, 14]} cuts={28} t={t} level={-0.0008} /></group><group position={[overX(t), 7.5 + 0.045 * (-150 - overX(t)), OZ]}><Jet S={S} fanBlur={1} pitch={0.05} />{[-1, 1].map((q) => <Hot key={q} at={[6.2, 2.75, q * 3.0]} size={4.5} k={4} />)}<Hot at={[14.3, 1.75, 0]} size={3} k={3} /></group></World>, 0.004, { fm: 1.5, ap: 5, exposure: 1.3 }) },
    roll: { pose: rollPose, node: (t) => canvas(rollPose, Rolling(t, rollX(t), RV, rollX(b.roll) - RV * b.roll, { life: 0.72, r: 0.0010, mist: 0.035 }), 0.004, { ap: 4, exposure: 1.35 }) },
    shoot: { pose: shootPose, node: (t) => canvas(shootPose, Rolling(t, shX(t), 0.34, shX(b.shoot) - 0.34 * b.shoot, { life: 0.62, r: 0.00055, mist: 0.07 }), 0.004, { ap: 4, exposure: 1.4 }) },
    jets: { pose: jetsPose, node: (t) => { const q = drain(t), s = -VJ * (t - b.jets), lift = 0.026 * (1 - q), press = sm(t, b.jets + 0.15, b.jets + 0.6) * (1 - 0.75 * sm(t, touch - 0.1, touch + 0.5)); return canvas(jetsPose, <><group scale={S}><pointLight position={[GEAR.x + 0.35, 0.30, ZC - 0.55]} intensity={0.28} color="#DDE8F2" distance={2.2} decay={2} /></group>{Section(t, { a: b.jets, v: VJ, lift, depth: 0.003, bow: 0.01, tilt: 0.035 * (1 - q), spin: (VJ * Math.max(0, t - touch + 0.12)) / LOADED, groove: true })}<group scale={S}><Spouts shift={s} x0={GEAR.x} half={0.19} z={ZC} />{press > 0.02 && <Squirt t={t} from={jetsFrom(s).map((f) => ({ at: f.at, v: [0, 0.05, -0.85 * (0.35 + 0.65 * press)] as [number, number, number] }))} r={0.00062 * (0.35 + 0.65 * press)} />}<LineWater shift={s} x={[0.4, 1.9]} z={[ZC, ZC + 0.6]} level={0.0008} t={t} />{q < 0.999 && <group position={[GEAR.x, 0, 0]}><Wedge t={t} h={LOADED} R={TYRE_R} lift={lift} tilt={0.035 * (1 - q)} depth={0.020 * (1 - q) + 0.0006} bow={0.07 * (1 - q)} z={ZC} back={WZ + 0.3} flow={VJ * (t - b.jets)} vis={1 - sm(q, 0.80, 0.995)} /></group>}</group></>, 0.003, { ap: 5, exposure: 1.3 }); } },
    stop: { pose: stopPose, node: (t) => canvas(stopPose, <World t={t} groove flood={0} look={[stX(t) + 5, 0, 0]} shadowR={26}><group position={[stX(t), 0, 0]}><Jet S={S} spin={-stX(t) / LOADED} fanBlur={1} spoilers={0.85} pitch={-0.02 * sm(stV(t), 0, 0.35)} />{stV(t) > 0.12 && <Wash t={t} v={12} op={0.6 * stV(t)} k={0.6} />}<Beams t={t} /></group></World>, 0.02, { fm: 38, ap: 4, streak: 0.45 }) },
    bare: { pose: barePose, node: (t) => canvas(barePose, <World t={t} look={[-66, 0, -4]} shadowR={8} rainN={2600}><group position={[-330 + 34 * (t - b.bare), 0, 0]}><Jet S={S} fanBlur={1} spoilers={0.85} pitch={-0.012} /><Wash t={t} n={50} /><Beams t={t} k={1.3} /></group></World>, 0.01, { fm: 3.2, ap: 2.4, exposure: 1.3 }) },
    split: { pose: splitPose, node: Split },
  };
};
export const RunwayGroovesClip: React.FC<ExplainerProps> = (props) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, tl = props.timeline, b = beats(tl), sh = shots(tl, b), segs: Seg<Shot>[] = ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w], tr: TRN[w] ?? "cut" }));
  const shotOf = (q: number) => { let r: Shot = "hook"; for (const s of segs) if (q >= s.a) r = s.w; return r; }, it = word(tl, "hook", "it", 1.2);
  const titles = [{ from: 0, to: it, lines: ["This plane", "has [landed]."] }, { from: it - 0.02, to: tl.lines[1].start, lines: ["It [can't stop]."] }];
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#39424F" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["This plane", "has [landed]."]} titles={titles} question={["", ""]} labels={[]} brightLines={[]} followY={1130} followEnd={word(tl, "payoff", "without", 3) - 0.02} />;
};
