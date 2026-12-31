// "Your headrest is not for resting your head." (3 Jan 2027). One car waiting at a red light on a rainy night, a glass figure in it (owner, 31 Dec: no
// crash-test dummy), and the headrest as the star. Shots: hook (lights grow in the rear window) | poke (the steel ends craze the side window, then all runs
// back) | stop (the whole crash from behind) | push | stay | neck | months (another day) | slow (the small dent) | belt | drop | catch | split | low | raise | loop.
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps } from "../common/Explainer";
import { Pose, SceneCanvas } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { Film, FilmLook } from "../common/film";
import { Sedan } from "../belt/car";
import { Street, Traffic } from "../abs/street";
import { Lamp } from "../planetyre/airfield";
import { GlassBody, bend } from "./glass";
import { HeroSeat, HR_LOW } from "./seat";
import { Behind, Bits, Cabin, HIP, Inside, LEAN, LEVEL, Night, READY, REST, S, SideWindow, Signal, V, YELLOW, hit } from "./set";

const FL = 0.0012 * S, IOS = Easing.inOut(Easing.sin), OUT = Easing.out(Easing.cubic), E = Easing.inOut(Easing.cubic);
const P = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
type Shot = "hook" | "poke" | "stop" | "push" | "stay" | "neck" | "months" | "slow" | "belt" | "drop" | "catch" | "split" | "low" | "raise" | "loop";
const ORDER: Shot[] = ["hook", "poke", "stop", "push", "stay", "neck", "months", "slow", "belt", "drop", "catch", "split", "low", "raise", "loop"];
type B = Record<Shot, number> & { end: number };
const word = (tl: Timeline, id: string, w: string, fb = 0, nth = 0) => { const h = tl.lines.find((x) => x.id === id)?.words?.filter((x) => x.text.toLowerCase().replace(/[^a-z']/g, "").startsWith(w))[nth]; return h ? h.start : beatOf(tl, id) + fb; };
const beats = (tl: Timeline): B => { const a = (id: string) => beatOf(tl, id) - 0.05; return { hook: 0, poke: a("myth"), stop: a("disaster"), push: a("problem1"), stay: a("problem2"), neck: word(tl, "problem2", "your", 2.8, 1) - 0.05, months: a("problem3"), slow: word(tl, "problem3", "even", 1.3) - 0.05, belt: a("constraint"), drop: a("fix1"), catch: word(tl, "fix1", "it", 2.1) - 0.05, split: a("fix2"), low: a("read"), raise: a("payoff"), loop: word(tl, "payoff", "because", 1.8) - 0.10, end: tl.seconds }; };
type Env = { node: (t: number) => React.ReactNode; pose: (t: number) => Pose };
type Opt = Partial<FilmLook> & { fm?: number };
const NIGHT: Opt = { exposure: 0.92, glow: 0.16, streak: 0.04, vignette: 0.18, sat: 1.08 };
const Lens: React.FC<{ pose: (t: number) => Pose; o: Opt }> = ({ pose, o }) => { const f = useCurrentFrame(), { fps } = useVideoConfig(), p = pose(f / fps); return <Film {...o} focus={o.fm ? o.fm * S : p.pos.distanceTo(p.target)} />; };
const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, o: Opt = {}, near = 0.01) => <AbsoluteFill><SceneCanvas pose={pose} shadows env={0} near={near * S} far={4e5} logDepth>{kids}<Lens pose={pose} o={{ ...NIGHT, ...o }} /></SceneCanvas></AbsoluteFill>;
const key = (t: number, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, ease = E): K => ({ t, pos, tgt, fov, ease });

const shots = (tl: Timeline, b: B): Record<Shot, Env> => {
  // ---- hook and loop: one path. tau = 0 is frame 1; the loop shot runs up to it
  const run = b.end - b.loop, H0 = { p: P(0.98, 1.335, 0.14), t: P(-0.5, 1.215, 0.315), f: 42 };
  const dash = path([key(-run, P(1.04, 1.330, 0.09), P(-0.5, 1.205, 0.300), 43, lin), key(0, H0.p, H0.t, H0.f, lin), key(b.poke, P(0.86, 1.350, 0.17), P(-0.5, 1.232, 0.325), 40, lin)], FL);
  const bx = (tau: number) => -23 + 4.6 * tau + 0.55 * Math.max(0, tau) ** 2; // the car behind
  const Dash = (tau: number) => <Night t={tau + 3} people={false} dry={3}><Behind x={bx(tau)} z={-0.25} big={1.7 + 1.9 * sm(tau, 0.2, 2.4)} /><Cabin up={LEVEL} a={REST} /><Inside rim={0.4 + 1.2 * sm(tau, -0.5, 2.4)} red={0.16} fill={0.8} soft={0.45} /></Night>;
  // ---- the steel ends against the side window, seen from the wet pavement side
  const HITW = word(tl, "myth", "windows", 1.5) + 0.05, BACK = word(tl, "myth", "that's", 2.65), T0 = V(0.24, 1.165, 0.742), pokeQ = (t: number) => (t < BACK ? t : BACK - (t - BACK) * 1.6);
  const pokePose = path([key(b.poke, P(0.98, 1.300, 1.34), P(0.21, 1.190, 0.60), 33, lin), key(HITW, P(0.86, 1.285, 1.36), P(0.23, 1.190, 0.62), 31, IOS), key(b.stop, P(0.90, 1.290, 1.38), P(0.22, 1.190, 0.60), 32, IOS)], FL);
  const poke = (t: number) => { const q = pokeQ(t), u = clamp((q - b.poke) / (HITW - b.poke)), back = 0.20 * (1 - u ** 2.6) - 0.010 * sm(q, HITW, HITW + 0.1), r = q < HITW ? 0 : t > BACK ? 0.75 * clamp((q - HITW) / 0.60) : 0.95 * OUT(clamp((q - HITW) / 0.30)); // backwards it closes slowly enough to be seen
    const tilt = 0.10 * (1 - u); return <Night t={t} rain={1100} people={false}><Traffic day x={2.2 - 1.6 * (t - b.poke)} z={-3.4} dir={-1} paint="#8E9AA5" /><Cabin up={null} a={null} hide="door-front-window-glass-l" />
      <group position={[T0.x, T0.y, T0.z - 0.262 - back]} rotation={[-Math.PI / 2 + tilt * 0.4, 0, 0]}><group rotation={[0, Math.PI / 2 + 0.12, 0]}><HeroSeat up={-HR_LOW} back={false} /></group></group>
      <SideWindow t={t} r={r} at={[V(T0.x - 0.070, T0.y - 0.012, 0), V(T0.x + 0.070, T0.y + 0.0, 0)]} /><pointLight position={[0.9, 1.6, 1.5]} intensity={0.9} color="#CFE0FF" distance={4} decay={2} /><pointLight position={[-0.3, 1.35, 0.25]} intensity={0.12} color="#FFC890" distance={2.5} decay={2} /></Night>; };
  // ---- the whole crash in one picture, from behind the waiting car
  const HIT = word(tl, "disaster", "doesn't", 2.3) + 0.14, hx = (t: number) => { const q = Math.max(0, t - HIT), u = clamp((t - b.stop) / 1.15); return -5.4 * (1 - u) ** 2 + 1.45 * (1 - Math.exp(-q * 3.0)); }, rx = (t: number) => (t < HIT ? -4.86 + 8.2 * (t - HIT) : -4.86 + hx(t) + 0.02), cr = (t: number) => 0.16 * sm(t, HIT, HIT + 0.10), sh = (t: number) => (t < HIT ? 0 : Math.exp(-(t - HIT) * 5.5) * 0.11);
  const st0 = path([key(b.stop, P(-12.6, 1.20, -2.7), P(3.0, 2.05, -0.10), 40, lin), key(HIT, P(-11.6, 1.30, -2.9), P(1.0, 1.75, 0.10), 42, IOS), key(b.push, P(-11.0, 1.35, -2.9), P(0.6, 1.70, 0.15), 41, OUT)], FL * 3), stopPose = (t: number): Pose => { const p = st0(t), k = sh(t) * S; return { ...p, target: p.target.clone().add(new THREE.Vector3(0, k * Math.sin(t * 90), k * Math.cos(t * 70))) } as Pose; };
  const Struck = ({ x, tip }: { x: number; tip: number }) => <group position={[x, 0, 0]} rotation={[0, 0, tip]}><Sedan paint="#12324A" shine={0.8} roll={-x / 0.35} />{[-0.60, 0.60].map((z) => <Lamp key={z} at={[-2.42, 0.905, z]} size={1.25} color="#FF2416" op={1} />)}</group>;
  const Hitter = ({ x, c, tip }: { x: number; c: number; tip: number }) => <group position={[x, 0, 0.05]} rotation={[0, 0, tip]}><Sedan solid paint={YELLOW} shine={0.8} crush={c} roll={-x / 0.35} /></group>;
  const bump = (t: number, k: number) => (t < HIT ? 0 : k * Math.sin((t - HIT) * 15) * Math.exp(-(t - HIT) * 4.5));
  // ---- slow motion inside
  const SEAT = word(tl, "problem1", "seat", 1.05);
  const pushPose = path([key(b.push, P(0.82, 1.27, -0.66), P(-0.12, 1.185, 0.34), 42, lin), key(b.stay, P(0.58, 1.19, -0.46), P(-0.03, 1.180, 0.36), 40, lin)], FL);
  const side = (a: number, z: number, y = 1.225): ((t: number) => Pose) => path([key(a, P(0.22, 1.24, 2.34), P(-0.06, y, 0.38), 25, lin), key(z, P(0.18, 1.24, 2.22), P(-0.03, y, 0.38), 24.5, lin)], FL);
  const Side = (t: number, kids: React.ReactNode, rim = 1.5) => <Night t={t} shade={0.62} people={false}>{kids}<Inside rim={rim} soft={0.10} /></Night>;
  const stayPose = side(b.stay, b.neck), neckPose = path([key(b.neck, P(0.26, 1.27, 1.62), P(0.015, 1.270, 0.38), 20.5, lin), key(b.months, P(0.22, 1.27, 1.52), P(0.030, 1.268, 0.38), 19.5, lin)], FL * 0.6);
  // ---- another day, then the small dent
  const walkX = (t: number) => 1.1 * (t - b.months), monthsPose = (t: number): Pose => ({ pos: P(walkX(t) + 1.62, 1.70, -6.45), target: P(walkX(t) + 0.02, 1.675, -6.90), fov: 23 } as Pose);
  const slowPose = path([key(b.slow, P(-2.05, 1.12, -4.7), P(-2.62, 0.90, -0.3), 40, lin), key(b.belt, P(-2.15, 1.06, -4.35), P(-2.62, 0.88, -0.3), 39, lin)], FL), blink = (t: number) => ((t * 1.5) % 1 < 0.5 ? 1 : 0.06);
  // ---- the belt holds the chest, not the head
  const beltPose = path([key(b.belt, P(1.04, 1.30, 0.20), P(-0.17, 1.175, 0.390), 44, lin), key(b.drop, P(0.98, 1.29, 0.14), P(-0.17, 1.170, 0.390), 43, lin)], FL), NOT = word(tl, "constraint", "not", 2.7);
  const beltH = (t: number) => { const q = 0.95 * sm(t, NOT - 0.35, NOT + 0.75), h = hit(q, false); return { ...h, d: 0.02 * q }; };
  // ---- the star
  const CLICK = word(tl, "fix1", "cushion", 1.15) + 0.12, dropPose = path([key(b.drop, P(0.60, 1.30, -0.02), P(-0.27, 1.345, 0.365), 35, lin), key(CLICK, P(0.565, 1.293, 0.03), P(-0.265, 1.245, 0.368), 34.4, OUT), key(b.catch, P(0.54, 1.29, 0.06), P(-0.26, 1.235, 0.37), 34, IOS)], FL * 0.6);
  const dropShot = (t: number): Pose => { const p = dropPose(t); return { ...p, target: p.target.clone().setY((1.243 + (dropUp(t) - 0.075) * 0.97) * S) } as Pose; };
  const dropUp = (t: number) => { const u = clamp((t - b.drop) / (CLICK - b.drop)); return 0.075 + 0.11 * (1 - u ** 1.7) - 0.004 * Math.exp(-Math.max(0, t - CLICK) * 14) * (t > CLICK ? 1 : 0); };
  const catchPose = path([key(b.catch, P(0.94, 1.52, 1.26), P(-0.13, 1.265, 0.37), 29, lin), key(b.split, P(0.79, 1.50, 1.28), P(-0.10, 1.262, 0.37), 28, lin)], FL);
  const splitPose = path([key(b.split, P(0.20, 1.22, 2.34), P(-0.06, 1.19, 0.38), 28, lin), key(b.low, P(0.18, 1.22, 2.28), P(-0.02, 1.19, 0.38), 27.5, lin)], FL);
  const BENDS = word(tl, "fix2", "neck", 2.5), sq = (t: number) => 0.62 * sm(t, b.split + 0.2, BENDS) + 0.38 * sm(t, BENDS - 0.1, b.low - 0.35);
  const LOW = word(tl, "read", "low", 0.65) + 0.05;
  const lowPose = path([key(b.low, P(-1.02, 1.44, 1.42), P(-0.16, 1.290, 0.38), 33.5, lin), key(b.raise, P(-0.80, 1.40, 1.52), P(-0.13, 1.275, 0.38), 32.5, lin)], FL), OVER = word(tl, "read", "bend", 1.95), lowH = (t: number) => { const q = 0.12 + 0.86 * sm(t, OVER - 0.55, OVER + 0.85), h = hit(q, false); return { ...h, dent: 0.001 }; };
  const raisePose = path([key(b.raise, P(0.58, 1.51, 1.38), P(-0.17, 1.235, 0.375), 34, lin), key(b.loop, P(0.54, 1.53, 1.35), P(-0.205, 1.240, 0.375), 34, IOS)], FL * 0.6), UP = word(tl, "payoff", "up", 0.2), TP = word(tl, "payoff", "top", 1.2), notch = (t: number) => { const u = clamp((t - UP) / (TP + 0.15 - UP)) * 5, i = Math.floor(u), f = u - i; return LEVEL * Math.min(1, (i + sm(f, 0.15, 0.75)) / 5); };
  const inside = { ap: 7 };
  return {
    hook: { pose: (t) => dash(t), node: (t) => canvas((q) => dash(q), Dash(t), { ap: 3.5, fm: 1.15 }) },
    poke: { pose: pokePose, node: (t) => canvas(pokePose, poke(t), { ap: 7, fm: 0.95 }) },
    stop: { pose: stopPose, node: (t) => canvas(stopPose, <Night t={t} shadowR={9} look={[-3, 0, 0]} env={0.40} exposure={0.17} rain={1900}><pointLight position={[-9.5, 4.2, -2.6]} intensity={0} color="#C8D8F4" distance={18} decay={1.7} /><Signal x={6.6} z={-0.9} /><Struck x={hx(t)} tip={-0.016 * sm(t, b.stop, b.stop + 0.2) * (1 - sm(t, b.stop + 1.0, b.stop + 1.4)) + bump(t, 0.040)} /><Hitter x={rx(t)} c={cr(t)} tip={-0.022 * sm(t, HIT - 0.5, HIT - 0.25) + (t < HIT ? 0 : 0.022 * sm(t, HIT + 0.1, HIT + 0.6)) - bump(t, 0.030)} /><Bits t={t - HIT} at={-2.55 + hx(t < HIT ? HIT : t) * 0.35} /></Night>, { ap: 2.2, fm: 9 }, 0.05) },
    push: { pose: pushPose, node: (t) => canvas(pushPose, <Night t={t} people={false} dry={3}><Traffic day x={3 - 2 * (t - b.push)} z={3.5} dir={-1} paint="#8E9AA5" /><Cabin up={null} h={hit(0.56 * sm(t, SEAT - 0.15, SEAT + 1.35), false)} /><Inside rim={1.6} soft={0.5} red={0.06} /></Night>, inside) },
    stay: { pose: stayPose, node: (t) => canvas(stayPose, Side(t, <Cabin side={1} up={null} h={hit(0.70 * sm(t, b.stay + 0.1, b.neck), false)} />), { ap: 13 }) },
    neck: { pose: neckPose, node: (t) => canvas(neckPose, Side(t, <Cabin side={1} up={null} h={hit(0.60 + 0.40 * sm(t, b.neck, b.months - 0.25), false)} />, 1.2), { ap: 10 }) },
    months: { pose: monthsPose, node: (t) => { const g = 1.6 * t, a = bend(0.05 + 0.02 * Math.sin(g * 5), 0.02); return canvas(monthsPose, <Street S={S} t={t} look={[walkX(t), 1, -7]} shadowR={5} day env={0.95} exposure={0.95} sun={5.0}><group position={[walkX(t), 0.14 + 0.012 * Math.sin(g * 6.2), -6.95]} rotation={[0, 0.10, 0]}><GlassBody a={a} hot={[0.5, 0.75, 0.75, 0.6, 0.4, 0.2, 0, 0].map((k) => k * (0.8 + 0.2 * Math.sin(t * 7)))} /></group></Street>, { ap: 11, exposure: 0.92, glow: 0.16 }, 0.05); } },
    slow: { pose: slowPose, node: (t) => canvas(slowPose, <Night t={t} env={0.40} exposure={0.17} shadowR={6} look={[-2.5, 0, 0]} dry={4.5}><group position={[0, 0, 0]}><Sedan paint="#12324A" shine={0.8} />{[-0.68, 0.68].map((z) => <Lamp key={z} at={[-2.36, 0.905, z]} size={1.2 * blink(t)} color="#FF8A1E" op={blink(t)} />)}</group><group position={[-4.77, 0, 0.05]}><Sedan solid paint={YELLOW} shine={0.8} crush={0.20} /></group><pointLight position={[-3.0, 1.9, -2.6]} intensity={0.6} color="#BFD2F2" distance={7} decay={2} /></Night>, { ap: 5 }, 0.03) },
    belt: { pose: beltPose, node: (t) => canvas(beltPose, <Night t={t} people={false} dry={3}><Behind x={Math.min(-4.95, -4.95 - 6.5 * (NOT - 0.32 - t))} z={-0.25} /><Cabin up={null} h={beltH(t)} /><Inside rim={0.7} red={0.10} soft={0.35} /></Night>, { ap: 5, fm: 0.98 }) },
    drop: { pose: dropShot, node: (t) => canvas(dropShot, <Night t={t} people={false} dry={3}><Behind x={-9} z={-0.3} big={1.0} /><Cabin up={dropUp(t)} a={null} /><Inside rim={1.5} soft={0.42} /></Night>, { ap: 7, fm: 0.90, exposure: 0.92 }) },
    catch: { pose: catchPose, node: (t) => canvas(catchPose, Side(t, <Cabin side={1} up={LEVEL} h={hit(0.10 + 0.75 * sm(t, b.catch, b.split - 0.25), true)} />), { ap: 9 }) },
    split: { pose: splitPose, node: (t) => { const q = sq(t), half = (caught: boolean, top: number) => <div style={{ position: "absolute", left: 0, top, width: 1080, height: 956, overflow: "hidden" }}><div style={{ position: "absolute", left: 0, top: top === 0 ? -470 : -375, width: 1080, height: 1920 }}>{canvas(splitPose, Side(t, <Cabin side={1} up={caught ? LEVEL : null} h={hit(q, caught)} />), { ap: 12, vignette: 0.3 })}</div></div>; return <AbsoluteFill style={{ background: "#0B0F14" }}>{half(false, 0)}{half(true, 964)}</AbsoluteFill>; } },
    low: { pose: lowPose, node: (t) => canvas(lowPose, Side(t, <Cabin side={1} up={0.085 * (1 - sm(t, b.low + 0.12, LOW))} sitY={0.075} h={lowH(t)} />), { ap: 9 }) },
    raise: { pose: raisePose, node: (t) => canvas(raisePose, <Night t={t} people={false} dry={3}><Cabin side={1} up={notch(t)} press={sm(t, UP - 0.12, UP) * (1 - sm(t, TP + 0.2, TP + 0.35))} a={READY} /><Inside rim={0.7} soft={0.22} /></Night>, { ap: 7 }) },
    loop: { pose: (t) => dash(t - b.end), node: (t) => canvas((q) => dash(q - b.end), Dash(t - b.end), { ap: 3.5, fm: 1.15 }) },
  };
};
export const HeadrestClip: React.FC<ExplainerProps> = (props) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, tl = props.timeline, b = beats(tl), sh = shots(tl, b), segs: Seg<Shot>[] = ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w], tr: w === "hook" ? "none" : "cut" }));
  const shotOf = (q: number) => { let r: Shot = "hook"; for (const s of segs) if (q >= s.a) r = s.w; return r; };
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#0B0F14" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["Your headrest is [not]", "for resting your head."]} titles={[{ from: 0, to: b.poke - 0.02, lines: ["Your headrest is [not]", "for resting your head."] }]} question={["", ""]} followY={1400} labels={[]} brightLines={["myth", "problem2", "problem3", "constraint", "fix1", "payoff"]} />;
};
void LEAN; void HIP;
