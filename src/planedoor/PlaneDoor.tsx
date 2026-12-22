// "Can you open a plane door in flight?" (plane door clip, 21 Dec 2026), event-chain structure (GUIDEBOOK s23),
// premium look v3 (s25): one realistic world (our A320neo, a code-built cabin, the same sky and airport), people only
// partly, the hook and disaster keep the whole event in frame.
// hook (he heaves on the door handle at cruise) -> disaster (what-if: the door rips away, everything streams out) ->
// constraint (on the ground after a crash it must open fast: door + slide) -> fix1 (it's bigger than its doorway) ->
// problem1 (to open it you first pull it in: at the gate) -> fix2 (up here the air pushes like six cars: the hoist) ->
// problem2 (near the ground the push fades: low over the approach lights, the door pops open) -> payoff (calm frame 1).
// Everything is built in metres inside a group scaled 1/U (the world's units).
import React, { useMemo } from "react";
import * as THREE from "three";
import { Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V } from "../common/three";
import { Timeline, beatOf } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { ATMO_DEFAULT, Atmo, CloudField, CloudSpec, Ground, Ocean, PhotoSky, RUNWAY, Runway, U, WorldLights, hdriSunDir, m2u, useHdri } from "../common/world";
import { A320neo } from "../common/a320neo";
import { Person } from "../common/people";
import { BlenderSedan, SEDAN } from "../common/sedan3d";
import { CAB, Cabin, wallZ } from "./cabin";
import { DOOR, Doorway, PlaneDoor, doorPose } from "./door";
import { Apron, ApproachLightsBig, BaggageTrain, Farmland, FireTruck, Grass, Terminal, Tower } from "./airport";
import { Cart, Debris, DoorStops, Fog, Masks, SectionCut, Slide, TyreSmoke } from "./props";

const S = 1 / U;
const PM = (x: number, y: number, z: number) => V(x * S, y * S, z * S);
const FL = 0.004 * S;
const E = Easing.inOut(Easing.cubic);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, t: number) => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};

type Shot = "hook" | "hookOut" | "disaster" | "constraint" | "fix1" | "problem1" | "fix2" | "problem2" | "real" | "lifter" | "opens" | "landing" | "payoff";
const ORDER: Shot[] = ["hook", "hookOut", "disaster", "constraint", "fix1", "problem1", "fix2", "problem2", "real", "lifter", "opens", "landing", "payoff"];
const TR: Record<Shot, Seg<Shot>["tr"]> = {
  hook: "none", hookOut: "cut", disaster: "cut", constraint: "whipR", fix1: "whipU", problem1: "whipL", fix2: "whipR", problem2: "whipL", real: "cut", lifter: "cut", opens: "cut", landing: "cut", payoff: "whipR",
};
type B = Record<Shot, number> & { end: number; opened: number; blast: number; wider: number; six: number; holds: number; opened2: number };
const word = (tl: Timeline, id: string, w: string, fb: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const h = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return h ? h.start : fb;
};
const beats = (tl: Timeline): B => {
  const o = {} as Record<Shot, number>;
  for (const s of ORDER) if (s !== "hookOut" && s !== "real" && s !== "lifter" && s !== "opens" && s !== "landing") o[s] = beatOf(tl, s);
  // the real case: "In 2023, a passenger..." gets its own close shot; then the landing; then back to him, short
  o.real = word(tl, "problem2", "in", o.problem2 + 2.6) + 0.05;
  o.lifter = word(tl, "problem2", "passenger", o.real + 2.2) - 0.05;
  o.opens = word(tl, "problem2", "opened", o.lifter + 1.3) - 0.2;
  o.landing = o.payoff;
  o.payoff = word(tl, "payoff", "but", o.landing + 1.5) + 0.05;
  o.hookOut = word(tl, "hook", "at", 2.2) + 0.05; // outside for "at thirty-five thousand feet"
  return {
    ...o,
    opened: word(tl, "disaster", "opened", o.disaster + 0.3),
    blast: word(tl, "disaster", "blast", o.disaster + 2),
    wider: word(tl, "fix1", "wider", o.fix1 + 1.2),
    six: word(tl, "fix2", "six", o.fix2 + 2.8),
    holds: word(tl, "fix2", "holds", o.fix2 + 1.6),
    opened2: word(tl, "problem2", "opened", o.problem2 + 3),
    end: tl.seconds,
  };
};
const segments = (b: B): Seg<Shot>[] => ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w] - 0.1, tr: TR[w] }));

/** when each pair of cars is caught: the last pair lands on the word "six" */
const carCatches = (b: B) => {
  const a = b.fix2 + 0.45, z = b.six + 0.06;
  return [a, b.holds + 0.06, z];
};

// ---------- the world ----------
const CRUISE_FT = 35000;
const CRUISE_M = CRUISE_FT * 0.3048;
const CRUISE_DECK: CloudSpec = { seed: 3, count: 900, center: [m2u(20000), 0], size: [m2u(200000), m2u(160000)], base: 1100, tops: [600, 1900], width: [1400, 4800] };
const SUN_AZ = Math.atan2(0.6, -0.5); // sun ahead-left: the door side is lit

/** sky, sea and the cloud deck far below (cruise) */
const CruiseWorld: React.FC<{ t: number; lights?: boolean; noSky?: boolean }> = ({ t, lights, noSky }) => {
  const info = useHdri("clear");
  const yaw = SUN_AZ - (info.sunU - 0.5) * Math.PI * 2;
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(CRUISE_M), zenith: "#1D58BC", sun: hdriSunDir(info, yaw) };
  const shift = -m2u(230 * t); // 230 m/s over the ground
  return (
    <>
      {noSky ? <color attach="background" args={["#9CC2EA"]} /> : <PhotoSky atmo={atmo} name="clear" yaw={yaw} procedural />}
      {lights && <WorldLights atmo={atmo} intensity={0.85} />}
      {!noSky && <Ocean atmo={atmo} time={t} shift={[shift, 0]} />}
      {!noSky && (
        <group position={[shift, atmo.seaY, 0]}>
          <CloudField atmo={atmo} spec={CRUISE_DECK} />
        </group>
      )}
    </>
  );
};

/** the airport: a big concrete apron and the runway under a summer cumulus sky; `alt` = metres above it */
/** paint on the apron by the nose: the yellow lead-in line and stand markings (metres, scene scale S) */
const ApronPaint: React.FC = () => {
  const y = useMemo(() => new THREE.MeshBasicMaterial({ color: "#E2B52A", toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }), []);
  const w = useMemo(() => new THREE.MeshBasicMaterial({ color: "#E8E8E2", toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }), []);
  return (
    <group position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh material={y} position={[0, 0, 0]}>
        <planeGeometry args={[140, 0.25]} />
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} material={y} position={[10, sd * 22, 0]}>
          <planeGeometry args={[80, 0.18]} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} material={w} position={[8 + i * 3, 14, 0]}>
          <planeGeometry args={[1.6, 0.2]} />
        </mesh>
      ))}
    </group>
  );
};

/** beside the runway after the landing: grass, the terminal and tower across the field, parked jets, and the
 *  fire trucks racing in with their lights going (constraint shot) */
const RunwaySide: React.FC<{ t: number; t0: number; trucks?: boolean }> = ({ t, t0, trucks = true }) => {
  const k = t - t0;
  return (
    <group>
      <Grass center={[-300, 280]} size={[3000, 500]} />
      <Grass center={[-300, -280]} size={[3000, 500]} />
      {/* across the field, in the camera's line of sight past the plane's nose */}
      <group position={[-330, 0, 390]} rotation={[0, -0.72, 0]}>
        <Apron center={[0, -70]} size={[620, 180]} />
        <Terminal position={[0, 0, 0]} length={480} />
        <group position={[-120, 0, -55]} rotation={[0, -Math.PI / 2, 0]}>
          <A320neo gear hide={["Static-Elements"]} />
        </group>
        <group position={[40, 0, -55]} rotation={[0, -Math.PI / 2, 0]}>
          <A320neo gear hide={["Static-Elements"]} />
        </group>
      </group>
      <Tower position={[-150, 0, 330]} />
      {(trucks ? [0, 1] : []).map((i) => {
        const u = Math.min(1, Math.max(0, (k - i * 0.35) / 4.5));
        const p0 = new THREE.Vector3(-170 - i * 24, 0, 44 + i * 9), p1 = new THREE.Vector3(-25 - i * 24, 0, 44 + i * 9);
        const p = p0.lerp(p1, 1 - Math.pow(1 - u, 1.6));
        return <FireTruck key={i} position={p.toArray() as [number, number, number]} heading={0} t={t + i * 0.3} />;
      })}
    </group>
  );
};

/** a remote stand at the gate (problem1): apron, a baggage train, the next jet, the terminal behind */
const Stand: React.FC = () => (
  <group>
    <Apron center={[0, -90]} size={[400, 220]} />
    <Grass center={[0, -260]} size={[900, 120]} />
    <BaggageTrain position={[9, 0, -17]} heading={0.15} />
    <group position={[24, 0, -72]}>
      <A320neo gear hide={["Static-Elements"]} />
    </group>
    <Terminal position={[0, 0, -185]} rotation={Math.PI} length={500} />
    <Tower position={[-260, 0, -230]} />
  </group>
);

const AirportWorld: React.FC<{ alt?: number; lights?: boolean; runwayX?: number; ground?: string }> = ({ alt = 0, lights = true, runwayX = -900, ground = "#8E8C84" }) => {
  const info = useHdri("cumulus");
  const yaw = SUN_AZ - (info.sunU - 0.5) * Math.PI * 2;
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(alt), sun: hdriSunDir(info, yaw), rho: 2.2e-4, scaleH: m2u(1500) };
  return (
    <>
      <PhotoSky atmo={atmo} name="cumulus" yaw={yaw} />
      {lights && <WorldLights atmo={atmo} intensity={0.95} />}
      <Ground atmo={atmo} height={0} color={ground} />
      <Runway atmo={atmo} position={[m2u(runwayX), atmo.seaY + 0.004, 0]} />
    </>
  );
};

/** the airport's sun, outside the moving ground (the landing shot scrolls the world, not the light) */
const LandingLight: React.FC = () => {
  const info = useHdri("cumulus");
  const yaw = SUN_AZ - (info.sunU - 0.5) * Math.PI * 2;
  return <WorldLights atmo={{ ...ATMO_DEFAULT, seaY: 0, sun: hdriSunDir(info, yaw), rho: 2.2e-4, scaleH: m2u(1500) }} intensity={0.95} />;
};

// ---------- the plane and its door ----------
type DoorState = { open?: number; rip?: number; ripSpin?: number; handle?: number; push?: number; glow?: number; section?: boolean; view?: "cruise" | "ground" };
const Airliner: React.FC<{ door: DoorState; gear?: boolean; ghost?: number; cabin?: boolean; t?: number; fan?: boolean; hideDoorSkin?: boolean; dim?: number }> = ({ door, gear, ghost = 0, cabin = true, t = 0, fan = true, hideDoorSkin, dim = 1 }) => {
  const pose = doorPose(door.open ?? 0, door.rip ?? 0, door.ripSpin ?? 0);
  pose.position[2] -= door.push ?? 0;
  return (
    <group>
      <A320neo hide={["DoorL1Inner", "DoorHingeL1", ...(gear ? ["Static-Elements"] : []), ...(hideDoorSkin ? ["DoorL1"] : [])]} doorL1={pose} gear={gear} ghost={ghost} fanBlur={fan ? 1 : 0} fanSpin={t * 40} />
      {cabin && <Cabin k={S} sky={door.view ?? "cruise"} dim={dim} />}
      <Doorway />
      <PlaneDoor open={door.open} rip={door.rip} ripSpin={door.ripSpin} handle={door.handle} push={door.push} glow={door.glow} section={door.section} view={door.view} />
    </group>
  );
};

/** world points on the door handle (closed door): grip end and the arm near its pivot */
const handlePts = (lift: number) => {
  const cx = (DOOR.x0 + DOOR.x1) / 2, cy = (DOOR.y0 + DOOR.y1) / 2;
  const zc = wallZ(cy, -1, DOOR.rIn);
  const tilt = Math.asin((cy - CAB.cy) / DOOR.rIn);
  const a = -Math.PI * 0.42 * lift;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0));
  const base = new THREE.Vector3(cx, cy, zc).add(new THREE.Vector3(0, 0, 0.04).applyQuaternion(q));
  const local = (along: number) => new THREE.Vector3(0.17 - along * Math.cos(a), -along * Math.sin(a), 0.05);
  return { grip: base.clone().add(local(0.36).applyQuaternion(q)), left: base.clone().add(local(0.29).applyQuaternion(q)), arm: base.clone().add(local(0.12).applyQuaternion(q)) };
};

const MAN = { x: 13.74, z: -0.98 };
/** where a hand holds the lever: the bar crosses the palm, fingers point at the door and wrap round it.
 *  `turn` = how far the lever has swung up (radians); `over` = knuckles up, else lifting from below */
export const holdLever = (p: THREE.Vector3, turn = 0, over = true, back = 0.045, off = 0.035) => {
  const palm = new THREE.Vector3(Math.sin(turn), Math.cos(turn), 0).multiplyScalar(over ? -1 : 1);
  const wrist = p.clone().addScaledVector(palm, -off).add(new THREE.Vector3(0, 0, back));
  return { wrist: wrist.toArray() as [number, number, number], palm: palm.toArray() as [number, number, number] };
};
export const Man: React.FC<{ t: number; heave: number; over?: boolean; back?: number; off?: number; wrap?: number; fy?: number; thumb?: [number, number, number, number] }> = ({ t, heave, over = true, back, off, wrap = 1, fy = -0.1, thumb }) => {
  const h = handlePts(heave * 0.05);
  const L = holdLever(h.left, 0, over, back, off), R = holdLever(h.arm, 0, over, back, off);
  return (
    <Person
      who="remy"
      skin={0.68}
      t={t}
      acts={[{ clip: "Idle", from: -3, loop: true }]}
      position={[MAN.x, CAB.floor, MAN.z + 0.04 * heave]}
      facing={Math.PI}
      height={1.78}
      reach={{ left: L.wrist, right: R.wrist, look: [13.8, 5.2, -1.7], lookWeight: 0.6, poleBack: 0.3, wrap, thumb, handDir: { fingers: [0, fy, -1], palm: L.palm, palmAxis: "z" } }}
    />
  );
};

/** the crew member: her right hand closes round the knob at the end of the lever, which holds at any lever angle */
export const Crew: React.FC<{ t: number; lift: number; hold?: number; shift?: [number, number, number]; over?: boolean; f?: [number, number, number]; back?: number; off?: number }> = ({ t, lift, hold = 1, shift = [0, 0, 0], over = true, f = [1, 0, -0.45], back = 0.05, off = 0.03 }) => {
  const knob = handlePts(lift).grip.clone().add(new THREE.Vector3(...shift)).add(new THREE.Vector3(0, 0, 0.045));
  const F = new THREE.Vector3(...f).normalize(), palm = over ? -1 : 1;
  const wrist = knob.addScaledVector(F, -back).add(new THREE.Vector3(0, -palm * off, 0));
  return (
    <Person
      who="louise"
      t={t}
      acts={[{ clip: "Idle", from: -3, loop: true }]}
      position={[13.44, CAB.floor, -1.14]}
      facing={Math.PI * 1.04}
      height={1.68}
      reach={{ right: wrist.toArray() as [number, number, number], weight: hold, look: [13.8, 4.9, -1.7], lookWeight: 0.5, wrap: 1, handDir: { fingers: F.toArray() as [number, number, number], palm: [0, palm, 0], palmAxis: "z" } }}
    />
  );
};

/** the 2023 passenger: his left hand on the lever's knob, lifting it right up (not the man at cruise) */
const PASSENGER = { Ch17Vest: "#4A5568", Ch17Pants: "#3B4250", Ch17Helmet: null }; // his work vest becomes a plain dark gilet, no hard hat
export const Lifter: React.FC<{ t: number; lift: number; f?: [number, number, number]; x?: number; z?: number }> = ({ t, lift, f = [-1, 0, -0.45], x = 14.02, z = -1.0 }) => {
  const knob = handlePts(lift).grip.clone().add(new THREE.Vector3(0, 0, 0.045));
  const F = new THREE.Vector3(...f).normalize();
  const wrist = knob.addScaledVector(F, -0.05).add(new THREE.Vector3(0, 0.03, 0));
  return (
    <Person
      who="pete"
      wear={PASSENGER}
      t={t}
      acts={[{ clip: "Idle", from: -3, loop: true }]}
      position={[x, CAB.floor, z]}
      facing={Math.PI}
      height={1.76}
      reach={{ left: wrist.toArray() as [number, number, number], look: [13.7, 5.0, -1.7], lookWeight: 0.6, poleBack: 0.3, wrap: 1, handDir: { fingers: F.toArray() as [number, number, number], palm: [0, -1, 0], palmAxis: "z" } }}
    />
  );
};

/** a sedan on four plain wheels (the hero Tyre3D wheels are too heavy for six cars in one frame) */
const LightCar: React.FC<{ paint: string }> = ({ paint }) => {
  const { tyre, rim } = useMemo(
    () => ({
      tyre: new THREE.MeshStandardMaterial({ color: "#1B1C1E", roughness: 0.9 }),
      rim: new THREE.MeshStandardMaterial({ color: "#A9AEB4", roughness: 0.3, metalness: 0.85 }),
    }),
    [],
  );
  return (
    <group>
      <BlenderSedan paint={paint} />
      {[SEDAN.front, SEDAN.rear].map((x) =>
        [-1, 1].map((sd) => (
          <group key={`${x}${sd}`} position={[x, SEDAN.wheelR, sd * SEDAN.halfTrack]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={tyre}>
              <cylinderGeometry args={[SEDAN.wheelR, SEDAN.wheelR, 0.235, 28]} />
            </mesh>
            <mesh material={rim} position={[0, sd * 0.118, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.01, 24]} />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
};
const PAINTS = ["#C8322A", "#F1F2F3", "#2F6FC4", "#F2B21E", "#B9BFC6", "#3C9A5F"]; // six different cars, readable on a phone

/** six cars hanging in the sky from a cable fixed to the door's outer skin: the door is pulled outward as hard as
 *  the cabin air pushes it (fix2). Metres, plane frame. */
const EYE = new THREE.Vector3(13.78, 4.75, -1.99);
const SPREAD = new THREE.Vector3(13.6, -5.5, -12.5);
/** the cars drop in two at a time; `catches` = when each pair is caught by its straps. jolt = how hard the cable is
 *  being jerked right now (moves the beam, the plane and the camera) */
const jolt = (t: number, catches: number[]) =>
  catches.reduce((s, c) => (t < c ? s : s + Math.exp(-(t - c) * 4.5) * Math.sin((t - c) * 17)), 0);
const FALL = 0.5; // seconds from out of frame to the catch
const SixCars: React.FC<{ t: number; catches: number[]; sway: number }> = ({ t, catches, sway }) => {
  const m = useMemo(
    () => ({
      steel: new THREE.MeshStandardMaterial({ color: "#8E959C", roughness: 0.35, metalness: 0.85 }),
      strap: new THREE.MeshStandardMaterial({ color: "#E2B52A", roughness: 0.6 }),
    }),
    [],
  );
  const seg = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, key: string) => {
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return (
      <mesh key={key} material={mat} position={a.clone().lerp(b, 0.5)} quaternion={q}>
        <cylinderGeometry args={[r, r, d.length(), 10]} />
      </mesh>
    );
  };
  const load = catches.reduce((s, c) => s + sm(c, c + 0.12, t), 0); // the cable stretches a little with every pair
  const sp = SPREAD.clone().add(new THREE.Vector3(sway, 1.2 - 0.4 * load - 0.55 * jolt(t, catches), sway * 0.5));
  // two rows of three cars under a spreader beam, each on four straps
  const cars = Array.from({ length: 6 }, (_, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    // falling: from above the frame, past the beam's side (the middle pair swings in under it), then caught
    const u = Math.min(1, Math.max(0, (t - (catches[row] - FALL)) / FALL));
    const up = 24 * (1 - u * u);
    const y = sp.y - 5 - row * 2.3 + up;
    const side = row === 1 ? 3.3 * sm(sp.y - 6.5, sp.y - 2, y) : 0;
    return new THREE.Vector3(sp.x + (col - 0.5) * 5.4, y, sp.z + (row - 1) * 2.7 + side);
  });
  const shown = (i: number) => t >= catches[Math.floor(i / 2)] - FALL;
  return (
    <group>
      <mesh material={m.steel} position={EYE} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.09, 0.025, 8, 20]} />
      </mesh>
      {seg(EYE, sp, 0.03, m.steel, "cable")}
      <mesh material={m.steel} position={sp}>
        <boxGeometry args={[11, 0.35, 0.35]} />
      </mesh>
      {cars.map((c, i) => (
        <group key={i} visible={shown(i)}>
          {c.y < sp.y - 2.2 && [-1.6, 1.6].map((dx) => seg(new THREE.Vector3(c.x + dx * 0.3, sp.y, sp.z), new THREE.Vector3(c.x + dx, c.y + 1.45, c.z), 0.03, m.strap, `s${i}${dx}`))}
          <group position={[c.x, c.y, c.z]} rotation={[0, (i - 2.5) * 0.04, 0.1 * Math.exp(-Math.max(0, t - catches[Math.floor(i / 2)]) * 3) * Math.cos((t - catches[Math.floor(i / 2)]) * 9 + i)]}>
            <LightCar paint={PAINTS[i]} />
          </group>
        </group>
      ))}
    </group>
  );
};

/** seated passengers near the door (seen from behind in the wide shot) */
const SEATED: { row: number; seat: number; who: "megan" | "kate" | "louise" | "remy" | "pete" }[] = [
  { row: 0, seat: 2, who: "megan" },
  { row: 1, seat: 0, who: "kate" },
  { row: 1, seat: 2, who: "louise" },
  { row: 2, seat: 1, who: "megan" },
];
const Seated: React.FC<{ t: number }> = ({ t }) => (
  <>
    {SEATED.map((p, i) => (
      <Person
        key={i}
        who={p.who}
        t={t + i * 0.7}
        acts={[{ clip: "SittingIdle", from: -5, loop: true }]}
        position={[CAB.row1 - p.row * CAB.rowPitch - 0.26, CAB.floor + 0.06, -[1.42, 0.96, 0.5][p.seat]]}
        facing={Math.PI / 2}
        height={1.7}
      />
    ))}
  </>
);

const APPROACH = { alt: 213, v: 72 }; // about 700 ft, about 140 knots

// ---------- cameras ----------
const poseFor = (w: Shot, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  const kp = (ks: K[], fl = FL) => path(ks, fl);
  const shakeAt = (t: number, amp: number) => V(Math.sin(t * 37) * amp, Math.sin(t * 29 + 1) * amp, Math.sin(t * 43 + 2) * amp);
  switch (w) {
    case "hook":
    case "payoff": {
      // close on his hands yanking the lift handle, handheld (calm on the payoff)
      const base = kp([
        // the payoff runs the hook's push-in backwards, so its last frame is frame 1 (the loop)
        ...(w === "hook"
          ? [
              { t: -0.2, pos: PM(12.3, 5.65, 0.45), tgt: PM(13.8, 4.95, -1.62), fov: 54 },
              { t: b.hookOut, pos: PM(12.95, 5.48, -0.25), tgt: PM(13.8, 4.92, -1.62), fov: 48, ease: Easing.out(Easing.cubic) },
            ]
          : [
              { t: -0.2, pos: PM(12.3, 5.65, 0.45), tgt: PM(13.8, 4.95, -1.62), fov: 54 },
              { t: b.hookOut, pos: PM(12.95, 5.48, -0.25), tgt: PM(13.8, 4.92, -1.62), fov: 48, ease: Easing.out(Easing.cubic) },
            ]),
      ]);
      if (w === "payoff") {
        // THE LOOP: one push-in that ends exactly on frame 1, at the same speed the hook carries on with
        const F = base(0), F2 = base(0.02), T = b.end - (a - 0.2);
        const S0 = { pos: PM(11.75, 5.6, 0.3), tgt: PM(13.75, 4.9, -1.5), fov: 58 };
        const her = (p0: number, p1: number, v1: number, u: number) => {
          const u2 = u * u, u3 = u2 * u, v0 = (p1 - p0) * 0.5;
          return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * v0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * v1 * T;
        };
        const h3 = (p0: THREE.Vector3, p1: THREE.Vector3, q: THREE.Vector3, u: number) =>
          new THREE.Vector3(her(p0.x, p1.x, (q.x - p1.x) / 0.02, u), her(p0.y, p1.y, (q.y - p1.y) / 0.02, u), her(p0.z, p1.z, (q.z - p1.z) / 0.02, u));
        return (t: number) => {
          const u = Math.min(1, Math.max(0, 1 + (t - b.end) / T)), sh = shakeAt((t - b.end) * 0.6, 0.006 * S);
          return { ...F, pos: h3(S0.pos, F.pos, F2.pos, u).add(sh), target: h3(S0.tgt, F.target, F2.target, u).add(sh), fov: her(S0.fov, F.fov ?? 54, ((F2.fov ?? 54) - (F.fov ?? 54)) / 0.02, u) };
        };
      }
      const amp = 0.006;
      return (t: number) => {
        const p = base(t);
        const sh = shakeAt(t * 0.6, amp * S);
        return { ...p, pos: p.pos.clone().add(sh), target: p.target.clone().add(sh) };
      };
    }
    case "hookOut":
      // outside at cruise: the door fills the frame, rattling; the camera pulls far back to show the whole plane
      // high above the clouds
      return kp([
        { t: a - 0.05, pos: PM(13.9, 5.1, -4.6), tgt: PM(13.78, 4.8, -1.9), fov: 38 },
        { t: a + 0.45, pos: PM(13.9, 5.1, -4.9), tgt: PM(13.78, 4.8, -1.9), fov: 38, ease: lin },
        { t: z + 0.1, pos: PM(-2, 16, -52), tgt: PM(6, 1.5, 0), fov: 40, ease: Easing.inOut(Easing.cubic) },
      ]);
    case "disaster": {
      // fixed wide from the aisle: the whole door, the seats and the bins in frame; it shakes when the door goes
      const base = kp([
        { t: a - 0.1, pos: PM(9.6, 5.6, 0.75), tgt: PM(13.6, 4.85, -1.35), fov: 62 },
        { t: z + 0.1, pos: PM(9.9, 5.55, 0.65), tgt: PM(13.6, 4.85, -1.4), fov: 62, ease: lin },
      ]);
      return (t: number) => {
        const p = base(t);
        const k = sm(b.opened, b.opened + 0.15, t) * (1 - 0.6 * sm(b.opened + 1.5, z, t));
        const s = shakeAt(t, 0.03 * S * k);
        return { ...p, pos: p.pos.clone().add(s), target: p.target.clone().add(s.multiplyScalar(0.5)) };
      };
    }
    case "constraint":
      // outside on the runway, low off the left side, ahead of the door: door, slide and the ground in one frame
      return kp([
        { t: a - 0.2, pos: PM(36, 14, -30), tgt: PM(6, 6.5, 8), fov: 44 },
        { t: z + 0.2, pos: PM(33, 12.5, -27), tgt: PM(6, 6.5, 8), fov: 44, ease: lin },
      ]);
    case "fix1":
      // outside at cruise, the skin fades: the orange frame lip sits over the door's edge
      return kp([
        { t: a - 0.2, pos: PM(18.6, 4.9, 1.2), tgt: PM(13.6, 4.7, -1.0), fov: 50 },
        { t: a + 1.6, pos: PM(16.9, 4.85, -0.7), tgt: PM(13.78, 4.82, -1.8), fov: 50, ease: E },
        { t: z + 0.2, pos: PM(16.6, 4.85, -0.85), tgt: PM(13.78, 4.82, -1.82), fov: 48, ease: lin },
      ]);
    case "problem1":
      // at the gate, behind the crew member's shoulder: the door comes in, rises, and swings out into daylight
      return kp([
        { t: a - 0.2, pos: PM(14.6, 5.4, -0.2), tgt: PM(13.6, 4.85, -1.65), fov: 56 },
        { t: z + 0.2, pos: PM(14.55, 5.38, -0.15), tgt: PM(13.9, 4.8, -1.8), fov: 58, ease: lin },
      ]);
    case "fix2":
      // outside at cruise: the cable on the door's skin; the cars drop in and jerk it, the camera swings round below them
      {
        const base = kp([
          { t: a - 0.2, pos: PM(6, 1.5, -36), tgt: PM(12.9, -2.0, -8), fov: 56 },
          { t: z + 0.2, pos: PM(20, -7.5, -40), tgt: PM(13.4, -3.4, -8.5), fov: 54, ease: lin },
        ]);
        return (t: number) => {
          const p = base(t), j = jolt(t, carCatches(b));
          const s = PM(0.1 * j, -0.28 * j, 0);
          return { ...p, pos: p.pos.clone().add(s), target: p.target.clone().add(s.clone().multiplyScalar(0.4)) };
        };
      }
    case "problem2":
      // from behind and above: the whole plane low over the fields, the runway just ahead
      return kp([
        { t: a - 0.2, pos: PM(-74, APPROACH.alt + 30, -17), tgt: PM(40, APPROACH.alt - 22, -1), fov: 50 },
        { t: z + 0.2, pos: PM(-62, APPROACH.alt + 26, -15), tgt: PM(40, APPROACH.alt - 20, -1), fov: 50, ease: lin },
      ]);
    case "landing":
      // beside the runway, ahead of the nose on the door side: the main wheels touch and smoke, the door still open
      return kp([
        { t: a - 0.2, pos: PM(36, 3.4, -27), tgt: PM(8, 1.0, 1), fov: 50 },
        { t: z + 0.2, pos: PM(32, 3.0, -25), tgt: PM(8, 0.8, 1), fov: 50, ease: lin },
      ]);
    case "lifter": {
      // inside, over his shoulder: the lever goes all the way up
      const base = kp([
        { t: a - 0.2, pos: PM(12.75, 5.5, -0.2), tgt: PM(13.76, 4.98, -1.62), fov: 48 },
        { t: z + 0.2, pos: PM(13.0, 5.45, -0.45), tgt: PM(13.8, 5.06, -1.62), fov: 46, ease: lin },
      ]);
      return (t: number) => {
        const p = base(t), sh = shakeAt(t * 0.6, 0.006 * S);
        return { ...p, pos: p.pos.clone().add(sh), target: p.target.clone().add(sh) };
      };
    }
    case "opens":
    case "real":
      // low over the approach lights, beside the door from outside, ground rushing below
      return kp([
        { t: a - 0.2, pos: PM(8.0, APPROACH.alt + 6.0, -9.6), tgt: PM(14.6, APPROACH.alt + 2.6, -1.9), fov: 52 },
        { t: z + 0.2, pos: PM(8.9, APPROACH.alt + 5.7, -9.2), tgt: PM(14.2, APPROACH.alt + 2.8, -1.9), fov: 50, ease: lin },
      ]);
  }
  return () => ({ pos: PM(0, 1, 5), target: PM(0, 0, 0), fov: 40 } as Pose);
};

// ---------- shots ----------

const Scene: React.FC<{ b: B; poses: Record<Shot, (t: number) => Pose>; tl0: Timeline }> = ({ b, poses, tl0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const render = (w: Shot) => {
    switch (w) {
      case "hook":
      case "payoff": {
        const hard = true; // he keeps heaving at the end too: the last shot has to move
        const tw = w === "hook" ? t : t - b.end; // the end runs on the hook's own clock, so it meets frame 1 at the loop
        const heave = 0.6 + 0.4 * Math.abs(Math.sin(tw * 7));
        const rattle = hard ? 0.003 * Math.sin(tw * 53) * Math.abs(Math.sin(tw * 7)) : 0;
        return (
          <SceneCanvas pose={poses[w]} env={0.06} near={0.002} far={4e5} logDepth>
            <CruiseWorld t={tw} />
            <group scale={S}>
              <Airliner door={{ handle: heave * 0.07, push: rattle }} t={tw} />
              <Man t={tw} heave={heave} />
            </group>
          </SceneCanvas>
        );
      }
      case "hookOut": {
        const rattle = 0.006 * Math.sin(t * 53) * Math.abs(Math.sin(t * 7));
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.004} far={4e5} logDepth>
            <CruiseWorld t={t} lights />
            <group scale={S}>
              <Airliner door={{ handle: 0.05, push: rattle }} t={t} />
              <Man t={t} heave={0.8} />
            </group>
          </SceneCanvas>
        );
      }
      case "disaster": {
        const rip = sm(b.opened, b.opened + 0.6, t);
        const t0 = b.opened + 0.15;
        return (
          <div style={{ position: "absolute", inset: 0, filter: "saturate(0.95) contrast(1.12) brightness(0.92)" }}>
            <SceneCanvas pose={poses[w]} env={0.06} near={0.002} far={4e5} logDepth>
              <CruiseWorld t={t} />
              <group scale={S}>
                <Airliner door={{ rip, ripSpin: 2.2, handle: 1 }} t={t} dim={1 - 0.72 * sm(b.opened, b.opened + 0.3, t) * (0.85 + 0.15 * Math.sin(t * 31))} />
                <Seated t={t} />
                <Debris t={t} t0={t0} />
                <Fog t={t} t0={t0 + 0.05} />
                <Masks t={t} t0={t0 + 0.3} />
                <Cart x={8.6} slide={sm(t0 + 0.3, t0 + 2.6, t)} />
              </group>
            </SceneCanvas>
          </div>
        );
      }
      case "constraint": {
        const open = sm(b.constraint + 0.5, b.constraint + 1.7, t);
        const inflate = sm(b.constraint + 1.5, b.constraint + 3.2, t);
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.004} far={4e5} logDepth shadows>
            <AirportWorld />
            <group scale={S}>
              <Airliner door={{ open, view: "ground" }} gear cabin t={t} fan={false} />
              <Slide inflate={inflate} />
              <RunwaySide t={t} t0={b.constraint} />
            </group>
          </SceneCanvas>
        );
      }
      case "fix1": {
        // the plane cut across at the door, seen from the front: the whole cabin section, the door a curved panel in
        // the wall whose ends sit behind the orange lips of its doorway. The air shoves it out; it jams against them.
        const jam = word(tl0, "fix1", "fall", b.fix1 + 2.4);
        const push = 0.035 * sm(jam - 0.12, jam, t);
        const hit = sm(jam - 0.05, jam + 0.1, t) * (1 - 0.5 * sm(jam + 0.6, jam + 1.6, t));
        return (
          <SceneCanvas pose={poses[w]} env={0.12} near={0.004} far={4e5} logDepth>
            <SectionCut y={13.78} k={S} normal={[-1, 0, 0]} />
            <CruiseWorld t={t} lights />
            <group scale={S}>
              <Airliner door={{ push, glow: hit, section: true }} t={t} />
              <DoorStops glow={hit} ends />
              <Seated t={t} />
            </group>
          </SceneCanvas>
        );
      }
      case "problem1": {
        // on the words: the lever goes up, "pull it in" brings the door into the cabin, "first" lets it swing out
        const pull = word(tl0, "problem1", "pull", b.problem1 + 2.5), first = word(tl0, "problem1", "first", b.problem1 + 3.2);
        const open = 0.15 * sm(b.problem1 + 0.3, b.problem1 + 1.2, t) + 0.13 * sm(pull - 0.15, pull + 0.35, t) + 0.72 * sm(first, b.fix2 + 0.1, t);
        const dp = doorPose(open).position, dp0 = doorPose(0).position;
        const lift = sm(0, 0.15, open); // the same curve as the lever in door.tsx
        const hold = 1 - sm(0.28, 0.38, open); // she pulls the door in and lets go as it swings out
        return (
          <SceneCanvas pose={poses[w]} env={0.3} near={0.002} far={4e5} logDepth>
            <AirportWorld lights={false} />
            <group scale={S}>
              <Airliner door={{ open, view: "ground" }} t={t} fan={false} />
              <ApronPaint />
              <Stand />
              <Crew t={t} lift={lift} hold={hold} shift={open < 0.36 ? [dp[0] - dp0[0], dp[1] - dp0[1], dp[2] - dp0[2]] : [0, 0, 0]} />
            </group>
          </SceneCanvas>
        );
      }
      case "fix2": {
        const catches = carCatches(b), j = jolt(t, catches);
        const sway = 0.35 * Math.sin((t - catches[0]) * 2.1) * sm(catches[0], catches[0] + 0.6, t);
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.004} far={4e5} logDepth>
            <CruiseWorld t={t} lights />
            <group scale={S}>
              <group position={[0, -0.14 * j, 0]} rotation={[-0.006 * j, 0, 0]}>
                <Airliner door={{}} t={t} />
              </group>
              <SixCars t={t} catches={catches} sway={sway} />
            </group>
          </SceneCanvas>
        );
      }
      case "lifter": {
        const lift = sm(b.lifter + 0.2, b.opens - 0.1, t);
        return (
          <SceneCanvas pose={poses[w]} env={0.06} near={0.002} far={4e5} logDepth>
            <AirportWorld lights={false} alt={APPROACH.alt} ground="#6E7A55" />
            <group scale={S}>
              <Airliner door={{ handle: lift, push: 0.002 * Math.sin(t * 47), view: "ground" }} t={t} />
              <Lifter t={t} lift={lift} x={13.84 + 0.18 * lift} />
            </group>
          </SceneCanvas>
        );
      }
      case "landing": {
        const td = b.landing + 0.45, v = 68; // wheels touch
        const drop = 1 - sm(b.landing - 0.3, td, t), k = t - b.landing;
        const pitch = 0.055 * (1 - sm(td + 0.1, td + 1.5, t));
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.004} far={4e5} logDepth shadows>
            <group position={[-m2u(v * k), 0, 0]}>
              <AirportWorld lights={false} runwayX={-700} />
              <group scale={S}>
                <group position={[90, 0, 0]}>
                  <RunwaySide t={t} t0={b.landing} trucks={false} />
                </group>
              </group>
            </group>
            <LandingLight />
            <group scale={S}>
              <group position={[1.1, 1.3 * drop, 0]} rotation={[0, 0, pitch]}>
                <group position={[-1.1, 0, 0]}>
                  <Airliner door={{ open: 0.86, view: "ground" }} gear t={t} />
                </group>
              </group>
              <TyreSmoke t={t} t0={td} v={v} />
            </group>
          </SceneCanvas>
        );
      }
      case "problem2":
      case "opens":
      case "real": {
        const open = 0.86 * sm(b.opened2 - 0.25, b.opened2 + 0.4, t); // far enough along its arm that a phone viewer sees the gap
        const fly = (t - b.problem2) * APPROACH.v;
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.004} far={4e5} logDepth>
            <group position={[-m2u(fly), 0, 0]}>
              <AirportWorld alt={0} runwayX={2600} ground="#6E7A55" />
              <group scale={S}>
                <group position={[0, -0.4, 0]}>
                  <Farmland center={[900, 0]} size={7000} />
                </group>
                <Grass center={[2700, 120]} size={[3400, 180]} />
                <Grass center={[2700, -120]} size={[3400, 180]} />
                <ApproachLightsBig x0={2600 - RUNWAY.len / 2} n={30} />
              </group>
            </group>
            <group position={[0, m2u(APPROACH.alt), 0]} rotation={[0, 0, 0.05]}>
              <group scale={S}>
                <Airliner door={{ open, view: "ground" }} gear t={t} />
              </group>
            </group>
          </SceneCanvas>
        );
      }
    }
  };
  return <CutScene t={t} segs={segs} render={render} />;
};

export const PlaneDoorClip: React.FC<ExplainerProps> = (props) => {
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
  const labels: PinnedLabel[] = [
    { text: "about 700 ft", at: () => PM(16.2, APPROACH.alt + 0.6, -0.6), from: b.real - 0.05, to: end("real") - 0.02, size: 56, accent: true, side: "left" },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} tl0={tl} />}
      pose={main}
      hook={["He's opening the door", "at [35,000] feet."]}
      question={["", ""]}
      labels={labels}
    />
  );
};
