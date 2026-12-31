// "Don't panic. Your engine just split open." (reverse thrust, 5 Jan 2027). A dry sunny landing seen from the seat, the plane that really drops from the
// sky (owner, 31 Dec: a strong visual, no crash), the locks, and the A320neo's engine as the star: cover, vanes, doors, all moving as in life (engine.tsx).
// METRES inside a scale-S group. The plane stays at x = 0 (nose +x), the world slides past it.
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps } from "../common/Explainer";
import { Pose, SceneCanvas } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { Film, FilmLook } from "../common/film";
import { A320neo } from "../common/a320neo";
import { TyreSmoke } from "../planedoor/props";
import { GEAR, Jet, JetProps } from "../planetyre/jet";
import { Plume } from "../planetyre/set";
import { Cockpit } from "../runway/cockpit";
import { WindowSeat } from "../runway/scenes";
import { AXIS, Reverser, TRAVEL, Wind } from "./engine";
import { Boeing777 } from "./boeing";
import { Asphalt } from "../planetyre/set";
import { Blast, Day, DayProps, Dust, High, S, Trail, Tufts } from "./set";
import { CupTray, Pilots } from "./props";

const FL = 0.004 * S, IOS = Easing.inOut(Easing.sin), OUT = Easing.out(Easing.cubic), E = Easing.inOut(Easing.cubic);
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), P = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
type Shot = "hook" | "out" | "pop" | "fall" | "lock" | "touch" | "pilot" | "fast" | "hot" | "strong" | "wrong" | "fan" | "doors" | "turn" | "gap" | "hold" | "both" | "cup" | "seat";
const ORDER: Shot[] = ["hook", "out", "pop", "fall", "lock", "touch", "pilot", "fast", "hot", "strong", "wrong", "fan", "doors", "turn", "gap", "hold", "both", "cup", "seat"];
const TRN: Partial<Record<Shot, Seg<Shot>["tr"]>> = { hook: "none", pop: "whipU", lock: "push", touch: "whipD", fast: "whipL", doors: "push", hold: "whipR" };
type B = Record<Shot, number> & { end: number };
const word = (tl: Timeline, id: string, w: string, fb = 0, nth = 0) => { const h = tl.lines.find((x) => x.id === id)?.words?.filter((x) => x.text.toLowerCase().replace(/[^a-z']/g, "").startsWith(w))[nth]; return h ? h.start : beatOf(tl, id) + fb; };
const beats = (tl: Timeline): B => { const a = (id: string) => beatOf(tl, id) - 0.05, w = (id: string, x: string, fb: number, n = 0) => word(tl, id, x, fb, n) - 0.05; return {
  hook: 0, out: w("hook", "your", 1.1), pop: a("disaster"), fall: w("disaster", "that", 1), lock: a("constraint"), touch: a("problem1"), pilot: w("problem1", "and", 1.4), fast: a("problem2"), hot: a("problem3"), strong: a("problem4"), wrong: w("problem4", "they", 2), fan: a("problem5"),
  doors: a("fix1"), turn: a("fix2"), gap: w("fix2", "towards", 2.8), hold: a("fix3"), both: a("read"), cup: a("payoff"), seat: w("payoff", "look", 2.4), end: tl.seconds }; };

type Env = { node: (t: number) => React.ReactNode; pose: (t: number) => Pose };
type Opt = Partial<FilmLook> & { fm?: number };
const LOOK: Opt = { exposure: 0.90, glow: 0.20, streak: 0.03, vignette: 0.38, sat: 1.10, shadow: "#23435A", high: "#FFF1DF", tone: 0.7, contrast: 1.05 };
const Lens: React.FC<{ pose: (t: number) => Pose; o: Opt }> = ({ pose, o }) => { const f = useCurrentFrame(), { fps } = useVideoConfig(), p = pose(f / fps); return <Film {...o} focus={o.fm ? o.fm * S : p.pos.distanceTo(p.target)} />; };
const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, near = 0.02, o: Opt = {}) => <AbsoluteFill><SceneCanvas pose={pose} shadows env={0} near={near} far={4e5} logDepth>{kids}<Lens pose={pose} o={{ ...LOOK, ...o }} /></SceneCanvas></AbsoluteFill>;
const key = (t: number, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, ease = E): K => ({ t, pos, tgt, fov, ease });
const shake = (p: Pose, t: number, a: number): Pose => { const v = V3(Math.sin(t * 31), Math.sin(t * 27 + 1), Math.sin(t * 35 + 2)).multiplyScalar(a * S); return { ...p, pos: p.pos.clone().add(v), target: p.target.clone().add(v.multiplyScalar(0.6)) }; };

/** the landing plane with its engines open by s metres (left, right). `skin` = left engine drawn with the side cut open */
/** what stands between the seat and the view: the body and its doors, but not the engine covers (their names hold "Door" too) */
const CABIN = ["Fuselage", "DoorL1", "DoorL2", "DoorL3", "DoorL4", "DoorR1", "DoorR2", "DoorR3", "DoorR4", "Cargo", "Antenna"];
const LEFT = ["EngineLEAPL", "ReverserLDoor", "IntakeLEAPL", "Exhaust2LEAPL", "Exhaust3LEAPL", "EngineLEAP.Placards"];
const Plane: React.FC<Partial<JetProps> & { s?: number; cut?: boolean; lock?: number; right?: boolean; blast?: number; t: number; back?: number; phis?: number[] }> = ({ phis, s = 0, cut, lock = 0, right = false, blast = 0, t, back = 20, hide, ...j }) => (<group>
  <Jet S={S} fanBlur={1} spoilers={0.85} {...j} reverse={s} hide={["Static-Elements", ...(cut ? LEFT : []), ...(hide ?? [])]} />
  {(cut || s > 0.01) && <group position={[0, AXIS.y, -AXIS.z]}><Reverser s={s} cut={cut} add={!cut} lock={lock} /></group>}
  {right && s > 0.01 && <group position={[0, AXIS.y, AXIS.z]}><Reverser s={s} add side={-1} /></group>}
  {blast > 0.02 && [-1, 1].map((q) => <Blast key={q} t={t + q} z={q * AXIS.z} k={blast} back={back} phis={phis} />)}
</group>);
const VEL = 62, roll = (t: number, v = VEL) => -v * t;
const Run: React.FC<DayProps & { v?: number }> = ({ v = VEL, t, ...p }) => <Day t={t} shift={roll(t, v)} blur={1} {...p} />;

const shots = (tl: Timeline, b: B): Record<Shot, Env> => {
  // ---- the window seat ahead of the wing, looking back and down at the engine
  const SEAT: [number, number, number] = [6.75, 4.95, -1.86], eye0 = V3(6.94, 5.15, -1.48), aim0 = V3(4.86, 2.84, -5.20);
  const seatPose = (t: number, open: number): Pose => { const j = 0.003 + 0.005 * open, sx = (Math.sin(t * 23) + 0.5 * Math.sin(t * 37 + 2)) * j, sy = (Math.sin(t * 29 + 1) + 0.5 * Math.sin(t * 41)) * j; return { pos: P(eye0.x + sx * 0.4, eye0.y + sy * 0.5, eye0.z), target: P(aim0.x + sx * 2, aim0.y + sy * 3, aim0.z), fov: 43 }; };
  const gapAt = (t: number) => TRAVEL * (0.34 + 0.66 * OUT(clamp(t / 0.35)));
  const hookPose = (t: number) => seatPose(t, 1), Seat = (t: number, s: number, extra?: React.ReactNode, wide = false) => <Run t={t} look={[4, 1, -5]} shadowR={16} sunAz={-0.55} signs={false}><Plane t={t} s={s} blast={s > 0.1 && !wide ? 2.0 : 0} hide={CABIN} phis={[10, 40, 70, 100, 130, 345]} /><group position={SEAT}><WindowSeat t={t} dry>{extra}</WindowSeat></group></Run>;
  const outPose = (t: number) => shake(path([key(b.out, P(11.4, 1.15, -14.6), P(4.6, 2.75, -4.9), 40, lin), key(b.pop, P(10.2, 1.25, -13.4), P(4.6, 2.70, -5.0), 38, lin)], FL)(t), t, 0.02);
  // ---- up there: the same cover opens, and the plane drops
  const popT = b.pop + 0.42, popS = (t: number) => TRAVEL * OUT(clamp((t - popT) / 0.18)), tip = (t: number) => sm(t, popT + 0.10, b.fall + 0.35);
  const popPose = (t: number) => shake(path([key(b.pop, P(27, 6.5, -24), P(2.0, 2.6, -2.4), 40, lin), key(b.fall, P(25, 5.6, -22.5), P(2.6, 2.0, -2.6), 38, lin)], FL)(t), t, 0.10 * tip(t));
  // the fall: where the plane is (m, relative to where it let go), and how it lies
  const at = (t: number) => { const q = t - b.fall, k = Math.max(0, q + 0.25); return V3(-10 + 13 * q - 34 * Math.max(0, -0.1 - q), 16 - 4.5 * q - 7.2 * k * k, 20 * Math.max(0, q)); }; // it falls through the picture, away from us, into the clouds
  const lie = (t: number) => { const q = t - b.fall; return new THREE.Euler(-0.55 - 0.85 * q, 0.10 + 0.14 * q, -0.52 - 0.36 * q, "YZX"); };
  const fallPose = (t: number): Pose => { const q = t - b.fall; return shake({ pos: P(1 - 1.5 * q, 9 + 1.5 * q, -70), target: P(-2, 4.5 - 2.5 * q, 0), fov: 44 }, t, 0.10); };
  // ---- the hooks
  const click = word(tl, "constraint", "keep", 1.2) - 0.02, hk = (t: number) => sm(t, click - 0.16, click), lockS = (t: number) => 0.24 * (1 - E(clamp((t - b.lock) / (click - 0.22 - b.lock))));
  const lockPose = path([key(b.lock, P(4.30, 2.98, -8.15), P(5.20, 2.44, -6.66), 40, lin), key(b.touch, P(4.52, 2.74, -7.78), P(5.20, 2.42, -6.72), 33, IOS)], FL * 0.4);
  // ---- the landing
  const td = b.touch + 0.42, touchY = (t: number) => 0.55 * Math.pow(clamp((td - t) / 0.55), 1.2), touchPose = path([key(b.touch, P(-13.5, 0.95, -24.0), P(2.5, 3.9, -1.5), 44, lin), key(b.pilot, P(-11.5, 0.85, -22.5), P(2.8, 3.6, -1.5), 42, lin)], FL);
  const pilotPose = (t: number) => shake(path([key(b.pilot, P(14.72, 5.34, 0.46), P(16.50, 4.80, -0.28), 58, lin), key(b.fast, P(14.92, 5.24, 0.42), P(16.50, 4.70, -0.24), 54, IOS)], FL * 0.2)(t), t, 0.0025), revAt = b.pilot + 0.55, revG = word(tl, "problem1", "opened", 2.4);
  const fastX = (t: number) => -48 + 50 * (t - b.fast), fastPose = (t: number): Pose => { const x = fastX(t); return shake({ pos: P(0, 1.0, -41), target: P(x * 0.92 + 3, 3.4, 0), fov: 54 }, t, 0.03); };
  const hotPose = path([key(b.hot, P(-3.1, 0.72, -7.3), P(1.05, 0.70, -4.0), 33, lin), key(b.strong, P(-2.2, 0.62, -6.7), P(1.05, 0.66, -4.1), 31, lin)], FL * 0.6);
  const strongPose = (t: number) => shake(path([key(b.strong, P(44, 1.5, -5.0), P(6, 4.2, -0.1), 37, lin), key(b.fan, P(36, 1.3, -4.6), P(6, 4.0, -0.1), 37, lin)], FL)(t), t, 0.02);
  const wrongPose = (t: number) => shake(path([key(b.wrong, P(-15.0, 1.25, -7.7), P(3, 2.95, -4.9), 44, lin), key(b.fan, P(-16.6, 1.30, -7.9), P(3, 2.95, -4.9), 44, lin)], FL)(t), t, 0.05);
  const fanPose = path([key(b.fan, P(12.2, 2.18, -6.3), P(6.4, 2.06, -5.63), 34, lin), key(b.doors, P(9.9, 2.12, -5.95), P(6.4, 2.06, -5.63), 38, IOS)], FL * 0.4);
  // ---- the engine cut open
  const drop = word(tl, "fix1", "drop", 1.3) - 0.15, shut = word(tl, "fix1", "out", 2.8), slide = (t: number) => TRAVEL * sm(t, drop - 0.45, shut - 0.2);
  const doorsPose = path([key(b.doors, P(7.0, 3.5, -16.0), P(4.75, 2.20, -5.7), 34, lin), key(drop, P(3.2, 3.3, -14.0), P(4.55, 2.15, -5.75), 31, IOS), key(b.turn, P(0.4, 3.1, -12.0), P(4.40, 2.10, -5.8), 27, OUT)], FL * 0.4);
  const turnPose = path([key(b.turn, P(3.4, 3.2, -14.2), P(4.7, 2.10, -5.8), 34, lin), key(b.gap, P(9.4, 3.3, -16.2), P(6.4, 1.95, -5.9), 37, IOS)], FL * 0.4);
  const gapPose = (t: number) => shake(path([key(b.gap, P(8.6, 1.35, -11.4), P(5.2, 2.45, -5.8), 38, lin), key(b.hold, P(9.8, 1.15, -11.8), P(5.5, 2.40, -5.8), 38, lin)], FL)(t), t, 0.02);
  const holdPose = (t: number) => shake(path([key(b.hold, P(44, 9.0, -30), P(6.5, 3.2, -0.6), 40, lin), key(b.both, P(39, 7.6, -28), P(6.5, 3.2, -0.8), 40, lin)], FL)(t), t, 0.02);
  const bothPose = path([key(b.both, P(84, 23, -36), P(-8, 4, 27), 44, lin), key(b.cup, P(79, 20, -35), P(-7, 4, 27), 44, lin)], FL);
  // ---- the cabin: a cup that trembles, then the second before frame 1
  const cupPose = (t: number) => shake(path([key(b.cup, P(6.26, 5.06, -0.98), P(6.93, 4.62, -1.68), 42, lin), key(b.seat, P(6.33, 5.02, -1.03), P(6.93, 4.62, -1.68), 40, lin)], FL * 0.1)(t), t, 0.0018), loopPose = (t: number) => { const u = 1 - clamp((b.end - t) / Math.max(0.1, b.end - b.seat)), a = seatPose(t - b.end, sm(t, b.end - 0.3, b.end)); const p = V3(7.02, 5.27, -1.30).lerp(eye0, IOS(u)); return { ...a, pos: P(p.x, p.y, p.z).add(a.pos.clone().sub(P(eye0.x, eye0.y, eye0.z))) }; };
  const Winds: React.FC<React.ComponentProps<typeof Wind>> = (p) => <>{[-1, 1].map((q) => <group key={q} position={[0, AXIS.y, q * AXIS.z]}><Wind {...p} t={p.t + q * 0.3} /></group>)}</>;
  const engine = (t: number, s: number, air: number, straight = 0) => <Run t={t} look={[4.6, 1.6, -5.6]} shadowR={9} blur={1} sunAz={-1.35}><Plane t={t} s={s} cut fanBlur={0.55} fanSpin={t * 9} />{air >= 0 && <group position={[0, AXIS.y, -AXIS.z]}><Wind t={t} way="turn" grow={air} /></group>}{straight > 0 && <group position={[0, AXIS.y, -AXIS.z]}><Wind t={t} way="back" grow={straight} color="#CFEBFA" /></group>}</Run>;
  return {
    hook: { pose: hookPose, node: (t) => canvas(hookPose, Seat(t, gapAt(t)), 0.004, { fm: 5.4, ap: 3 }) },
    out: { pose: outPose, node: (t) => canvas(outPose, <Run t={t} look={[4, 1, -4]} shadowR={20}><Plane t={t} s={TRAVEL} blast={1.2} right fanBlur={0.7} fanSpin={t * 11} /></Run>, 0.02, { fm: 11, ap: 2.4 }) },
    pop: { pose: popPose, node: (t) => canvas(popPose, <High t={t} alt={7200} shift={230 * t} look={[2, 2, 0]}><group rotation={[-0.42 * tip(t), 0.10 * tip(t), -0.16 * tip(t)]}><Plane t={t} gear={false} spoilers={0} only={[]} s={popS(t)} blast={1.6 * clamp((t - popT) / 0.08)} back={30} /></group></High>, 0.02, { ap: 1.2 }) },
    fall: { pose: fallPose, node: (t) => { const c = at(t); return canvas(fallPose, <High t={t} alt={3500 - 330 * (t - b.fall) - 120 * (t - b.fall) ** 2} shift={90 * (t - b.fall)} look={[c.x, c.y, c.z]} shadowR={30} deck={{ base: 700, coverage: 0.45 }}><group position={c} rotation={lie(t)}><Plane t={t} gear={false} spoilers={0} only={[]} s={TRAVEL} blast={0.9} back={40} /></group>
      <Trail pts={Array.from({ length: 240 }, (_, i) => at(t - 0.16 - i * 0.010).add(V3(-6, 9, 3)))} size={3.4} op={0.8} /><Trail seed={7} pts={Array.from({ length: 240 }, (_, i) => at(t - 0.14 - i * 0.010).add(V3(-2, 6, -5)))} size={2.8} op={0.7} /></High>, 0.02, { ap: 1.0 }); } },
    lock: { pose: lockPose, node: (t) => canvas(lockPose, <High t={t} alt={9000} shift={230 * t} look={[5, 2.5, -6]} shadowR={5}><Plane t={t} gear={false} spoilers={0} only={[]} s={lockS(t)} cut lock={hk(t)} fanSpin={t * 20} /><pointLight position={[4.2, 3.6, -8.6]} intensity={5} distance={7} decay={1.6} color="#FFF2DE" /></High>, 0.004, { ap: 4, fm: 1.75 }) },
    touch: { pose: touchPose, node: (t) => canvas(touchPose, <Run t={t} look={[2, 0, -2]} shadowR={26}><group position={[0, touchY(t), 0]} ><Plane t={t} pitch={0.055 * (1 - 0.35 * sm(t, td, td + 1))} spin={t > td ? 80 * (t - td) : 0} spoilers={0.85 * sm(t, td + 0.15, td + 0.6)} /></group><TyreSmoke t={t} t0={td} v={46} /></Run>, 0.02, { ap: 2.4 }) },
    pilot: { pose: pilotPose, node: (t) => canvas(pilotPose, <Run t={t} look={[16, 4.5, 0]} shadowR={6} sunAz={-0.5}><Cockpit t={t} dry speed={128 - 4 * (t - b.pilot)} eng={{ n: 0.22 + 0.45 * sm(t, revG, b.fast), rev: t < revAt ? 0 : t < revG ? 0.5 : 1 }} /><Pilots t={t} pull={sm(t, revAt - 0.35, revAt)} /></Run>, 0.004, { ap: 2.2, fm: 1.5, exposure: 1.0 }) },
    fast: { pose: fastPose, node: (t) => canvas(fastPose, <Day t={t} signs={false} look={[fastX(t) + 3, 0, 0]} shadowR={27}><group position={[fastX(t), 0, 0]}><Plane t={t} s={TRAVEL} right blast={1} back={46} spin={150 * t} /></group><Tufts t={t} x={[-22, 22]} z={[-39.4, -30.5]} n={9000} h={0.26} lean={0.12 + 0.75 * Math.exp(-Math.pow((fastX(t) + 6) / 16, 2))} /></Day>, 0.02, { ap: 2.2, fm: 41 }) },
    hot: { pose: hotPose, node: (t) => { const h = 460 + 200 * sm(t, b.hot, b.strong - 0.4); return canvas(hotPose, <Run t={t} v={24} blur={0.4} look={[1, 0, -4]} shadowR={7} sunAz={-2.3} k={1.7}><Plane t={t} s={TRAVEL} spin={70 * t} discs={h} glow={clamp((h - 480) / 300)} /><Plume t={t} at={[GEAR.x - 0.2, 0.75, -3.9]} op={0.30 * sm(t, b.hot + 0.7, b.strong)} size={0.7} drift={[-2.2, 0.1]} n={34} /></Run>, 0.01, { ap: 3.2, exposure: 0.8, glow: 0.5 }); } },
    strong: { pose: strongPose, node: (t) => canvas(strongPose, <Run t={t} v={52} look={[4, 1, 0]} shadowR={24} sunAz={-0.75}><Plane t={t} spin={90 * t} fanBlur={0.75} fanSpin={t * 11} /></Run>, 0.02, { ap: 2.4 }) },
    wrong: { pose: wrongPose, node: (t) => canvas(wrongPose, <Run t={t} v={30} blur={0.4} look={[0, 1, -4]} shadowR={22}><Plane t={t} spin={50 * t} /><Dust t={t} z={-AXIS.z} dir={-1} k={0.22} back={12} size={3.2} /><Dust t={t + 2} z={AXIS.z} dir={-1} k={0.18} back={12} size={3.2} /><Winds t={t} way="back" n={18} phi={[58, 302]} r={0.040} color="#2BA7EA" reach={1.7} speed={1.2} /><Tufts t={t} shift={roll(t, 30)} x={[-20, -6]} z={[-26, -13]} n={0} /></Run>, 0.02, { ap: 2.2, fm: 21 }) },
    fan: { pose: fanPose, node: (t) => canvas(fanPose, <Run t={t} v={40} look={[6, 2, -5.6]} shadowR={7} sunAz={-0.45}><Plane t={t} cut fanBlur={0.35} fanSpin={-t * 8.5} /></Run>, 0.01, { ap: 3, glow: 0.3 }) },
    doors: { pose: doorsPose, node: (t) => canvas(doorsPose, engine(t, slide(t), -1, 1 - 0.79 * sm(slide(t), 0.30, 0.60)), 0.01, { ap: 2.2 }) },
    turn: { pose: turnPose, node: (t) => canvas(turnPose, engine(t, TRAVEL, 0.22 + 0.78 * clamp((t - b.turn - 0.1) / 1.3)), 0.01, { ap: 2.0 }) },
    gap: { pose: gapPose, node: (t) => canvas(gapPose, <Run t={t} look={[4.6, 1.6, -5.6]} shadowR={9} sunAz={-2.35}><Plane t={t} s={TRAVEL} blast={0.7} back={14} /><group position={[0, AXIS.y, -AXIS.z]}><Wind t={t} way="out" n={26} r={0.034} color="#2BA7EA" speed={1.3} grow={clamp(0.35 + (t - b.gap) / 0.5)} /></group><Dust t={t} z={-AXIS.z} k={1} back={6} /></Run>, 0.01, { ap: 3, glow: 0.4 }) },
    hold: { pose: holdPose, node: (t) => canvas(holdPose, <Run t={t} v={62 - 9 * (t - b.hold)} blur={0.7} look={[4, 1, 0]} shadowR={26}><Plane t={t} s={TRAVEL} right blast={1.3} back={10} pitch={-0.016 * sm(t, b.hold, b.hold + 0.8)} spin={60 * t} /><Dust t={t} z={-AXIS.z} k={0.6} back={4} size={3.0} /><Dust t={t + 3} z={AXIS.z} k={0.6} back={4} size={3.0} /><Winds t={t} way="out" n={20} r={0.05} color="#2BA7EA" speed={1.2} reach={1.35} /></Run>, 0.02, { ap: 1.8 }) },
    both: { pose: bothPose, node: (t) => canvas(bothPose, <Run t={t} v={52} look={[-6, 1, 28]} shadowR={64} planes={false}><group position={[18 + 2 * (t - b.both), 0, 0]}><Plane t={t} s={TRAVEL} right blast={0.8} back={12} /><Winds t={t} way="out" n={16} r={0.06} color="#2BA7EA" reach={1.4} /></group><group position={[0, 0, 60]}><Asphalt shift={roll(t, 52)} blur={1} /><group position={[-36 + 2.5 * (t - b.both), 0, 0]}><Boeing777 s={0.7} />{[-1, 1].map((q) => <group key={q} position={[-7.07, 2.78, q * 9.93]} scale={1.52}><Wind t={t + q} way="out" n={16} r={0.05} color="#2BA7EA" reach={1.4} /></group>)}</group></group></Run>, 0.02, { ap: 1.4 }) },
    cup: { pose: cupPose, node: (t) => canvas(cupPose, Seat(t, TRAVEL, <CupTray t={t} k={1} />, true), 0.004, { fm: 0.95, ap: 4.5, exposure: 1.15 }) },
    seat: { pose: loopPose, node: (t) => canvas(loopPose, Seat(t - b.end, TRAVEL * 0.34 * sm(t, b.end - 0.22, b.end)), 0.004, { fm: 5.4, ap: 3 }) },
  };
};
void A320neo;
export const ReverseThrustClip: React.FC<ExplainerProps> = (props) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, tl = props.timeline, b = beats(tl), sh = shots(tl, b), segs: Seg<Shot>[] = ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w], tr: TRN[w] ?? "cut" }));
  const shotOf = (q: number) => { let r: Shot = "hook"; for (const s of segs) if (q >= s.a) r = s.w; return r; };
  const titles = [{ from: 0, to: b.out + 0.05, lines: ["Don't [panic]."] }, { from: b.out + 0.03, to: tl.lines[1].start, lines: ["Your engine just", "[split open]."] }];
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#B9D3EC" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["Don't [panic]."]} titles={titles} question={["", ""]} labels={[]} brightLines={["disaster", "fix1", "fix2", "payoff"]} followY={1130} followEnd={b.end - 0.25} />;
};
