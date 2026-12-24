// "This seatbelt just locked solid" (seatbelt-lock, 26 Dec 2026). Event chain + tyre pattern (GUIDEBOOK 23, 26), look v3.
// The driver is the crash-test dummy with the pink wig (owner, 24 Dec), moved only by simulation.
// hook: it yanks its own belt in a parked car, it stops dead -> crash (what the lock is for) -> reaching for the radio ->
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
import { Fittings, Sedan, V } from "./car";
import { Driver, GlassStar, Yank } from "./driver";
import { ClothBag } from "./dummy";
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
const ROAD_BLADES: [number, number, number, number, number][] = [[-14, 26, -20, -5.5, 30000], [-30, 50, -40, -20, 9000], [-12, 21, 5.6, 11.5, 36000]], PARK_BLADES: [number, number, number, number, number][] = [[-8, 10, 5.6, 16, 16000], [-20, 26, 16, 34, 7000], [2, 24, -12, -5.6, 6000]];
const LANE = new THREE.LineCurve3(V(-250, 0, 0), V(250, 0, 0));
const canvas = (pose: (t: number) => Pose, kids: React.ReactNode, near = 0.01) => <SceneCanvas pose={pose} shadows env={0} near={near} far={4e5} logDepth>{kids}</SceneCanvas>;
const MM = 0.001 * S, mmV = (x: number, y: number, z: number) => V(x, y, z).multiplyScalar(0.001);
const Bay: React.FC<{ r: ReelPose; mirror?: boolean; channel?: boolean; open?: boolean; key?: React.Key; light?: number }> = ({ r, mirror, channel, open, light = 2.6 }) => (<><PhotoSky atmo={{ ...ATMO_DEFAULT, seaY: -m2u(50) }} name="cumulus" yaw={0.6} env={0.75} exposure={0.95} /><CabinEnv level={0.4 + light * 0.17} /><hemisphereLight args={["#DCE8F5", "#4A4640", 0.25]} />
  <group scale={MM}><directionalLight position={[260, 420, 520]} intensity={light} color="#FFF1DC" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-150} shadow-camera-right={150} shadow-camera-top={150} shadow-camera-bottom={-150} shadow-camera-near={10} shadow-camera-far={1600} shadow-bias={-0.0004} shadow-normalBias={0.4} /><PillarBay channel={channel} open={open} paint="#8C1F28" /><group scale={[1, 1, mirror ? -1 : 1]}><Reel {...r} /></group></group></>);
const WALLX = 14;
const HIDE_CABIN = /passenger/, FRONT = /passenger|windshield$|side-mirror|Wiper/; // FRONT: the camera stands at the windscreen, so the glass is out of its way

type Env = { pose: (t: number) => Pose; node: (t: number) => React.ReactNode };
const shots = (tl: Timeline, b: B, seconds: number): Record<Shot, Env> => {
  // ---- the yank. q = 0 is the moment the reel locks: 0.5 s into the clip, and again (second tug) on the word "locked".
  // The last shot runs the seconds before it, so the end of the clip flows straight into frame 1.
  const LOCK0 = 0.5, hookPose = (t: number) => { const j = [-1.97, 0, 0.72, 1.72, 2.52].reduce((v, h) => { const q = t - LOCK0 - h; return v + (q > 0 ? 0.0055 * Math.exp(-q * 8) * Math.sin(q * 75) : 0); }, 0), u = sm(t, -0.5, b.crash), f = sm(t, 0.2, 0.8); return cam(V(1.0 - 0.05 * u, 1.27 + j, -0.2 + 0.02 * u), V(0.05, 1.035 + j, 0.39 - 0.085 * f), 52 - 2 * u); };
  const inCar = (pose: (t: number) => Pose, kids: React.ReactNode, hide = HIDE_CABIN, crush = 0) => canvas(pose, <World cabin={0.95} at={V(0.2, 0.8, 0.3)} size={3}><Sedan hide={hide} crush={crush} wheels={false} /><Fittings />{kids}</World>);
  const car = (p: Pose) => p.pos.clone().multiplyScalar(U), hookNode = (t: number, pose: (t: number) => Pose, at = t) => inCar(pose, <Yank q={t - LOCK0} eye={car(pose(at))} />, FRONT);
  // ---- the crash, side on, whole event in frame
  const V0 = 15, NOSE = 2.45, crushAt = (q: number) => (q < 0 ? 0 : 0.62 * (1 - Math.exp(-q / 0.041))), carX = (q: number) => WALLX - NOSE + (q < 0 ? V0 * q : crushAt(q) - 0.3 * sm(q, 0.18, 0.95));
  const slowQ = (t: number) => (t - b.nose - 0.6) * 0.026;
  const inWreck = (p: Pose, q: number) => car(p).sub(V(carX(q), 0, 1.9)), crashNode = (pose: (t: number) => Pose, q: number, occ: React.ReactNode, t: number) => canvas(pose, <World road at={V(WALLX - 2, 0, 1.8)} size={6}><Wall x={WALLX} z={1.9} /><group position={[carX(q), 0, 1.9]} rotation={[0, 0, -0.035 * sm(q, 0, 0.12) * (1 - sm(q, 0.2, 0.6))]}><Sedan crush={crushAt(q)} roll={(carX(q) / SEDAN.wheelR)} />{occ}<Fittings /></group><CrashFx q={q} x={WALLX} z={1.9} t={t} /></World>, 0.02);
  // the camera drives along with the car and stops at the wall, so the car is in the picture from the first frame of the shot
  const crashPose = (t: number) => { const q = t - b.hit, j = q > 0 ? 0.05 * Math.exp(-q * 6) : 0, u = sm(t, b.crash, b.throw), A = (WALLX - NOSE + V0 * Math.min(q, 0.3)) + 0.7, B2 = WALLX - 1.4, x = -Math.log(Math.exp(-A / 0.45) + Math.exp(-B2 / 0.45)) * 0.45; return cam(V(x + 0.5 - 0.3 * u, 1.7 + j * Math.sin(q * 90), 15.6 - 3.2 * u), V(x, 1.25 + j * Math.sin(q * 70 + 1), 1.9), 44); };
  // through the windscreen, in slow motion: the reel just spins, the head reaches the glass on "windscreen"
  const screenW = word(tl, "disaster", "windscreen", 2.5) + 0.12, throwQ = (t: number) => 0.0765 + (t < screenW ? (t - screenW) * 0.055 : (t - screenW) * 0.032);
  const throwPose = (t: number) => { const u = sm(t, b.throw, b.radio), q = t - screenW, j = 0.004 * Math.sin(t * 60) + (q > 0 ? 0.012 * Math.exp(-q * 9) * Math.sin(q * 80) : 0); return cam(V(1.6 - 0.1 * u, 1.5 + j, -0.12), V(0.36 + 0.1 * u, 1.12 + j, 0.36), 37); };
  // ---- the radio
  const radQ = (t: number) => 0.3 + (t - b.radio) * 0.8;
  const radioPose = (t: number) => { const u = sm(t, b.radio, b.pillar), v = sm(t, b.radio + 1.05, b.pillar - 0.35); return cam(mix(V(-0.06 + 0.03 * u, 1.3, -0.66 + 0.02 * u), V(0.2, 1.27, -0.4), v), mix(V(0.52, 0.9, 0.1), V(0.66, 0.97, 0.075), v), 66 - 3 * u - 14 * v); }; // moves in on the gap between the fingers and the screen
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
  const ballPose = (t: number) => { const u = sm(t, b.ball, b.loose), q = t - b.stops, j = q > 0 ? 0.55 * Math.exp(-q * 6) * Math.sin(q * 45) : 0; return cam(mix(mmV(58, -4, 170), mmV(30, -18, 122), u).add(mmV(j, 0, 0)), mix(mmV(2, -24, 28), mmV(2, -35, 32), u).add(mmV(j, 0, 0)), 34); };
  // ---- the loose belt, the bang, the snap
  const slackAt = (t: number) => 0.055 * (1 - sm(t, b.snapsW - 0.02, b.snapsW + 0.09)) + (t > b.snapsW + 0.09 ? 0.004 * Math.exp(-(t - b.snapsW) * 9) * Math.sin(t * 70) : 0);
  const loosePose = (t: number) => { const u = sm(t, b.loose, b.bang); return cam(V(0.74 - 0.04 * u, 1.2, -0.46 + 0.02 * u), V(0.2, 0.91, 0.38), 51 - 3 * u); };
  // the tightener in slow motion: bang -> hot gas pushes the balls round -> they turn the wheel -> the loose belt is pulled down into the reel
  const fk = (t: number) => { const u = clamp((t - b.bangW - 0.04) / (b.snap + 0.1 - b.bangW), 0, 1); return 0.75 * u + 0.25 * (1 - (1 - u) ** 3); }, fireA = (t: number) => (-fk(t) * 118) / 15.4, flash = (t: number) => { const q = t - b.bangW; return q < 0 ? 0 : Math.min(1, q / 0.05) * Math.exp(-Math.max(0, q - 0.14) * 4.5); };
  const bangPose = (t: number) => { const u = sm(t, b.bangW + 0.12, b.bangW + 0.95), d = sm(t, b.bang, b.bangW + 0.1), e = sm(t, b.bangW + 0.9, b.snap), q = t - b.bangW, j = q > 0 ? 1.8 * Math.exp(-q * 7) * Math.sin(q * 80) : 0; return cam(mix(mix(mmV(28, -18, 150), mmV(22, -20, 138), d), mix(mmV(178, 52, 232), mmV(166, 50, 218), e), u).add(mmV(j, j, 0)), mix(mmV(-26, -36, 34), mmV(3, 22, 14), u), lerp(34, 40, u)); };
  const snapQ = (t: number) => 0.0125 + Math.max(0, t - b.snapsW + 0.05) * 0.026, snapPose = (t: number) => { const u = sm(t, b.snap, b.ribs), q = t - b.snapsW, j = q > 0 ? 0.008 * Math.exp(-q * 8) * Math.sin(q * 80) : 0; return cam(V(0.62 - 0.04 * u, 1.3 + j, -0.5), V(0.14, 0.92 + j, 0.36), 56 - 4 * u); };
  const ribsK = (t: number) => sm(t, b.ribs - 0.1, b.crack + 0.1);
  const ribsPose = (t: number) => { const u = sm(t, b.ribs, b.give), j = 0.0025 * Math.sin(t * 57) * ribsK(t); return cam(V(0.76 - 0.05 * u, 1.3 + j, 0.35), V(0.12, 0.9 + j, 0.4), 47 - 4 * u); };
  const tw = (t: number) => 2.6 * slowPull(t, b.lets - 0.1, b.soft + 0.3), givePose = (t: number) => { const u = sm(t, b.give, b.soft); return cam(mix(mmV(200, 40, 40), mmV(172, 34, 26), u), mmV(0, 5, 2), 34); };
  const softQ = (t: number) => 0.045 + 0.085 * slowPull(t, b.soft - 0.2, b.test + 0.1), softPose = (t: number) => { const u = sm(t, b.soft, b.test); return cam(V(0.36 + 0.02 * u, 1.13, -0.62), V(0.2 + 0.03 * u, 0.97, 0.42), 66 - 3 * u); };
  const testPose = (t: number) => { const k = sm(t, b.test + 0.2, seconds - 0.7), a = hookPose(t - seconds), c = cam(V(0.86, 1.2, -0.04), V(0.06, 1.02, 0.42), 50); return { pos: c.pos.clone().lerp(a.pos, k), target: c.target.clone().lerp(a.target, k), fov: lerp(c.fov!, a.fov!, k) } as Pose; };
  return {
    hook: { pose: hookPose, node: (t) => hookNode(t, hookPose) },
    crash: { pose: crashPose, node: (t) => crashNode(crashPose, t - b.hit, <Driver take="free" q={t - b.hit} eye={inWreck(crashPose(t), t - b.hit)} />, t) },
    throw: { pose: throwPose, node: (t) => { const q = throwQ(t), c = crushAt(q); return inCar(throwPose, <><Driver take="free" q={q} eye={car(throwPose(t))} pay={2 * q} /><GlassStar at={V(0.52, 1.371, 0.38)} k={sm(q, 0.0755, 0.0785)} /><Wall x={NOSE - c} z={0} /></>, HIDE_CABIN, c); } },
    radio: { pose: radioPose, node: (t) => inCar(radioPose, <Driver take="radio" q={radQ(t)} eye={car(radioPose(t))} />) },
    pillar: { pose: pilPose, node: (t) => canvas(pilPose, <World at={V(0, 0, 0.6)} size={4}><Sedan xray={sm(t, b.pillar + 0.15, b.pillar + 0.9)} /><Fittings /><group position={[-0.13, 0.5, 0.72]} scale={0.001}><Reel a={reelA(t)} pay={reelA(t) * 23} /></group><Driver take="free" q={-0.02} eye={car(pilPose(t))} pay={0.05 * t} /></World>) },
    reel: { pose: reelPose, node: (t) => canvas(reelPose, <Bay r={{ a: reelA(t), pay: reelA(t) * 23 }} />, 0.0005) },
    gentle: { pose: (t) => close(sm(t, b.gentle, b.yank)), node: (t) => canvas((q) => close(sm(q, b.gentle, b.yank)), <Bay r={{ a: gentleA(t), pay: gentleA(t) * 23 }} />, 0.0005) },
    yank: { pose: yankPose, node: (t) => { const k = yk(t), a = 0.3 + k.a; return canvas(yankPose, <Bay r={{ a, hook: k.h, pay: a * 23 }} />, 0.0005); } },
    nose: { pose: nosePose, node: (t) => crashNode(nosePose, slowQ(t), <Driver take="free" q={slowQ(t)} eye={inWreck(nosePose(t), slowQ(t))} />, t) },
    ball: { pose: ballPose, node: (t) => { const k = bk(t); return canvas(ballPose, <Bay r={{ a: 0.9 + 0.06 * sm(t, b.locks2 - 0.1, b.locks2 + 0.05), ball: k }} />, 0.0005); } },
    loose: { pose: loosePose, node: (t) => inCar(loosePose, <Driver take="loose" q={t - b.loose} eye={car(loosePose(t))} jacket />, FRONT) },
    bang: { pose: bangPose, node: (t) => canvas(bangPose, <Bay mirror open light={1.5} r={{ openBack: true, fire: fk(t), flash: flash(t), a: fireA(t), pay: fireA(t) * 23, loose: 1 - sm(fk(t), 0.05, 0.8) }} />, 0.0005) },
    snap: { pose: snapPose, node: (t) => inCar(snapPose, <><Driver take="locked" q={snapQ(t)} eye={car(snapPose(t))} jacket slack={slackAt(t)} deep={0.028 * sm(t, b.snapsW, b.snapsW + 0.09)} pay={-0.12 * sm(t, b.snapsW, b.snapsW + 0.09)} /><ClothBag q={snapQ(t)} /></>) },
    ribs: { pose: ribsPose, node: (t) => inCar(ribsPose, <Driver take="locked" q={0.044 + 0.01 * sm(t, b.ribs, b.give)} eye={car(ribsPose(t))} jacket deep={0.028 + 0.026 * ribsK(t)} xray={sm(t, b.ribs + 0.45, b.ribs + 1.15)} hot={sm(t, b.crack - 0.25, b.crack + 0.1)} />, /passenger|windshield$|side-mirror|Wiper|steering|column/) },
    give: { pose: givePose, node: (t) => canvas(givePose, <Bay channel light={1.6} r={{ ghost: 1, twist: tw(t), a: 0, pay: tw(t) * 23 }} />, 0.0005) },
    soft: { pose: softPose, node: (t) => { const k = slowPull(t, b.soft - 0.1, b.softW + 0.2); return inCar(softPose, <><Driver take="locked" q={softQ(t)} eye={car(softPose(t))} jacket deep={0.034 - 0.016 * k} pay={0.12 * k} /><ClothBag q={softQ(t)} /></>); } },
    test: { pose: testPose, node: (t) => hookNode(t - seconds, testPose, t) },
  };
};

export const SeatbeltLockClip: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline, { fps } = useVideoConfig(), t = useCurrentFrame() / fps;
  const { sh, segs } = useMemo(() => { const q = beats(tl); return { sh: shots(tl, q, tl.seconds), segs: segments(q) }; }, [tl]);
  const shotOf = (q: number) => { let w: Shot = "hook"; for (const x of segs) if (q >= x.a) w = x.w; return w; };
  const and = word(tl, "hook", "and", 1.6);
  const titles = [{ from: 0, to: and, lines: ["This seatbelt just", "[locked] solid"] }, { from: and - 0.02, to: tl.lines[1].start, lines: ["and the car isn't", "even [moving]"] }];
  return <Explainer {...props} scene={<CutScene t={t} segs={segs} render={(w) => sh[w].node(t)} bg="#BFD3E2" />} pose={(q) => sh[shotOf(q)].pose(q)} hook={["This seatbelt just", "[locked] solid"]} titles={titles} question={["", ""]} labels={[]} brightLines={["read", "fix2", "fix4"]} />;
};
