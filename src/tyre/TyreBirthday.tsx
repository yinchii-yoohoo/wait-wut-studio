// "Your tyre has a birthday" (19 Dec 2026), the first clip in the event-chain structure (GUIDEBOOK section 23):
// hook (the tread peels off at highway speed) -> disaster (in a bend it would slide off the road) -> constraint (the
// tread looked perfect) -> problem1 (inside, the rubber dried out; a rubber band snaps) -> fix1 (the birthday on the
// sidewall) -> problem2 (four tiny numbers, easy to miss) -> fix2 (ten years and it comes off) -> problem3 (a "new"
// tyre can be years old already) -> payoff (calm version of frame 1, the line runs into line 1).
// Look: the glide v3.1 full-world style (section 21). Everything is built in metres inside a group scaled 1/U.
import React, { useMemo } from "react";
import * as THREE from "three";
import { Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { CutScene, K, Seg, lin, path } from "../common/cuts";
import { ATMO_DEFAULT, Atmo, Ground, PhotoSky, Terrain, U, hdriSunDir, m2u, useHdri } from "../common/world";
import { Person, walkSpeed } from "../common/people";
import { CODE_AT, DOT_AT, Tyre3D, dotOvalPoint } from "../common/tyre3d";
import { Car, CarPark, Chunks, DepthGauge, Dust, Road, Roadside, RubberBand, SEDAN, TyreRack, Verge, WHEELS, Workshop } from "./props";

const S = 1 / U;
const PM = (x: number, y: number, z: number) => V(x * S, y * S, z * S);
const FL = 0.006 * S;

type Shot = "hook" | "disaster" | "constraint" | "problem1" | "band" | "fix1" | "read" | "fix2" | "problem3" | "payoff";
const ORDER: Shot[] = ["hook", "disaster", "constraint", "problem1", "band", "fix1", "read", "fix2", "problem3", "payoff"];
const TR: Record<Shot, Seg<Shot>["tr"]> = {
  hook: "none", disaster: "whipR", constraint: "push", problem1: "push", band: "cut", fix1: "whipL", read: "push", fix2: "whipR", problem3: "whipL", payoff: "whipR",
};
type B = Record<Shot, number> & { end: number; yearAt: number };
const word = (tl: Timeline, id: string, w: string, fb: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const h = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return h ? h.start : fb;
};
const beats = (tl: Timeline): B => {
  const o = {} as Record<Shot, number>;
  for (const s of ORDER) if (s !== "band") o[s] = beatOf(tl, s);
  o.band = word(tl, "problem1", "like", o.problem1 + 2.0) - 0.15;
  const yearAt = word(tl, "read", "twenty", o.read + 2.2);
  return { ...o, yearAt, end: tl.seconds };
};
const segments = (b: B): Seg<Shot>[] => ORDER.map((w) => ({ w, a: w === "hook" ? -1 : b[w] - 0.1, tr: TR[w] }));

// ---------- the motorway (hook, payoff) and the bend (disaster) ----------
const V_ROAD = 27; // m/s, about 100 km/h
/** where the seated driver's feet origin goes so the hips land on the sedan's cushion (checked on a cut-away still) */
const DRIVER = { x: 0.24, y: 0.05 };
const BONNET_Y = SEDAN.bonnet.y;
const LOOSE = { x: 3.0, z: 2.4, yaw: 0.5 }; // the loose wheel on the workshop floor
const CARRY = { x0: 2.6, z: 1.5 }; // the fitter's path in fix2 (walking towards -x)
/** the tyre she pulls off the rack in problem3: slot, then where she holds it (sidewall towards her and the camera) */
const HOLD = { x: 0.49, y: 1.04, z: -0.1 };
const BUYER = { x: 0.49, z: 0.18 }; // she stands in the aisle facing the rack (-z)
/** turn that brings the middle of the code to 12 o'clock, so it reads level, left to right */
const CODE_SPIN = Math.PI / 2 - (DOT_AT.a0 + DOT_AT.a1) / 2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
/** a point on the code of a tyre turned by CODE_SPIN, in the tyre's own frame (metres, before the wheel's size scale) */
const codePoint = (f: number) => dotOvalPoint(f).applyAxisAngle(Z_AXIS, CODE_SPIN);
/** a point on the rear-right tyre's DOT code (canvas fraction f along the code), in car space */
const codeOnCar = (f: number) => {
  const o = codePoint(f).multiplyScalar(WHEELS.k);
  return new THREE.Vector3(WHEELS.rear + o.x, WHEELS.R + o.y, WHEELS.halfTrack + o.z);
}; // top of the bonnet near the windscreen (metres), checked on stills
const STRAIGHT = new THREE.LineCurve3(new THREE.Vector3(-400, 0, 0), new THREE.Vector3(2400, 0, 0));
const BEND = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-300, 0, 0),
  new THREE.Vector3(-100, 0, 0),
  new THREE.Vector3(0, 0, -6),
  new THREE.Vector3(80, 0, -26),
  new THREE.Vector3(160, 0, -58),
  new THREE.Vector3(240, 0, -100),
]);
const BEND_LEN = BEND.getLength();
const SLIDE_AT = 320 / BEND_LEN; // about x = 20 m, where the bend tightens
/** car on the bend: drives the curve, then the rear steps out and it slides off the outside of the bend */
const bendCar = (t: number, t0: number) => {
  const s0 = SLIDE_AT; // where the slide starts (fraction along the curve)
  const tSlide = t0 + 0.7;
  const drive = (tt: number) => Math.min(0.98, s0 + ((tt - t0) * 25) / BEND_LEN - 0.7 * 25 / BEND_LEN);
  if (t < tSlide) {
    const s = drive(t);
    const p = BEND.getPointAt(s), tg = BEND.getTangentAt(s);
    return { p, yaw: Math.atan2(-tg.z, tg.x), slip: 0, dist: s * BEND_LEN };
  }
  const p0 = BEND.getPointAt(s0), tg = BEND.getTangentAt(s0);
  const dt = t - tSlide;
  // keeps going straight (the outside of the bend) and slows on the grass
  const d = 25 * dt - 4 * dt * dt;
  const p = p0.clone().addScaledVector(tg, Math.max(0, d)).add(new THREE.Vector3(0, 0, Math.min(1, dt) * 2));
  const yaw = Math.atan2(-tg.z, tg.x) + Math.min(0.9, dt * 0.7);
  return { p, yaw, slip: Math.min(1, dt), dist: s0 * BEND_LEN + d };
};

/** a directional sun that keeps its shadow box around `at` (metres, inside the S group) */
const Sun: React.FC<{ dir: THREE.Vector3; at: THREE.Vector3; size?: number; intensity?: number; color?: string }> = ({ dir, at, size = 8, intensity = 2.6, color = "#FFF2DE" }) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.copy(at);
  const p = at.clone().addScaledVector(dir.clone().normalize(), 40);
  return (
    <>
      <primitive object={target} />
      <directionalLight
        position={p.toArray()}
        target={target}
        intensity={intensity}
        color={color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0003}
      />
    </>
  );
};

const outdoorAtmo = (sun: THREE.Vector3): Atmo => ({ ...ATMO_DEFAULT, seaY: -m2u(50), sun, horizon: "#DCE8F2", haze: "#C9D9E6", rho: 3.2e-4, scaleH: m2u(1200) });

/** the driver: seated clip placed so the hips sit on the cushion, both hands IK'd onto the rim at ten to two.
 *  `grip` pulls the hands in a little and the head forward when the tyre lets go. */
export const DRIVER_AT: [number, number, number] = [DRIVER.x, DRIVER.y, SEDAN.seat.z];
export const Driver: React.FC<{ t: number; grip?: number }> = ({ t, grip = 0 }) => {
  const w = SEDAN.wheel;
  const tilt = 0.42; // the rim leans back towards the driver
  // a point on the rim at a clock angle (0 = top, + towards the car's right), wrist a few cm behind the rim
  const rim = (deg: number): [number, number, number] => {
    const a = (deg * Math.PI) / 180, r = 0.165;
    return [w.x - Math.cos(a) * r * Math.sin(tilt) - 0.045 - grip * 0.01, w.y + Math.cos(a) * r * Math.cos(tilt), w.z + Math.sin(a) * r];
  };
  return (
    <Person
      who="kate"
      t={t}
      acts={[{ clip: "Driving", from: -2, loop: true }]}
      position={DRIVER_AT}
      facing={Math.PI / 2}
      height={1.7}
      reach={{ left: rim(-62), right: rim(62), look: [w.x + 30, 1.15, w.z], lookWeight: 0.4 + grip * 0.3 }}
    />
  );
};

const Motorway: React.FC<{ t: number; w: Shot; b: B }> = ({ t, w, b }) => {
  const info = useHdri("cumulus");
  const yaw = 0.9 - (info.sunU - 0.5) * Math.PI * 2;
  const sunDir = hdriSunDir(info, yaw);
  const atmo = outdoorAtmo(sunDir);
  const calm = w === "payoff";
  const tt = calm ? t - b.payoff + 0.6 : t;
  const x = V_ROAD * tt;
  const peel = calm ? 0 : prog(t, 0.25, 1.9, Easing.out(Easing.cubic));
  const sag = calm ? 0 : prog(t, 0.8, 2.2) * 0.03;
  const carAt = new THREE.Vector3(x, 0, -1.9); // left lane (driving on the left, like Thailand and the UK)
  return (
    <>
      <PhotoSky atmo={atmo} name="cumulus" yaw={yaw} env={0.9} exposure={0.95} />
      <Ground atmo={atmo} height={49.5} color="#5C7A3A" />
      <group position={[0, atmo.seaY, 0]}>
        <Terrain atmo={atmo} spec={{ kind: "hills", size: [16000, 16000], res: [300, 300], seed: 3 }} position={[0, 0, 0]} />
      </group>
      <hemisphereLight args={["#CFE2F5", "#5A6B48", 0.5]} />
      <group scale={S}>
        <Sun dir={sunDir} at={carAt} size={7} />
        <Verge size={1600} position={[600, -0.02, 0]} />
        <Road curve={STRAIGHT} length={2800} streak={1} />
        <Roadside x0={-150} x1={400} n={40} />
        <group position={carAt.toArray()}>
          <Car distance={x} rr={{ peel, t }} sag={sag} shake={calm ? 0.15 : 0.3 + peel * 0.7} t={t} blur={1} />
          <Driver t={t} grip={calm ? 0 : prog(t, 0.6, 1.2)} />
        </group>
        {!calm && <Chunks t={t} t0={0.5} from={new THREE.Vector3(carAt.x + WHEELS.rear - 0.3, 0, carAt.z + WHEELS.halfTrack)} v={V_ROAD} />}
        {!calm && (
          // grey rubber smoke where the loose band slaps the road, left behind as the car drives on
          <Dust t={t} t0={0.4} amount={0.55} rgb="150,150,152" size={0.5} at={(s) => new THREE.Vector3(V_ROAD * (0.4 + s) + WHEELS.rear - 0.7, 0, carAt.z + WHEELS.halfTrack)} />
        )}
      </group>
    </>
  );
};

const Bend: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const info = useHdri("cumulus");
  const yaw = 0.9 - (info.sunU - 0.5) * Math.PI * 2;
  const sunDir = hdriSunDir(info, yaw);
  const atmo = outdoorAtmo(sunDir);
  const c = bendCar(t, b.disaster);
  return (
    <>
      <PhotoSky atmo={atmo} name="cumulus" yaw={yaw} env={0.9} exposure={0.95} />
      <Ground atmo={atmo} height={49.5} color="#5C7A3A" />
      <group position={[0, atmo.seaY, 0]}>
        <Terrain atmo={atmo} spec={{ kind: "hills", size: [16000, 16000], res: [300, 300], seed: 3 }} position={[0, 0, m2u(-45)]} />
      </group>
      <hemisphereLight args={["#CFE2F5", "#5A6B48", 0.5]} />
      <group scale={S}>
        <Sun dir={sunDir} at={c.p} size={9} />
        <Verge size={1600} position={[0, -0.02, 0]} />
        <Road curve={BEND} length={BEND_LEN} barrier={false} />
        <Roadside x0={-120} x1={260} n={34} off={30} />
        <group position={c.p.toArray()} rotation={[0, c.yaw, c.slip * 0.03]}>
          <Car distance={c.dist} rr={{ peel: 1, t }} sag={0.03} shake={0.6} t={t} blur={0.8} />
          <Driver t={t} />
        </group>
        <Dust t={t} t0={b.disaster + 0.8} amount={1} at={(s) => {
          const q = bendCar(b.disaster + 0.8 + s, b.disaster);
          return q.p.clone().add(new THREE.Vector3(-1.2, 0, 0));
        }} />
      </group>
    </>
  );
};

// ---------- the workshop (constraint, problem1, fix2) ----------
const ShopLight: React.FC = () => (
  <>
    <ambientLight intensity={0.18} color="#FFF4E6" />
    <directionalLight position={[3, 6, 4]} intensity={1.2} color="#FFF4E6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
  </>
);
const Garage: React.FC<{ t: number; w: Shot; b: B }> = ({ t, w, b }) => {
  const xray = w === "problem1" ? prog(t, b.problem1 + 0.1, b.problem1 + 0.7) : 0;
  const cracks = w === "problem1" ? prog(t, b.problem1 + 0.5, b.band - 0.05) : 0;
  const probe = w === "constraint" ? prog(t, b.constraint + 0.5, b.constraint + 1.3, Easing.out(Easing.cubic)) : 0;
  // fix2: the fitter carries the old tyre past us, at the walk clip's own speed so his feet don't slide
  const v = walkSpeed(1.75);
  const px = CARRY.x0 - v * Math.max(0, t - (b.fix2 - 0.3));
  return (
    <>
      <ShopLight />
      <group scale={S}>
        <Workshop />
        {w !== "fix2" && <Car distance={0} />}
        {w !== "fix2" && (
          // the wheel off the car, standing on the floor: the tread check and the look inside happen on it
          <group position={[LOOSE.x, WHEELS.R, LOOSE.z]} rotation={[0, LOOSE.yaw, 0]} scale={WHEELS.k}>
            <Tyre3D xray={xray} cracks={cracks} />
          </group>
        )}
        {w === "constraint" && (
          // the gauge comes in level with the axle, probe into the front of the tread (+x side of the rear-right tyre)
          <group position={[LOOSE.x, 2 * WHEELS.R + 0.004 + (1 - prog(t, b.constraint, b.constraint + 0.5, Easing.out(Easing.cubic))) * 0.14, LOOSE.z + 0.018]}>
            <DepthGauge probe={probe} />
          </group>
        )}
        {w === "fix2" && (
          <>
            {/* he carries it at his side with one hand hooked over the bead, the way fitters carry a loose tyre;
                it swings a little with his steps */}
            {(() => {
              const sway = 0.06 * Math.sin(((t - b.fix2) / 1.067) * Math.PI * 2);
              const grip: [number, number, number] = [px - 0.02, 0.74, CARRY.z + 0.3];
              return (
                <>
                  <group position={grip} rotation={[0, 0, sway]}>
                    <group position={[0, -0.215, 0.03]} scale={WHEELS.k}>
                      <Tyre3D noRim code="4820" dust={0.4} />
                    </group>
                  </group>
                  <Person
                    who="remy"
                    t={t}
                    acts={[{ clip: "Walking", from: b.fix2 - 0.8, loop: true }]}
                    position={[px, 0, CARRY.z]}
                    facing={-Math.PI / 2}
                    reach={{ left: grip, look: [px - 2.5, 0.9, CARRY.z], lookWeight: 0.25 }}
                  />
                </>
              );
            })()}
            {/* the scrap pile he is heading for */}
            <group position={[-5.2, 0, 1.6]}>
              {new Array(7).fill(0).map((_, i) => (
                <group key={i} position={[(i % 3) * 0.25 - 0.25, 0.12 + Math.floor(i / 3) * 0.2, (i % 2) * 0.3]} rotation={[Math.PI / 2 + (i % 3) * 0.3, 0, i]}>
                  <Tyre3D simple noRim dust={0.8} />
                </group>
              ))}
            </group>
          </>
        )}
      </group>
    </>
  );
};

// ---------- the car park (band cutaway, fix1, problem2) ----------
const Park: React.FC<{ t: number; w: Shot; b: B }> = ({ t, w, b }) => {
  const info = useHdri("clear");
  const yaw = 2.4 - (info.sunU - 0.5) * Math.PI * 2;
  const sunDir = hdriSunDir(info, yaw);
  const atmo = outdoorAtmo(sunDir);
  // fix1: DOT lights up; read: the week, then the year
  const readYear = b.read + (b.yearAt - b.read);
  const glowPart = w === "fix1" ? "dot" : w === "read" ? (t < readYear - 0.1 ? "week" : "year") : "all";
  const glow = w === "fix1" ? prog(t, b.fix1 + 1.4, b.fix1 + 2.0) : w === "read" ? Math.min(prog(t, b.read + 0.3, b.read + 0.7), 1) : 0;
  const stretch = w === "band" ? prog(t, b.band, b.band + 0.7) : 0;
  const snap = w === "band" ? prog(t, b.band + 0.75, b.band + 0.95) : 0;
  return (
    <>
      <PhotoSky atmo={atmo} name="clear" yaw={yaw} env={0.9} exposure={1.0} />
      <Ground atmo={atmo} height={49.5} color="#6A7A55" />
      <group position={[0, atmo.seaY, 0]}>
        <Terrain atmo={atmo} spec={{ kind: "hills", size: [16000, 16000], res: [260, 260], seed: 8 }} position={[0, 0, 0]} />
      </group>
      <hemisphereLight args={["#CFE2F5", "#7A786E", 0.55]} />
      <group scale={S}>
        <Sun dir={sunDir} at={new THREE.Vector3(0, 0, 0)} size={9} intensity={2.8} />
        <CarPark />
        <Roadside x0={-60} x1={60} n={14} off={34} />
        <Car distance={0} rr={{ dateGlow: glow, glowPart }} heroSpin={CODE_SPIN} />
        {/* neighbours in the next bays */}
        <group position={[0.2, 0, -2.6]}>
          <Car distance={0} paint="#D9D6CF" />
        </group>
        <group position={[-0.3, 0, 6.4]} rotation={[0, Math.PI, 0]}>
          <Car distance={0} paint="#7A1E22" />
        </group>
        {w === "band" && (
          // on the sunny bonnet, near the windscreen
          <group position={[SEDAN.bonnet.x, BONNET_Y + 0.002, 0.1]}>
            <RubberBand stretch={stretch} snap={snap} />
          </group>
        )}
      </group>
    </>
  );
};

// ---------- the tyre shop (problem3) ----------
const Shop: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const pull = prog(t, b.problem3 - 0.2, b.problem3 + 1.0, Easing.inOut(Easing.cubic));
  const look = prog(t, b.problem3 + 1.5, b.problem3 + 2.2);
  return (
    <>
      <ambientLight intensity={0.4} color="#FFF6EA" />
      <directionalLight position={[2, 6, 5]} intensity={1.4} color="#FFF6EA" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <pointLight position={[0, 3.5, 2]} intensity={10} distance={10} decay={2} color="#FFF1DA" />
      <group scale={S}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[30, 30]} />
          <meshStandardMaterial color="#B9B6AE" roughness={0.6} />
        </mesh>
        <mesh position={[0, 2.5, -1.2]} receiveShadow>
          <boxGeometry args={[30, 5, 0.2]} />
          <meshStandardMaterial color="#E9E5DC" roughness={0.9} />
        </mesh>
        {[-3.9, -1.9, 0.1, 2.1].map((x, i) => (
          <group key={x} position={[x, 0, -0.6]}>
            <TyreRack dust={0.15 + i * 0.1} />
          </group>
        ))}
        {(() => {
          // she has just taken it off the rack: it comes up from waist height to where she can read it
          const pos = new THREE.Vector3(HOLD.x, HOLD.y - 0.06 * (1 - pull), HOLD.z);
          // tipped back a little as she reads it
          const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.18 * pull);
          // wrists just outside the tread at 3 and 9 o'clock, a little behind its centre line (fingers round the tread)
          const hand = (side: 1 | -1) => new THREE.Vector3(0.395 * side, -0.02, 0.05).applyQuaternion(q).add(pos).toArray() as [number, number, number];
          const lookAt = codePoint(0.5).applyQuaternion(q).add(pos).toArray() as [number, number, number];
          return (
            <>
              <group position={pos.toArray()} quaternion={q}>
                <Tyre3D noRim dust={0.45} code="2121" spin={CODE_SPIN} dateGlow={prog(t, b.problem3 + 1.6, b.problem3 + 2.1)} />
              </group>
              <Person
                who="megan"
                t={t}
                acts={[{ clip: "Idle", from: b.problem3 - 2, loop: true }]}
                position={[BUYER.x, 0, BUYER.z]}
                facing={Math.PI}
                height={1.68}
                reach={{ left: hand(-1), right: hand(1), look: lookAt, lookWeight: 0.35 + look * 0.5, poleBack: 0.5 }}
              />
            </>
          );
        })()}
      </group>
    </>
  );
};

// ---------- cameras ----------
const poseFor = (w: Shot, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  const E = Easing.inOut(Easing.cubic);
  const kp = (ks: K[], fl = FL) => path(ks, fl);
  // follow-cams: offsets from the moving car
  const follow = (tt0: number, carT: (t: number) => number, from: [number, number, number], to: [number, number, number], tgt: [number, number, number], fov: number, t0: number, t1: number) => (t: number) => {
    const k = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, (t - t0) / (t1 - t0))));
    const x = V_ROAD * carT(t);
    const o = from.map((f, j) => f + (to[j] - f) * k);
    const shake = Math.sin(t * 31) * 0.004 + Math.sin(t * 17) * 0.003;
    return {
      pos: PM(x + o[0], o[1] + shake, -1.9 + o[2]),
      target: PM(x + tgt[0], tgt[1], -1.9 + tgt[2]),
      fov,
    } as Pose;
  };
  const rearRight: [number, number, number] = [WHEELS.rear, 0.3, WHEELS.halfTrack];
  switch (w) {
    case "hook":
      // low behind the rear-right tyre, pushing in as the tread tears
      // low and close beside the wheel so the torn band fills the lower half of frame 1
      return follow(0, (t) => t, [-3.2, 0.3, 1.75], [-2.6, 0.25, 1.5], [rearRight[0] - 0.35, 0.22, rearRight[2]], 44, 0, z);
    case "payoff":
      return follow(0, (t) => t - b.payoff + 0.6, [-3.2, 0.3, 1.75], [-2.6, 0.25, 1.5], [rearRight[0] - 0.35, 0.22, rearRight[2]], 44, a, z + 0.6);
    case "disaster": {
      // high on the outside of the bend, the car sliding towards us
      // off the outside of the bend, low and wide: the car comes round, steps out and slides at us onto the grass
      const p0 = BEND.getPointAt(SLIDE_AT), tg = BEND.getTangentAt(SLIDE_AT);
      const out = new THREE.Vector3(-tg.z, 0, tg.x); // right of travel = outside of a left bend
      // the car slides on along the tangent and stops about 39 m on: the camera waits 75 m down that line, off to the side
      // closer and nearer eye level (owner 20 Dec: car too small, half the frame was grass)
      // beyond where it stops (39 m on) and off its line, so it slides towards us and never through us
      const cam = p0.clone().addScaledVector(tg, 47).addScaledVector(out, 8).setY(1.6);
      const look0 = p0.clone().addScaledVector(tg, -4).setY(0.9), look1 = p0.clone().addScaledVector(tg, 37).setY(0.7);
      return kp([
        { t: a, pos: PM(cam.x, cam.y, cam.z), tgt: PM(look0.x, look0.y, look0.z), fov: 28 },
        { t: z + 0.2, pos: PM(cam.x - tg.x * 2, cam.y - 0.3, cam.z - tg.z * 2), tgt: PM(look1.x, look1.y, look1.z), fov: 34, ease: E },
      ], 0.03 * S);
    }
    case "constraint": {
      // above the loose wheel's tread: the gauge drops into a deep groove
      return kp([
        { t: a - 0.2, pos: PM(LOOSE.x + 0.55, 1.05, LOOSE.z + 0.5), tgt: PM(LOOSE.x, 0.62, LOOSE.z), fov: 36 },
        { t: z + 0.2, pos: PM(LOOSE.x + 0.36, 0.92, LOOSE.z + 0.34), tgt: PM(LOOSE.x, 0.64, LOOSE.z), fov: 36, ease: lin },
      ]);
    }
    case "problem1": {
      // round to the wheel's face as the rubber goes see-through
      const f = new THREE.Vector3(Math.sin(LOOSE.yaw), 0, Math.cos(LOOSE.yaw)); // the outer sidewall's facing
      return kp([
        { t: a - 0.2, pos: PM(LOOSE.x + f.x * 0.9 + 0.5, 0.75, LOOSE.z + f.z * 0.9), tgt: PM(LOOSE.x, 0.36, LOOSE.z), fov: 40 },
        { t: z + 0.2, pos: PM(LOOSE.x + f.x * 0.75 + 0.15, 0.62, LOOSE.z + f.z * 0.75), tgt: PM(LOOSE.x, 0.38, LOOSE.z), fov: 40, ease: lin },
      ]);
    }
    case "band":
      // low across the hot bonnet, the windscreen behind
      return kp([
        // above the front of the bonnet looking down at the band, windscreen in the top of frame
        { t: a - 0.1, pos: PM(SEDAN.bonnet.x + 0.62, BONNET_Y + 0.34, 0.5), tgt: PM(SEDAN.bonnet.x, BONNET_Y, 0.1), fov: 34 },
        { t: z + 0.1, pos: PM(SEDAN.bonnet.x + 0.5, BONNET_Y + 0.28, 0.42), tgt: PM(SEDAN.bonnet.x, BONNET_Y, 0.1), fov: 32, ease: lin },
      ], 0.002 * S);
    case "fix1": {
      // low swoop along the sidewall, settling square-on to the start of the code ("DOT")
      const at = codeOnCar(CODE_AT.dot), mid = codeOnCar(CODE_AT.all);
      return kp([
        { t: a - 0.2, pos: PM(mid.x + 1.5, 0.35, mid.z + 1.4), tgt: PM(mid.x - 0.2, 0.33, mid.z), fov: 44 },
        { t: a + 1.3, pos: PM(at.x + 0.05, at.y + 0.03, at.z + 0.36), tgt: PM(at.x + 0.02, at.y, at.z), fov: 34, ease: E },
        { t: z + 0.2, pos: PM(at.x + 0.04, at.y + 0.025, at.z + 0.3), tgt: PM(at.x + 0.02, at.y, at.z), fov: 34, ease: lin },
      ], 0.002 * S);
    }
    case "read": {
      // slide along the code: the week digits, then the year digits
      const wk = codeOnCar(CODE_AT.week), yr = codeOnCar(CODE_AT.year);
      const ty = b.yearAt;
      return kp([
        { t: a - 0.1, pos: PM(wk.x + 0.02, wk.y + 0.02, wk.z + 0.24), tgt: PM(wk.x, wk.y, wk.z), fov: 32 },
        { t: ty - 0.35, pos: PM(wk.x + 0.015, wk.y + 0.018, wk.z + 0.22), tgt: PM(wk.x, wk.y, wk.z), fov: 32, ease: lin },
        { t: ty + 0.15, pos: PM(yr.x + 0.015, yr.y + 0.018, yr.z + 0.22), tgt: PM(yr.x, yr.y, yr.z), fov: 32, ease: E },
        { t: z + 0.2, pos: PM(yr.x + 0.01, yr.y + 0.016, yr.z + 0.2), tgt: PM(yr.x, yr.y, yr.z), fov: 32, ease: lin },
      ], 0.002 * S);
    }
    case "fix2": {
      // tracking beside him as he carries it to the scrap pile
      const v = walkSpeed(1.75);
      const px = (t: number) => CARRY.x0 - v * Math.max(0, t - (b.fix2 - 0.3));
      return (t: number) => {
        const x = px(t);
        const k = Math.max(0, Math.min(1, (t - a) / (z - a)));
        return { pos: PM(x - 0.5 - k * 0.3, 1.3, CARRY.z + 2.7), target: PM(x - 0.35, 0.95, CARRY.z), fov: 44 } as Pose;
      };
    }
    case "problem3": {
      // over her right shoulder: the rack, then the code on the tyre in her hands
      const o = codePoint(CODE_AT.all).add(new THREE.Vector3(HOLD.x, HOLD.y, HOLD.z));
      return kp([
        { t: a - 0.2, pos: PM(BUYER.x + 1.3, 1.45, BUYER.z + 1.9), tgt: PM(BUYER.x - 0.1, 1.1, BUYER.z - 0.3), fov: 42 },
        { t: a + 1.6, pos: PM(BUYER.x + 0.66, 1.72, BUYER.z + 0.3), tgt: PM(o.x, o.y, o.z), fov: 27, ease: E },
        { t: z + 0.2, pos: PM(BUYER.x + 0.62, 1.7, BUYER.z + 0.25), tgt: PM(o.x, o.y, o.z), fov: 25, ease: lin },
      ]);
    }
  }
  return () => ({ pos: PM(0, 1, 5), target: PM(0, 0, 0), fov: 40 } as Pose);
};

const Scene: React.FC<{ b: B; poses: Record<Shot, (t: number) => Pose> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const render = (w: Shot) => {
    switch (w) {
      case "hook":
      case "payoff":
        return (
          <SceneCanvas pose={poses[w]} env={0.3} near={0.002} far={4e5} logDepth shadows>
            <Motorway t={t} w={w} b={b} />
          </SceneCanvas>
        );
      case "disaster":
        return (
          <SceneCanvas pose={poses[w]} env={0.3} near={0.01} far={4e5} logDepth shadows>
            <Bend t={t} b={b} />
          </SceneCanvas>
        );
      case "constraint":
      case "problem1":
      case "fix2":
        return (
          <SceneCanvas pose={poses[w]} env={0.35} near={0.002} far={200} logDepth shadows>
            <Garage t={t} w={w} b={b} />
          </SceneCanvas>
        );
      case "band":
      case "fix1":
      case "read":
        return (
          <SceneCanvas pose={poses[w]} env={0.3} near={0.0008} far={4e5} logDepth shadows>
            <Park t={t} w={w} b={b} />
          </SceneCanvas>
        );
      case "problem3":
        return (
          <SceneCanvas pose={poses[w]} env={0.6} near={0.002} far={200} logDepth shadows>
            <Shop t={t} b={b} />
          </SceneCanvas>
        );
    }
  };
  return <CutScene t={t} segs={segs} render={render} />;
};

export const TyreBirthday: React.FC<ExplainerProps> = (props) => {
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
  const P3 = (v: THREE.Vector3) => PM(v.x, v.y, v.z);
  const shopOval = P3(codePoint(CODE_AT.all).add(new THREE.Vector3(HOLD.x, HOLD.y, HOLD.z)));
  const labels: PinnedLabel[] = [
    { text: "DOT", at: () => P3(codeOnCar(CODE_AT.dot)), from: b.fix1 + 1.6, to: end("fix1") - 0.05, size: 60, accent: true, side: "left" },
    { text: "week 48", at: () => P3(codeOnCar(CODE_AT.week)), from: b.read + 0.3, to: end("read") - 0.05, size: 60, accent: true, side: "left" },
    { text: "year 2020", at: () => P3(codeOnCar(CODE_AT.year)), from: b.read + 1.0, to: end("read") - 0.05, size: 60, accent: true, side: "right" },
    { text: "made 2021", at: () => shopOval, from: b.problem3 + 1.7, to: end("problem3") - 0.05, size: 56, accent: true, side: "left" },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["This tyre just", "[peeled] apart."]}
      question={["", ""]}
      labels={labels}
    />
  );
};
