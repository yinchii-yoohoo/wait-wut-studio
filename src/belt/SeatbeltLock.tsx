// "This seatbelt just locked solid" (seatbelt-lock, 26 Dec 2026). Event chain + tyre pattern (GUIDEBOOK 23, 26), look v3.
// hook: a hand yanks the belt of a parked car, it stops dead -> crash (what the lock is for) -> reaching for the radio ->
// into the pillar: the reel, a gentle pull, the yank (hook) -> the nose hits, the ball rolls -> loose belt over a jacket, the
// tiny bang -> too tight, the bar twists, soft stop -> the same yank again -> frame 1.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps } from "../common/Explainer";
import { Pose, SceneCanvas } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, Seg } from "../common/cuts";
import { ATMO_DEFAULT, Ground, hdriSunDir, m2u, PhotoSky, Terrain, U, useHdri } from "../common/world";
import { Road } from "../tyre/props";
import { Field } from "./field";
import { SEDAN } from "../common/sedan3d";
import { Airbag, DRING, Fittings, Occupant, Sedan, V } from "./car";
import { CabinEnv } from "./light";
import { PillarBay } from "./pillar";
import { Reel, ReelPose } from "./reel";
import { CrashFx, Wall } from "./crash";

const S = 1 / U, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const cam = (p: THREE.Vector3, g: THREE.Vector3, fov: number): Pose => ({ pos: p.clone().multiplyScalar(S), target: g.clone().multiplyScalar(S), fov });
const mix = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().lerp(b, u);
type Shot = "hook" | "crash" | "throw" | "radio" | "pillar" | "reel" | "gentle" | "yank" | "nose" | "ball" | "loose" | "bang" | "snap" | "ribs" | "give" | "soft" | "test";
const ORDER: Shot[] = ["hook", "crash", "throw", "radio", "pillar", "reel", "gentle", "yank", "nose", "ball", "loose", "bang", "snap", "ribs", "give", "soft", "test"];
const TRN: Record<Shot, Seg<Shot>["tr"]> = { hook: "none", crash: "whipL", throw: "cut", radio: "whipR", pillar: "cut", reel: "push", gentle: "cut", yank: "cut", nose: "whipL", ball: "cut", loose: "whipR", bang: "push", snap: "cut", ribs: "cut", give: "push", soft: "cut", test: "whipR" };
const word = (tl: Timeline, id: string, w: string, fb = 0) => { const h = tl.lines.find((x) => x.id === id)?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z]/g, "").startsWith(w)); return h ? h.start : beatOf(tl, id) + fb; };
type B = Record<Shot, number> & { locked: number; hit: number; radioW: number; swings: number; jams: number; stops: number; rolls: number; locks2: number; bangW: number; snapsW: number; crack: number; lets: number; softW: number; end: number };
const beats = (tl: Timeline): B => {
  const o = (id: string) => beatOf(tl, id) - 0.12;
  return { hook: 0, crash: o("disaster"), throw: word(tl, "disaster", "throw", 1.7) - 0.05, radio: o("constraint"), pillar: o("fix1"), reel: word(tl, "fix1", "belt", 0.9) - 0.1, gentle: o("read"), yank: word(tl, "read", "yank", 2.2) - 0.1, nose: o("problem1"), ball: o("fix2"), loose: o("problem2"), bang: o("fix3"), snap: word(tl, "fix3", "snaps", 2.6) - 0.3, ribs: o("problem3"), give: o("fix4"), soft: word(tl, "fix4", "you", 2.2) - 0.1, test: o("payoff"), end: tl.seconds,
    locked: word(tl, "hook", "locked", 0.9), hit: word(tl, "disaster", "crash", 1.0) + 0.1, radioW: word(tl, "constraint", "radio", 2.2), swings: word(tl, "read", "swings", 3.4), jams: word(tl, "read", "jams", 4.2), stops: word(tl, "fix2", "stops", 1.9), rolls: word(tl, "fix2", "rolls", 2.4), locks2: word(tl, "fix2", "locks", 3), bangW: word(tl, "fix3", "bang", 0.5), snapsW: word(tl, "fix3", "snaps", 2.6), crack: word(tl, "problem3", "crack", 2), lets: word(tl, "fix4", "lets", 0.6), softW: word(tl, "fix4", "softly", 3) };
};
const segments = (b: B): Seg<Shot>[] => ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w], tr: TRN[w] }));

// ---------- worlds ----------
export const World: React.FC<{ at?: THREE.Vector3; size?: number; cabin?: number; road?: boolean; children?: React.ReactNode }> = ({ at = V(0, 0, 0), size = 5, cabin = 0, road, children }) => {
  const info = useHdri("cumulus"), yaw = 0.5 - (info.sunU - 0.5) * Math.PI * 2, sun = hdriSunDir(info, yaw), atmo = { ...ATMO_DEFAULT, seaY: -m2u(50), sun, horizon: "#DCE8F2", haze: "#C9D9E6", rho: 3.2e-4, scaleH: m2u(1200) };
  const tg = useMemo(() => new THREE.Object3D(), []); tg.position.copy(at); const sp = at.clone().addScaledVector(V(0.35, 0.62, 0.7).normalize(), 40);
  return (<><PhotoSky atmo={atmo} name="cumulus" yaw={yaw} env={0.95} exposure={0.95} />{cabin ? <CabinEnv level={cabin} yaw={-Math.PI / 2} /> : null}
    <Ground atmo={atmo} height={47} color="#5C7A3A" /><group position={[0, m2u(-2.5 - 49.6 * 0.28), 0]} scale={[1, 0.28, 1]}><Terrain atmo={atmo} spec={{ kind: "hills", size: [16000, 16000], res: [300, 300], seed: 3 }} position={[0, 0, 0]} /></group>
    <hemisphereLight args={["#CFE2F5", "#5A6B48", cabin ? 0.35 : 0.5]} />
    <group scale={S}><primitive object={tg} /><directionalLight position={sp.toArray()} target={tg} intensity={2.8} color="#FFF1DC" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size} shadow-camera-bottom={-size} shadow-camera-near={1} shadow-camera-far={90} shadow-bias={-0.0003} shadow-normalBias={0.01} />
      <Field blades={road ? ROAD_BLADES : PARK_BLADES} /><Road curve={LANE} length={500} barrier={false} />{children}</group></>);
};
const ROAD_BLADES: [number, number, number, number, number][] = [[-8, 26, -20, -5.5, 26000], [-30, 50, -40, -20, 9000], [6, 21, 5.6, 11.5, 17000]], PARK_BLADES: [number, number, number, number, number][] = [[-8, 10, 5.6, 16, 16000], [-20, 26, 16, 34, 7000], [2, 24, -12, -5.6, 6000]];
const LANE = new THREE.LineCurve3(V(-250, 0, 0), V(250, 0, 0));
const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, near = 0.01) => <SceneCanvas pose={pose} shadows env={0} near={near} far={4e5} logDepth>{kids}</SceneCanvas>;
const MM = 0.001 * S, mmV = (x: number, y: number, z: number) => V(x, y, z).multiplyScalar(0.001);
const Bay: React.FC<{ r: ReelPose; mirror?: boolean; channel?: boolean; key?: React.Key; light?: number }> = ({ r, mirror, channel, light = 2.6 }) => (<><PhotoSky atmo={{ ...ATMO_DEFAULT, seaY: -m2u(50) }} name="cumulus" yaw={0.6} env={0.75} exposure={0.95} /><CabinEnv level={0.4 + light * 0.17} /><hemisphereLight args={["#DCE8F5", "#4A4640", 0.25]} />
  <group scale={MM}><directionalLight position={[260, 420, 520]} intensity={light} color="#FFF1DC" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-150} shadow-camera-right={150} shadow-camera-top={150} shadow-camera-bottom={-150} shadow-camera-near={10} shadow-camera-far={1600} shadow-bias={-0.0004} shadow-normalBias={0.4} /><PillarBay channel={channel} paint="#8C1F28" /><group scale={[1, 1, mirror ? -1 : 1]}><Reel {...r} /></group></group></>);
const WALLX = 14;
const HIDE_CABIN = /passenger/;

type Env = { pose: (t: number) => Pose; node: (t: number) => React.ReactNode };
const shots = (b: B, seconds: number): Record<Shot, Env> => {
  // ---- the yank: the hand runs, then the belt stops it dead; twice more, a little weaker
  const pull = (t: number) => { const q = t - b.locked + 0.02; if (q < 0) return Math.pow(clamp((t + 0.5) / (b.locked + 0.48), 0, 1), 1.7); const tug = (t0: number, k: number) => { const d = q - t0; return d < 0 ? 0 : -k * Math.sin(Math.min(1, d / 0.34) * Math.PI) ** 2; }; return 1 + 0.012 * Math.exp(-q * 9) * Math.cos(q * 60) + tug(0.55, 0.13) + tug(1.05, 0.12) + tug(1.75, 0.1) + tug(2.2, 0.09); };
  const HAND0 = V(0.35, 0.92, 0.43), HAND1 = V(0.36, 0.78, 0.26), handAt = (t: number) => { const k = pull(t); return mix(HAND0, HAND1, k).add(V(0.05 * Math.sin(Math.PI * clamp(k, 0, 1)), 0, 0)); };
  const hookPose = (t: number) => { const q = Math.max(0, t - b.locked), j = q > 0 ? 0.006 * Math.exp(-q * 8) * Math.sin(q * 75) : 0, u = sm(t, -0.5, b.crash); return cam(V(0.8 - 0.06 * u, 1.2 + j, -0.16 + 0.04 * u), V(0.14, 0.75 + j, 0.42), 48 - 4 * u); };
  const inCar = (pose: (t: number) => Pose, kids: React.ReactNode, hide = HIDE_CABIN, crush = 0) => canvas(pose, <World cabin={0.95} at={V(0.2, 0.8, 0.3)} size={3}><Sedan hide={hide} crush={crush} wheels={false} /><Fittings />{kids}</World>);
  const hookNode = (t: number, pose: (t: number) => Pose) => { const h = handAt(t), up = DRING.clone().sub(h).normalize(), fg = V(0.05, -0.45, 0.9).normalize(), w = h.clone().addScaledVector(up, 0.05).addScaledVector(fg, -0.085).add(V(0.028, 0, 0)); return inCar(pose, <Occupant t={t} bend={0.03 + 0.03 * pull(t)} belt={{ on: false, hand: h, pay: pull(t) * 0.33 }} reach={{ left: w.toArray() as [number, number, number], right: [0.34, 0.66, 0.6], look: [0.6, 0.8, 0.55], lookWeight: 0.7, poleBack: -0.9, wrap: 0.9, handDir: { fingers: fg.toArray() as [number, number, number], palm: [-0.95, -0.1, 0.1], palmAxis: "z" } }} />); };
  // ---- the crash, side on, whole event in frame
  const V0 = 15, NOSE = 2.45, crushAt = (q: number) => (q < 0 ? 0 : 0.62 * (1 - Math.exp(-q / 0.041))), carX = (q: number) => WALLX - NOSE + (q < 0 ? V0 * q : crushAt(q) - 0.3 * sm(q, 0.18, 0.95));
  const slowQ = (t: number) => (t - b.nose - 0.7) * 0.045;
  const crashNode = (pose: (t: number) => Pose, q: number, occ: React.ReactNode, t: number) => canvas(pose, <World road at={V(WALLX - 2, 0, 1.8)} size={6}><Wall x={WALLX} z={1.9} /><group position={[carX(q), 0, 1.9]} rotation={[0, 0, -0.035 * sm(q, 0, 0.12) * (1 - sm(q, 0.2, 0.6))]}><Sedan crush={crushAt(q)} roll={(carX(q) / SEDAN.wheelR)} />{occ}<Fittings /></group><CrashFx q={q} x={WALLX} z={1.9} t={t} /></World>, 0.02);
  const crashPose = (t: number) => { const q = t - b.hit, j = q > 0 ? 0.05 * Math.exp(-q * 6) : 0, u = sm(t, b.crash, b.throw); return cam(V(WALLX - 0.4 - 0.7 * u, 1.7 + j * Math.sin(q * 90), 15.6 - 3.2 * u), V(WALLX - 1.35 - 0.2 * u, 1.25 + j * Math.sin(q * 70 + 1), 1.9), 44); };
  const throwK = (t: number) => sm(t, b.throw + 0.05, b.radio - 0.25);
  const throwPose = (t: number) => { const k = throwK(t), j = 0.012 * Math.sin(t * 80) * (1 - k); return cam(V(0.42 + 0.06 * k, 1.16 + j, -0.62), V(0.5 + 0.1 * k, 0.98 + j, 0.42), 66); };
  // ---- the radio
  const rad = (t: number) => sm(t, b.radio + 0.25, b.radio + 1.35), strain = (t: number) => (t > b.radio + 1.3 ? 0.012 * Math.sin((t - b.radio) * 13) * Math.sin((t - b.radio) * 2) : 0);
  const radioPose = (t: number) => { const u = sm(t, b.radio, b.pillar); return cam(V(0.05 + 0.03 * u, 1.31, -0.74 + 0.02 * u), V(0.5, 0.86, 0.2), 65 - 5 * u); };
  // ---- to the pillar
  const pilPose = (t: number) => { const u = sm(t, b.pillar - 0.1, b.reel + 0.2); return cam(mix(V(1.5, 1.35, 4.4), V(0.12, 0.62, 1.75), u), mix(V(0.0, 0.8, 0.5), V(-0.13, 0.52, 0.72), u), 40); };
  const reelPose = (t: number) => { const u = sm(t, b.reel, b.gentle); return cam(mix(mmV(150, 90, 360), mmV(105, 50, 262), u), mmV(0, 2, 8), 34); };
  const slowPull = (t: number, t0: number, t1: number) => { const u = clamp((t - t0) / (t1 - t0), 0, 1); return u * u * (3 - 2 * u); };
  const reelA = (t: number) => 0.3 - 7.2 + 7.2 * slowPull(t, b.pillar, b.reel + 1.0) - 5.2 * slowPull(t, b.reel + 1.1, b.gentle + 0.1);
  const gentleA = (t: number) => 0.3 - 5.6 + 5.6 * slowPull(t, b.gentle - 0.3, b.yank + 0.1), close = (u: number) => cam(mix(mmV(74, 34, 186), mmV(52, 30, 150), u), mmV(2, 4, 24), 34);
  const yankT = b.swings - 0.12, yk = (t: number) => { const q = t - yankT; if (q < 0) return { a: 0, h: 0 }; const T = 0.16; return { a: 0.36 * Math.min(1, q / T) ** 1.6 + (q > T ? 0.012 * Math.exp(-(q - T) * 14) * Math.sin(q * 90) : 0), h: Math.min(1, q / (T * 0.9)) ** 0.8 }; };
  const yankPose = (t: number) => { const c = close(1), u = sm(t, b.yank, b.nose), q = t - b.swings; const j = q > 0.04 ? 0.5 * Math.exp(-(q - 0.04) * 9) * Math.sin(q * 85) : 0; return { ...cam(mix(mmV(52, 30, 150), mmV(22, 34, 122), u).add(mmV(0, j, 0)), mix(mmV(2, 4, 24), mmV(0, 13, 32), u).add(mmV(0, j, 0)), 34), fov: c.fov }; };
  // ---- the nose in slow motion
  const nosePose = (t: number) => { const u = sm(t, b.nose, b.ball); return cam(V(WALLX - 0.2 - 0.5 * u, 1.45, 10.4 - 1.5 * u), V(WALLX - 0.95 - 0.05 * u, 0.95, 1.9), 40); };
  // ---- the ball
  const bk = (t: number) => { const q = clamp((t - b.rolls + 0.08) / 0.3, 0, 1); return q * q * (3 - 2 * q); };
  const ballPose = (t: number) => { const u = sm(t, b.ball, b.loose), q = t - b.stops, j = q > 0 ? 1.2 * Math.exp(-q * 6) * Math.sin(q * 70) : 0; return cam(mix(mmV(58, -4, 170), mmV(30, -18, 122), u).add(mmV(j, 0, 0)), mix(mmV(2, -24, 28), mmV(2, -35, 32), u).add(mmV(j, 0, 0)), 34); };
  // ---- the loose belt, the bang, the snap
  const slackAt = (t: number) => 0.075 * (1 - sm(t, b.snapsW - 0.02, b.snapsW + 0.09)) + (t > b.snapsW + 0.09 ? 0.006 * Math.exp(-(t - b.snapsW) * 9) * Math.sin(t * 70) : 0);
  const loosePose = (t: number) => { const u = sm(t, b.loose, b.bang); return cam(V(0.8 - 0.05 * u, 1.2, -0.28 + 0.04 * u), V(0.2, 0.79, 0.37), 50 - 4 * u); };
  const pluck = (t: number) => 0.5 - 0.5 * Math.cos(clamp((t - b.loose - 0.25) / 1.5, 0, 1) * Math.PI * 2 * 1.5);
  const jacketed = (t: number, pose: (t: number) => Pose, o: { slack: number; hide?: RegExp; bend?: number; x?: number; bag?: number; hand?: boolean; pay?: number }) => { const lh: [number, number, number] = o.hand ? [0.45 + 0.05 * pluck(t), 0.83, 0.24] : [0.5, 0.68, 0.22]; return inCar(pose, <><Occupant t={t} jacket bend={o.bend ?? 0.02} x={o.x} belt={{ on: true, slack: o.slack + (o.hand ? 0.025 * pluck(t) : 0), pay: o.pay }} reach={{ left: lh, right: [0.5, 0.68, 0.6], look: [2.5, 1.0, 0.41], lookWeight: 0.6, wrap: o.hand ? 0.45 : 0.25, handDir: o.hand ? { fingers: [-0.45, 0.15, 0.9], palm: [-0.9, 0, -0.4], palmAxis: "z" } : { fingers: [0.95, -0.2, 0], palm: [0, -1, 0], palmAxis: "z" } }} /><Airbag k={o.bag ?? 0} /></>, o.hide ?? HIDE_CABIN); };
  const fk = (t: number) => clamp((t - b.bangW) / 0.42, 0, 1), flash = (t: number) => { const q = t - b.bangW; return q < 0 ? 0 : Math.min(1, q / 0.05) * Math.exp(-Math.max(0, q - 0.12) * 5); };
  const bangPose = (t: number) => { const u = sm(t, b.bang, b.snap), q = t - b.bangW, j = q > 0 ? 1.5 * Math.exp(-q * 7) * Math.sin(q * 80) : 0; return cam(mix(mmV(-20, 0, 235), mmV(-14, 6, 205), u).add(mmV(j, j, 0)), mmV(-9, -8, 36), 36); };
  const snapPose = (t: number) => { const u = sm(t, b.snap, b.ribs), q = t - b.snapsW, j = q > 0 ? 0.008 * Math.exp(-q * 8) * Math.sin(q * 80) : 0; return cam(V(0.6 - 0.05 * u, 1.13 + j, -0.56), V(0.27, 0.84 + j, 0.36), 50 - 4 * u); };
  const ribsK = (t: number) => sm(t, b.ribs - 0.1, b.crack + 0.1);
  const ribsPose = (t: number) => { const u = sm(t, b.ribs, b.give), j = 0.0025 * Math.sin(t * 57) * ribsK(t); return cam(V(0.74 - 0.05 * u, 1.04 + j, 0.16), V(0.2, 0.87 + j, 0.4), 40 - 4 * u); };
  const tw = (t: number) => 2.6 * slowPull(t, b.lets - 0.1, b.soft + 0.3), givePose = (t: number) => { const u = sm(t, b.give, b.soft); return cam(mix(mmV(200, 40, 40), mmV(172, 34, 26), u), mmV(0, 5, 2), 34); };
  const softPose = (t: number) => { const u = sm(t, b.soft, b.test); return cam(V(0.5 - 0.03 * u, 1.15, -0.68), V(0.33, 0.93, 0.36), 56 - 4 * u); };
  const Lp = seconds;
  return {
    hook: { pose: hookPose, node: (t) => hookNode(t, hookPose) },
    crash: { pose: crashPose, node: (t) => crashNode(crashPose, t - b.hit, <Occupant t={t} belt={{ on: true }} bend={0.05} reach={{ left: [0.53, 0.98, 0.21], right: [0.53, 0.98, 0.55] }} />, t) },
    throw: { pose: throwPose, node: (t) => { const k = throwK(t); return inCar(throwPose, <Occupant t={t} x={0.1 * k} y={0.07 * k} bend={0.05 + 0.42 * k} belt={{ on: true, slack: 0.09 * k, lapSlack: 0.05 * k, pay: 0.3 * k }} reach={{ left: [0.55 + 0.4 * k, 1.0 + 0.16 * k, 0.21 - 0.08 * k], right: [0.55 + 0.38 * k, 1.0 + 0.14 * k, 0.55 + 0.05 * k], look: [3, 1.0, 0.41], lookWeight: 0.6 }} />, HIDE_CABIN, 0.62); } },
    radio: { pose: radioPose, node: (t) => { const k = rad(t), s = strain(t); return inCar(radioPose, <Occupant t={t} bend={0.02 + 0.22 * k + s} belt={{ on: true, pay: 0.05 * k }} reach={{ left: [lerp(0.42, 0.53, k) + s, lerp(0.88, 0.9, k), lerp(0.22, 0.06, k)], right: [0.53, 0.98, 0.55], look: [0.8, 0.86, 0.0], lookWeight: 0.8, wrap: 0.12, handDir: { fingers: [0.92, 0.08, -0.32], palm: [0, -1, 0], palmAxis: "z" } }} />); } },
    pillar: { pose: pilPose, node: (t) => canvas(pilPose, <World at={V(0, 0, 0.6)} size={4}><Sedan xray={sm(t, b.pillar + 0.15, b.pillar + 0.9)} /><Fittings /><group position={[-0.13, 0.5, 0.72]} scale={0.001}><Reel a={reelA(t)} pay={reelA(t) * 23} /></group><Occupant t={t} belt={{ on: true, pay: 0.05 * t }} reach={{ left: [0.53, 0.98, 0.21], right: [0.53, 0.98, 0.55] }} /></World>) },
    reel: { pose: reelPose, node: (t) => canvas(reelPose, <Bay r={{ a: reelA(t), pay: reelA(t) * 23 }} />, 0.0005) },
    gentle: { pose: (t) => close(sm(t, b.gentle, b.yank)), node: (t) => canvas((q) => close(sm(q, b.gentle, b.yank)), <Bay r={{ a: gentleA(t), pay: gentleA(t) * 23 }} />, 0.0005) },
    yank: { pose: yankPose, node: (t) => { const k = yk(t), a = 0.3 + k.a; return canvas(yankPose, <Bay r={{ a, hook: k.h, pay: a * 23 }} />, 0.0005); } },
    nose: { pose: nosePose, node: (t) => crashNode(nosePose, slowQ(t), <Occupant t={0} belt={{ on: true }} bend={0.05} reach={{ left: [0.53, 0.98, 0.21], right: [0.53, 0.98, 0.55] }} />, t) },
    ball: { pose: ballPose, node: (t) => { const k = bk(t); return canvas(ballPose, <Bay r={{ a: 0.9 + 0.06 * sm(t, b.locks2 - 0.1, b.locks2 + 0.05), ball: k }} />, 0.0005); } },
    loose: { pose: loosePose, node: (t) => jacketed(t, loosePose, { slack: 0.075, hand: true }) },
    bang: { pose: bangPose, node: (t) => canvas(bangPose, <Bay mirror light={1.1} r={{ openBack: true, fire: fk(t), flash: flash(t), a: -3.4 * fk(t), pay: -3.4 * fk(t) * 23 }} />, 0.0005) },
    snap: { pose: snapPose, node: (t) => jacketed(t, snapPose, { slack: slackAt(t), pay: -0.12 * sm(t, b.snapsW, b.snapsW + 0.09), bag: 0.75 * sm(t, b.snap, b.snapsW + 0.5) }) },
    ribs: { pose: ribsPose, node: (t) => jacketed(t, ribsPose, { slack: 0, bend: 0.04 + 0.1 * ribsK(t), x: 0.03 * ribsK(t), hide: /passenger|steering|column/ }) },
    give: { pose: givePose, node: (t) => canvas(givePose, <Bay channel light={1.6} r={{ ghost: 1, twist: tw(t), a: 0, pay: tw(t) * 23 }} />, 0.0005) },
    soft: { pose: softPose, node: (t) => { const k = slowPull(t, b.soft - 0.1, b.softW + 0.2); return jacketed(t, softPose, { slack: 0, bend: 0.14 + 0.3 * k, x: 0.03 + 0.03 * k, bag: 1, pay: 0.08 * k }); } },
    test: { pose: (t) => { const k = sm(t, b.test, seconds - 0.4), a = hookPose(t - Lp), c = cam(V(0.8, 1.24, -0.3), V(0.16, 0.76, 0.4), 55); return { pos: c.pos.clone().lerp(a.pos, k), target: c.target.clone().lerp(a.target, k), fov: lerp(c.fov!, a.fov!, k) } as Pose; }, node: (t) => { const tt = Math.max(-0.5, t - Lp); return hookNode(tt, () => { const k = sm(t, b.test, seconds - 0.4), a = hookPose(t - Lp), c = cam(V(0.8, 1.24, -0.3), V(0.16, 0.76, 0.4), 55); return { pos: c.pos.clone().lerp(a.pos, k), target: c.target.clone().lerp(a.target, k), fov: lerp(c.fov!, a.fov!, k) } as Pose; }); } },
  };
};

export const SeatbeltLockClip: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline, { fps } = useVideoConfig(), t = useCurrentFrame() / fps;
  const { sh, segs } = useMemo(() => { const q = beats(tl); return { sh: shots(q, tl.seconds), segs: segments(q) }; }, [tl]);
  const shotOf = (q: number) => { let w: Shot = "hook"; for (const x of segs) if (q >= x.a) w = x.w; return w; };
  const and = word(tl, "hook", "and", 1.6);
  const titles = [{ from: 0, to: and, lines: ["This seatbelt just", "[locked] solid"] }, { from: and - 0.02, to: tl.lines[1].start, lines: ["and the car isn't", "even [moving]"] }];
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#BFD3E2" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["This seatbelt just", "[locked] solid"]} titles={titles} question={["", ""]} labels={[]} />;
};
