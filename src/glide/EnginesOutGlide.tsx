// Both engines stop: the plane glides. v2 (17 Dec 2026), rebuilt after the owner rejected v1 ("too few elements, not a
// single cloud, the Everest is weird, we changed the style to semi-realistic"). Every shot now sits in a full world
// (src/common/world.tsx): ocean, cumulus fields with their shadows, a snowy massif, a volcanic island with a runway, haze.
// The explanation happens on the real plane (x-ray view, glowing power lines, moving control surfaces) instead of a
// separate hologram map (research/2026-12-17-visual-study.md). 17 Dec test format: no stamp, no spoken cta, ends on
// the payoff with the follow button.
// Units: 1 = 2.6 m. The plane sits at the origin (nose +x, up +y, left wing -z); the world moves past it.
import React, { useMemo } from "react";
import * as THREE from "three";
import { Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { A320neo } from "../common/a320neo";
import { Pose, SceneCanvas, V } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { CutScene, Seg, lin, path } from "../common/cuts";
import { Credit } from "../common/credit";
import { ATMO_DEFAULT, Atmo, CloudField, CloudSpec, Ground, Ocean, PhotoSky, RUNWAY, Runway, Terrain, WorldLights, U, hdriSunDir, m2u, useHdri } from "../common/world";

const S = 1 / U;
const M = (x: number, y: number, z: number) => V(x * S, y * S, z * S); // model metres -> scene units
const FAN_L = M(6.38, 2.06, -5.63);
const RAT_T = M(2.74, 1.61, -1.78);
const RAT_H = M(2.72, 2.21, -1.73);
const WING_MID = M(-0.5, 4.6, -9.0);
const AILERON = M(-2.3, 4.55, -14.8);
const ELEVATOR = M(-16.8, 5.4, -3.6);
const RUDDER = M(-16.5, 9.0, 0);
const NOSE = M(18.8, 3.8, 0);
const BODY = M(0, 3.8, 0);
const COCKPIT = M(15.5, 4.6, 0);

// ---------------- the worlds ----------------
const CRUISE_DECK: CloudSpec = { seed: 3, count: 900, center: [m2u(40000), 0], size: [m2u(200000), m2u(160000)], base: 1100, tops: [600, 1900], width: [1400, 4800] };
const DESCENT_DECK: CloudSpec = { seed: 7, count: 650, center: [m2u(20000), 0], size: [m2u(120000), m2u(90000)], base: 1500, tops: [400, 1300], width: [900, 3200], clearZ: m2u(900) };
const MASSIF_POS: [number, number, number] = [m2u(45000), 0, m2u(4500)];
const MASSIF_CLOUDS: CloudSpec = { seed: 12, coverage: 0.25, count: 1500, center: [0, 0], size: [m2u(160000), m2u(160000)], base: 5600, tops: [400, 1100], width: [3000, 7000] };
const ISLAND_POS: [number, number, number] = [m2u(26000), 0, m2u(-2600)]; // runway centre lands on the plane's track
const ISLAND_CLOUDS: CloudSpec = { seed: 5, count: 260, center: [0, 0], size: [m2u(120000), m2u(120000)], base: 900, tops: [300, 1100], width: [600, 2000], avoid: [{ x: 0, z: 0, r: m2u(9000) }] };
const RUNWAY_W = V(ISLAND_POS[0] + m2u(RUNWAY.x), m2u(55), ISLAND_POS[2] + m2u(RUNWAY.z)); // env-local
type WorldKind = "cruise" | "massif" | "descent" | "island";

// ---------------- beats ----------------
type B = {
  hook: number; hint: number; stakes: number; hill: number; ratio: number; height: number; range: number; power: number; rat: number;
  ratpower: number; proof: number; survived: number; payoff: number; end: number;
  lift: number; slows: number; nose: number; fifteen: number; thirtyfive: number; everest: number; fifty: number; drive: number; pumps: number;
  controls: number; drops: number; spins: number; steer: number; twenty: number; azores: number; n306: number;
};
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};
const beats = (tl: Timeline): B => {
  const o = {
    hook: beatOf(tl, "hook"), hint: beatOf(tl, "hint"), stakes: beatOf(tl, "stakes"), hill: beatOf(tl, "hill"), ratio: beatOf(tl, "ratio"),
    height: beatOf(tl, "height"), range: beatOf(tl, "range"), power: beatOf(tl, "power"), rat: beatOf(tl, "rat"), ratpower: beatOf(tl, "ratpower"),
    proof: beatOf(tl, "proof"), survived: beatOf(tl, "survived"), payoff: beatOf(tl, "payoff"), end: tl.seconds,
  };
  return {
    ...o,
    lift: word(tl, "hint", "lift", o.hint + 1.8),
    slows: word(tl, "stakes", "slows", o.stakes + 1.3),
    nose: word(tl, "hill", "nose", o.hill + 1.2),
    fifteen: word(tl, "ratio", "fifteen", o.ratio + 1.8),
    thirtyfive: word(tl, "height", "thirty", o.height + 0.8),
    everest: word(tl, "height", "everest", o.height + 2.6),
    fifty: word(tl, "range", "fifty", o.range + 1.6),
    drive: word(tl, "range", "drive", o.range + 3.4),
    pumps: word(tl, "power", "pumps", o.power + 1.4),
    controls: word(tl, "power", "controls", o.power + 3.2),
    drops: word(tl, "rat", "drops", o.rat + 1.0),
    spins: word(tl, "rat", "spins", o.rat + 2.6),
    steer: word(tl, "ratpower", "steer", o.ratpower + 3.6),
    twenty: word(tl, "proof", "twenty", o.proof + 2.6),
    azores: word(tl, "proof", "azores", o.proof + 4.2),
    n306: word(tl, "survived", "306", o.survived + 0.3),
  };
};

// ---------------- shots ----------------
type Shot = "open" | "wing" | "side" | "hill" | "ratio" | "height" | "range" | "power" | "rat" | "ratpower" | "proof" | "survived" | "payoff";
const segments = (b: B): Seg<Shot>[] => [
  { w: "open", a: -1, tr: "none" },
  { w: "wing", a: b.hint - 0.1, tr: "whipR" },
  { w: "side", a: b.stakes - 0.1, tr: "whipL" },
  { w: "hill", a: b.hill - 0.1, tr: "push" },
  { w: "ratio", a: b.ratio - 0.1, tr: "whipD" },
  { w: "height", a: b.height - 0.1, tr: "push" },
  { w: "range", a: b.range + 0.5, tr: "whipR" }, // held into the next line so the Everest label stays up 2 s+
  { w: "power", a: b.power - 0.1, tr: "punch" },
  { w: "rat", a: b.rat + 0.3, tr: "whipD" }, // the dark power lines stay up a moment longer
  { w: "ratpower", a: b.ratpower + 0.4, tr: "push" },
  { w: "proof", a: b.proof - 0.1, tr: "glitch" },
  { w: "survived", a: b.survived - 0.1, tr: "push" },
  { w: "payoff", a: b.payoff - 0.1, tr: "whipR" },
];
const WORLD_OF: Record<Shot, WorldKind> = {
  open: "cruise", wing: "cruise", side: "cruise", hill: "cruise", ratio: "cruise", height: "massif", range: "cruise",
  power: "descent", rat: "descent", ratpower: "descent", proof: "island", survived: "island", payoff: "island",
};

// frame 1: close front-left of the left engine, slightly below, fan filling the left of the frame
const OPEN_K = { pos: FAN_L.clone().add(V(3.0, 0.15, -2.6)), tgt: FAN_L.clone().add(V(-0.4, 0.05, 0.3)) };

/** state of the flight at time t: altitude (m), distance flown (m), pitch, bank, the "then" grade */
type St = { alt: number; dist: number; pitch: number; bank: number; grade: number };
const flight = (t: number, b: B, w: Shot): St => {
  const glide = prog(t, b.nose - 0.2, b.nose + 1.2, Easing.inOut(Easing.cubic));
  const pitch = -0.045 * glide;
  let alt = 11000 - Math.max(0, t - b.nose) * 18;
  let dist = 236 * t;
  let bank = 0, grade = 0;
  if (w === "range") {
    // fast-forward: the counters run and the plane sinks towards the cloud deck
    const k = prog(t, b.range + 0.2, b.drive + 0.6, Easing.inOut(Easing.cubic));
    alt = 10800 - 7000 * k;
    dist = 236 * t + 150000 * k * 0.25; // the clouds stream past faster (not to scale: 150 km would leave the deck)
  }
  if (w === "power" || w === "rat" || w === "ratpower") alt = 3100 - (t - b.power) * 12;
  if (w === "ratpower") bank = -0.16 * prog(t, b.steer - 1.2, b.steer + 0.2, Easing.inOut(Easing.cubic));
  if (w === "proof") {
    alt = 4200 - (t - b.proof) * 160;
    grade = 1;
  }
  const thr = 26000 + RUNWAY.x - RUNWAY.len / 2; // runway threshold, metres ahead of the plane at dist 0
  if (w === "survived") {
    // short final: the threshold 2.5 km ahead
    alt = 190 - (t - b.survived) * 12;
    dist = thr - 2500 + (t - b.survived) * 75;
    grade = 1;
  }
  if (w === "payoff") {
    alt = 650 - (t - b.payoff) * 10;
    dist = thr - 23000 + (t - b.payoff) * 110; // over the sea, the island coast ahead
  }
  if (w === "height") alt = 11000;
  return { alt, dist, pitch, bank, grade };
};

const poseFor = (w: Shot, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  const E = Easing.inOut(Easing.cubic);
  switch (w) {
    case "open":
      return path([
        { t: 0, ...OPEN_K, fov: 40 },
        { t: 0.9, ...OPEN_K, fov: 40, ease: lin },
        { t: z + 0.15, pos: V(9.5, 1.0, -12.5), tgt: BODY.clone().add(V(0.4, -0.6, -1.2)), fov: 40, ease: E },
      ]);
    case "wing":
      return path([
        { t: a - 0.2, pos: V(-5.2, 5.6, 0.8), tgt: WING_MID.clone().add(V(2.4, -1.4, -1.6)), fov: 56 },
        { t: z + 0.15, pos: V(-4.6, 5.2, 0.2), tgt: WING_MID.clone().add(V(2.6, -1.4, -2.0)), fov: 56, ease: lin },
      ]);
    case "side":
      return path([
        { t: a - 0.2, pos: V(7.5, 1.2, 25), tgt: BODY.clone().add(V(7.6, -1.4, 0)), fov: 46 },
        { t: z + 0.15, pos: V(6.8, 1.0, 23.5), tgt: BODY.clone().add(V(7.2, -1.4, 0)), fov: 46, ease: lin },
      ]);
    case "hill":
      // behind and above the left wing: the ramp runs out ahead and down
      return path([
        { t: a - 0.2, pos: V(1, 3.4, 34), tgt: V(2.5, -1.8, 0), fov: 50 },
        { t: z + 0.15, pos: V(3, 3.0, 35), tgt: V(4.5, -2.4, 0), fov: 50, ease: lin },
      ]);
    case "ratio":
      return path([
        { t: a - 0.2, pos: V(NOSE.x + 0.7, 1.25, 8.2), tgt: V(NOSE.x + 1.15, 1.15, 0), fov: 44 },
        { t: z + 0.15, pos: V(NOSE.x + 0.85, 1.2, 7.9), tgt: V(NOSE.x + 1.3, 1.15, 0), fov: 44, ease: lin },
      ]);
    case "height":
      // over the left wing out to the summit, far below and ahead
      return path([
        { t: a - 0.2, pos: V(-40, 6, -9), tgt: V(60, -1.8, 3), fov: 40 },
        { t: z + 0.15, pos: V(-36, 5.4, -8.4), tgt: V(60, -1.8, 3), fov: 38, ease: lin },
      ]);
    case "range":
      // high behind: the plane small, the path line stretching to the horizon
      return path([
        { t: a - 0.2, pos: V(-24, 9, -14), tgt: V(18, -6, 0), fov: 50 },
        { t: z + 0.15, pos: V(-70, 34, -28), tgt: V(120, -60, 0), fov: 50, ease: E },
      ]);
    case "power":
      // high behind the left wing: engine, wing, belly and tail in one frame
      return path([
        { t: a - 0.2, pos: V(-13, 12, -9), tgt: BODY.clone().add(V(0.5, -1.0, -2.4)), fov: 50 },
        { t: z + 0.15, pos: V(-11.5, 11, -10), tgt: BODY.clone().add(V(1.0, -1.0, -2.4)), fov: 50, ease: lin },
      ]);
    case "rat":
      return path([
        { t: a - 0.2, pos: RAT_T.clone().add(V(-0.45, -0.32, -1.0)), tgt: RAT_T.clone().add(V(0.02, 0.02, 0)), fov: 46 },
        { t: z + 0.15, pos: RAT_T.clone().add(V(-0.35, -0.3, -0.9)), tgt: RAT_T.clone().add(V(0.02, 0.0, 0)), fov: 46, ease: lin },
      ]);
    case "ratpower":
      // pull out from the belly to the whole plane, banking
      return path([
        { t: a - 0.2, pos: RAT_T.clone().add(V(-3.5, -1.2, -4.5)), tgt: RAT_T.clone().add(V(0, 0.4, 0)), fov: 44 },
        { t: a + 1.8, pos: V(-14, -3.5, -16), tgt: BODY.clone().add(V(-1, -0.6, -1.5)), fov: 46, ease: E },
        { t: z + 0.15, pos: V(-17, -2.5, -18), tgt: BODY.clone().add(V(0, -0.4, -1.5)), fov: 46, ease: lin },
      ]);
    case "proof": {
      // high over the Atlantic: the island ahead, the glide line to its runway
            return path([
        { t: a - 0.2, pos: V(-1200, 520, -260), tgt: V(1500, -520, 0), fov: 50 },
        { t: z + 0.15, pos: V(-1000, 460, -300), tgt: V(1800, -520, 0), fov: 50, ease: lin },
      ]);
    }
    case "survived":
      // low near the runway threshold, the plane coming in over the sea
      return path([
        // behind and above the left wing: the plane on short final, the runway ahead of it
        // far enough back that the jet stays small (the real one was an A330, not our A320)
        { t: a - 0.2, pos: V(-78, 14, -13), tgt: V(m2u(1800), m2u(-150), 2), fov: 46 },
        { t: z + 0.15, pos: V(-72, 13, -12), tgt: V(m2u(1800), m2u(-150), 2), fov: 46, ease: lin },
      ]);
    case "payoff":
      return path([
        { t: a - 0.2, pos: V(12, 2.4, -16), tgt: BODY.clone().add(V(0.5, -0.4, -1.5)), fov: 44 },
        { t: b.end - 1.3, pos: V(6.5, 1.4, -8.5), tgt: FAN_L.clone().add(V(-1.5, 0, 0.6)), fov: 41, ease: E },
        { t: b.end, ...OPEN_K, fov: 40, ease: E },
      ]);
  }
};

// ---------------- helpers ----------------
const fanAngle = (t: number) => {
  const t0 = 0.35, t1 = 2.2, w0 = 60, w1 = 3.2;
  if (t < t0) return w0 * t;
  if (t < t1) {
    const k = (t - t0) / (t1 - t0);
    return w0 * t0 + (t1 - t0) * (w0 * (k - (k * k) / 2) + w1 * (k * k) / 2);
  }
  return w0 * t0 + (t1 - t0) * (w0 / 2 + w1 / 2) + w1 * (t - t1);
};
const fanBlurAt = (t: number) => 1 - prog(t, 0.3, 1.1);

const Tube: React.FC<{ pts: THREE.Vector3[]; r?: number; color: string; opacity?: number; draw?: number; glow?: boolean }> = ({ pts, r = 0.04, color, opacity = 1, draw = 1, glow }) => {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), 64, r, 8, false), [pts, r]);
  const n = geo.index ? geo.index.count : 0;
  geo.setDrawRange(0, Math.floor((n * Math.max(0, Math.min(1, draw))) / 6) * 6);
  if (opacity <= 0.01 || draw <= 0.001) return null;
  return (
    <mesh geometry={geo} renderOrder={20}>
      {glow ? <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthTest={false} /> : <meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.5} />}
    </mesh>
  );
};
const Dashes: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; n: number; r: number; color: string; draw: number; opacity?: number }> = ({ a, b, n, r, color, draw, opacity = 1 }) => (
  <>
    {new Array(n).fill(0).map((_, i) => {
      if (draw <= 0.001 || i / n > draw) return null;
      const p0 = a.clone().lerp(b, i / n), p1 = a.clone().lerp(b, (i + 0.55) / n);
      return <Tube key={i} pts={[p0, p1]} r={r} color={color} glow opacity={opacity} />;
    })}
  </>
);
const Arrow: React.FC<{ from: THREE.Vector3; dir: THREE.Vector3; len: number; color: string; opacity?: number; r?: number }> = ({ from, dir, len, color, opacity = 1, r = 0.07 }) => {
  if (len <= 0.01 || opacity <= 0.01) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
  const body = Math.max(0.01, len - r * 4);
  return (
    <group position={from} quaternion={q}>
      <mesh position={[0, body / 2, 0]} renderOrder={21}>
        <cylinderGeometry args={[r, r, body, 12]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthTest={false} />
      </mesh>
      <mesh position={[0, body + r * 2, 0]} renderOrder={21}>
        <coneGeometry args={[r * 2.4, r * 4, 16]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthTest={false} />
      </mesh>
    </group>
  );
};
/** air over the wing: thin streaks sliding aft along the upper surface */
export const Airflow: React.FC<{ t: number; speed: number; opacity: number }> = ({ t, speed, opacity }) => {
  const lines = useMemo(() => new Array(11).fill(0).map((_, i) => ({ z: -1.4 - i * 0.42, y: 0.08 + ((i * 37) % 3) * 0.035, ph: (i * 0.37) % 1 })), []);
  if (opacity <= 0.01) return null;
  return (
    <>
      {lines.map((l, i) => {
        const span = 9;
        const x = 4 - ((((t * speed + l.ph * span) % span) + span) % span);
        const zz = l.z * (1 - 0.05 * (4 - x));
        const wingY = WING_MID.y + 0.05 + (-l.z - 3.4) * 0.03;
        return <Tube key={i} pts={[V(x, wingY + l.y, zz), V(x - 1.2, wingY + l.y + 0.02, zz + 0.12), V(x - 2.0, wingY + l.y - 0.04, zz + 0.2)]} r={0.007} color="#FFFFFF" glow opacity={opacity * 0.65} />;
      })}
    </>
  );
};
/** speed streaks: faint air lines rushing past the camera's subject, so nothing is ever still */
const Streaks: React.FC<{ t: number; around: THREE.Vector3; spread: [number, number]; speed?: number; opacity?: number; n?: number }> = ({ t, around, spread, speed = 26, opacity = 0.32, n = 14 }) => {
  const ls = useMemo(() => new Array(n).fill(0).map((_, i) => ({ y: (((i * 0.6180339) % 1) - 0.5) * spread[0], z: (((i * 0.3819) % 1) - 0.5) * spread[1], ph: (i * 0.437) % 1, len: 1.4 + ((i * 0.71) % 1) * 1.6 })), [n, spread]);
  return (
    <>
      {ls.map((l, i) => {
        const span = 30;
        const x = around.x + 15 - ((((t * speed + l.ph * span) % span) + span) % span);
        const fade = Math.sin(Math.PI * Math.min(1, Math.max(0, (15 - (x - around.x)) / span)));
        return <Tube key={i} pts={[V(x, around.y + l.y, around.z + l.z), V(x - l.len, around.y + l.y, around.z + l.z)]} r={0.006} color="#FFFFFF" glow opacity={opacity * fade} />;
      })}
    </>
  );
};

/** power: blue = hydraulic pressure, orange = electricity. From each engine (or the RAT) to the controls and the cockpit */
const BLUE = "#3FC3FF";
const ORANGE = C.orange;
const routes = (from: "engines" | "rat") => {
  const hub = M(-1.0, 2.5, 0);
  const tail = [M(-8, 3.2, 0), M(-14.0, 4.6, 0)];
  const toAileron = (side: number) => [M(1.2, 3.9, 6.4 * side), M(-0.2, 4.2, 10.5 * side), M(-1.9, 4.45, 14.0 * side)];
  if (from === "engines") {
    const eng = (side: number) => M(4.6, 2.25, 5.63 * side);
    const hyd = [-1, 1].flatMap((sd) => [
      [eng(sd), M(3.2, 3.5, 5.6 * sd), ...toAileron(sd)],
      [eng(sd), M(2.5, 2.3, 3.0 * sd), hub, ...tail, M(-16.6, 5.3, 3.4 * sd)],
    ]);
    hyd.push([hub, ...tail, M(-15.8, 7.5, 0), M(-16.2, 9.2, 0)]);
    const elec = [-1, 1].map((sd) => [eng(sd), M(6.5, 2.4, 2.2 * sd), M(11, 2.6, 0.6 * sd), COCKPIT]);
    return { hyd, elec };
  }
  const r = RAT_H.clone().add(V(0, 0.05, 0));
  const hyd = [
    [r, hub, M(1.2, 3.0, -3.0), ...toAileron(-1)],
    [r, hub, M(1.2, 3.0, 3.0), ...toAileron(1)],
    [r, hub, ...tail, M(-16.6, 5.3, -3.4)],
    [r, hub, ...tail, M(-16.6, 5.3, 3.4)],
    [r, hub, ...tail, M(-15.8, 7.5, 0), M(-16.2, 9.2, 0)],
  ];
  const elec = [[r, M(5, 2.4, -0.8), M(11, 2.6, -0.4), COCKPIT]];
  return { hyd, elec };
};
const Power: React.FC<{ from: "engines" | "rat"; draw: number; lit: number }> = ({ from, draw, lit }) => {
  const R = useMemo(() => routes(from), [from]);
  const ends = [AILERON, M(-2.3, 4.55, 14.8), ELEVATOR, M(-16.8, 5.4, 3.6), RUDDER];
  return (
    <>
      {R.hyd.map((p, i) => <Tube key={`h${i}`} pts={p} r={0.03} color={BLUE} glow opacity={0.15 + 0.85 * lit} draw={draw} />)}
      {R.elec.map((p, i) => <Tube key={`e${i}`} pts={p} r={0.026} color={ORANGE} glow opacity={0.15 + 0.85 * lit} draw={draw} />)}
      {ends.map((e, i) => (
        <mesh key={`d${i}`} position={e} renderOrder={22}>
          <sphereGeometry args={[0.1, 16, 12]} />
          <meshBasicMaterial color={BLUE} transparent opacity={(0.15 + 0.85 * lit) * prog(draw, 0.8, 1)} toneMapped={false} depthTest={false} />
        </mesh>
      ))}
    </>
  );
};

// ---------------- the environment ----------------
const SUN_AZ = Math.atan2(0.82, 0.32); // where we want the sun: ahead-right of the plane, so the sea glitters below it
const Env: React.FC<{ kind: WorldKind; st: St; t: number }> = ({ kind, st, t }) => {
  const seaY = -m2u(st.alt);
  const skyName = kind === "cruise" || kind === "massif" ? "clear" : "cumulus";
  const info = useHdri(skyName);
  const az = kind === "massif" ? Math.atan2(0.91, 0.1) : SUN_AZ;
  const yaw = az - (info.sunU - 0.5) * Math.PI * 2;
  const atmo: Atmo = {
    ...ATMO_DEFAULT,
    seaY,
    zenith: st.alt > 6000 ? "#1D58BC" : "#3A86DC",
    // the massif gets a lower sun than the photo's, so its ridges throw shadows and read as a mountain
    sun: kind === "massif" ? V(Math.cos(0.38) * Math.cos(az), Math.sin(0.38), Math.cos(0.38) * Math.sin(az)) : hdriSunDir(info, yaw),
    ...(kind === "massif" ? { rho: 1.6e-4, scaleH: m2u(3200) } : {}),
    grade: st.grade,
  };
  const shiftX = -m2u(st.dist);
  return (
    <>
      <PhotoSky atmo={atmo} name={skyName} yaw={yaw} procedural={skyName === "clear"} />
      <WorldLights atmo={atmo} intensity={0.8} />
      {kind === "massif" && <Ground atmo={atmo} height={3600} color="#8C8F8E" />}
      {kind !== "massif" && (
        <Ocean atmo={atmo} time={t} shift={[shiftX, 0]} shoals={kind === "island" ? [{ x: ISLAND_POS[0] + m2u(0), z: ISLAND_POS[2], rx: m2u(14500 * 0.92), rz: m2u(8800 * 0.92) }] : []} />
      )}
      <group position={[shiftX, seaY, 0]}>
        {kind === "cruise" && <CloudField atmo={atmo} spec={CRUISE_DECK} />}
        {kind === "descent" && <CloudField atmo={atmo} spec={DESCENT_DECK} />}
        {kind === "massif" && (
          <group position={MASSIF_POS}>
            <Terrain atmo={atmo} spec={{ kind: "massif", size: [70000, 70000], res: [560, 560], seed: 2 }} position={[0, 0, 0]} />
            <CloudField atmo={atmo} spec={MASSIF_CLOUDS} />
          </group>
        )}
        {kind === "island" && (
          <group position={ISLAND_POS}>
            <Terrain atmo={atmo} spec={{ kind: "island", size: [36000, 24000], res: [360, 240], seed: 4 }} position={[0, 0, 0]} />
            <Runway atmo={atmo} position={[m2u(RUNWAY.x), m2u(55) + 0.05, m2u(RUNWAY.z)]} />
            <CloudField atmo={atmo} spec={ISLAND_CLOUDS} />
          </group>
        )}
      </group>
    </>
  );
};

const Plane: React.FC<{ t: number; st: St; rat: number; ratSpin: number; fan?: boolean; ghost?: number; aileron?: number; elevator?: number; rudder?: number; tint?: string; fanBlur?: number; fanSpin?: number }> = (p) => (
  <group rotation={[p.st.bank, 0, p.st.pitch]} position={[0, Math.sin(p.t * 0.9) * 0.03, 0]}>
    <group scale={S}>
      <A320neo
        fanSpin={p.fanSpin ?? fanAngle(p.t)}
        fanBlur={p.fanBlur ?? fanBlurAt(p.t)}
        rat={p.rat}
        ratSpin={p.ratSpin}
        ghost={p.ghost ?? 0}
        aileron={p.aileron ?? 0}
        elevator={p.elevator ?? 0}
        rudder={p.rudder ?? 0}
        surfaceTint={p.tint}
      />
    </group>
  </group>
);

/** 1 m down, 15 m forward, true to scale beside the plane (15 m is about 40% of the plane's length) */
const RATIO_A = NOSE.clone().applyAxisAngle(V(0, 0, 1), -0.045).add(V(0.12, -0.02, 0)); // at the nose as it is when gliding (pitched down)
const RATIO_RUN = 15 * 0.3048 * S; // true scale: 15 ft forward, 1 ft down, starting at the nose
const ratioPts = () => {
  const A = RATIO_A, Bp = A.clone().add(V(RATIO_RUN, -RATIO_RUN / 15, 0)), Cp = A.clone().add(V(RATIO_RUN, 0, 0));
  return { A, Bp, Cp };
};
const Triangle: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const { A, Bp, Cp } = ratioPts();
  return (
    <>
      <Tube pts={[A, Bp]} r={0.05} color={ORANGE} glow draw={prog(t, b.ratio + 0.1, b.ratio + 0.9, Easing.inOut(Easing.cubic))} />
      <Tube pts={[A, Cp]} r={0.03} color="#FFFFFF" glow draw={prog(t, b.fifteen - 0.2, b.fifteen + 0.5)} />
      <Tube pts={[Cp, Bp]} r={0.05} color="#FFFFFF" glow draw={prog(t, b.ratio + 0.9, b.ratio + 1.3)} />
    </>
  );
};

const Scene: React.FC<{ b: B; poses: Record<Shot, (t: number) => Pose> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const span = (w: Shot) => {
    const i = segs.findIndex((s) => s.w === w);
    return [segs[i].a, segs[i + 1]?.a ?? b.end] as const;
  };
  const ratOut = prog(t, b.drops - 0.05, b.drops + 0.75, Easing.out(Easing.back(1.3)));
  const ratSpinA = t > b.drops + 0.2 ? Math.pow(t - b.drops - 0.2, 1.6) * 16 : 0;
  const render = (w: Shot) => {
    const st = flight(t, b, w);
    const kind = WORLD_OF[w];
    const [a, z] = span(w);
    const late = w === "ratpower" || w === "payoff";
    const rat = w === "rat" ? ratOut : late ? 1 : 0;
    const ratSpin = late ? t * 30 : ratSpinA;
    // power shot: a replay with the engines running (lines lit, controls moving), then the engines stop and it all goes dark
    const pw = w === "power";
    const off = prog(t, b.controls + 0.2, b.controls + 1.0);
    const wig = (k: number) => Math.sin(t * 3.1 + k) * 0.18;
    return (
      <SceneCanvas pose={poses[w]} env={0.35} far={4e5} logDepth>
        <Env kind={kind} st={st} t={t} />
        {w === "survived" || w === "proof" ? (
          // the 2001 glide: our plane far off, small (the real one was an A330)
          <group position={w === "proof" ? [0, 0, 0] : [0, 0, 0]}>
            <Plane t={t} st={st} rat={1} ratSpin={t * 30} fanBlur={0} />
          </group>
        ) : (
          <Plane
            t={t}
            st={st}
            rat={rat}
            ratSpin={ratSpin}
            fanBlur={pw ? 1 - off : undefined}
            fanSpin={pw ? t * 60 * (1 - off) + off * t * 3 : undefined}
            ghost={pw ? prog(t, a + 0.1, a + 0.6) : w === "ratpower" ? 1 - prog(t, z - 0.5, z - 0.1) : 0}
            aileron={pw ? wig(0) * (1 - off) : w === "ratpower" ? 0.22 * prog(t, b.steer - 1.2, b.steer - 0.4) : 0}
            elevator={pw ? wig(1.3) * 0.6 * (1 - off) : 0}
            rudder={pw ? wig(2.1) * 0.5 * (1 - off) : 0}
            tint={(pw && off < 0.5) || (w === "ratpower" && prog(t, b.ratpower + 0.9, b.ratpower + 1.4) > 0.5) ? "#8FD8FF" : undefined}
          />
        )}
        {w === "open" && <Streaks t={t} around={FAN_L.clone().add(V(-1, 0.2, -1.5))} spread={[2.4, 2.6]} opacity={0.28} />}
        {w === "wing" && (
          <>
            {[-6.5, -9.5, -12.5].map((zm, i) => (
              <Arrow key={i} from={M(-0.6 - i * 1.2, 5.0, zm)} dir={V(0, 1, 0)} len={1.1 * prog(t, b.hint + 0.35 + i * 0.1, b.hint + 0.9 + i * 0.1, Easing.out(Easing.back(1.6)))} color={BLUE} r={0.045} />
            ))}
          </>
        )}
        {w === "side" && (
          <>
            <Streaks t={t} around={BODY} spread={[4, 3]} speed={26 - 14 * prog(t, b.slows - 0.2, z)} opacity={0.3} n={18} />
            <Arrow from={NOSE.clone().add(V(0.6, -0.4, 0))} dir={V(1, 0, 0)} len={3.2 * (1 - 0.75 * prog(t, b.slows - 0.1, b.slows + 1.4, Easing.inOut(Easing.cubic)))} color={ORANGE} r={0.08} />
            <Arrow from={M(-1, 4.8, 9)} dir={V(0, 1, 0)} len={2.2 * (1 - 0.7 * prog(t, b.slows + 0.4, b.slows + 1.8, Easing.inOut(Easing.cubic)))} color={BLUE} r={0.07} />
          </>
        )}
        {w === "hill" && (
          <>
            <Streaks t={t} around={BODY} spread={[5, 6]} opacity={0.22} n={16} />
            {/* the gentle hill: a dashed path out ahead, down towards the cloud deck */}
            <Dashes a={NOSE.clone().add(V(0.8, -0.3, 0))} b={NOSE.clone().add(V(80, -80 / 15 - 0.3, 0))} n={30} r={0.12} color={ORANGE} draw={prog(t, b.nose, b.nose + 1.8)} />
          </>
        )}
        {w === "ratio" && <Triangle t={t} b={b} />}
        {w === "range" && (
          <Dashes a={NOSE.clone().add(V(0.5, -0.2, 0))} b={NOSE.clone().add(V(900, -60, 0))} n={46} r={0.5} color={ORANGE} draw={prog(t, b.range + 0.1, b.fifty + 0.3, Easing.inOut(Easing.cubic))} />
        )}
        {pw && <Power from="engines" draw={prog(t, a + 0.3, b.pumps + 0.6)} lit={1 - off} />}
        {w === "rat" && <Streaks t={t} around={RAT_T.clone().add(V(0, -0.3, -0.6))} spread={[1.2, 1.4]} speed={22} opacity={0.3} n={12} />}
        {w === "ratpower" && <Power from="rat" draw={prog(t, a + 0.3, a + 1.6, Easing.inOut(Easing.cubic))} lit={1} />}
        {w === "proof" && (
          <mesh renderOrder={23}>
            <sphereGeometry args={[14, 16, 12]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.9} toneMapped={false} depthTest={false} />
          </mesh>
        )}
        {w === "proof" && (
          <Dashes a={V(0, -0.5, 0)} b={V(RUNWAY_W.x - m2u(RUNWAY.len / 2) - m2u(st.dist) , m2u(55) - m2u(st.alt) + 0.2, RUNWAY_W.z)} n={40} r={7} color={ORANGE} draw={prog(t, b.proof + 0.3, b.azores + 0.2, Easing.inOut(Easing.cubic))} />
        )}
      </SceneCanvas>
    );
  };
  return <CutScene t={t} segs={segs} render={render} bg="#AFCBE8" />;
};

/** 2D numbers that move with the picture: height and distance while it glides */
const Telemetry: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const show = prog(t, b.range + 0.55, b.range + 0.8) * (1 - prog(t, b.power - 0.3, b.power - 0.05)); // with the range shot (it starts 0.5 s into its line)
  if (show <= 0.01) return null;
  const k = prog(t, b.range + 0.7, b.drive + 0.6, Easing.inOut(Easing.cubic));
  const ft = Math.round((35000 - 33000 * k) / 500) * 500; // feet, as pilots give height; 150 km at 1:15 uses about 33,000 ft
  const km = Math.round(150 * k);
  const box = (big: string, small: string) => (
    <div style={{ minWidth: 300 }}>
      <div style={{ fontSize: 30, letterSpacing: 2, opacity: 0.85, textTransform: "uppercase" }}>{small}</div>
      <div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.05, fontVariantNumeric: "tabular-nums" }}>{big}</div>
    </div>
  );
  return (
    <div style={{ position: "absolute", left: 90, top: 1250, display: "flex", gap: 60, fontFamily: FONT, color: "#FFFFFF", opacity: show, textShadow: "0 2px 10px rgba(10,30,60,0.55)" }}>
      {box(`${ft.toLocaleString("en-US")} ft`, "height")}
      {box(`${km} km`, "gliding")}
    </div>
  );
};
const Survivors: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const show = prog(t, b.n306 - 0.2, b.n306 + 0.2) * (1 - prog(t, b.payoff - 0.25, b.payoff));
  if (show <= 0.01) return null;
  const n = Math.round(306 * prog(t, b.n306 - 0.2, b.n306 + 0.6));
  return (
    <div style={{ position: "absolute", left: 90, top: 1180, fontFamily: FONT, color: "#FFFFFF", opacity: show, textShadow: "0 2px 12px rgba(10,30,60,0.6)" }}>
      <div style={{ fontSize: 150, fontWeight: 600, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{n}</div>
      <div style={{ fontSize: 40, opacity: 0.92 }}>on board · all survived</div>
    </div>
  );
};

// ---------------- composition ----------------
export const EnginesOutGlide: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = useMemo(() => {
    const o = {} as Record<Shot, (t: number) => Pose>;
    for (const s of segments(b)) o[s.w] = poseFor(s.w, b);
    return o;
  }, [b]);
  const main = (t: number) => {
    let w: Shot = "open";
    for (const x of segments(b)) if (t >= x.a) w = x.w;
    return P[w](t);
  };
  const shot = (w: Shot) => {
    const s = segments(b), i = s.findIndex((x) => x.w === w);
    return [s[i].a, s[i + 1]?.a ?? b.end] as const;
  };
  const L = (text: string, at: THREE.Vector3 | ((t: number) => THREE.Vector3), from: number, to: number, extra: Partial<PinnedLabel> = {}): PinnedLabel => ({
    text, from, to, at: typeof at === "function" ? at : () => at, size: 54, ...extra,
  });
  const { A, Bp, Cp } = ratioPts();
  const everest = (t: number) => V(MASSIF_POS[0], m2u(8849) - m2u(flight(t, b, "height").alt), MASSIF_POS[2]).add(V(-m2u(236 * t), 0, 0));
  const labels: PinnedLabel[] = [
    L("lift", M(-2.4, 8.2, -9.5), b.hint + 0.6, shot("wing")[1] - 0.1, { accent: true }),
    L("speed", NOSE.clone().add(V(2.6, -0.4, 0)), b.stakes + 0.2, shot("side")[1] - 0.1),
    L("1 ft down", Cp.clone().lerp(Bp, 0.5), b.ratio + 1.2, shot("ratio")[1] - 0.1, { accent: true, side: "left", size: 46 }),
    L("15 ft forward", A.clone().lerp(Cp, 0.3), b.ratio + 0.7, shot("ratio")[1] - 0.1, { side: "left", size: 46 }),
    L("you: 35,000 ft", BODY.clone().add(V(0, 0.8, 0)), b.thirtyfive - 0.1, shot("height")[1] - 0.1, { accent: true }),
    L("Everest 29,032 ft", everest, b.thirtyfive + 0.9, shot("height")[1] - 0.1, { dark: true, side: "left" }),
    L("pump + generator", M(4.6, 2.25, -5.63), b.pumps - 0.3, shot("power")[1] - 0.1, { accent: true, side: "right" }),
    L("controls", AILERON, b.pumps + 0.6, shot("power")[1] - 0.1, { side: "right" }),
    L("ram air turbine", RAT_T.clone().add(V(0, -0.25, 0)), b.drops + 0.5, shot("rat")[1] - 0.1),
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["Both engines just stopped.", "It's still [flying]."]}
      question={["", ""]}
      labels={labels}
      extras={(t) => (
        <>
          <Telemetry t={t} b={b} />
          <Survivors t={t} b={b} />
          <Credit t={t} from={b.proof + 0.3} to={b.survived - 0.1} name="Air Transat 236" role="Airbus A330 · Atlantic → Azores" chip="24 Aug 2001" />
        </>
      )}
    />
  );
};
