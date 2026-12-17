// Both engines stop: the plane glides (17 Dec 2026). First clip on the realistic A320neo (FlightGear, GPL-2.0) and the
// first daily clip in the 17 Dec test format (GUIDEBOOK s19 + s20): real plane on screen to ~10 s, no stamp, ends on the
// payoff with the follow button. Calm tone: daylight above clouds, no alarms, smoke or crash.
// Shots: open (left engine, fan blur winds down to windmilling, pull back) -> whipR: along the wing, air over it, "lift"
// -> whipL: side, the push arrow fades, speed arrow shrinks -> push: nose lowers, gentle slope line -> whipD: 1 m down /
// 15 m forward triangle on the path -> push: far out, the glide line to the sea, 150+ km -> whipR: power lines from the
// engines to the controls go dark -> punch: belly, the RAT swings down and spins, lines light again -> glitch: hologram
// map, the 2001 A330 glide (120 km, 19 min, 306) -> whipR: the plane gliding, back to the frame-1 engine angle (loop).
// Units: 1 = 2.6 m (the plane is scaled 1/2.6 so the shared sky and clouds fit). Nose +x, up +y, left wing -z.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Clouds, DaySky, HOLO } from "../common/env";
import { A320neo } from "../common/a320neo";
import { Pose, SceneCanvas, V } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { CutScene, Seg, lin, path } from "../common/cuts";
import { Credit } from "../common/credit";

const S = 1 / 2.6;
const M = (x: number, y: number, z: number) => V(x * S, y * S, z * S); // metres in the model -> scene units
const FAN_L = M(6.38, 2.06, -5.63);
const RAT_T = M(2.74, 1.61, -1.78); // RAT turbine centre (deployed)
const RAT_H = M(2.72, 2.21, -1.73); // RAT hinge
const WING_MID = M(-0.5, 4.6, -9.0); // left wing, mid-span upper surface
const AILERON = M(-2.3, 4.55, -14.8);
const ELEVATOR = M(-16.8, 5.4, -3.6);
const RUDDER = M(-16.5, 9.0, 0);
const NOSE = M(18.8, 3.8, 0);
const SEA_Y = -8;
const RANGE_END = V(NOSE.x + 0.5 + 15 * (NOSE.y - 0.2 - SEA_Y), SEA_Y + 0.05, 0); // true 15:1 slope down to the sea
const DROP_TOP = NOSE.clone().add(V(-2.5, -0.9, 0)); // under the plane
const CRUISE_KM = 11; // about 35,000-37,000 ft
const EVEREST_H = ((DROP_TOP.y - SEA_Y) * 8.85) / CRUISE_KM; // same scale as the drop line
const EVEREST_X = DROP_TOP.x + 9;
const BODY = M(0, 3.8, 0);

// ---------------- beats ----------------
type B = {
  hook: number; hint: number; stakes: number; hill: number; ratio: number; height: number; range: number; power: number; rat: number;
  proof: number; payoff: number; end: number;
  lift: number; slows: number; nose: number; fifteen: number; km11: number; everest: number; km150: number; drops: number; powers: number; n306: number;
};
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};
const beats = (tl: Timeline): B => {
  const o = {
    hook: beatOf(tl, "hook"), hint: beatOf(tl, "hint"), stakes: beatOf(tl, "stakes"), hill: beatOf(tl, "hill"), ratio: beatOf(tl, "ratio"),
    height: beatOf(tl, "height"), range: beatOf(tl, "range"), power: beatOf(tl, "power"), rat: beatOf(tl, "rat"), proof: beatOf(tl, "proof"), payoff: beatOf(tl, "payoff"),
    end: tl.seconds,
  };
  return {
    ...o,
    lift: word(tl, "hint", "lift", o.hint + 1.8),
    slows: word(tl, "stakes", "slows", o.stakes + 1.3),
    nose: word(tl, "hill", "nose", o.hill + 1.2),
    fifteen: word(tl, "ratio", "15", o.ratio + 1.8),
    km11: word(tl, "height", "11", o.height + 0.8),
    everest: word(tl, "height", "everest", o.height + 2.6),
    km150: word(tl, "range", "150", o.range + 1.4),
    drops: word(tl, "rat", "drops", o.rat + 1.0),
    powers: word(tl, "rat", "powers", o.rat + 2.6),
    n306: word(tl, "proof", "306", o.proof + 4.2),
  };
};

// ---------------- shots ----------------
type World = "open" | "wing" | "side" | "hill" | "ratio" | "range" | "power" | "rat" | "proof" | "payoff";
const segments = (b: B): Seg<World>[] => [
  { w: "open", a: -1, tr: "none" },
  { w: "wing", a: b.hint - 0.1, tr: "whipR" },
  { w: "side", a: b.stakes - 0.1, tr: "whipL" },
  { w: "hill", a: b.hill - 0.1, tr: "push" },
  { w: "ratio", a: b.ratio - 0.1, tr: "whipD" },
  { w: "range", a: b.height - 0.1, tr: "push" },
  { w: "power", a: b.power - 0.1, tr: "whipR" },
  { w: "rat", a: b.rat - 0.1, tr: "punch" },
  { w: "proof", a: b.proof - 0.1, tr: "glitch" },
  { w: "payoff", a: b.payoff - 0.1, tr: "whipR" },
];

// frame 1: close front-left of the left engine, slightly below, fan filling the left of the frame
const OPEN_K = { pos: FAN_L.clone().add(V(3.0, 0.15, -2.6)), tgt: FAN_L.clone().add(V(-0.4, 0.05, 0.3)) };

const poseFor = (w: World, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  switch (w) {
    case "open":
      return path([
        { t: 0, ...OPEN_K, fov: 40 },
        { t: 0.9, ...OPEN_K, fov: 40, ease: lin },
        { t: z + 0.15, pos: V(9.5, 1.2, -12.5), tgt: BODY.clone().add(V(0.4, -0.1, -1.2)), fov: 40, ease: Easing.inOut(Easing.cubic) },
      ]);
    case "wing":
      // above and behind the left wing, looking out along it
      return path([
        { t: a - 0.2, pos: V(-6.8, 5.6, 1.6), tgt: WING_MID.clone().add(V(1.2, -0.4, -0.6)), fov: 46 },
        { t: z + 0.15, pos: V(-6.2, 5.2, 1.0), tgt: WING_MID.clone().add(V(1.4, -0.4, -1.0)), fov: 46, ease: lin },
      ]);
    case "side":
      return path([
        { t: a - 0.2, pos: V(7.5, 2.0, -24), tgt: BODY.clone().add(V(6.6, -0.4, 0)), fov: 44 },
        { t: z + 0.15, pos: V(7.0, 1.9, -22.5), tgt: BODY.clone().add(V(6.4, -0.4, 0)), fov: 44, ease: lin },
      ]);
    case "hill":
      return path([
        { t: a - 0.2, pos: V(-4, 3.2, -20), tgt: BODY.clone().add(V(2.5, -1.2, 0)), fov: 46 },
        { t: z + 0.15, pos: V(-2, 2.2, -22), tgt: BODY.clone().add(V(4, -1.8, 0)), fov: 46, ease: lin },
      ]);
    case "ratio":
      return path([
        { t: a - 0.2, pos: V(9.5, 2.2, -26), tgt: V(11.5, -0.2, 0), fov: 44 },
        { t: z + 0.15, pos: V(10.5, 2.0, -26.5), tgt: V(12, -0.4, 0), fov: 44, ease: lin },
      ]);
    case "range":
      // far out: the whole glide line to the sea
      return path([
        { t: a - 0.2, pos: V(8.6, -1.6, -42), tgt: V(8.6, -3.4, 0), fov: 50 },
        { t: b.range - 0.3, pos: V(9.2, -1.9, -39), tgt: V(9.0, -3.5, 0), fov: 50, ease: lin },
        { t: b.range + 0.9, pos: V(-16, 6, -26), tgt: V(16, -3, 0), fov: 50, ease: Easing.inOut(Easing.cubic) },
        { t: z + 0.15, pos: V(-42, 16, -46), tgt: V(70, -6, 0), fov: 50, ease: Easing.inOut(Easing.cubic) },
      ]);
    case "power":
      // high behind the left wing: engines, wing controls and the tail in one frame
      return path([
        { t: a - 0.2, pos: V(-16, 9, -9.5), tgt: BODY.clone().add(V(-1.5, -0.6, -1.5)), fov: 46 },
        { t: z + 0.15, pos: V(-15, 8, -10.5), tgt: BODY.clone().add(V(-1.0, -0.6, -1.5)), fov: 46, ease: lin },
      ]);
    case "rat":
      // low on the left side of the belly, looking up at the RAT bay
      return path([
        { t: a - 0.2, pos: RAT_T.clone().add(V(-2.3, -0.55, -2.0)), tgt: RAT_T.clone().add(V(0, 0.12, 0)), fov: 40 },
        { t: z + 0.15, pos: RAT_T.clone().add(V(-1.9, -0.45, -1.65)), tgt: RAT_T.clone().add(V(0, 0.08, 0)), fov: 40, ease: lin },
      ]);
    case "proof":
      return () => ({ pos: V(0, 0, 10), target: V(0, 0, 0), fov: 40 });
    case "payoff":
      // the plane gliding past, ending on the frame-1 engine angle so the loop closes
      return path([
        { t: a - 0.2, pos: V(10, 2.4, -14), tgt: BODY.clone().add(V(0.5, -0.3, -1.5)), fov: 42 },
        { t: b.end - 1.3, pos: V(6.5, 1.4, -8.5), tgt: FAN_L.clone().add(V(-1.5, 0, 0.6)), fov: 41, ease: Easing.inOut(Easing.cubic) },
        { t: b.end, ...OPEN_K, fov: 40, ease: Easing.inOut(Easing.cubic) },
      ]);
  }
};

// ---------------- helpers ----------------
/** fan angle: fast while running (blur), winds down after the flame-out to a slow windmill */
const fanAngle = (t: number) => {
  const t0 = 0.35, t1 = 2.2, w0 = 60, w1 = 3.2;
  if (t < t0) return w0 * t;
  if (t < t1) {
    const k = (t - t0) / (t1 - t0);
    return w0 * t0 + (t1 - t0) * (w0 * (k - (k * k) / 2) + w1 * (k * k) / 2); // linear spin-down
  }
  return w0 * t0 + (t1 - t0) * (w0 / 2 + w1 / 2) + w1 * (t - t1);
};
const fanBlur = (t: number) => 1 - prog(t, 0.3, 1.1);

const Tube: React.FC<{ pts: THREE.Vector3[]; r?: number; color: string; opacity?: number; draw?: number; dashed?: boolean; glow?: boolean }> = ({ pts, r = 0.04, color, opacity = 1, draw = 1, glow }) => {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), 64, r, 8, false), [pts, r]);
  const n = geo.index ? geo.index.count : 0;
  geo.setDrawRange(0, Math.floor((n * Math.max(0, Math.min(1, draw))) / 6) * 6);
  if (opacity <= 0.01 || draw <= 0.001) return null;
  return (
    <mesh geometry={geo}>
      {glow ? <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} /> : <meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.5} />}
    </mesh>
  );
};
/** dashed straight line as a row of short tubes */
const Dashes: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; n: number; r: number; color: string; draw: number; opacity?: number }> = ({ a, b, n, r, color, draw, opacity = 1 }) => (
  <>
    {new Array(n).fill(0).map((_, i) => {
      if (draw <= 0.001 || i / n > draw) return null;
      const p0 = a.clone().lerp(b, i / n), p1 = a.clone().lerp(b, (i + 0.55) / n);
      return <Tube key={i} pts={[p0, p1]} r={r} color={color} glow opacity={opacity} />;
    })}
  </>
);
/** a cone arrow from `from` along `dir` (unit) of length len */
const Arrow: React.FC<{ from: THREE.Vector3; dir: THREE.Vector3; len: number; color: string; opacity?: number; r?: number }> = ({ from, dir, len, color, opacity = 1, r = 0.07 }) => {
  if (len <= 0.01 || opacity <= 0.01) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
  const body = Math.max(0.01, len - r * 4);
  return (
    <group position={from} quaternion={q}>
      <mesh position={[0, body / 2, 0]}>
        <cylinderGeometry args={[r, r, body, 12]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <mesh position={[0, body + r * 2, 0]}>
        <coneGeometry args={[r * 2.4, r * 4, 16]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
      </mesh>
    </group>
  );
};
/** air flowing over the wing: short white streaks sliding aft */
const Airflow: React.FC<{ t: number; speed: number; opacity: number }> = ({ t, speed, opacity }) => {
  const lines = useMemo(() => new Array(9).fill(0).map((_, i) => ({ z: -1.6 - i * 0.5, y: 0.1 + ((i * 37) % 3) * 0.04, ph: (i * 0.37) % 1 })), []);
  if (opacity <= 0.01) return null;
  return (
    <>
      {lines.map((l, i) => {
        const span = 9;
        const x = 4 - (((t * speed + l.ph * span) % span) + span) % span;
        const zz = l.z * (1 - 0.05 * (4 - x)); // follow the wing sweep a little
        const wingY = WING_MID.y + 0.05 + (-l.z - 3.4) * 0.03;
        return <Tube key={i} pts={[V(x, wingY + l.y, zz), V(x - 1.6, wingY + l.y - 0.02, zz + 0.16)]} r={0.008} color="#FFFFFF" glow opacity={opacity * 0.7} />;
      })}
    </>
  );
};

// ---------------- 3D world ----------------
type St = { t: number; pitch: number; descent: number; rat: number; ratSpin: number; cloudSpeed: number; showFan: boolean };
const Sky: React.FC<{ s: St; clouds?: boolean }> = ({ s, clouds = true }) => (
  <>
    <DaySky sunDir={V(0.4, 0.55, -0.7)} />
    <group position={[0, s.descent, 0]} visible={clouds}>
      <Clouds center={V(0, -9, -6)} area={[120, 5, 50]} speed={-s.cloudSpeed} scale={2.4} count={22} />
      <Clouds center={V(0, -13, 14)} area={[120, 4, 30]} speed={-s.cloudSpeed * 1.2} scale={2.8} seed={40} count={12} />
    </group>
  </>
);
const Plane: React.FC<{ s: St }> = ({ s }) => (
  <group rotation={[0, 0, s.pitch]} position={[0, Math.sin(s.t * 0.9) * 0.03, 0]}>
    <group scale={S}>
      <A320neo fanSpin={fanAngle(s.t)} fanBlur={fanBlur(s.t)} rat={s.rat} ratSpin={s.ratSpin} />
    </group>
  </group>
);

const Scene: React.FC<{ b: B; poses: Record<World, (t: number) => Pose> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const span = (w: World) => {
    const i = segs.findIndex((s) => s.w === w);
    return [segs[i].a, segs[i + 1]?.a ?? b.end] as const;
  };
  // glide from "nose": pitch 3 degrees down, the world rises past the plane
  const glideK = prog(t, b.nose - 0.2, b.nose + 1.2, Easing.inOut(Easing.cubic));
  const pitch = -0.05 * glideK;
  // the clouds rise past as it descends, capped so they never come up into the low belly/payoff cameras
  const descent = t > b.nose - 0.2 ? Math.min(2.6, (t - (b.nose - 0.2)) * 0.35 * Math.min(1, (t - b.nose + 0.2) / 1.4)) : 0;
  const ratOut = prog(t, b.drops - 0.05, b.drops + 0.75, Easing.out(Easing.back(1.3)));
  const ratSpinA = t > b.drops + 0.2 ? Math.pow(t - b.drops - 0.2, 1.6) * 16 : 0;
  const base = (w: World): St => ({
    t, pitch, descent,
    rat: w === "rat" ? ratOut : w === "payoff" ? 1 : 0,
    ratSpin: w === "payoff" ? t * 28 : ratSpinA,
    cloudSpeed: w === "range" ? 0.05 : 0.45,
    showFan: true,
  });
  const render = (w: World) => {
    if (w === "proof") return <Proof2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    const s = base(w);
    const [a, z] = span(w);
    return (
      <SceneCanvas pose={poses[w]} env={0.55}>
        <Sky s={s} clouds={w !== "range" && w !== "rat"} /> {/* no clouds under the belly: a puff drifted through the low RAT camera */}
        <hemisphereLight args={["#FFFFFF", "#9FB6CC", 0.5]} />
        <directionalLight position={[10, 14, -12]} intensity={1.6} />
        <Plane s={s} />
        {w === "wing" ? (
          <>
            <Airflow t={t} speed={7} opacity={prog(t, a, a + 0.3)} />
            {/* lift: arrows up off the wing on "lift" */}
            {[-6.5, -9.5, -12.5].map((zm, i) => (
              <Arrow key={i} from={M(-0.6 - i * 1.2, 5.0, zm)} dir={V(0, 1, 0)} len={1.1 * prog(t, b.lift - 0.2 + i * 0.08, b.lift + 0.35 + i * 0.08, Easing.out(Easing.back(1.6)))} color={C.orange} r={0.05} />
            ))}
          </>
        ) : null}
        {w === "side" ? (
          <>
            <Airflow t={t} speed={7 - 4 * prog(t, b.slows - 0.2, z)} opacity={0.7} />
            {/* the push from the engines is gone; the speed arrow ahead of the nose shrinks on "slows" */}
            <Arrow from={NOSE.clone().add(V(0.6, 0, 0))} dir={V(1, 0, 0)} len={3.2 * (1 - 0.75 * prog(t, b.slows - 0.1, b.slows + 1.4, Easing.inOut(Easing.cubic)))} color={C.orange} r={0.08} />
          </>
        ) : null}
        {w === "hill" ? (
          // the gentle hill: a dashed slope out ahead of the plane
          <Dashes a={NOSE.clone().add(V(0.8, -0.3, 0))} b={NOSE.clone().add(V(30, -2.3, 0))} n={22} r={0.09} color={C.orange} draw={prog(t, b.nose, b.nose + 1.6)} />
        ) : null}
        {w === "ratio" ? <Triangle t={t} b={b} /> : null}
        {w === "range" ? (
          <>
            {/* sea far below, the glide line to it at 15:1 */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[80, SEA_Y, 0]}>
              <planeGeometry args={[600, 600]} />
              <meshStandardMaterial color="#5C9BC8" roughness={0.6} />
            </mesh>
            <Dashes a={NOSE.clone().add(V(0.5, -0.2, 0))} b={RANGE_END} n={44} r={0.16} color={C.orange} draw={prog(t, b.range + 0.1, b.km150 + 0.3, Easing.inOut(Easing.cubic))} />
            {/* how high: a line straight down to the sea on "11", Everest beside it to scale */}
            <Tube pts={[DROP_TOP, V(DROP_TOP.x, SEA_Y, 0)]} r={0.07} color="#FFFFFF" glow draw={prog(t, b.km11 - 0.2, b.km11 + 0.5, Easing.inOut(Easing.cubic))} opacity={1 - prog(t, b.range, b.range + 0.4)} />
            <mesh position={[EVEREST_X, SEA_Y + EVEREST_H / 2, 3]} scale={prog(t, b.everest - 0.25, b.everest + 0.4, Easing.out(Easing.back(1.4))) * (1 - prog(t, b.range - 0.1, b.range + 0.25)) || 0.0001}>
              <coneGeometry args={[EVEREST_H * 0.75, EVEREST_H, 5]} />
              <meshStandardMaterial color="#8D96A3" roughness={0.9} flatShading />
            </mesh>
            <mesh position={[EVEREST_X, SEA_Y + EVEREST_H * 0.86, 3]} scale={prog(t, b.everest - 0.25, b.everest + 0.4, Easing.out(Easing.back(1.4))) * (1 - prog(t, b.range - 0.1, b.range + 0.25)) || 0.0001}>
              <coneGeometry args={[EVEREST_H * 0.75 * 0.29, EVEREST_H * 0.29, 5]} />
              <meshStandardMaterial color="#F4F7FA" roughness={0.7} flatShading />
            </mesh>
          </>
        ) : null}
        {w === "power" ? <Power t={t} b={b} lit={1 - prog(t, b.power + 1.1, b.power + 2.0)} from="engines" /> : null}
        {w === "rat" ? <Power t={t} b={b} lit={prog(t, b.powers - 0.1, b.powers + 0.8)} from="rat" /> : null}
      </SceneCanvas>
    );
  };
  return <CutScene t={t} segs={segs} render={render} bg="#CFE3F5" />;
};

/** 1 m down, 15 m forward: drawn on the glide path below the plane, true to scale */
const RATIO_A = V(4, -0.6, 0);
const RATIO_RUN = 15 * 0.9; // run in scene units for 15 "units"; rise = run / 15
const Triangle: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const d = prog(t, b.ratio + 0.1, b.ratio + 0.9, Easing.inOut(Easing.cubic));
  const run = RATIO_RUN, rise = run / 15;
  const A = RATIO_A, Bp = A.clone().add(V(run, -rise, 0)), Cp = A.clone().add(V(run, 0, 0));
  return (
    <>
      <Tube pts={[A, Bp]} r={0.05} color={C.orange} glow draw={d} />
      <Tube pts={[A, Cp]} r={0.025} color="#FFFFFF" glow draw={prog(t, b.fifteen - 0.2, b.fifteen + 0.5)} />
      <Tube pts={[Cp, Bp]} r={0.05} color="#0E1530" glow draw={prog(t, b.ratio + 0.9, b.ratio + 1.3)} />
    </>
  );
};
export const RATIO_POINTS = { down: RATIO_A.clone().add(V(RATIO_RUN, -RATIO_RUN / 30, 0)), fwd: RATIO_A.clone().add(V(RATIO_RUN * 0.55, 0, 0)) };

/** power lines from the engines (or the RAT) to the wing controls and the tail */
const Power: React.FC<{ t: number; b: B; lit: number; from: "engines" | "rat" }> = ({ lit, from }) => {
  const src = from === "engines" ? [FAN_L.clone().add(V(-0.6, 0.35, 0)), M(6.0, 2.6, 5.6)] : [RAT_H.clone()];
  const hub = BODY.clone().add(V(0, -0.2, 0));
  const ends = [AILERON, ELEVATOR, RUDDER, M(-2.3, 4.55, 14.8)];
  const col = from === "engines" ? C.orange : "#58C7FF";
  return (
    <>
      {src.map((s, i) => (
        <Tube key={`s${i}`} pts={[s, s.clone().lerp(hub, 0.5).add(V(0, 0.3, 0)), hub]} r={0.035} color={col} glow opacity={0.25 + 0.75 * lit} draw={from === "rat" ? Math.min(1, lit * 1.6) : 1} />
      ))}
      {ends.map((e, i) => (
        <Tube key={`e${i}`} pts={[hub, hub.clone().lerp(e, 0.5).add(V(0, 0.2, 0)), e]} r={0.03} color={col} glow opacity={0.2 + 0.8 * lit} draw={from === "rat" ? Math.max(0, Math.min(1, lit * 1.6 - 0.4)) : 1} />
      ))}
      {ends.map((e, i) => (
        <mesh key={`d${i}`} position={e}>
          <sphereGeometry args={[0.12, 16, 12]} />
          <meshBasicMaterial color={col} transparent opacity={0.25 + 0.75 * lit} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
};

// ---------------- 2D: the 2001 glide (hologram map, our own drawing) ----------------
const Proof2D: React.FC<{ t: number; b: B; a: number; z: number }> = ({ t, b, a }) => {
  const k = prog(t, a + 0.2, b.n306 - 0.3, Easing.inOut(Easing.cubic)); // the glide along the line
  const x0 = 170, y0 = 760, x1 = 820, y1 = 1180; // start of the glide -> the island
  const px = x0 + (x1 - x0) * k, py = y0 + (y1 - y0) * k;
  const km = Math.round(120 * k), min = Math.round(19 * k);
  const people = Math.round(306 * prog(t, b.n306 - 0.25, b.n306 + 0.5));
  const fade = prog(t, a, a + 0.3);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 45%, #163063 0%, ${HOLO.bg} 70%)`, opacity: fade }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {new Array(24).fill(0).map((_, i) => (
          <line key={`h${i}`} x1={0} x2={1080} y1={i * 80} y2={i * 80} stroke={HOLO.grid} strokeOpacity={0.25} />
        ))}
        {new Array(14).fill(0).map((_, i) => (
          <line key={`v${i}`} y1={0} y2={1920} x1={i * 80} x2={i * 80} stroke={HOLO.grid} strokeOpacity={0.25} />
        ))}
        {/* the island and its runway (our simple drawing) */}
        <path d="M770 1150 q40 -40 95 -18 q55 22 40 62 q-20 45 -80 40 q-70 -8 -55 -84z" fill="#2A7FD4" fillOpacity={0.35} stroke={HOLO.line} strokeWidth={3} />
        <line x1={800} y1={1185} x2={870} y2={1160} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
        {/* the glide line */}
        <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={HOLO.line} strokeOpacity={0.35} strokeWidth={4} strokeDasharray="14 12" />
        <line x1={x0} y1={y0} x2={px} y2={py} stroke={C.orange} strokeWidth={7} strokeLinecap="round" />
        <g transform={`translate(${px} ${py}) rotate(${(Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI})`}>
          <path d="M-34 0 L26 -5 L34 0 L26 5 Z M-4 -4 L-14 -30 L-6 -30 L10 -4 Z M-4 4 L-14 30 L-6 30 L10 4 Z M-30 -2 L-38 -12 L-33 -12 L-24 -2 Z M-30 2 L-38 12 L-33 12 L-24 2 Z" fill="#FFFFFF" />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 120, top: 470, display: "flex", gap: 26, fontFamily: FONT, color: "#FFFFFF" }}>
        {[
          [`${km} km`, "no engines"],
          [`${min} min`, "gliding"],
          [`${people}`, "people · all survived"],
        ].map(([big, small], i) => (
          <div key={i} style={{ opacity: i < 2 ? prog(t, a + 0.25 + i * 0.15, a + 0.6 + i * 0.15) : prog(t, b.n306 - 0.3, b.n306), minWidth: 210 }}>
            <div style={{ fontSize: 66, fontWeight: 600, lineHeight: 1 }}>{big}</div>
            <div style={{ fontSize: 30, opacity: 0.85, marginTop: 6 }}>{small}</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// ---------------- composition ----------------
export const EnginesOutGlide: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = useMemo(() => {
    const o = {} as Record<World, (t: number) => Pose>;
    for (const s of segments(b)) o[s.w] = poseFor(s.w, b);
    return o;
  }, [b]);
  const main = (t: number) => {
    let w: World = "open";
    for (const x of segments(b)) if (t >= x.a) w = x.w;
    return P[w](t);
  };
  const shot = (w: World) => {
    const s = segments(b), i = s.findIndex((x) => x.w === w);
    return [s[i].a, s[i + 1]?.a ?? b.end] as const;
  };
  const L = (text: string, at: THREE.Vector3, from: number, to: number, extra: Partial<PinnedLabel> = {}): PinnedLabel => ({ text, from, to, at: () => at, size: 56, ...extra });
  const labels: PinnedLabel[] = [
    L("lift", M(-2.4, 7.9, -9.5), b.lift - 0.05, shot("wing")[1] - 0.1, { accent: true }),
    L("speed", NOSE.clone().add(V(2.4, 0.1, 0)), b.stakes + 0.2, shot("side")[1] - 0.1),
    L("1 m down", RATIO_POINTS.down, b.ratio + 1.0, shot("ratio")[1] - 0.1, { accent: true, side: "left" }),
    L("15 m forward", RATIO_POINTS.fwd, b.fifteen - 0.1, shot("ratio")[1] - 0.1, { side: "left" }),
    L("11 km up", V(DROP_TOP.x, (DROP_TOP.y + SEA_Y) / 2, 0), b.km11, b.range + 0.2, { accent: true, side: "left" }),
    L("Everest 8.8 km", V(EVEREST_X, SEA_Y + EVEREST_H, 3), b.everest + 0.1, b.range + 0.2, { side: "right" }),
    L("150+ km", RANGE_END, b.km150 - 0.1, shot("range")[1] - 0.1, { accent: true }),
    L("about 1 h by car", RANGE_END.clone().lerp(NOSE, 0.5).add(V(0, 0.2, 0)), b.km150 + 0.5, shot("range")[1] - 0.1),
    L("controls", AILERON, b.power + 0.5, shot("power")[1] - 0.1),
    L("ram air turbine", RAT_T.clone().add(V(0, -0.25, 0)), b.powers - 0.15, shot("rat")[1] - 0.1, { accent: true }),
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["Both engines just stopped.", "It's still [flying]."]}
      question={["", ""]}
      labels={labels}
      extras={(t) => <Credit t={t} from={b.proof + 0.3} to={b.payoff - 0.2} name="Air Transat 236" role="Airbus A330 · Atlantic" chip="24 Aug 2001" />}
    />
  );
};
