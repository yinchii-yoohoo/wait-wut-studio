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
import { AirArrows, ApproachLights, Cart, Debris, DoorStops, Fog, HOIST, Hoist, Masks, SectionCut, Slide } from "./props";

const S = 1 / U;
const PM = (x: number, y: number, z: number) => V(x * S, y * S, z * S);
const FL = 0.004 * S;
const E = Easing.inOut(Easing.cubic);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, t: number) => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};

type Shot = "hook" | "disaster" | "constraint" | "fix1" | "problem1" | "fix2" | "problem2" | "payoff";
const ORDER: Shot[] = ["hook", "disaster", "constraint", "fix1", "problem1", "fix2", "problem2", "payoff"];
const TR: Record<Shot, Seg<Shot>["tr"]> = {
  hook: "none", disaster: "cut", constraint: "whipR", fix1: "push", problem1: "whipL", fix2: "whipR", problem2: "whipL", payoff: "whipR",
};
type B = Record<Shot, number> & { end: number; opened: number; blast: number; wider: number; six: number; opened2: number };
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
    opened: word(tl, "disaster", "opened", o.disaster + 0.3),
    blast: word(tl, "disaster", "blast", o.disaster + 2),
    wider: word(tl, "fix1", "wider", o.fix1 + 1.2),
    six: word(tl, "fix2", "six", o.fix2 + 2.8),
    opened2: word(tl, "problem2", "opened", o.problem2 + 3),
    end: tl.seconds,
  };
};
const segments = (b: B): Seg<Shot>[] => ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w] - 0.1, tr: TR[w] }));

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

// ---------- the plane and its door ----------
type DoorState = { open?: number; rip?: number; ripSpin?: number; handle?: number; push?: number; glow?: number; section?: boolean; view?: "cruise" | "ground" };
const Airliner: React.FC<{ door: DoorState; gear?: boolean; ghost?: number; cabin?: boolean; t?: number; fan?: boolean; hideDoorSkin?: boolean }> = ({ door, gear, ghost = 0, cabin = true, t = 0, fan = true, hideDoorSkin }) => {
  const pose = doorPose(door.open ?? 0, door.rip ?? 0, door.ripSpin ?? 0);
  pose.position[2] -= door.push ?? 0;
  return (
    <group>
      <A320neo hide={["DoorL1Inner", "DoorHingeL1", ...(gear ? ["Static-Elements"] : []), ...(hideDoorSkin ? ["DoorL1"] : [])]} doorL1={pose} gear={gear} ghost={ghost} fanBlur={fan ? 1 : 0} fanSpin={t * 40} />
      {cabin && <Cabin k={S} sky={door.view ?? "cruise"} />}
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
  return { grip: base.clone().add(local(0.36).applyQuaternion(q)), arm: base.clone().add(local(0.12).applyQuaternion(q)) };
};

const MAN = { x: 13.74, z: -0.98 };
export const Man: React.FC<{ t: number; heave: number; gripAxis?: "x" | "z"; grip?: number }> = ({ t, heave, gripAxis = "z", grip = 0.9 }) => {
  const h = handlePts(heave * 0.05);
  const pull = new THREE.Vector3(0, 0, 0.03 * heave);
  return (
    <Person
      who="remy"
      t={t}
      acts={[{ clip: "Idle", from: -3, loop: true }]}
      position={[MAN.x, CAB.floor, MAN.z]}
      facing={Math.PI}
      height={1.78}
      reach={{ right: h.grip.clone().add(pull).add(new THREE.Vector3(0, -0.012, 0.045)).toArray() as [number, number, number], left: h.arm.clone().add(pull).add(new THREE.Vector3(0, -0.012, 0.045)).toArray() as [number, number, number], look: [13.8, 5.2, -1.7], lookWeight: 0.6, poleBack: 0.3, grip, gripAxis }}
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
const PAINTS = ["#2B3A55", "#8A8F96", "#6E1F1F", "#D7D9DC", "#1E1F22", "#3F5A3A"];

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

const SECTION_Y = 4.95; // the cut through the door (fix1)
const HOIST_AT: [number, number, number] = [6, 0, -30]; // the hoist on the apron, off the plane's left side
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
    case "payoff":
      // over his right shoulder, pushing in on his hands and the handle
      return kp([
        { t: w === "hook" ? -0.2 : a - 0.2, pos: PM(12.75, 5.55, -0.05), tgt: PM(13.8, 4.95, -1.62), fov: 52 },
        { t: z + 0.2, pos: PM(12.95, 5.45, -0.3), tgt: PM(13.8, 4.92, -1.62), fov: 48, ease: lin },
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
        { t: a - 0.2, pos: PM(27, 2.6, -20), tgt: PM(13.4, 2.7, -5.2), fov: 40 },
        { t: z + 0.2, pos: PM(25.5, 2.5, -18.5), tgt: PM(13.4, 2.6, -5.2), fov: 40, ease: lin },
      ]);
    case "fix1":
      // outside at cruise, the skin fades: the orange frame lip sits over the door's edge
      return kp([
        { t: a - 0.2, pos: PM(13.78, 7.4, -0.1), tgt: PM(13.78, 4.7, -1.45), fov: 46 },
        { t: z + 0.2, pos: PM(13.78, 6.9, -0.4), tgt: PM(13.78, 4.7, -1.5), fov: 42, ease: E },
      ]);
    case "problem1":
      // at the gate, behind the crew member's shoulder: the door comes in, rises, and swings out into daylight
      return kp([
        { t: a - 0.2, pos: PM(14.6, 5.4, -0.2), tgt: PM(13.6, 4.85, -1.65), fov: 56 },
        { t: z + 0.2, pos: PM(14.55, 5.38, -0.15), tgt: PM(13.9, 4.8, -1.8), fov: 58, ease: lin },
      ]);
    case "fix2": {
      // on the apron: from his hands up the rope to the six cars
      const o = V(...HOIST_AT);
      const st = HOIST.stack.clone().add(o), hd = HOIST.hands.clone().add(o);
      return kp([
        { t: a - 0.2, pos: PM(st.x + 7.2, 1.7, st.z + 6.2), tgt: PM(hd.x, 2.4, hd.z), fov: 50 },
        { t: a + 1.6, pos: PM(st.x + 8.2, 2.4, st.z + 9.0), tgt: PM(st.x + 1.5, 5.0, st.z), fov: 52, ease: E },
        { t: z + 0.2, pos: PM(st.x + 9.5, 3.2, st.z + 12.5), tgt: PM(st.x + 1.0, 5.6, st.z), fov: 52, ease: E },
      ]);
    }
    case "problem2":
      // low over the approach lights, beside the door from outside, ground rushing below
      return kp([
        { t: a - 0.2, pos: PM(8.0, APPROACH.alt + 6.0, -9.6), tgt: PM(14.6, APPROACH.alt + 2.6, -1.9), fov: 52 },
        { t: z + 0.2, pos: PM(8.9, APPROACH.alt + 5.7, -9.2), tgt: PM(14.2, APPROACH.alt + 2.8, -1.9), fov: 50, ease: lin },
      ]);
  }
  return () => ({ pos: PM(0, 1, 5), target: PM(0, 0, 0), fov: 40 } as Pose);
};

// ---------- shots ----------

const Scene: React.FC<{ b: B; poses: Record<Shot, (t: number) => Pose> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const render = (w: Shot) => {
    switch (w) {
      case "hook":
      case "payoff": {
        const heave = w === "hook" ? 0.6 + 0.4 * Math.abs(Math.sin(t * 5)) : 0.3;
        return (
          <SceneCanvas pose={poses[w]} env={0.06} near={0.002} far={4e5} logDepth>
            <CruiseWorld t={t} />
            <group scale={S}>
              <Airliner door={{ handle: heave * 0.05 }} t={t} />
              <Man t={t} heave={heave} />
            </group>
          </SceneCanvas>
        );
      }
      case "disaster": {
        const rip = sm(b.opened, b.opened + 0.6, t);
        const t0 = b.opened + 0.15;
        return (
          <div style={{ position: "absolute", inset: 0, filter: "saturate(0.7) contrast(1.18) brightness(0.86)" }}>
            <SceneCanvas pose={poses[w]} env={0.06} near={0.002} far={4e5} logDepth>
              <CruiseWorld t={t} />
              <group scale={S}>
                <Airliner door={{ rip, ripSpin: 2.2, handle: 1 }} t={t} />
                <Seated t={t} />
                <Debris t={t} t0={t0} />
                <Fog t={t} t0={t0 + 0.05} />
                <Masks t={t} t0={t0 + 0.3} />
                <Cart x={11.6} slide={sm(t0 + 0.3, t0 + 2.6, t)} />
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
            </group>
          </SceneCanvas>
        );
      }
      case "fix1": {
        // a section through the cabin at door height, seen from above: the door is wider than its doorway, its
        // edges sit inside the stops; the air pushes it out and it jams harder against them
        const push = 0.03 * sm(b.wider - 0.1, b.wider + 0.12, t);
        const hit = sm(b.wider, b.wider + 0.12, t) * (1 - 0.6 * sm(b.wider + 0.5, b.wider + 1.4, t));
        return (
          <SceneCanvas pose={poses[w]} env={0.12} near={0.004} far={4e5} logDepth>
            <SectionCut y={SECTION_Y} k={S} />
            <CruiseWorld t={t} noSky lights />
            <group scale={S}>
              <Airliner door={{ push, glow: hit, section: true }} t={t} />
              <DoorStops glow={hit} />
              <AirArrows t={t} y={SECTION_Y - 0.25} on={sm(b.fix1 + 0.2, b.fix1 + 0.7, t)} />
            </group>
          </SceneCanvas>
        );
      }
      case "problem1": {
        const open = sm(b.problem1 + 0.2, b.problem1 + 3.0, t);
        const h = handlePts(Math.min(1, open / 0.15));
        const hold = 1 - sm(0.3, 0.45, open);
        return (
          <SceneCanvas pose={poses[w]} env={0.3} near={0.002} far={4e5} logDepth>
            <AirportWorld lights={false} />
            <group scale={S}>
              <Airliner door={{ open, view: "ground" }} t={t} fan={false} />
              <ApronPaint />
              <Person
                who="louise"
                t={t}
                acts={[{ clip: "Idle", from: -3, loop: true }]}
                position={[13.3, CAB.floor, -1.08]}
                facing={Math.PI * 1.04}
                height={1.68}
                reach={{ right: h.grip.toArray() as [number, number, number], weight: hold, look: [13.8, 4.9, -1.7], lookWeight: 0.5 }}
              />
            </group>
          </SceneCanvas>
        );
      }
      case "fix2": {
        const heave = sm(b.fix2 + 0.2, b.fix2 + 0.8, t) * (0.85 + 0.15 * Math.sin(t * 6));
        const hd = HOIST.hands.clone().add(V(...HOIST_AT));
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.004} far={4e5} logDepth shadows>
            <AirportWorld />
            <group scale={S}>
              <group position={[-20, 0, 18]} rotation={[0, 0.5, 0]}>
                <Airliner door={{}} gear cabin={false} t={t} fan={false} />
              </group>
              <group position={HOIST_AT}>
                <Hoist heave={heave} Car={({ i }) => <LightCar paint={PAINTS[i]} />} />
              </group>
              <Person
                who="remy"
                t={t}
                acts={[{ clip: "Idle", from: -3, loop: true }]}
                position={[hd.x + 0.42, 0, hd.z]}
                facing={-Math.PI / 2}
                height={1.78}
                reach={{ right: [hd.x, hd.y + 0.25, hd.z], left: [hd.x - 0.02, hd.y + 0.55, hd.z], look: [hd.x - 1, 6, hd.z], lookWeight: 0.6 }}
              />
            </group>
          </SceneCanvas>
        );
      }
      case "problem2": {
        const open = 0.55 * sm(b.opened2 - 0.1, b.opened2 + 0.35, t);
        const fly = (t - b.problem2) * APPROACH.v;
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.004} far={4e5} logDepth>
            <group position={[-m2u(fly), 0, 0]}>
              <AirportWorld alt={0} runwayX={2600} ground="#6E7A55" />
              <group scale={S}>
                <ApproachLights x0={2600 - RUNWAY.len / 2} n={30} />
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
    { text: "about 700 ft", at: () => PM(16.2, APPROACH.alt + 0.6, -0.6), from: b.problem2 + 0.6, to: end("problem2") - 0.05, size: 56, accent: true, side: "left" },
    { text: "6 cars", at: () => PM(HOIST_AT[0] + 2.7, 6.0, HOIST_AT[2] + 1.2), from: b.six + 0.1, to: end("fix2") - 0.05, size: 60, accent: true, side: "right" },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["He's opening the door", "at [35,000] feet."]}
      question={["", ""]}
      labels={labels}
    />
  );
};
