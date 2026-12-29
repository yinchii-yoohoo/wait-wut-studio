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
import { Coast, CoastProps, Drops, Jetlet, Hot, Lamp, Plumes, Wet } from "./ground";
import { BowWave, LineWater, Lines3D, Slab, Spouts, Squirt, Wedge } from "./props";
import { Cockpit } from "./cockpit";
import { CarInside, Motorway } from "./motorway";
import { Tower, WindowSeat, Windsock } from "./scenes";
import { DepthGauge, Morning, Saw, TestTrack } from "./machines";

const S = 1 / U, FL = 0.004 * S, E = Easing.inOut(Easing.cubic), OUT = Easing.out(Easing.cubic), IOS = Easing.inOut(Easing.sin);
const P = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
type Shot = "hook" | "chase" | "cockpit" | "wheels" | "still" | "sock" | "lift" | "ride" | "seat" | "carpov" | "cartop" | "tower" | "wall" | "drop" | "saw" | "lines" | "jets" | "grip" | "stop" | "gauge" | "track" | "bite" | "bare" | "slip";
const ORDER: Shot[] = ["hook", "chase", "cockpit", "wheels", "still", "sock", "lift", "ride", "seat", "carpov", "cartop", "tower", "wall", "drop", "saw", "lines", "jets", "grip", "stop", "gauge", "track", "bite", "bare", "slip"];
const TRN: Partial<Record<Shot, Seg<Shot>["tr"]>> = { hook: "none", lift: "push", carpov: "whipL", tower: "whipR", saw: "cut", gauge: "push", track: "whipL", bare: "whipR" };
type B = Record<Shot, number> & { end: number; deep: number };
const word = (tl: Timeline, id: string, w: string, fb = 0, nth = 0) => { const h = tl.lines.find((x) => x.id === id)?.words?.filter((x) => x.text.toLowerCase().replace(/[^a-z']/g, "").startsWith(w))[nth]; return h ? h.start : beatOf(tl, id) + fb; };
const beats = (tl: Timeline): B => { const a = (id: string) => beatOf(tl, id) - 0.05; return {
  hook: 0, chase: word(tl, "hook", "it", 1.2) - 0.05, cockpit: a("disaster"), wheels: a("constraint"), still: word(tl, "constraint", "they", 1.1) + 0.35, sock: a("problem1"), lift: word(tl, "problem1", "water", 1.1) + 0.2, ride: a("problem2"), seat: word(tl, "problem2", "the", 2.1) - 0.05, carpov: a("problem3"), cartop: word(tl, "problem3", "and", 2.5) - 0.25, tower: a("constraint2"), wall: word(tl, "constraint2", "the", 1.6) - 0.05, drop: a("fix1"), saw: word(tl, "fix1", "thin", 1.2) - 0.1, lines: word(tl, "fix1", "thousands", 3.1) - 0.35, jets: a("fix2"), grip: word(tl, "fix2", "the", 1.9, 1) - 0.05, stop: word(tl, "fix2", "and", 3.4) - 0.05, gauge: a("read"), track: word(tl, "read", "in", 2.4) - 0.1, bite: word(tl, "read", "about", 4.4) - 0.35, bare: a("payoff"), slip: word(tl, "payoff", "in", 1.4) - 0.1, end: tl.seconds, deep: word(tl, "read", "six", 0.7) }; };

const Fill: React.FC<{ at: [number, number, number]; k?: number }> = ({ at, k = 1 }) => <pointLight position={at} intensity={k} color="#EAF1FA" distance={7} decay={2} />;
type Env = { node: (t: number) => React.ReactNode; pose: (t: number) => Pose };
type Opt = Partial<FilmLook> & { /** what is sharp, metres from the lens (default: what the camera looks at) */ fm?: number }; // the lens and the film of one shot
const STORM: Opt = { exposure: 1.25, glow: 0.42, streak: 0.22, vignette: 0.55, sat: 1.05, shadow: "#15303F", high: "#FFD9B0" }, DAY: Opt = { exposure: 1.15, glow: 0.22, streak: 0.05, vignette: 0.45, sat: 0.95, shadow: "#24404A", high: "#FFE0B8" };
const Lens: React.FC<{ pose: (t: number) => Pose; o: Opt }> = ({ pose, o }) => { const f = useCurrentFrame(), { fps } = useVideoConfig(), p = pose(f / fps); return <Film {...o} focus={o.fm ? o.fm * S : p.pos.distanceTo(p.target)} />; };
const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, near = 0.02, o: Opt = {}, mood: Opt = STORM) => <AbsoluteFill><SceneCanvas pose={pose} shadows env={0} near={near} far={4e5} logDepth>{kids}<Lens pose={pose} o={{ ...mood, ...o }} /></SceneCanvas></AbsoluteFill>;
const key = (t: number, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, ease = E): K => ({ t, pos, tgt, fov, ease });
const World: React.FC<Partial<CoastProps> & { t: number; children?: React.ReactNode }> = (p) => <Coast S={S} {...p} />;
const NOSE = 13.77;
/** the water the plane throws up: fans off the outer wheels, a rooster tail between them, the nose wheel's own fan, mist behind */
const Wash: React.FC<{ t: number; v?: number; op?: number; k?: number; x?: number; n?: number }> = ({ t, v = 24, op = 1, k = 1, x = 0, n = 44 }) => {
  const side: Jetlet[] = [-1, 1].flatMap((s) => [{ at: [GEAR.x + 0.4, 0.05, s * 4.6] as [number, number, number], v: [3, 5.0, s * 9.5] as [number, number, number], spread: 0.20 }, { at: [GEAR.x + 0.4, 0.05, s * 4.6] as [number, number, number], v: [3, 2.2, s * 11] as [number, number, number], spread: 0.16 }]), mid: Jetlet[] = [-1, 1].map((s) => ({ at: [GEAR.x - 0.1, 0.1, s * 3.6], v: [2, 7.0, -s * 2.2], spread: 0.28 })), nose: Jetlet[] = [-1, 1].map((s) => ({ at: [NOSE, 0.05, s * 0.4], v: [3, 3.0, s * 5.2], spread: 0.22 }));
  return (<group position={[x, 0, 0]}><Plumes t={t} from={side} back={v} n={n} life={1.0} size={1.7 * k} op={0.62 * op} grow={1.6} /><Plumes t={t + 3} from={mid} back={v} n={n} life={1.25} size={1.9 * k} op={0.55 * op} grow={1.8} /><Plumes t={t + 5} from={nose} back={v} n={30} life={0.75} size={0.9 * k} op={0.55 * op} grow={1.3} /></group>);
};
/** landing lights on the wings, taxi light on the nose leg, beacon under the belly */
const Beams: React.FC<{ t: number; k?: number }> = ({ t, k = 1 }) => (<group>{[-1, 1].map((q) => <Hot key={q} at={[6.2, 2.75, q * 3.0]} size={4.0 * k} k={3.4} />)}<Hot at={[14.3, 1.75, 0]} size={2.6 * k} k={3} /><Lamp at={[3, 1.75, 0]} size={2.6} color="#FF3020" op={(t * 1.1) % 1 < 0.18 ? 0.9 : 0} />{[-1, 1].map((q) => <Lamp key={`n${q}`} at={[-3.2, 3.6, q * 17.6]} size={1.3} color={q < 0 ? "#FF3A2A" : "#3BE07A"} op={0.8} />)}</group>);
/** the sheet of water thrown forward and sideways off each main wheel */
const Bows: React.FC<{ t: number; h?: number; w?: number; which?: number[] }> = ({ t, h = 0.16, w = 0.6, which = [0, 1, 2, 3] }) => (<group>{which.map((i) => <group key={i} position={[GEAR.x + 0.10, 0, WHEELS[i][0] * (GEAR.z + WHEELS[i][1] * GEAR.d)]}><BowWave t={t + i * 0.4} h={h} w={w} /></group>)}</group>);
const A1 = WHEELS[0], WZ = A1[0] * (GEAR.z + A1[1] * GEAR.d); // the outer left wheel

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
  const wheelsPose = path([key(b.wheels, P(6.4, 0.75, -10.2), P(0.9, 1.05, -3.6), 37, lin), key(b.still, P(4.6, 0.62, -8.6), P(1.1, 0.80, -4.0), 34, lin)], 0.010 * S);
  const stillPose = path([key(b.still, P(2.35, 0.62, -6.3), P(1.10, 0.56, WZ), 33, lin), key(b.sock, P(1.95, 0.56, -6.05), P(1.12, 0.55, WZ), 32, lin)], 0.008 * S);
  const creep = (t: number) => 0.5 + 0.55 * (t - b.wheels);
  // ---- cut open: the runway in section just outside the tyre's shoulder
  const ZC = WZ - 0.235, liftK = (t: number) => sm(t, word(tl, "problem1", "under", 2) - 0.2, word(tl, "problem1", "ground", 3.5) + 0.2);
  const secPose = (a: number, z: number, near: number, x = 0) => path([key(a, P(GEAR.x + x + 0.10, 0.17, ZC - 1.55), P(GEAR.x + x + 0.05, 0.10, WZ), 31, lin), key(z, P(GEAR.x + x + 0.05, 0.10, ZC - near), P(GEAR.x + x + 0.03, 0.035, WZ), 31, IOS)], FL * 0.12);
  const liftPose = secPose(b.lift, b.ride, 0.84);
  const Section = (t: number, o: { a: number; v: number; lift: number; depth: number; bow: number; tilt: number; spin: number; groove?: boolean; h?: number }) => { const s = -o.v * (t - o.a), h = o.h ?? LOADED, M = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(GEAR.x, h + o.lift, WZ)); return (
    <World t={t} shift={s} blur={0} sea={null} groove={o.groove} flood={o.groove ? 0.0 : 0.9} look={[GEAR.x, 0, WZ]} shadowR={3} rainN={300} lights={false} env={0.9} zcut={ZC} splash={0}>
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
  const carX = (t: number) => { const q = t - b.carpov; return -14 + 13.5 * q - 0.5 * 1.0 * q * q; }, QUEUE = 40;
  const povPose = (t: number): Pose => { const x = carX(t), j = 0.0025; return { pos: P(x - 0.02, 1.185 + j * Math.sin(t * 67), 0.36), target: P(x + 5, 0.98 + j * 6 * Math.sin(t * 41), 0.16), fov: 58 } as Pose; };
  const topPose = (t: number): Pose => { const q = t - b.cartop, x = carX(t); return { pos: P(x - 12.8 + 1.6 * q, 8.4 - 0.5 * q, -3.0), target: P(x + 8.0, 0.2, -0.3), fov: 46 } as Pose; };
  // ---- the brake squeezed shut on a wheel that has stopped, and the wall of water in front of the rubber
  const wallPose = path([key(b.wall, P(3.3, 0.20, WZ - 0.30), P(1.3, 0.34, WZ + 0.02), 32, lin), key(b.drop, P(2.8, 0.17, WZ - 0.22), P(1.3, 0.30, WZ + 0.02), 32, lin)], 0.005 * S);
  // ---- look down
  const dropPose = (t: number): Pose => { const u = E(clamp((t - b.drop - 0.25) / 1.0)), q = t - b.drop; return { pos: P(-160 - 1.6 * q - 1.5 * u, 6.2 - 5.72 * u, 3.4 - 0.6 * u), target: P(-160 - 26 * (1 - u) - 2.0 * u - 1.5 * u - 1.6 * q, 2.2 * (1 - u), 2.2 * (1 - u) + 2.3 * u), fov: 44 } as Pose; };
  const sawPose = path([key(b.saw, P(-2.35, 0.95, 3.15), P(-0.12, 0.60, -0.35), 41, lin), key(b.lines, P(-1.65, 0.62, 2.30), P(-0.05, 0.40, -0.25), 41, lin)], FL * 0.4);
  const linesPose = (t: number): Pose => { const q = t - b.lines; return { pos: P(-118 - 0.9 * q, 0.15, 2.6), target: P(-119.6 - 0.9 * q, 0.010, 2.15), fov: 44 } as Pose; };
  // ---- the lines at work
  const jetsPose = path([key(b.jets, P(GEAR.x + 0.16, 0.115, ZC - 0.62), P(GEAR.x + 0.02, 0.028, WZ), 30, lin), key(b.grip, P(GEAR.x + 0.08, 0.080, ZC - 0.44), P(GEAR.x, 0.014, WZ), 30, IOS)], FL * 0.06);
  const VJ = 0.42, jetsFrom = (s: number): Jetlet[] => { const ph = ((s % 0.038) + 0.038) % 0.038, l: Jetlet[] = []; for (let i = -5; i <= 5; i++) { const x = GEAR.x + i * 0.038 + ((ph - (GEAR.x % 0.038) + 0.076) % 0.038) + 0.003; if (Math.abs(x - GEAR.x) < 0.17) l.push({ at: [x, -0.0025, ZC - 0.002], v: [0, 0.05, -0.85] }); } return l; };
  const gripPose = path([key(b.grip, P(2.75, 0.30, -5.75), P(1.22, 0.36, WZ), 36, lin), key(b.stop, P(2.45, 0.24, -5.45), P(1.22, 0.30, WZ), 35, lin)], 0.006 * S);
  const gSpin = (t: number) => { return 0.95 * (t - b.grip); };
  const stX = (t: number) => { const D = b.gauge - b.stop + 0.25, u = clamp((t - b.stop) / D); return -52 - 15 * D * (1 - u) ** 2 * 0.62; }, stV = (t: number) => { const D = b.gauge - b.stop + 0.25; return 1 - clamp((t - b.stop) / D); };
  const stopPose = path([key(b.stop, P(8.4, 1.35, -15.5), P(-42, 3.0, -4.0), 38, lin), key(b.gauge, P(7.0, 1.15, -14.2), P(-40, 2.9, -3.4), 36, OUT)], FL);
  // ---- six millimetres
  const gaugePose = path([key(b.gauge, P(0.075, 0.110, -0.36), P(0.0, 0.052, 0), 27, lin), key(b.deep + 0.1, P(0.035, 0.068, -0.262), P(0, 0.040, 0), 29, IOS), key(b.track, P(0.026, 0.054, -0.232), P(0, 0.034, 0), 29, lin)], FL * 0.012);
  // ---- NASA's test: the wheel rides at x = 0, the strip slides under it; the lines begin at `edge`
  const VT = 26, hitT = word(tl, "read", "ten", 4.8), VS = 0.55, tsh = (t: number) => (t < b.bite ? -VT * (t - b.track) : -VT * (b.bite - b.track) - VS * (t - b.bite)), edge = -tsh(hitT) + 0.05, grips = (t: number) => sm(t, hitT, hitT + 0.14), tSpin = (t: number) => { const q = Math.max(0, t - hitT); return 0.12 * (t - b.track) + (VS / 0.552) * Math.max(0, q - 0.12 * (1 - Math.exp(-q / 0.12))); };
  const trackPose = path([key(b.track, P(8.2, 1.25, -7.6), P(0.2, 1.35, 0.2), 42, lin), key(b.bite, P(6.2, 0.95, -6.0), P(0.1, 1.05, 0.1), 40, lin)], 0.010 * S), bitePose = path([key(b.bite, P(2.7, 0.50, -2.35), P(0.05, 0.52, 0), 40, lin), key(b.bare, P(2.45, 0.42, -2.15), P(0.0, 0.50, 0), 40, lin)], 0.008 * S);
  const Track = (t: number) => { const g = grips(t), h = 0.552 - 0.006 * g, up = 0.018 * (1 - g), j = Math.exp(-Math.max(0, t - hitT) * 5) * Math.sin(Math.max(0, t - hitT) * 34) * (t > hitT ? 1 : 0), Mx = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(0, h + up, 0)); return (<><Morning S={S} look={[0, 0.4, 0]} shadowR={5} sunAz={3.9} exposure={0.95} env={0.75} fog={0.006} /><group scale={S}>
    <Wet S={S} t={t} size={[300, 7.6]} at={[0, 0, 0]} shift={tsh(t)} blur={t < b.bite ? 0.6 : 0} concrete flood={1} paint={false} rain={0} groove from={edge} color="#C9CAC6" gloss={0.62} />{t >= b.bite - 0.2 && g < 0.97 && <BowWave t={t} h={0.13 * (1 - 0.75 * g)} w={0.55} />}<TestTrack axle={h + up} jolt={j} shift={tsh(t)} /><group position={[0, h + up, 0]} rotation={[0, Math.PI, 0]}><PlaneWheel h={h} spin={tSpin(t)} matrix={Mx} /></group>
    <Plumes t={t} from={[-1, 1].map((s) => ({ at: [0.18, 0.04, s * 0.24] as [number, number, number], v: [1.5, 2.6 - 1.6 * g, s * (4.0 - 2.6 * g)] as [number, number, number], spread: 0.22 }))} back={t < b.bite ? 14 : 3} n={56} life={t < b.bite ? 0.6 : 0.5} size={t < b.bite ? 0.62 : 0.36} op={(t < b.bite ? 0.8 : 0.42) * (1 - 0.6 * g)} color="#EFF4F7" /><Drops t={t} from={[-1, 1].map((s) => ({ at: [0.2, 0.03, s * 0.24] as [number, number, number], v: [1, 1.8, s * 2.6] as [number, number, number] }))} back={t < b.bite ? 8 : 1.5} n={120} r={0.0036} /></group></>); };
  // ---- the loop: a runway without lines, then the second before frame 1
  const barePose = (t: number): Pose => { const q = t - b.bare; return { pos: P(-26 + 1.2 * q, 0.34, -3.0), target: P(-6 + 1.2 * q, 0.10, -1.2), fov: 38 } as Pose; };
  const TAU = (t: number) => t - b.end, slx = (T: number) => X0 + 23 * T - 7 * T * T, slP = path([key(b.slip - b.end, P(76, 3.4, -17), P(-40, 3.4, -1.2), 26, lin), key(0, F0.pos, F0.tgt, F0.fov, Easing.out(Easing.sin))], FL), slipPose = (t: number) => slP(TAU(t));
  return {
    hook: { pose: hookPose, node: (t) => canvas(hookPose, HookWorld(t, hx(t)), 0.02, hookLens(30 - hx(t))) },
    chase: { pose: chasePose, node: (t) => canvas(chasePose, HookWorld(t, cx(t), null, false), 0.02, { fm: 66, ap: 3.2 }) },
    cockpit: { pose: ck, node: (t) => canvas(ck, <World t={t} field={false} look={[kx(t) + 16, 4.5, 0]} shadowR={3} rel={[-34, -8, 0]} rainNear={2.2}><group position={[kx(t), 0, 0]}><Cockpit t={t} speed={118 - 1.2 * (t - b.cockpit)} /></group></World>, 0.004, { fm: 40, ap: 2.6, exposure: 1.3 }) },
    wheels: { pose: wheelsPose, node: (t) => canvas(wheelsPose, <World t={t} sea={null} shift={sh(t, b.wheels)} blur={1} look={[2, 0, -3]} shadowR={12} wind={[-30, -8, 0]}><Jet S={S} spin={creep(t)} fanBlur={1} spoilers={0.85} pitch={-0.012} /><Bows t={t} h={0.20} /><Wash t={t} v={30} op={0.8} n={56} /></World>, 0.02, { ap: 7 }) },
    still: { pose: stillPose, node: (t) => canvas(stillPose, <World t={t} sea={null} shift={sh(t, b.wheels)} blur={1} look={[1, 0, -4]} shadowR={4} wind={[-30, -8, 0]} rainN={900}><Jet S={S} spin={creep(t)} fanBlur={1} spoilers={0.85} pitch={-0.012} /><Fill at={[2.6, 1.0, -6.4]} k={2.2} /><Bows t={t} which={[0]} h={0.18} /><Wash t={t} v={30} op={0.5} k={0.6} /></World>, 0.02, { ap: 9 }) },
    sock: { pose: sockPose, node: (t) => canvas(sockPose, <World t={t} look={[-70, 0, -30]} shadowR={12} rainN={5200} wind={[0.6, -9.2, 5.2]}><group position={[-70, 0, -30.5]}><Windsock t={t} dir={Math.PI / 2 - 0.25} /></group></World>, 0.02, { fm: 13.5, ap: 5, exposure: 1.1 }) },
    lift: { pose: liftPose, node: (t) => { const k = liftK(t), o = { a: b.lift, v: 0.9, lift: 0.026 * k, depth: 0.020, bow: 0.055 + 0.03 * k, tilt: 0.035 * k, spin: 0.6 * (t - b.lift) * (1 - 0.7 * k) }; return canvas(liftPose, <>{Section(t, o)}<group scale={S}><group position={[GEAR.x, 0, 0]}><Wedge t={t} h={LOADED} R={TYRE_R} lift={o.lift} tilt={o.tilt} depth={o.depth} bow={o.bow} z={ZC} back={WZ + 0.3} flow={0.9 * (t - b.lift)} /></group></group></>, 0.004, { ap: 5, exposure: 1.3 }); } },
    ride: { pose: ridePose, node: (t) => canvas(ridePose, <World t={t} sea={null} shift={sh(t, b.ride)} blur={1} look={[2, 0, 0]} shadowR={24} wind={[-20, -9, 0]}><Jet S={S} spin={0.9} fanBlur={1} spoilers={0.85} pitch={-0.012} /><Wash t={t} v={36} n={60} /></World>, 0.02, { fm: 46, ap: 3 }) },
    seat: { pose: seatPose, node: (t) => canvas(seatPose, <World t={t} sea={null} shift={sh(t, b.ride)} blur={1} look={[2, 0, -8]} shadowR={24} rel={[-34, -8, 0]} rainNear={1.6} rainN={900} fog={0.0022}><Jet S={S} spin={0.9} fanBlur={1} spoilers={0.85} pitch={-0.012} hide={["Fuselage", "Door", "Cargo", "Antenna"]} /><Wash t={t} v={24} n={70} k={1.25} /><group position={SEAT}><WindowSeat t={t} /></group></World>, 0.004, { fm: 9, ap: 4, exposure: 1.2, contrast: 1.5 }) },
    carpov: { pose: povPose, node: (t) => canvas(povPose, <Motorway S={S} t={t} look={[carX(t) + 4, 0, 0]} queue={QUEUE} rel={[-13, -9, 0]} near={2.6}><CarInside x={carX(t)} t={t} /></Motorway>, 0.01, { fm: 45, ap: 5, exposure: 1.35 }) },
    cartop: { pose: topPose, node: (t) => canvas(topPose, <Motorway S={S} t={t} look={[carX(t) + 4, 0, 0]} shadowR={14} queue={QUEUE}><HeroCar x={carX(t)} dive={0.028} spin={[0.4, 0.9, 0.2, 1.4]} t={t} driver={false} /><group position={[carX(t), 0, 0]}><Plumes t={t} from={[-1, 1].flatMap((s) => [1.57, -1.33].map((x) => ({ at: [x + 0.2, 0.04, s * 0.92] as [number, number, number], v: [2, 1.7, s * 3.0] as [number, number, number], spread: 0.22 })))} back={11} n={44} life={0.75} size={0.75} op={0.62} /></group></Motorway>, 0.02, { fm: 17, ap: 4.5, exposure: 1.4 }) },
    tower: { pose: towerPose, node: (t) => canvas(towerPose, <>{HookWorld(t, twx(t), <group position={TW} rotation={[0, TA, 0]}><Tower t={t} /></group>, true, 4.2)}</>, 0.02, { fm: 150, ap: 5, exposure: 1.3 }) },
    wall: { pose: wallPose, node: (t) => canvas(wallPose, <World t={t} sea={null} shift={sh(t, b.wall, 9)} blur={0.15} look={[1, 0, -4]} shadowR={4} rainN={800}><Jet S={S} spin={0.62} spoilers={0.85} at={[0, 0.02, 0]} />{[WZ, WZ + 2 * GEAR.d].map((z, i) => <group key={z} position={[GEAR.x + 0.12, 0, z]}><BowWave t={t + i * 0.4} h={0.17 + 0.05 * sm(t, b.wall, b.drop)} w={0.60} /></group>)}<Drops t={t} from={[-1, 1].map((s) => ({ at: [1.45, 0.12, WZ + s * 0.25] as [number, number, number], v: [0.6, 1.9, s * 1.8] as [number, number, number] }))} back={1.5} n={150} r={0.0032} /><Plumes t={t} from={[-1, 1].map((s) => ({ at: [1.4, 0.05, WZ + s * 0.24] as [number, number, number], v: [0.5, 1.8, s * 2.2] as [number, number, number] }))} back={5} n={34} life={0.5} size={0.4} op={0.4} /></World>, 0.006, { ap: 7, exposure: 1.35 }) },
    drop: { pose: dropPose, node: (t) => canvas(dropPose, <World t={t} groove flood={0} sun={0.12} gloss={0.75} look={[-162, 0, 2.5]} shadowR={5}></World>, 0.004, { ap: 3 }) },
    saw: { pose: sawPose, node: (t) => canvas(sawPose, <><Dusk S={S} look={[0, 0, 0]} shadowR={3} sunAz={1.05} exposure={0.85} env={0.55} sun={1.5} t={t} /><group scale={S}><group position={[0, 0.0072, 0]}><Lines3D x={[-90 * 0.038 + 0.016, 12 * 0.038 + 0.016]} z={[0, 5]} wet={0.5} color="#8E8F8F" /><Saw t={t} /><Plumes t={t} from={[-0.4, -0.2, 0, 0.2, 0.4].map((x) => ({ at: [x, 0.04, 0.14] as [number, number, number], v: [0.05, 0.35, 0.5] as [number, number, number], spread: 0.4 }))} back={-0.0} n={14} life={0.8} size={0.17} op={0.16} color="#C9C6BC" /></group></group></>, 0.004, { ap: 6 }, DAY) },
    lines: { pose: linesPose, node: (t) => canvas(linesPose, <World t={t} groove flood={0} sun={0.42} look={[-118, 0, 2]} shadowR={5}><group position={[0, 0.007, 0]}><Lines3D x={[-128, -117]} z={[-1.2, 5]} /><LineWater x={[-128, -117]} z={[-1.2, 5]} t={t} /></group></World>, 0.004, { fm: 1.3, ap: 3.5, exposure: 1.35 }) },
    jets: { pose: jetsPose, node: (t) => { const s = -VJ * (t - b.jets); return canvas(jetsPose, <>{Section(t, { a: b.jets, v: VJ, lift: 0, depth: 0.003, bow: 0.01, tilt: 0, spin: (VJ * (t - b.jets)) / LOADED, groove: true })}<group scale={S}><Spouts shift={s} x0={GEAR.x} half={0.19} z={ZC} /><Squirt t={t} from={jetsFrom(s)} /><LineWater shift={s} x={[0.4, 1.9]} z={[ZC, ZC + 0.6]} level={0.0004} t={t} /></group></>, 0.003, { ap: 5, exposure: 1.3 }); } },
    grip: { pose: gripPose, node: (t) => canvas(gripPose, <World t={t} sea={null} groove flood={0} shift={-0.545 * gSpin(t)} blur={0} look={[1, 0, -4]} shadowR={4} rainN={900}><Fill at={[3.2, 0.9, -6.0]} k={2.6} /><Jet S={S} spin={gSpin(t)} fanBlur={1} spoilers={0.85} pitch={-0.02} /><group position={[0, 0.0066, 0]}><Lines3D shift={-0.545 * gSpin(t)} x={[0.2, 3.4]} z={[-6.4, -2.2]} /><LineWater shift={-0.545 * gSpin(t)} x={[0.2, 3.4]} z={[-6.4, -2.2]} t={t} /></group><Drops t={t} from={[-1, 1].map((s) => ({ at: [GEAR.x + 0.05, 0.004, WZ + s * 0.22] as [number, number, number], v: [0, 0.35, s * 1.0] as [number, number, number], spread: 0.35 }))} back={0.3} n={70} life={0.25} r={0.0016} /></World>, 0.02, { ap: 8 }) },
    stop: { pose: stopPose, node: (t) => canvas(stopPose, <World t={t} groove flood={0} look={[stX(t) + 5, 0, 0]} shadowR={26}><group position={[stX(t), 0, 0]}><Jet S={S} spin={-stX(t) / LOADED} fanBlur={1} spoilers={0.85} pitch={-0.02 * sm(stV(t), 0, 0.35)} />{stV(t) > 0.12 && <Wash t={t} v={12} op={0.6 * stV(t)} k={0.6} />}<Beams t={t} /></group></World>, 0.02, { fm: 38, ap: 4, streak: 0.45 }) },
    gauge: { pose: gaugePose, node: (t) => canvas(gaugePose, <World t={t} groove flood={0} look={[0, 0, 0]} shadowR={0.6} rainN={200} lights={false} sea={null} rainNear={0.5} env={0.9} zcut={0} splash={0}><pointLight position={[0.10, 0.16, -0.30]} intensity={0.09} color="#FFF4E2" distance={1.2} decay={2} /><Slab shift={-0.003} groove z={0} x={[-0.4, 0.4]} /><group position={[0, 0.0001, 0]}><Lines3D shift={-0.003} x={[-0.6, 0.6]} z={[0.0002, 2.2]} /><LineWater shift={-0.003} x={[-0.6, 0.6]} z={[0.012, 2.2]} t={t} /></group><group position={[0, 0, 0.0068]}><DepthGauge d={0.006 * sm(t, b.gauge + 0.25, b.deep + 0.25)} /></group></World>, 0.002, { ap: 11, exposure: 1.15 }) },
    track: { pose: trackPose, node: (t) => canvas(trackPose, Track(t), 0.02, { ap: 5 }, DAY) },
    bite: { pose: bitePose, node: (t) => canvas(bitePose, Track(t), 0.02, { ap: 8 }, DAY) },
    bare: { pose: barePose, node: (t) => canvas(barePose, <World t={TAU(t)} look={[-15, 0, 0]} shadowR={8} rainN={2200} />, 0.02, { fm: 7, ap: 7 }) },
    slip: { pose: slipPose, node: (t) => canvas(slipPose, HookWorld(TAU(t), slx(TAU(t))), 0.02, hookLens(30 - slx(TAU(t)))) },
  };
};
export const RunwayGroovesClip: React.FC<ExplainerProps> = (props) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, tl = props.timeline, b = beats(tl), sh = shots(tl, b), segs: Seg<Shot>[] = ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w], tr: TRN[w] ?? "cut" }));
  const shotOf = (q: number) => { let r: Shot = "hook"; for (const s of segs) if (q >= s.a) r = s.w; return r; }, it = word(tl, "hook", "it", 1.2);
  const titles = [{ from: 0, to: it, lines: ["This plane", "has [landed]."] }, { from: it - 0.02, to: tl.lines[1].start, lines: ["It [can't stop]."] }];
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#39424F" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["This plane", "has [landed]."]} titles={titles} question={["", ""]} labels={[]} brightLines={[]} />;
};
