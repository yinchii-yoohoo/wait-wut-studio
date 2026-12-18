// 5 facts: Game Boy (18 Dec 2026), in the owner-approved glide v3.1 style (guidebook section 21): a full world in every
// frame, the explaining done on the real object, text up at least 2 s, the 17 Dec test format (no stamp, no spoken cta).
// Worlds: a desert camp at dusk (the Gulf War unit), a store display, a beach (no backlight, batteries), low orbit
// (space, and the stack nine times higher than the space station), a grass field (the stack), a park bench at sunset (1996).
// Near-object scenes are built in metres inside a group scaled 1/U so they share world.tsx's sky, sea and haze.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { Credit } from "../common/credit";
import { ATMO_DEFAULT, Atmo, CloudField, CloudSpec, Ground, Ocean, PhotoSky, Terrain, U, hdriSunDir, m2u, useHdri } from "../common/world";
import { EARTH_R, Earth, Stars } from "../common/orbit";
import { GameBoy3D, GB } from "../common/gameboy3d";
import { Bench, Bokeh, CamoNet, Exhibit, LampPost, ParkTrees, Path, StoreWall, Cot, Crate, Grass, Lantern, LinkCable, RIVAL, Rival3D, Sand, SandbagWall, Stack, Tent, Towel } from "./props";

const S = 1 / U;
const PM = (x: number, y: number, z: number) => V(x * S, y * S, z * S); // metres -> scene units
const FL = 0.004 * S; // handheld float for close-ups: about 4 mm

type Shot = "hook" | "f1a" | "f1b" | "f2a" | "f2b" | "f2c" | "f3a" | "f3b" | "f4a" | "f4b" | "f5a" | "f5b" | "payoff";
const ORDER: Shot[] = ["hook", "f1a", "f1b", "f2a", "f2b", "f2c", "f3a", "f3b", "f4a", "f4b", "f5a", "f5b", "payoff"];
const TR: Record<Shot, Seg<Shot>["tr"]> = {
  hook: "none", f1a: "push", f1b: "whipR", f2a: "whipD", f2b: "push", f2c: "whipL", f3a: "whipU", f3b: "push",
  f4a: "whipD", f4b: "whipU", f5a: "glitch", f5b: "push", payoff: "whipR",
};
type B = Record<Shot, number> & { end: number; screenOn: number; thirty: number; six: number; n196: number; nineteen: number; nine: number; cable: number };
const word = (tl: Timeline, id: string, w: string, fb: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const h = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return h ? h.start : fb;
};
const beats = (tl: Timeline): B => {
  const o = {} as Record<Shot, number>;
  for (const s of ORDER) o[s] = beatOf(tl, s);
  return {
    ...o,
    end: tl.seconds,
    screenOn: word(tl, "hook", "still", 1.8),
    thirty: word(tl, "f2b", "thirty", o.f2b + 1.4),
    six: word(tl, "f2c", "six", o.f2c + 1.6),
    n196: word(tl, "f3b", "196", o.f3b + 2.2),
    nineteen: word(tl, "f4a", "nineteen", o.f4a + 2.5),
    nine: word(tl, "f4b", "nine", o.f4b + 1.2),
    cable: word(tl, "f5b", "cable", o.f5b + 2.4),
  };
};
// shots start on their line (hook at 0); f1b and f4b are held a moment longer (J-cuts) so their text can be read
const segments = (b: B): Seg<Shot>[] => ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w] - 0.1, tr: TR[w] }));

// ---------- the desert camp (hook, f1a, payoff) ----------
const GB_TILT = -0.38; // leaning back against the rolled blanket
const DesertCamp: React.FC<{ t: number; screen: number; scorched: number }> = ({ t, screen, scorched }) => {
  const info = useHdri("sunset");
  const yaw = -2.0 - (info.sunU - 0.5) * Math.PI * 2; // sun low behind the handheld, to the left
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(50), sun: hdriSunDir(info, yaw), horizon: "#F0C7A0", haze: "#E8C29C", rho: 6e-4, scaleH: m2u(900) };
  const sun = atmo.sun.clone().multiplyScalar(30);
  return (
    <>
      <PhotoSky atmo={atmo} name="sunset" yaw={yaw} env={0.8} exposure={0.55} />
      <Ground atmo={atmo} height={49.55} color="#B8956A" />
      <group position={[0, atmo.seaY, 0]}>
        <Terrain atmo={atmo} spec={{ kind: "dunes", size: [5000, 5000], res: [260, 260], seed: 6 }} position={[0, 0, 0]} />
      </group>
      <directionalLight position={sun.toArray()} intensity={2.6} color="#FFB57A" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-1.2} shadow-camera-right={1.2} shadow-camera-top={1.2} shadow-camera-bottom={-1.2} shadow-camera-near={0.1} shadow-camera-far={80} shadow-bias={-0.0004} />
      <directionalLight position={[2, 1, 3]} intensity={0.35} color="#9FB8FF" />
      <group scale={S}>
        <group position={[0, -0.45, 0]}>
          <Sand size={400} />
          {/* the camp: tents, a camouflage net over crates, a sandbag wall */}
          <group position={[5.5, 0, -13]} rotation={[0, -0.5, 0]}>
            <Tent />
          </group>
          <group position={[-7, 0, -16]} rotation={[0, 0.3, 0]}>
            <Tent />
          </group>
          <group position={[13, 0, -24]} rotation={[0, -0.2, 0]}>
            <Tent />
          </group>
          <group position={[-1, 0, -30]} rotation={[0, 0.1, 0]}>
            <Tent />
          </group>
          <group position={[-5.5, 0, -7.5]} rotation={[0, 0.25, 0]}>
            <CamoNet />
            <group position={[-0.8, 0, 0.3]}>
              <Crate />
            </group>
            <group position={[-0.2, 0, -0.5]} rotation={[0, 0.4, 0]}>
              <Crate size={[0.5, 0.35, 0.35]} />
            </group>
          </group>
          <group position={[-3.6, 0, -2.6]} rotation={[0, 0.7, 0]}>
            <SandbagWall />
          </group>
          {/* a crate by the cot with the lantern on it */}
          <group position={[0.62, 0, -0.15]} rotation={[0, -0.3, 0]}>
            <Crate size={[0.45, 0.42, 0.35]} />
            <group position={[0, 0.42, 0]}>
              <Lantern />
            </group>
          </group>
        </group>
        <group position={[0, -0.02, 0.1]}>
          <Cot />
        </group>
        {/* rolled blanket the handheld leans on */}
        <mesh position={[0, 0.03, -0.07]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.055, 0.055, 0.6, 24]} />
          <meshStandardMaterial color="#7A7452" roughness={1} />
        </mesh>
        <group position={[0, GB.h / 2 * Math.cos(GB_TILT) - 0.02, 0.0]} rotation={[GB_TILT, 0.12, 0]}>
          <GameBoy3D screen={screen} t={t} scorched={scorched} />
        </group>
      </group>
    </>
  );
};

// ---------- the store display (f1b) ----------
const Store: React.FC<{ t: number }> = ({ t }) => (
  <>
    <ambientLight intensity={0.25} />
    <spotLight position={[0.3 * S, 1.6 * S, 0.8 * S]} angle={0.35} penumbra={0.6} intensity={6} color="#FFF3E0" />
    <directionalLight position={[-1, 1, 2]} intensity={0.5} />
    <fog attach="fog" args={["#1B1F2B", 1.2 * S, 5.5 * S]} />
    <group scale={S}>
      <Exhibit placard={["Damaged in the Gulf War,", "1990-91. It still works."]} />
      <StoreWall />
      <group position={[0, 0.06 + GB.h / 2 * Math.cos(-0.2) - 0.06, 0]} rotation={[-0.2, -0.15, 0]}>
        <GameBoy3D screen={1} t={t} scorched={1} />
      </group>
      <Bokeh n={24} />
      <mesh position={[0, -1.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#3A3D46" roughness={0.3} metalness={0.1} />
      </mesh>
    </group>
  </>
);

// ---------- the beach (f2a-c) ----------
const RIVAL_X = 0.04;
const RIVAL_Z = 0.17; // in front of the Game Boy, so both fit the tall frame
const Beach: React.FC<{ t: number; w: Shot; b: B }> = ({ t, w, b }) => {
  const info = useHdri("cumulus");
  const yaw = 1.0 - (info.sunU - 0.5) * Math.PI * 2;
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(1.2), sun: hdriSunDir(info, yaw) };
  const ghost = w === "f2b" ? prog(t, b.f2b + 0.1, b.f2b + 0.6) : 0;
  const rival = w === "f2c";
  const drain = 1 - prog(t, b.six - 0.4, b.six + 1.2);
  return (
    <>
      <PhotoSky atmo={atmo} name="cumulus" yaw={yaw} procedural />
      <Ocean atmo={atmo} time={t} />
      <directionalLight position={atmo.sun.clone().multiplyScalar(30).toArray()} intensity={2.4} color="#FFF4E2" />
      <group scale={S}>
        {/* the beach slopes down to the water behind */}
        <group rotation={[-0.12, 0, 0]}>
          <Sand size={40} color="#D8C29A" />
        </group>
        <group rotation={[0, 0.25, 0]}>
          <Towel />
        </group>
        <group position={[0, GB.d / 2 + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0.18]}>
          <GameBoy3D screen={1} t={t} ghost={ghost} batteryLevel={1} />
        </group>
        {rival && (
          <group position={[RIVAL_X, RIVAL.d / 2 + 0.006, RIVAL_Z]} rotation={[-Math.PI / 2, 0, -0.06]}>
            <Rival3D glow={drain} />
          </group>
        )}
      </group>
    </>
  );
};

// ---------- low orbit (f3a, f3b, f4b) — units: kilometres ----------
const ORBIT_ALT = 400;
const Orbit: React.FC<{ t: number; w: Shot; b: B }> = ({ t, w, b }) => {
  const sun = V(-0.55, 0.35, -0.75).normalize();
  const tumble = t * 0.35;
  const stackH = w === "f4b" ? 3800 * prog(t, b.f4b + 0.2, b.nine + 0.6, Easing.inOut(Easing.cubic)) : 0;
  return (
    <>
      <color attach="background" args={["#000000"]} />
      <Stars />
      <directionalLight position={sun.clone().multiplyScalar(100).toArray()} intensity={3} color="#FFFFFF" />
      <ambientLight intensity={0.08} />
      <group position={[0, -ORBIT_ALT, 0]}>
        <Earth sun={sun} t={t} />
        {w === "f4b" && (
          <>
            {/* the stack: drawn 30 km wide so it can be seen; its height is to scale */}
            <mesh position={[0, stackH / 2, 0]}>
              <cylinderGeometry args={[15, 15, Math.max(stackH, 0.1), 16]} />
              <meshBasicMaterial color={C.orange} toneMapped={false} />
            </mesh>
            {/* the space station's orbit, 400 km up */}
            <mesh position={[0, -EARTH_R, 0]} rotation={[0, 0.5, 0]}>
              <torusGeometry args={[EARTH_R + 400, 4, 6, 512]} />
              <meshBasicMaterial color="#9FD4FF" transparent opacity={0.75} toneMapped={false} />
            </mesh>
            <mesh position={[0, 400, 0]}>
              <sphereGeometry args={[40, 16, 12]} />
              <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
            </mesh>
          </>
        )}
      </group>
      {w !== "f4b" && (
        <group rotation={[tumble * 0.6, tumble, tumble * 0.25]} scale={0.001}>
          <GameBoy3D screen={1} t={t} />
        </group>
      )}
    </>
  );
};

// ---------- the stack grows on the beach (f4a), up into the cumulus ----------
const STACK_CLOUDS: CloudSpec = { seed: 21, count: 420, center: [0, 0], size: [m2u(30000), m2u(30000)], base: 700, tops: [300, 900], width: [400, 1400], avoid: [{ x: 0, z: 0, r: m2u(120) }] };
const Field: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const info = useHdri("cumulus");
  const yaw = 1.0 + Math.PI - (info.sunU - 0.5) * Math.PI * 2; // sun behind the camera: we look up into the sky here
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(1.2), sun: hdriSunDir(info, yaw) };
  const h = 0.05 + 1400 * Math.pow(prog(t, b.f4a + 0.1, end4(b)), 2.6);
  return (
    <>
      <PhotoSky atmo={atmo} name="cumulus" yaw={yaw} procedural />
      <Ocean atmo={atmo} time={t} />
      <group position={[0, atmo.seaY, 0]}>
        <CloudField atmo={atmo} spec={STACK_CLOUDS} />
      </group>
      <directionalLight position={atmo.sun.clone().multiplyScalar(30).toArray()} intensity={2.4} color="#FFF4E2" />
      <group scale={S}>
        <group rotation={[-0.12, 0, 0]}>
          <Sand size={40} color="#D8C29A" />
        </group>
        <group rotation={[0, 0.25, 0]}>
          <Towel />
        </group>
        <group position={[0.3, 0.004, 0.1]}>
          <Stack height={h} />
        </group>
      </group>
    </>
  );
};
const end4 = (b: B) => b.f4b - 0.1;

// ---------- the bench at sunset (f5a, f5b) ----------
const BenchScene: React.FC<{ t: number; w: Shot; b: B }> = ({ t, w, b }) => {
  const info = useHdri("dusk");
  const yaw = 0.0 - (info.sunU - 0.5) * Math.PI * 2; // the low sun straight down the bench (+x)
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(30), sun: hdriSunDir(info, yaw), horizon: "#F2C9A0", haze: "#E8B98E" };
  const second = w === "f5b" ? prog(t, b.f5b + 0.1, b.f5b + 0.7, Easing.out(Easing.cubic)) : 0;
  // the two handhelds lie across the seat, link ports facing each other; we look down the bench into the low sun
  const a = useMemo(() => new THREE.Vector3(0.1 + 0.048, 0.47 + GB.d / 2 + 0.002, 0.085 - 0.047), []);
  const c = useMemo(() => new THREE.Vector3(0.1 - 0.048, 0.47 + GB.d / 2 + 0.002, -0.085 + 0.047), []);
  const on = w === "f5b" ? prog(t, b.cable - 0.3, b.cable + 0.3) : 0;
  return (
    <>
      <PhotoSky atmo={atmo} name="dusk" yaw={yaw} env={1.0} exposure={0.6} />
      <Ground atmo={atmo} height={30} color="#3E5A26" />
      <directionalLight position={atmo.sun.clone().multiplyScalar(30).toArray()} intensity={2.0} color="#FFB077" />
      <group scale={S}>
        <Grass size={200} />
        <Path />
        <ParkTrees />
        <group position={[-0.6, 0, -0.7]}>
          <LampPost />
        </group>
        <Bench />
        <group position={[0.1, 0.47 + GB.d / 2, 0.085]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
          <GameBoy3D screen={w === "f5b" ? 1 : 0.15} t={t} />
        </group>
        {w === "f5b" && (
          <>
            <group position={[0.1 + (1 - second) * 0.45, 0.47 + GB.d / 2, -0.085]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
              <GameBoy3D screen={on} t={t + 3} />
            </group>
            <LinkCable a={a} b={c} t={t} on={on} draw={prog(t, b.f5b + 0.6, b.cable)} />
          </>
        )}
      </group>
    </>
  );
};

// ---------- cameras ----------
const FRONT = (k: number) => PM(0.06 * k, 0.035, 0.3 * k); // low, so the dusk sky is behind the handheld
const poseFor = (w: Shot, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  const E = Easing.inOut(Easing.cubic);
  const kp = (ks: K[], fl = FL) => path(ks, fl);
  const scr = PM(0, 0.085, 0.02); // the screen of the handheld on the cot
  switch (w) {
    case "hook":
      return kp([
        { t: 0, pos: FRONT(1.15), tgt: scr, fov: 38 },
        { t: z + 0.15, pos: FRONT(0.78), tgt: scr, fov: 38, ease: lin },
      ]);
    case "f1a":
      // pull back and round: the camp, the tent, the dusk
      return kp([
        // a slow arc round the handheld at arm's length: sandbags, tents and the dusk behind it
        // (stays on the right: straight ahead, -z, is into the sun and the haze glows pink there)
        { t: a - 0.2, pos: PM(0.3, 0.19, 0.45), tgt: PM(-0.1, 0.12, -0.04), fov: 40 },
        { t: z + 0.15, pos: PM(0.42, 0.23, 0.33), tgt: PM(-0.1, 0.12, -0.06), fov: 40, ease: lin },
      ]);
    case "f1b":
      return kp([
        { t: a - 0.2, pos: PM(0.32, 0.22, 0.85), tgt: PM(0, 0.06, 0), fov: 40 },
        { t: z + 0.15, pos: PM(0.2, 0.18, 0.7), tgt: PM(0, 0.06, 0), fov: 40, ease: lin },
      ]);
    case "f2a":
      // over the towel, close on the screen, the sea behind
      return kp([
        { t: a - 0.2, pos: PM(0.04, 0.17, 0.3), tgt: PM(0, 0.03, -0.12), fov: 42 },
        { t: z + 0.15, pos: PM(0.03, 0.14, 0.25), tgt: PM(0, 0.03, -0.12), fov: 42, ease: lin },
      ]);
    case "f2b":
      return kp([
        { t: a - 0.2, pos: PM(-0.14, 0.2, 0.26), tgt: PM(0, 0.0, -0.08), fov: 42 },
        { t: z + 0.15, pos: PM(-0.1, 0.17, 0.22), tgt: PM(0, 0.0, -0.08), fov: 42, ease: lin },
      ]);
    case "f2c":
      return kp([
        { t: a - 0.2, pos: PM(0.06, 0.44, 0.5), tgt: PM(0.03, 0.0, 0.07), fov: 46 },
        { t: z + 0.15, pos: PM(0.04, 0.42, 0.44), tgt: PM(0.03, 0.0, 0.07), fov: 46, ease: lin },
      ]);
    case "f3a":
      // km: 40 cm from the floating handheld, the Earth's curve below
      return path([
        { t: a - 0.2, pos: V(0.00012, 0.00009, 0.00042), tgt: V(0, -0.00004, 0), fov: 46 },
        { t: z + 0.15, pos: V(0.0001, 0.00007, 0.00032), tgt: V(0, -0.00004, 0), fov: 46, ease: lin },
      ], 0.000003);
    case "f3b":
      return path([
        { t: a - 0.2, pos: V(-0.0002, 0.00005, 0.0004), tgt: V(0, -0.00002, 0), fov: 46 },
        { t: z + 0.15, pos: V(-0.0009, 0.0002, 0.0016), tgt: V(0, -0.0001, 0), fov: 50, ease: E },
      ], 0.000003);
    case "f4a":
      // from the towel, tilt and rise with the stack as it shoots up into the clouds
      return kp([
        { t: a - 0.2, pos: PM(-0.15, 0.22, 0.65), tgt: PM(0.3, 0.12, 0.1), fov: 46 },
        { t: a + (z - a) * 0.45, pos: PM(-0.6, 0.5, 1.6), tgt: PM(0.3, 1.2, 0.1), fov: 52 },
        { t: z + 0.15, pos: PM(-6, 3, 14), tgt: PM(0.3, 60, 0.1), fov: 58, ease: E },
      ]);
    case "f4b":
      // far out in space: the Earth, the station's orbit and the stack nine times higher
      return path([
        { t: a - 0.2, pos: V(5200, 2600, 9800), tgt: V(0, 900, 0), fov: 46 },
        { t: z + 0.15, pos: V(6200, 3400, 11000), tgt: V(0, 1600, 0), fov: 46, ease: lin },
      ], 5);
    case "f5a":
      return kp([
        // high enough to see the handheld's face, the park and the low sun beyond
        { t: a - 0.2, pos: PM(-0.62, 0.8, 0.2), tgt: PM(0.25, 0.5, 0.05), fov: 46 },
        { t: z + 0.15, pos: PM(-0.5, 0.76, 0.16), tgt: PM(0.25, 0.5, 0.05), fov: 46, ease: lin },
      ]);
    case "f5b":
      return kp([
        // down the bench into the low sun: both handhelds, the cable between them, the park behind
        { t: a - 0.2, pos: PM(-0.46, 0.68, 0.03), tgt: PM(0.12, 0.47, 0.0), fov: 58 },
        { t: z + 0.15, pos: PM(-0.41, 0.66, 0.01), tgt: PM(0.12, 0.47, 0.0), fov: 58, ease: lin },
      ]);
    case "payoff":
      return kp([
        { t: a - 0.2, pos: PM(-0.25, 0.14, 0.4), tgt: scr, fov: 40 },
        { t: b.end - 0.2, pos: FRONT(1.15), tgt: scr, fov: 38, ease: E },
      ]);
  }
};

const Scene: React.FC<{ b: B; poses: Record<Shot, (t: number) => Pose> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const flicker = (t0: number) => {
    const k = prog(t, t0, t0 + 0.9);
    return k <= 0 ? 0 : k >= 1 ? 1 : Math.min(1, k * (0.6 + 0.4 * Math.sin(t * 60) * Math.sin(t * 23)));
  };
  const render = (w: Shot) => {
    const grade = w === "f5a" ? 1 : 0;
    const inner = (() => {
      switch (w) {
        case "hook":
        case "f1a":
          return (
            <SceneCanvas pose={poses[w]} env={0.3} near={0.0005} far={4e5} logDepth shadows>
              <DesertCamp t={t} screen={flicker(b.screenOn - 0.4)} scorched={1} />
            </SceneCanvas>
          );
        case "payoff":
          return (
            <SceneCanvas pose={poses[w]} env={0.3} near={0.0005} far={4e5} logDepth shadows>
              <DesertCamp t={t} screen={1} scorched={1} />
            </SceneCanvas>
          );
        case "f1b":
          return (
            <SceneCanvas pose={poses[w]} env={0.15} near={0.0005} far={4e5} logDepth>
              <Store t={t} />
            </SceneCanvas>
          );
        case "f2a":
        case "f2b":
        case "f2c":
          return (
            <SceneCanvas pose={poses[w]} env={0.3} near={0.0005} far={4e5} logDepth>
              <Beach t={t} w={w} b={b} />
            </SceneCanvas>
          );
        case "f3a":
        case "f3b":
        case "f4b":
          return (
            <SceneCanvas pose={poses[w]} env={0.2} near={0.000005} far={1e5} logDepth>
              <Orbit t={t} w={w} b={b} />
            </SceneCanvas>
          );
        case "f4a":
          return (
            <SceneCanvas pose={poses[w]} env={0.3} near={0.0005} far={4e5} logDepth>
              <Field t={t} b={b} />
            </SceneCanvas>
          );
        case "f5a":
        case "f5b":
          return (
            <SceneCanvas pose={poses[w]} env={0.3} near={0.0005} far={4e5} logDepth>
              <BenchScene t={t} w={w} b={b} />
            </SceneCanvas>
          );
      }
    })();
    // "then" grade for 1996: warm and faded, never a title card (guidebook s21)
    return grade ? (
      <AbsoluteFill>
        {inner}
        <AbsoluteFill style={{ backgroundColor: "#7A5A2E", mixBlendMode: "color", opacity: 0.55, pointerEvents: "none" }} />
        <AbsoluteFill style={{ backgroundColor: "#F2E2C4", mixBlendMode: "multiply", opacity: 0.35, pointerEvents: "none" }} />
      </AbsoluteFill>
    ) : inner;
  };
  return <CutScene t={t} segs={segs} render={render} bg="#1B2233" />;
};

// ---------- 2D numbers that move with the picture ----------
const Big: React.FC<{ t: number; from: number; to: number; value: string; label: string; top?: number }> = ({ t, from, to, value, label, top = 1180 }) => {
  const s = prog(t, from, from + 0.3) * (1 - prog(t, to - 0.3, to));
  if (s <= 0.01) return null;
  return (
    <div style={{ position: "absolute", left: 90, top, fontFamily: FONT, color: "#FFFFFF", opacity: s, textShadow: "0 2px 12px rgba(10,20,40,0.65)" }}>
      <div style={{ fontSize: 130, fontWeight: 600, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      <div style={{ fontSize: 40, opacity: 0.95 }}>{label}</div>
    </div>
  );
};

export const GameBoyFacts: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = useMemo(() => {
    const o = {} as Record<Shot, (t: number) => Pose>;
    for (const s of ORDER) o[s] = poseFor(s, b);
    return o;
  }, [b]);
  const segs = segments(b);
  const shotOf = (t: number) => {
    let w: Shot = "hook";
    for (const x of segs) if (t >= x.a) w = x.w;
    return w;
  };
  const end = (w: Shot) => {
    const i = segs.findIndex((x) => x.w === w);
    return segs[i + 1]?.a ?? b.end;
  };
  const main = (t: number) => P[shotOf(t)](t);
  const L = (text: string, at: THREE.Vector3, from: number, to: number, extra: Partial<PinnedLabel> = {}): PinnedLabel => ({ text, at: () => at, from, to, size: 52, ...extra });
  // label points: the handheld on the towel lies face up, so its screen is just above it
  const towelScreen = PM(0.0, 0.035, -0.035);
  const labels: PinnedLabel[] = [
    L("no backlight", towelScreen, b.f2a + 0.5, end("f2a") - 0.1, { accent: true, size: 60 }),
    L("4 × AA", PM(0, 0.02, 0.03), b.f2b + 0.4, end("f2b") - 0.1, { accent: true, size: 60 }),
    L("6 × AA · 4 h", PM(RIVAL_X + 0.05, 0.042, RIVAL_Z - 0.055), b.f2c + 0.6, end("f2c") - 0.1, { side: "left", size: 60 }),
    L("link cable", PM(0.05, 0.474, 0.0), b.f5b + 1.0, end("f5b") - 0.1, { size: 60 }),
  ];
  const kmLabels: PinnedLabel[] = [
    L("station · 400 km", V(0, 0, 0), b.f4b + 0.4, end("f4b") - 0.1, { side: "right", size: 46 }),
    L("stack · 3,800 km", V(0, 3800 - ORBIT_ALT, 0), b.f4b + 0.9, end("f4b") - 0.1, { accent: true, side: "right", size: 46 }),
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["It survived a [bombing].", "It still turns on."]}
      question={["", ""]}
      labels={[...labels, ...kmLabels]}
      extras={(t) => (
        <>
          <Credit t={t} from={b.f1a + 0.2} to={end("f1a") + 0.2} name="Gulf War" role="a soldier's handheld" chip="1990-91" />
          <Big t={t} from={b.thirty - 0.3} to={end("f2c")} value={`${Math.round(30 * prog(t, b.thirty - 0.3, b.thirty + 0.8))} h`} label="on four AA batteries" />
          <Big t={t} from={b.f3a + 0.4} to={end("f3a")} value="1993" label="the first video game in space" />
          <Big t={t} from={b.n196 - 0.8} to={end("f3b")} value={`${Math.round(196 * prog(t, b.n196 - 0.8, b.n196 + 0.6))} days`} label="on the Mir space station" />
          <Credit t={t} from={b.f3b + 0.2} to={b.n196 - 0.9} name="Aleksandr Serebrov" role="cosmonaut" chip="1993" />
          <Big t={t} from={b.f4a + 0.3} to={end("f4a")} value={Math.round(118690000 * Math.pow(prog(t, b.f4a + 0.3, b.nineteen + 0.5), 0.6)).toLocaleString("en-US")} label="sold, with the Game Boy Color" />
          <Big t={t} from={b.f5a + 0.2} to={end("f5a")} value="1996" label="'it's finished'" />
        </>
      )}
    />
  );
};
