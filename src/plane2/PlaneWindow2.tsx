// Plane window v2: told to a friend who knows nothing.
// Plane flying -> into the cabin window -> breaks apart into hologram ->
// explain the 3 panes -> rebuilds -> back outside, plane flies away.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { Clouds, DaySky, HOLO, HoloEnv, HoloShape } from "../common/env";
import { BlenderCabinWindow } from "../common/models";
import { AIRPLANE, BlenderAirplane, M_PER_UNIT } from "../common/airplane3d";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Move, Pose, SceneCanvas, V, float, keysPose, logZoom, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, endOf, prog } from "../common/timeline";
import { Arrows, Beats as OldBeats, Fog, HoleFlow, Scratches, paneLayout } from "../plane/scene";
import { H, HOLE_Y, R, W, roundedRect } from "../test/WindowScene";

export type B = Record<"hook" | "look" | "lookEnd" | "notMistake" | "sting" | "three" | "scratch" | "outer" | "hole" | "moisture" | "acrylic" | "outro" | "end" | "cutIn" | "cutOut", number>;
export const beats = (tl: Timeline): B => {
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

// the plane bobs gently; the camera follows the same motion so the window never jitters in a close-up
const bob = (t: number, b: B) => {
  const away = t >= b.cutOut ? prog(t, b.cutOut, b.end, Easing.in(Easing.quad)) : 0;
  const calm = 1 - prog(t, b.look, b.look + 1.6); // bob settles before the zoom
  const calm2 = prog(t, b.cutOut + 0.8, b.cutOut + 2.5);
  return V(away * 30, Math.sin(t * 0.8) * 0.08 * Math.max(calm, t > b.cutOut ? calm2 : 0) + away * 4, -away * 12);
};
const planeWorld = (local: THREE.Vector3, t = 0, b?: B) => {
  const p = local.clone().applyEuler(new THREE.Euler(...PLANE_ROT));
  return b ? p.add(bob(t, b)) : p;
};
// hero window on the Blender airplane (right side, faces the camera): glass sits at the skin
// half-width for the window height (1.874 m) plus its lift off the skin
const WIN_R = 1.894 / M_PER_UNIT;
export const winAt = (t: number, b: B) => planeWorld(V(AIRPLANE.heroX, AIRPLANE.windowY, WIN_R), t, b);
const WIN_N = planeWorld(V(0, 0.3, 0.95).normalize());

// cross-fade windows (s) around the two cuts
const XF = 0.32;

// ---------------- cameras ----------------
const extPose = (b: B) => {
  const keys = movesToKeys({ pos: V(9, 4.5, 32), target: V(0, 0, 0) }, [
    { from: 0, to: 1.4, pos: V(8.4, 3.7, 29), target: V(0.5, -0.4, 0) },
    { from: 1.4, to: b.look + 0.4, pos: V(7.0, 2.8, 23), target: V(0.5, -0.3, 0) },
  ]);
  const zs = b.look + 0.4; // zoom start
  const ze = b.cutIn + XF; // zoom end (we are through the glass by then)
  const out0 = b.cutOut - XF;
  const outEnd = b.cutOut + 2.8;
  return (t: number): Pose => {
    if (t < out0) {
      if (t <= zs) return { ...float(keysPose(t, keys), t), fov: 40 };
      // dolly into the window: log distance (steady zoom feel), swinging round to face the glass
      const base = float(keysPose(zs, keys), zs);
      const u = prog(t, zs, ze, Easing.bezier(0.42, 0, 0.7, 0.75));
      const w = winAt(t, b);
      const pos = logZoom(w, base.pos.clone().sub(winAt(zs, b)).add(w), 0.09, WIN_N, u);
      const target = base.target.clone().lerp(w, Easing.bezier(0.3, 0, 0.3, 1)(Math.min(1, u * 1.5)));
      return { pos, target, fov: 40 };
    }
    // outro: pull straight back out of the window, then the plane flies off
    const u = prog(t, out0, outEnd, Easing.bezier(0.25, 0.45, 0.3, 1));
    const w = winAt(t, b);
    const endPos = V(-6, 2.5, 16), endTarget = V(2, 0, 0);
    const startPos = w.clone().add(WIN_N.clone().multiplyScalar(0.09));
    const dEnd = endPos.distanceTo(w);
    const pos = logZoom(w, startPos, dEnd, endPos.clone().sub(w), u, 1.0);
    const pos2 = pos.lerp(endPos, Easing.inOut(Easing.cubic)(prog(t, out0 + 1.4, outEnd)));
    const target = w.clone().lerp(endTarget, Easing.inOut(Easing.sin)(Math.min(1, u * 1.2)));
    return { pos: pos2, target, fov: 40 };
  };
};

export const intPose = (b: B) => {
  const start: Pose = { pos: V(1.25, 0.05, 5.4), target: V(-0.25, -0.25, 0), fov: 40 };
  const moves: Move[] = [
    // arrive already moving in (matches the dolly through the glass), settle on the hole
    { from: b.cutIn - XF, to: b.cutIn + 2.4, pos: V(0.55, -0.36, 3.3), target: V(-0.05, -0.55, 0), ease: Easing.out(Easing.cubic) },
    { from: b.cutIn + 2.4, to: b.notMistake + 1.6, pos: V(0.2, -0.45, 2.6), target: V(0, -0.62, 0) },
    { from: b.sting - 0.05, to: b.sting + 0.6, pos: V(0.4, 0.1, 6.5), target: V(0, 0, 0.8), ease: Easing.out(Easing.poly(5)) },
    { from: b.sting + 0.8, to: b.three + 1.4, pos: V(4.0, 1.1, 8.6), target: V(0.45, -0.15, 1.2) },
    { from: b.scratch - 0.3, to: b.scratch + 1.2, pos: V(1.7, 0.45, 6.3), target: V(-0.25, -0.2, 2.3) },
    { from: b.outer - 0.3, to: b.outer + 1.2, pos: V(3.8, 1.6, 7.0), target: V(-0.3, 0.2, 0.6) },
    { from: b.hole - 0.3, to: b.hole + 1.3, pos: V(1.05, -0.3, 3.9), target: V(-0.31, -0.62, 1.1) },
    { from: b.moisture - 0.3, to: b.moisture + 1.2, pos: V(1.7, 0.15, 4.9), target: V(-0.31, -0.35, 1.0) },
    { from: b.acrylic, to: b.acrylic + 1.6, pos: V(0, -0.15, 5.2), target: V(0, -0.1, 0) },
    // leave the way we came: back away from the window into the cut
    { from: b.cutOut - 0.9, to: b.cutOut + XF, pos: V(0, -0.1, 7.6), target: V(0, -0.1, 0), ease: Easing.in(Easing.cubic) },
  ];
  // first move starts with speed (no ease-in) so the cut feels like one continuous dolly
  const keys = movesToKeys(start, moves);
  keys[1].hold = false;
  keys[1].v = V(-0.5, -0.12, -1.6);
  return (t: number): Pose => {
    const p = float(keysPose(t, keys), t, 0.8);
    const sh = interpolate(t, [b.sting, b.sting + 0.1, b.sting + 0.8], [0, 0.1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    p.pos.x += Math.sin(t * 61) * sh;
    p.pos.y += Math.cos(t * 83) * sh;
    return { pos: p.pos, target: p.target, fov: 40 };
  };
};

const posePlane = (b: B) => {
  const e = extPose(b);
  const i = intPose(b);
  return { ext: e, int: i, main: (t: number) => (t >= b.cutIn && t < b.cutOut ? i(t) : e(t)) };
};

// ---------------- exterior ----------------
export const Exterior: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const glow = prog(t, b.look + 0.4, b.look + 1.0) * (0.6 + 0.4 * Math.sin(t * 8)) * (1 - prog(t, b.cutIn - 0.6, b.cutIn));
  const o = bob(t, b);
  return (
    <>
      <DaySky />
      <Clouds center={V(0, -6, -12)} area={[90, 8, 40]} speed={-0.25} scale={1.4} />
      <Clouds center={V(0, -12, 4)} area={[90, 4, 30]} speed={-0.35} scale={2.2} seed={40} count={10} />
      <group position={[o.x, o.y, o.z]} rotation={PLANE_ROT}>
        <BlenderAirplane controls={{ gear: 1 }} glow={t < b.cutOut ? glow : 0} fanSpin={t * 5} />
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

export const Interior: React.FC<{ t: number; b: B }> = ({ t, b }) => {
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

// One 3D layer. During a cut both worlds render: the one we leave keeps zooming (scales on and
// softens), the one we enter is already moving in. No white flash.
// (Remotion's zoomBlur effect needs HTML-in-canvas, which drops one of two WebGL layers here,
// so the softening is a CSS blur on the canvas.)
const Layer: React.FC<{ pose: (t: number) => Pose; opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ pose, opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>
    <SceneCanvas pose={pose}>{children}</SceneCanvas>
  </AbsoluteFill>
);

const Scene: React.FC<{ b: B; poses: ReturnType<typeof posePlane> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ease = Easing.inOut(Easing.sin);
  // 0 -> 1 across each cut
  const kIn = interpolate(t, [b.cutIn - XF, b.cutIn + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const kOut = interpolate(t, [b.cutOut - XF, b.cutOut + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const showExt = t < b.cutIn + XF || t >= b.cutOut - XF;
  const showInt = t >= b.cutIn - XF && t < b.cutOut + XF;
  const bell = (k: number) => Math.sin(Math.PI * k);
  const inCut = t < (b.cutIn + b.cutOut) / 2;
  // exterior: fades out going in (scaling past the camera), fades back in coming out
  const extOp = inCut ? 1 - kIn : kOut;
  const extScale = inCut ? 1 + 0.35 * kIn : 1 + 0.25 * (1 - kOut);
  const blur = 9 * bell(inCut ? kIn : kOut);
  return (
    <AbsoluteFill style={{ backgroundColor: C.midnight }}>
      {showInt ? (
        <Layer pose={poses.int} opacity={1} scale={1} blur={inCut ? blur * (1 - kIn) : blur * kOut}>
          <Interior t={t} b={b} />
        </Layer>
      ) : null}
      {showExt ? (
        <Layer pose={poses.ext} opacity={showInt ? extOp : 1} scale={showInt ? extScale : 1} blur={showInt ? blur : 0}>
          <Exterior t={t} b={b} />
        </Layer>
      ) : null}
      {/* a soft sky-white bloom at the moment we pass the glass */}
      <AbsoluteFill style={{ backgroundColor: "#F4FAFF", opacity: 0.22 * Math.max(bell(kIn), bell(kOut)), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const PlaneWindow2: React.FC<ExplainerProps> = (props) => {
  const b = beats(props.timeline);
  const poses = posePlane(b);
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
      scene={<Scene b={b} poses={poses} />}
      pose={poses.main}
      hook={["Why do plane windows", "have a [tiny hole?]"]}
      question={["Did you know", "it was there?"]}
      labels={labels}
    />
  );
};
