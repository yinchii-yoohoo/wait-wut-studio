// "Train wheels are cones" (train-wheels, 24 Dec 2026). Event chain + tyre pattern (GUIDEBOOK 23, 26), look v3.
// hook/disaster: simulated crash on plain wheels -> two tin cans; constraint: the plain wheel grows a lip; problem1/2: on a tight
// bend the lip grinds, then climbs over the rail and the wheels come off (a straight wheel must never look fine on a bend); fix1: the wheel grows its slope -> two paper cups steer themselves; read: the axle slides out,
// fat part / thin part; fix2: it turns itself; problem3: wobble; payoff: the shock absorber, then plain wheels again -> frame 1.
// The cups follow cone kinematics; the slope on the explain wheel is drawn about 3.5 times steeper (labelled on screen).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, Seg } from "../common/cuts";
import { U } from "../common/world";
import { bodyPos, DerailFx, DerailTrain } from "./Derail";
import { crashCam, CRASH_BLADES, Outdoors, RailWorld, Trees } from "./DerailTest";
import { Chips, DemoTrack, mkTrack, RAILHALF, runOff, Sparks, Trail } from "./demo";
import { BogieFrame, CarBody, CZ } from "./train";
import { YW } from "./track";
import { CUPS, CupTable, LIP, mix, PLAIN, radius, REAL, SHOW, T as TR0, TinCans, toy, WheelSet, WheelSpec } from "./wheels";

const S = 1 / U;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sm = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const cam = (p: THREE.Vector3, g: THREE.Vector3, fov: number): Pose => ({ pos: p.clone().multiplyScalar(S), target: g.clone().multiplyScalar(S), fov });

type Shot = "crash" | "cans" | "roll" | "lip" | "outer" | "climb" | "cone" | "cups" | "slide" | "fat" | "thin" | "turn" | "wobble" | "sway" | "damper" | "swap" | "loop";
type B = Record<Shot, number> & { end: number; drop: number; tin: number; lipW: number; climbW: number; further: number; share: number; secretly: number; slides: number; more: number; wob: number; too: number; swapW: number };
const word = (tl: Timeline, id: string, w: string, fb: number) => { const h = tl.lines.find((x) => x.id === id)?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z]/g, "").startsWith(w)); return h ? h.start : fb; };
const beats = (tl: Timeline): B => {
  const o = (id: string) => beatOf(tl, id), g = 0.12;
  const cups = word(tl, "fix1", "like", o("fix1") + 2.4) - 0.08, fat = word(tl, "read", "one", o("read") + 2.4) - 0.06, thin = word(tl, "read", "the", 0), oth = tl.lines.find((x) => x.id === "read")?.words?.filter((w) => w.text === "the").pop()?.start ?? thin;
  const swap = word(tl, "payoff", "but", o("payoff") + 2.5) - 0.08;
  return { crash: 0, cans: o("disaster") - g, roll: word(tl, "disaster", "so", o("disaster") + 3.6) - 0.06, drop: (tl.lines.find((x) => x.id === "disaster")?.words?.slice(-1)[0]?.start ?? o("constraint") - 0.6) + 0.12, lip: o("constraint") - g, outer: o("problem1") - g, climb: o("problem2") - g, cone: o("fix1") - g, cups, slide: o("read") - g, fat, thin: oth - 0.06, turn: o("fix2") - g, wobble: o("problem3") - g, sway: word(tl, "problem3", "make", o("problem3") + 2.2) - 0.05, damper: o("payoff") - g, swap, loop: word(tl, "payoff", "tin", swap + 1.4) - 0.25, end: tl.seconds,
    tin: word(tl, "disaster", "tin", o("disaster") + 2), lipW: word(tl, "constraint", "lip", o("constraint") + 0.8), climbW: word(tl, "problem2", "climb", o("problem2") + 1.7), further: word(tl, "problem1", "further", o("problem1") + 2.1), share: word(tl, "problem1", "share", o("problem1") + 3.4), secretly: word(tl, "fix1", "secretly", o("fix1") + 1.3), slides: word(tl, "read", "slides", o("read") + 1.2), more: word(tl, "fix2", "more", o("fix2") + 1.5), wob: word(tl, "problem3", "wobble", o("problem3") + 2.6), too: word(tl, "payoff", "too", o("payoff") + 2.1), swapW: word(tl, "payoff", "swap", swap + 0.2) };
};
const ORDER: Shot[] = ["crash", "cans", "roll", "lip", "outer", "climb", "cone", "cups", "slide", "fat", "thin", "turn", "wobble", "sway", "damper", "swap", "loop"];
const TRN: Record<Shot, Seg<Shot>["tr"]> = { crash: "none", cans: "cut", roll: "cut", lip: "whipL", outer: "whipR", climb: "cut", cone: "whipL", cups: "cut", slide: "whipL", fat: "cut", thin: "cut", turn: "whipL", wobble: "whipR", sway: "cut", damper: "whipL", swap: "cut", loop: "cut" };
const segments = (b: B): Seg<Shot>[] => ORDER.map((w) => ({ w, a: w === "crash" ? -1 : b[w], tr: TRN[w] }));

export const T_CRASH = 0.5; // simulation time on frame 1
// ---------- explain bends ----------
const TIGHT = mkTrack(10, -140, 26), BEND = mkTrack(20, -140, 40);
/** a wheelset on a track: distance s, sideways slip y (+ = outwards), nose turned by psi */
const OnTrack: React.FC<{ trk: typeof BEND; s: number; y?: number; psi?: number; spec: WheelSpec; fresh?: boolean; paint?: number; rings?: { kl: number; kr: number } }> = ({ trk, s, y = 0, psi = 0, spec, fresh, rings, paint }) => {
  const rr = radius(spec, -y), rl = radius(spec, y), p = trk.sd(s, y, (rr + rl) / 2);
  return (<group position={p} rotation={[0, trk.head(s) - psi, 0]}><group rotation={[-Math.atan2(rr - rl, 2 * YW), 0, 0]}><WheelSet spec={spec} fresh={fresh} paint={paint} angle={s / TR0} rings={rings ? { r: -y, l: y, ...rings } : undefined} /></group></group>);
};
const DELTA = (TR0 * YW) / (BEND.R * SHOW.slope); // the slip at which both wheels roll freely on this bend
const CANT = Math.atan(SHOW.slope);

// ---------- a running train with a wobble ----------
const Damper: React.FC<{ dx: number }> = ({ dx }) => { // yaw shock absorber, body bracket at x = -0.62, bogie bracket at x = 0.42 + dx
  const o = useMemo(() => ({ y: new THREE.MeshPhysicalMaterial({ color: "#F2B21B", roughness: 0.35, clearcoat: 0.6 }), rod: new THREE.MeshStandardMaterial({ color: "#E3E6E9", metalness: 1, roughness: 0.12 }), dk: new THREE.MeshStandardMaterial({ color: "#2B2E33", roughness: 0.6, metalness: 0.4 }) }), []);
  const a = -0.62, b = 0.5 + dx, z = 1.27, y = 0.2;
  const cyl = (x0: number, x1: number, r: number, m: THREE.Material) => <mesh position={[(x0 + x1) / 2, y, z]} rotation={[0, 0, Math.PI / 2]} material={m} castShadow><cylinderGeometry args={[r, r, x1 - x0, 36]} /></mesh>;
  return (<group>
    {cyl(a + 0.05, a + 0.6, 0.07, o.y)}{cyl(a + 0.02, a + 0.06, 0.05, o.dk)}{cyl(a + 0.6, a + 0.63, 0.055, o.dk)}{cyl(a + 0.6, b, 0.026, o.rod)}
    {[a, b].map((x) => <mesh key={x === a ? 0 : 1} position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]} material={o.dk} castShadow><cylinderGeometry args={[0.06, 0.06, 0.12, 24]} /></mesh>)}
    <mesh position={[a, y + 0.13, z - 0.05]} material={o.dk} castShadow><boxGeometry args={[0.12, 0.26, 0.05]} /></mesh>
  </group>);
};
type Hunt = (t: number, phase: number) => { y: number; psi: number };
/** cars on the straight; s = centre of the front car */
const RunTrain: React.FC<{ s: number; t: number; cars?: number; hunt: Hunt; spec?: WheelSpec; damper?: boolean; sway?: number }> = ({ s, t, cars = 3, hunt, spec = REAL, damper, sway = 1 }) => (
  <group>
    {new Array(cars).fill(0).map((_, c) => {
      const cx = s - c * 20.7, h1 = hunt(t, c * 1.9), h2 = hunt(t, c * 1.9 + 1.1);
      const yb = ((h1.y + h2.y) / 2) * sway;
      return (
        <group key={c}>
          <group position={[cx, 0, yb]} rotation={[-yb * 0.55, -((h1.y - h2.y) * sway) / 14, 0]}><group position={[0, CZ, 0]}><CarBody nose={c === 0} tail={c === cars - 1} /></group></group>
          {[h1, h2].map((h, k) => (
            <group key={k} position={[cx + (k ? -7 : 7), 0, h.y]} rotation={[0, -h.psi, 0]}>
              <group position={[0, 0.55, 0]}><BogieFrame />{damper ? <group position={[0, 0, 0]}><Damper dx={-h.psi * 1.27} /></group> : null}</group>
              {[1.25, -1.25].map((x) => <group key={x} position={[x, TR0, 0]}><WheelSet spec={spec} angle={cx / TR0} /></group>)}
            </group>
          ))}
        </group>
      );
    })}
  </group>
);

const cupsU = (t: number) => toy(CUPS[Math.max(0, Math.min(CUPS.length - 1, Math.round(t * 480)))].u);
const TABLE = V3(-40, -0.98, 9.2);

type Env = { pose: (t: number) => Pose; node: (t: number) => React.ReactNode; labels?: PinnedLabel[] };
const shots = (b: B, seconds: number): Record<Shot, Env> => {
  const canvas = (pose: (t: number) => Pose, kids: React.ReactNode) => <SceneCanvas pose={pose} shadows env={0} far={4e5} near={0.008} logDepth>{kids}</SceneCanvas>;
  const crashPose = (T: number): Pose => { const q = crashCam(T); return cam(q.pos, q.target, q.fov); };
  const crash = (pose: (t: number) => Pose, T: number) => { const c = bodyPos("car0", T); return canvas(pose, <RailWorld t={T} sunAt={V3(c.x + 2, 0, c.z + 3)} near={[-50, 112]} blades={CRASH_BLADES}><Trees /><DerailTrain t={T} /><DerailFx t={T} /></RailWorld>); };
  // --- tin cans: a brand-new plain wheelset rolling towards us on the straight
  const canS = (t: number) => -60 + (t - b.cans) * 0.62;
  const canPose = (t: number) => { const s = canS(t), u = sm(t, b.cans, b.roll); return cam(V3(s + 4.5 - 0.5 * u, 0.95, 2.6 - 0.2 * u), V3(s, 0.42, 0.03), 41 - 3 * u); };
  // --- the cans only roll straight: the rails bend away under them and they drop off
  const DROP_X = Math.sqrt(2 * BEND.R * 0.226), rollX = (t: number) => { const q = t - b.drop; return DROP_X + (q < 0 ? 3.1 * q : 3.1 * q - 1.1 * q * q); };
  const rollY = (t: number) => { const q = t - b.drop, f = 0.187; if (q <= 0) return 0; if (q < f) return -4.9 * q * q; const k = q - f; return -0.172 + Math.abs(Math.sin(k * 15)) * 0.035 * Math.exp(-k * 7); };
  const rollPose = (t: number) => { const x = rollX(Math.min(t, b.drop + 0.6)), u = sm(t, b.roll, b.lip); return cam(V3(x - 4.6 + 0.5 * u, 2.0, 1.7), V3(x + 1.0, 0.1, -0.35), 47); };
  // --- "you could add a lip"
  const lipS = (t: number) => -60 + (t - b.lip) * 0.6;
  const lipGrow = (t: number) => { const u = THREE.MathUtils.clamp((t - b.lipW + 0.12) / 0.42, 0, 1); return u * u * (3 - 2 * u); };
  const lipPose = (t: number) => { const s = lipS(t), u = sm(t, b.lip, b.outer); return cam(V3(s + 2.9 - 0.3 * u, 0.42, 0.02), V3(s + 0.12, 0.19, 0.6), 27 - 2 * u); };
  // --- the tight bend on straight wheels with a lip: it grinds, then climbs over
  const OFF = runOff(TIGHT.R, -1.6, 2.15, b.climbW - 0.12 - b.outer, b.cone - b.outer + 1.2), off = (t: number) => OFF.at(Math.max(0, t - b.outer));
  const landT = b.outer + OFF.land, outS = (t: number) => off(t).s, hitT = b.outer + (1.6 + Math.sqrt(2 * TIGHT.R * 0.026)) / 2.15;
  const offNode = (t: number) => {
    const o = off(t), p = TIGHT.sd(o.s, o.y, TR0 + (o.hO + o.hI) / 2);
    const bump = t > landT ? 0.012 * Math.abs(Math.sin((o.s * Math.PI) / 0.65)) : 0;
    return <group position={[p.x, p.y + bump, p.z]} rotation={[0, TIGHT.head(o.s) - o.psi, 0]}><group rotation={[-Math.atan2(o.hO - o.hI, 2 * YW), 0, 0]}><WheelSet spec={LIP} fresh angle={o.roll} paint={1} /></group></group>;
  };
  const dig = (side: number) => (t: number) => { const o = off(t); return TIGHT.sd(o.s + 0.1, side * YW + o.y, -0.15); };
  const onRail = (t: number) => Math.min(outS(t), outS(landT - 0.2));
  const outPose = (t: number) => { const s = outS(t), u = sm(t, b.outer, b.climb + 0.15), c = TIGHT.sd(s, 0), f = TIGHT.sd(Math.max(0, s * 0.62), 0); return cam(TIGHT.sd(lerp(3.6, 11.4, u), lerp(4.4, 4.2, u), lerp(2.0, 3.5, u)), V3(lerp(c.x, f.x, 0.3), 0.1, lerp(c.z, f.z, 0.3)), 48); };
  const climbPose = (t: number) => {
    const o = off(t), u = sm(t, b.climbW - 0.15, landT), k = t > landT ? 0.02 * Math.exp(-(t - landT) * 7) * Math.sin((t - landT) * 70) : 0, w = sm(t, landT - 0.12, landT + 0.55), side = YW + o.y * 0.55, L = (a: number, z: number, c: number) => lerp(lerp(a, z, u), c, w);
    const p = TIGHT.sd(o.s + L(1.75, 2.1, 4.1), L(0.12, 0.05, 0.75), L(0.3, 0.42, 1.05)); return cam(p.add(V3(0, k, 0)), TIGHT.sd(o.s + 0.12, L(side - 0.06, side - 0.1, 0.48), L(0.1, 0.12, 0.18) + k), L(32, 36, 42));
  };
  const outerPt = (t: number) => TIGHT.sd(outS(t) + 0.06, YW - RAILHALF, -0.006);
  const outerDir = (t: number) => { const a = TIGHT.head(outS(t)); return V3(Math.cos(a), 0, -Math.sin(a)); };
  const tight = (t: number, pose: (t: number) => Pose, sun: number, thin = 0.008) => { const s = outS(t); return canvas(pose, <Outdoors sunAt={TIGHT.sd(s, 0)} sunSize={sun}><Trees /><DemoTrack trk={TIGHT} t={t} near={[-20, 24]} /><Trail trk={TIGHT} side={1} a={0} b={onRail(t)} color="#FF4F28" /><Trail trk={TIGHT} side={-1} a={0} b={onRail(t)} color="#2F9BFF" />{offNode(t)}<Sparks t={t} from={hitT} to={landT - 0.12} src={outerPt} dir={outerDir} rate={520} width={thin} />{t > landT - 0.1 ? [1, -1].map((sd) => <Chips key={sd} t={t} from={landT} to={b.cone + 0.6} src={dig(sd)} dir={outerDir} seed={sd + 11} />) : null}</Outdoors>); };
  // --- the wheel grows its slope
  const coneS = (t: number) => -14 + (t - b.cone) * 0.5;
  const grow = (t: number) => { const u = THREE.MathUtils.clamp((t - b.secretly + 0.05) / 0.5, 0, 1); return u * u * (3 - 2 * u); };
  const conePose = (t: number) => { const s = coneS(t), u = sm(t, b.cone, b.cups); return cam(V3(s + 5.5 - 0.35 * u, 0.72, 0.0), V3(s, 0.4, 0), 37); };
  // --- paper cups
  const cupT = (t: number) => (t - b.cups) * 0.92 + 0.05;
  const cupPose = (t: number) => { const u = sm(t, b.cups, b.slide), p = cupsU(cupT(t)); return cam(TABLE.clone().add(V3(lerp(0.5, 0.95, u), lerp(0.34, 0.5, u), lerp(0.62, 0.5, u))), TABLE.clone().add(V3(p.x * 0.8 + 0.03, 0.02, p.z * 0.7 - 0.02)), 36); };
  // --- the axle slides outwards
  const V = 3.4;
  const slS = (t: number) => 3 + (t - b.slide) * V;
  const slY = (t: number) => DELTA * sm(t, b.slides - 0.1, b.slides + 0.9);
  const ahead = (s: number, dist: number, d: number, h: number, look: THREE.Vector3, fov: number) => { const a = BEND.head(s), c = BEND.sd(s, 0); return cam(V3(c.x + Math.cos(a) * dist + Math.sin(a) * d, h, c.z - Math.sin(a) * dist + Math.cos(a) * d), look, fov); };
  const at = (s: number, d: number, y: number) => BEND.sd(s, d, y);
  const slPose = (t: number) => ahead(slS(t), 5.4, 0.1, 0.75, at(slS(t), 0.03, 0.4), 38);
  const fatPose = (t: number) => { const s = slS(t), u = sm(t, b.fat, b.thin); return ahead(s, 2.2, 0.8, 0.34, at(s + 0.2, YW + 0.07, 0.24), 29 - 3 * u); };
  const thinPose = (t: number) => { const s = slS(t), u = sm(t, b.thin, b.turn); return ahead(s, 2.2, -0.8, 0.34, at(s + 0.2, -YW + 0.07, 0.24), 29 - 3 * u); };
  // --- it turns itself
  const tuS = (t: number) => 1.2 + (t - b.turn) * 4.6;
  const tuPose = (t: number) => { const s = tuS(t), u = sm(t, b.turn, b.wobble), c = BEND.sd(s, 0), f = BEND.sd(s * 0.72, 0); return cam(BEND.sd(s + lerp(5, 6.6, u), lerp(3.4, 4.6, u), lerp(1.5, 4.2, u)), V3(lerp(c.x, f.x, u * 0.55), 0.15, lerp(c.z, f.z, u * 0.55)), 44); };
  const bend = (t: number, pose: (t: number) => Pose, s: number, y: number, rings: { kl: number; kr: number } | undefined, tr: number, sun = 5) => {
    const c = BEND.sd(s, 0);
    return canvas(pose, <Outdoors sunAt={c} sunSize={sun}><Trees /><DemoTrack trk={BEND} cant={CANT} t={t} near={[-18, 36]} />{tr < s ? <><Trail trk={BEND} side={1} a={tr} b={s} color="#FF4F28" cant={CANT} /><Trail trk={BEND} side={-1} a={tr} b={s} color="#2F9BFF" cant={CANT} /></> : null}<OnTrack trk={BEND} s={s} y={y} spec={SHOW} fresh rings={rings} /></Outdoors>);
  };
  // --- wobble
  const F = 2.5 * Math.PI * 2;
  const grown = (t: number) => 0.35 + 0.65 * sm(t, b.wobble, b.wob + 0.1);
  const hunt: Hunt = (t, ph) => { const k = grown(t); return { y: 0.03 * k * Math.sin(F * t - ph), psi: 0.055 * k * Math.cos(F * t - ph) }; };
  const woS = (t: number) => -120 + (t - b.wobble) * 21;
  const woPose = (t: number) => { const s = woS(t) - 7; return cam(V3(s - 1.25 - 5.5, 0.6, 0.35), V3(s - 1.25, 0.47, 0.02), 38); };
  const swS = (t: number) => -100 + (t - b.sway) * 24;
  const swPose = (t: number) => { const s = swS(t) + 9, p = V3(-6, 2.0, 3.4), d = p.x - s; return cam(p, V3(s, 2.0, 0), THREE.MathUtils.clamp((2 * Math.atan(8.6 / d / 2) * 180) / Math.PI, 5, 60)); };
  // --- the shock absorber
  const calm: Hunt = (t, ph) => { const k = 1 - sm(t, b.damper + 0.25, b.too); return { y: 0.024 * k * Math.sin(F * t - ph), psi: 0.05 * k * Math.cos(F * t - ph) }; };
  const daS = (t: number) => -120 + (t - b.damper) * 21;
  const daPose = (t: number) => { const s = daS(t) - 7, u = sm(t, b.damper, b.swap); return cam(V3(s + 1.9 - 0.7 * u, 1.05, 6.0 - 0.5 * u), V3(s - 0.05, 0.5, 1.2), 32); };
  // --- cones back to plain wheels
  const swaS = (t: number) => -14 + (t - b.swap) * 0.5;
  const back = (t: number) => { const u = THREE.MathUtils.clamp((t - b.swapW - 0.2) / 0.5, 0, 1); return 1 - u * u * (3 - 2 * u); };
  const swaPose = (t: number) => cam(V3(swaS(t) + 5.15, 0.72, 0), V3(swaS(t), 0.4, 0), 37);
  const straight = (t: number, pose: (t: number) => Pose, s: number, spec: WheelSpec, cant: number, paint = 0) => canvas(pose, <Outdoors sunAt={BEND.sd(s, 0)} sunSize={4}><Trees /><DemoTrack trk={BEND} cant={cant} t={t} near={[-18, 6]} blades={11000} /><OnTrack trk={BEND} s={s} spec={spec} fresh paint={paint} /></Outdoors>);
  const line = (t: number, pose: (t: number) => Pose, x: number, sun: number, near: [number, number], kids: React.ReactNode, blades?: { s: [number, number]; d: [number, number]; n: number }[], z = 0) => canvas(pose, <RailWorld t={-5} crush={false} sunAt={V3(x, z ? -1 : 0, z)} sunSize={sun} near={near} blades={blades ?? [{ s: [near[0], near[1]], d: [-16, -3.2], n: 16000 }, { s: [near[0], near[1]], d: [3.2, 12], n: 9000 }]}><Trees />{kids}</RailWorld>);
  const spark = (t: number, S0: (t: number) => number, h: Hunt, from: number, to: number) => (<>{[1, -1].map((sd) => <Sparks key={sd} t={t} from={from} to={to} rate={300} width={0.003} carry={17} seed={sd + 5} floor={-0.17} src={(q) => V3(S0(q) - 7 - 1.25, 0.0, sd * 0.715 + 0)} dir={(q) => V3(1, 0, 0).multiplyScalar(sd * h(q, 0).y > 0.02 ? 1 : 0.02)} />)}</>);
  return {
    crash: { pose: (t) => crashPose(T_CRASH + t), node: (t) => crash((q) => crashPose(T_CRASH + q), T_CRASH + t) },
    cans: { pose: canPose, node: (t) => { const s = canS(t), can = t >= b.tin - 0.1; return line(t, canPose, s, 4, [-72, -44], <group position={[s, TR0, 0]}>{can ? <group scale={1 + 0.05 * Math.exp(-(t - b.tin + 0.1) * 9) * Math.cos((t - b.tin) * 30)}><TinCans angle={s / TR0 + 0.4} /></group> : <WheelSet spec={PLAIN} fresh angle={s / TR0} />}</group>); } },
    roll: { pose: rollPose, node: (t) => { const x = rollX(t); return canvas(rollPose, <Outdoors sunAt={V3(x, 0, 0)} sunSize={6}><Trees /><DemoTrack trk={BEND} t={t} near={[-10, 24]} /><group position={[x, TR0 + 0.012 + rollY(t), 0]} rotation={[0.05 * Math.sin(Math.max(0, t - b.drop) * 17) * Math.exp(-Math.max(0, t - b.drop) * 5), 0, 0]}><TinCans angle={x / TR0} /></group></Outdoors>); } },
    lip: { pose: lipPose, node: (t) => line(t, lipPose, lipS(t), 3, [-70, -46], <group position={[lipS(t), TR0, 0]}><WheelSet spec={mix(PLAIN, LIP, lipGrow(t))} fresh angle={lipS(t) / TR0} paint={lipGrow(t)} /></group>),
      labels: [{ text: "the lip", at: (t) => V3(lipS(t) + 0.12, 0.0, YW - 0.098).multiplyScalar(S), from: b.lipW + 0.15, to: b.outer - 0.05, size: 92, side: "right", accent: true }] },
    outer: { pose: outPose, node: (t) => tight(t, outPose, 7) },
    climb: { pose: climbPose, node: (t) => tight(t, climbPose, 4, 0.0032) },
    cone: { pose: conePose, node: (t) => straight(t, conePose, coneS(t), mix(LIP, SHOW, grow(t)), CANT * grow(t), 1 - grow(t)), labels: [{ text: "slope drawn steeper", at: (t) => V3(coneS(t) + 0.35, 0.16, YW + 0.03).multiplyScalar(S), from: b.secretly + 0.35, to: b.cups - 0.02, size: 64, side: "right" }] },
    cups: { pose: cupPose, node: (t) => line(t, cupPose, TABLE.x, 1.6, [-52, -28], <group position={TABLE}><CupTable t={cupT(t)} /></group>, [{ s: [-64, -16], d: [3.2, 7.6], n: 15000 }, { s: [-60, -20], d: [-14, -3.2], n: 9000 }], TABLE.z) },
    slide: { pose: slPose, node: (t) => bend(t, slPose, slS(t), slY(t), { kl: sm(t, b.slides - 0.2, b.slides + 0.3), kr: sm(t, b.slides - 0.2, b.slides + 0.3) }, 99) },
    fat: { pose: fatPose, node: (t) => bend(t, fatPose, slS(t), DELTA, { kl: 1, kr: 1 }, 99, 3), labels: [{ text: "fat part", at: (t) => BEND.sd(slS(t) + 0.3, YW + 0.0, 0.12).multiplyScalar(S), from: b.fat + 0.4, to: b.thin - 0.02, size: 70, accent: true }] },
    thin: { pose: thinPose, node: (t) => bend(t, thinPose, slS(t), DELTA, { kl: 1, kr: 1 }, 99, 3), labels: [{ text: "thin part", at: (t) => BEND.sd(slS(t) + 0.3, -YW + 0.0, 0.12).multiplyScalar(S), from: b.thin + 0.35, to: b.turn - 0.1, size: 70 }] },
    turn: { pose: tuPose, node: (t) => bend(t, tuPose, tuS(t), DELTA, { kl: 1, kr: 1 }, 0, 9) },
    wobble: { pose: woPose, node: (t) => line(t, woPose, woS(t) - 7, 5, [-150, -50], <><RunTrain s={woS(t)} t={t} cars={1} hunt={hunt} />{spark(t, woS, hunt, b.wobble + 0.8, b.sway)}</>) },
    sway: { pose: swPose, node: (t) => line(t, swPose, swS(t) + 6, 12, [-90, -6], <RunTrain s={swS(t)} t={t} cars={4} hunt={hunt} sway={5} />, [{ s: [-95, -8], d: [3.2, 14], n: 22000 }, { s: [-95, -8], d: [-14, -3.2], n: 18000 }]) },
    damper: { pose: daPose, node: (t) => line(t, daPose, daS(t) - 7, 5, [-150, -50], <RunTrain s={daS(t)} t={t} cars={1} hunt={calm} damper />), labels: [{ text: "shock absorber", at: (t) => V3(daS(t) - 7 - 0.3, 0.76, 1.34).multiplyScalar(S), from: b.damper + 0.7, to: b.swap - 0.02, size: 60, side: "right" }] },
    swap: { pose: swaPose, node: (t) => straight(t, swaPose, swaS(t), mix(PLAIN, SHOW, back(t)), CANT * back(t)) },
    loop: { pose: (t) => crashPose(T_CRASH + t - seconds), node: (t) => crash((q) => crashPose(T_CRASH + q - seconds), T_CRASH + t - seconds) },
  };
};

export const TrainWheelsClip: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline, { fps } = useVideoConfig(), t = useCurrentFrame() / fps;
  const { sh, segs } = useMemo(() => { const q = beats(tl); return { sh: shots(q, tl.seconds), segs: segments(q) }; }, [tl]);
  const shotOf = (q: number) => { let w: Shot = "crash"; for (const x of segs) if (q >= x.a) w = x.w; return w; };
  const its = word(tl, "hook", "its", 3.4), only = tl.lines[0].words?.filter((w) => w.text === "The")[0]?.start ?? 2.36, hookEnd = tl.lines[1].start;
  const titles = [{ from: 0, to: only, lines: ["This train just went", "straight off the [track]"] }, { from: only - 0.02, to: hookEnd, lines: ["The only thing wrong?", "Its [wheels]"], lineAt: [only - 0.02, its] }];
  return (
    <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#BFD3E2" />} pose={(q) => sh[shotOf(q)].pose(q)}
      hook={["This train just went", "straight off the [track]"]} titles={titles} question={["", ""]} labels={sh[shotOf(t)].labels ?? []} />
  );
};
