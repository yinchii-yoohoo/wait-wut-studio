// Plane window v2: told to a friend who knows nothing.
// Plane flying -> into the cabin window -> breaks apart into hologram ->
// explain the 3 panes -> rebuilds -> back outside, plane flies away.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { Clouds, DaySky, HOLO, HoloEnv, HoloShape } from "../common/env";
import { BLENDER_AIRLINER, BlenderAirliner, BlenderCabinWindow } from "../common/models";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Move, Pose, SceneCanvas, V, chainCamera, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, endOf, prog } from "../common/timeline";
import { Arrows, Beats as OldBeats, Fog, HoleFlow, Scratches, paneLayout } from "../plane/scene";
import { H, HOLE_Y, R, W, roundedRect } from "../test/WindowScene";

type B = Record<"hook" | "look" | "lookEnd" | "notMistake" | "sting" | "three" | "scratch" | "outer" | "hole" | "moisture" | "acrylic" | "outro" | "end" | "cutIn" | "cutOut", number>;
const beats = (tl: Timeline): B => {
  const look = beatOf(tl, "look");
  const outro = beatOf(tl, "outro");
  return {
    hook: beatOf(tl, "hook"),
    look,
    lookEnd: endOf(tl, "look"),
    notMistake: beatOf(tl, "notMistake"),
    sting: beatOf(tl, "sting"),
    three: beatOf(tl, "three"),
    scratch: beatOf(tl, "scratch"),
    outer: beatOf(tl, "outer"),
    hole: beatOf(tl, "hole"),
    moisture: beatOf(tl, "moisture"),
    acrylic: beatOf(tl, "acrylic"),
    outro,
    end: tl.seconds,
    cutIn: look + 2.4, // fly into the window
    cutOut: outro + 0.5, // back outside
  };
};
// the old helpers expect these names
const asOld = (b: B): OldBeats => ({ ...b, notOne: b.look });

// Blender cabin window: metres -> scene units, so its breather hole lands at HOLE_Y
const CABIN_SCALE = -HOLE_Y / 0.13;
const HOLE_Z = -0.05 * CABIN_SCALE; // middle pane depth (cabin side is +z)
const PLANE_ROT: [number, number, number] = [0.06, -0.55, 0.04];

// how "hologram" the scene is (0 = real daylight, 1 = explain mode)
const holoAt = (t: number, b: B) => prog(t, b.sting + 0.15, b.sting + 0.6) * (1 - prog(t, b.acrylic + 0.2, b.acrylic + 1.1));
// panes apart: snaps open on the sting, closes on "acrylic"
const explodeAt = (t: number, b: B) =>
  prog(t, b.sting + 0.05, b.sting + 0.9, Easing.bezier(0.2, 1.4, 0.4, 1)) * (1 - prog(t, b.acrylic + 0.1, b.acrylic + 1.3));

const planeWorld = (local: THREE.Vector3) => local.clone().applyEuler(new THREE.Euler(...PLANE_ROT));

// ---------------- cameras ----------------
const extPose = (b: B) => (t: number): Pose => {
  // the Blender airliner's hero window (right side, faces the camera)
  const win = planeWorld(V(BLENDER_AIRLINER.heroX, BLENDER_AIRLINER.windowY, BLENDER_AIRLINER.radius));
  const winOut = planeWorld(V(BLENDER_AIRLINER.heroX, BLENDER_AIRLINER.windowY, BLENDER_AIRLINER.radius + 0.45));
  if (t < b.cutOut) {
    const moves: Move[] = [
      { from: 0, to: 1.0, pos: V(8.4, 3.7, 29), target: V(0.5, -0.4, 0), ease: Easing.bezier(0.22, 1, 0.36, 1) },
      { from: 1.0, to: b.look, pos: V(7.0, 2.8, 23), target: V(0.5, -0.3, 0) },
      { from: b.look + 0.2, to: b.cutIn, pos: winOut, target: win, ease: Easing.in(Easing.cubic) },
    ];
    return chainCamera(t, { pos: V(9, 4.5, 32), target: V(0, 0, 0), fov: 40 }, moves);
  }
  // outro: pull back out of the window, plane flies off
  const moves: Move[] = [{ from: b.cutOut, to: b.cutOut + 2.2, pos: V(-6, 2.5, 16), target: V(2, 0, 0), ease: Easing.out(Easing.cubic) }];
  return chainCamera(t, { pos: winOut, target: win, fov: 40 }, moves);
};

const intPose = (b: B) => (t: number): Pose => {
  const moves: Move[] = [
    { from: b.cutIn + 0.8, to: b.notMistake + 1.8, pos: V(0.2, -0.45, 2.6), target: V(0, -0.62, 0) },
    { from: b.sting - 0.05, to: b.sting + 0.45, pos: V(0.4, 0.1, 6.5), target: V(0, 0, 0.8), ease: Easing.out(Easing.cubic) },
    { from: b.sting + 0.7, to: b.three + 0.7, pos: V(4.0, 1.1, 8.6), target: V(0.45, -0.15, 1.2) },
    { from: b.scratch - 0.1, to: b.scratch + 0.9, pos: V(1.7, 0.45, 6.3), target: V(-0.25, -0.2, 2.3) },
    { from: b.outer - 0.1, to: b.outer + 0.9, pos: V(3.8, 1.6, 7.0), target: V(-0.3, 0.2, 0.6) },
    { from: b.hole - 0.1, to: b.hole + 1.0, pos: V(1.05, -0.3, 3.9), target: V(-0.31, -0.62, 1.1) },
    { from: b.moisture - 0.1, to: b.moisture + 0.9, pos: V(1.7, 0.15, 4.9), target: V(-0.31, -0.35, 1.0) },
    { from: b.acrylic, to: b.acrylic + 1.3, pos: V(0, -0.15, 5.2), target: V(0, -0.1, 0) },
  ];
  return chainCamera(t, { pos: V(1.4, 0.1, 5.6), target: V(-0.3, -0.25, 0), fov: 40 }, moves, b.sting);
};

const posePlane = (b: B) => {
  const e = extPose(b);
  const i = intPose(b);
  return (t: number) => (t >= b.cutIn && t < b.cutOut ? i(t) : e(t));
};

// ---------------- exterior ----------------
const Exterior: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const away = t >= b.cutOut ? prog(t, b.cutOut, b.end, Easing.in(Easing.quad)) : 0;
  const glow = prog(t, b.look + 0.4, b.look + 1.0) * (0.6 + 0.4 * Math.sin(t * 8));
  return (
    <>
      <DaySky />
      <Clouds center={V(0, -6, -12)} area={[90, 8, 40]} speed={-0.25} scale={1.4} />
      <Clouds center={V(0, -12, 4)} area={[90, 4, 30]} speed={-0.35} scale={2.2} seed={40} count={10} />
      <group position={[away * 30, Math.sin(t * 0.8) * 0.08 + away * 4, -away * 12]} rotation={PLANE_ROT}>
        <BlenderAirliner glow={t < b.cutOut ? glow : 0} />
      </group>
    </>
  );
};

// ---------------- interior / hologram ----------------
const Seat: React.FC = () => {
  const back = useMemo(() => roundedBoxGeometry(1.5, 2.6, 0.5, 0.2), []);
  const head = useMemo(() => roundedBoxGeometry(1.1, 0.5, 0.1, 0.05), []);
  return (
    <group position={[-1.5, -1.9, 1.4]} rotation={[0, 0.5, 0]}>
      <mesh geometry={back}>
        <meshStandardMaterial color="#2C4A8C" roughness={0.8} />
      </mesh>
      <mesh geometry={head} position={[0, 0.95, 0.28]}>
        <meshStandardMaterial color="#F4F1EC" roughness={0.9} />
      </mesh>
    </group>
  );
};

// pieces that fly off when the window breaks apart (ref 01)
const Debris: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const local = t - b.sting;
  const bits = useMemo(
    () =>
      new Array(46).fill(0).map((_, i) => {
        const a = (i / 46) * Math.PI * 2 + Math.sin(i * 7.3) * 0.4;
        const sp = 1.6 + ((i * 37) % 10) / 4;
        return { dir: V(Math.cos(a), Math.sin(a) * 1.3, 0.4 + ((i * 13) % 10) / 8), sp, s: 0.03 + ((i * 17) % 10) / 160, spin: i % 3, col: i % 5 === 0 ? C.orange : i % 2 ? HOLO.line : "#F4F1EC" };
      }),
    [],
  );
  if (local < 0 || local > 1.4) return null;
  const k = Easing.out(Easing.cubic)(Math.min(1, local / 1.2));
  const fade = 1 - prog(local, 0.8, 1.4);
  return (
    <group>
      {bits.map((d, i) => (
        <mesh key={i} position={d.dir.clone().multiplyScalar(d.sp * k)} rotation={[local * 6 * d.spin, local * 5, local * 4]}>
          <boxGeometry args={[d.s * 2.4, d.s, d.s * 0.4]} />
          <meshBasicMaterial color={d.col} transparent opacity={fade} />
        </mesh>
      ))}
      {/* speed streaks */}
      {new Array(18).fill(0).map((_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const len = 1.2 * k + 0.2;
        return (
          <mesh key={`s${i}`} position={[Math.cos(a) * (0.9 + 2 * k), Math.sin(a) * (1.1 + 2 * k), 0.6]} rotation={[0, 0, a]}>
            <planeGeometry args={[len, 0.012]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.8 * (1 - prog(local, 0.2, 0.7))} />
          </mesh>
        );
      })}
    </group>
  );
};

const Interior: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const h = holoAt(t, b);
  const e = explodeAt(t, b);
  const L = paneLayout(e);
  const ob = asOld(b);
  const ringOn = prog(t, b.cutIn + 0.6, b.cutIn + 1.0);
  const pulse = (((t - b.cutIn) * 30) % 30) / 30;
  const innerAcc = Math.min(prog(t, b.scratch, b.scratch + 0.4), 1 - prog(t, b.outer - 0.2, b.outer + 0.2));
  const outerAcc = Math.min(prog(t, b.outer + 0.3, b.outer + 0.8), 1 - prog(t, b.hole, b.hole + 0.4));
  const middleAcc = Math.min(prog(t, b.hole, b.hole + 0.4), 1 - prog(t, b.acrylic, b.acrylic + 0.4));
  const shapes = useMemo(() => [1.02, 1.0, 0.98].map((s) => roundedRect(W * s, H * s, R * s)), []);
  const real = 1 - h;
  return (
    <>
      <DaySky opacity={real} />
      <Clouds center={V(0, -3, -14)} area={[60, 6, 10]} speed={-0.2} scale={1.6} opacity={real} />
      <HoloEnv amount={h} />
      <group rotation={[0, L.rotY, 0]}>
        {/* the real cabin window (Blender model: wall, surround, shade, 3 panes) */}
        {real > 0.5 ? (
          <>
            <group rotation={[0, Math.PI, 0]}>
              <BlenderCabinWindow scale={CABIN_SCALE} />
            </group>
            {/* the breather hole, drawn a little larger so it reads on a phone, plus a pulsing ring */}
            <mesh position={[0, HOLE_Y, HOLE_Z + 0.004]}>
              <circleGeometry args={[0.03, 24]} />
              <meshBasicMaterial color={C.midnight} />
            </mesh>
            <mesh position={[0, HOLE_Y, HOLE_Z + 0.008]} scale={1 + pulse * 0.6}>
              <torusGeometry args={[0.1, 0.012, 12, 48]} />
              <meshBasicMaterial color={C.orange} transparent opacity={ringOn * (1 - pulse * 0.7)} />
            </mesh>
          </>
        ) : null}
        {/* hologram panes */}
        <HoloShape shape={shapes[0]} amount={h} accent={outerAcc} position={L.outer} />
        <HoloShape shape={shapes[1]} amount={h} accent={middleAcc} position={L.middle} />
        <HoloShape shape={shapes[2]} amount={h} accent={innerAcc} position={L.inner} />
        {h > 0 ? (
          <mesh position={[L.middle.x, L.middle.y + HOLE_Y, L.middle.z + 0.003]}>
            <ringGeometry args={[0.055, 0.095, 32]} />
            <meshBasicMaterial color={C.orange} transparent opacity={h} side={THREE.DoubleSide} />
          </mesh>
        ) : null}
        <Scratches t={t} b={ob} L={L} />
        <Arrows t={t} b={ob} L={L} />
        <HoleFlow t={t} b={ob} L={L} />
        <Fog t={t} b={ob} L={L} />
      </group>
      {real > 0.01 ? (
        <group>
          <Seat />
          <ambientLight intensity={0.35 * real} />
          <pointLight position={[2, 2, 4]} intensity={4 * real} color="#FFF4E0" distance={14} />
        </group>
      ) : null}
      <Debris t={t} b={b} />
    </>
  );
};

const Scene: React.FC<{ b: B; pose: (t: number) => Pose }> = ({ b, pose }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const inside = t >= b.cutIn && t < b.cutOut;
  return <SceneCanvas pose={pose}>{inside ? <Interior t={t} b={b} /> : <Exterior t={t} b={b} />}</SceneCanvas>;
};

// white flash on the two cuts
const CutFlash: React.FC<{ t: number; at: number[] }> = ({ t, at }) => {
  const o = Math.max(...at.map((a) => interpolate(t, [a - 0.18, a, a + 0.3], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  if (o <= 0) return null;
  return <AbsoluteFill style={{ backgroundColor: "#FFFFFF", opacity: o }} />;
};

export const PlaneWindow2: React.FC<ExplainerProps> = (props) => {
  const b = beats(props.timeline);
  const pose = posePlane(b);
  const W_HALF = 1.45 / 2;
  const L = (t: number) => paneLayout(explodeAt(t, b));
  const world = (t: number, which: "outer" | "middle" | "inner", local: THREE.Vector3) => {
    const l = L(t);
    return l[which].clone().add(local).applyAxisAngle(V(0, 1, 0), l.rotY);
  };
  const labels: PinnedLabel[] = [
    { from: b.three + 0.6, to: b.hole + 0.2, text: "inner pane", at: (t) => world(t, "inner", V(0.25, -0.98, 0)) },
    { from: b.three + 1.0, to: b.hole + 0.2, text: "middle pane", at: (t) => world(t, "middle", V(W_HALF, -0.35, 0)) },
    { from: b.three + 1.4, to: b.hole + 0.2, text: "outer pane", at: (t) => world(t, "outer", V(W_HALF, 0.8, 0)) },
    { from: b.hole + 0.3, to: b.acrylic + 0.2, text: "the hole", at: (t) => world(t, "middle", V(0, HOLE_Y, 0)), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} pose={pose} />}
      pose={pose}
      hook={["Why do plane windows", "have a [tiny hole?]"]}
      question={["Did you know", "it was there?"]}
      labels={labels}
      extras={(t) => <CutFlash t={t} at={[b.cutIn, b.cutOut]} />}
    />
  );
};
