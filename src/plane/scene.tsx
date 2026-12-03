import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { prog } from "../common/timeline";
import { H, HOLE_Y, Hole, Pane, Particles, Sky, W, Wall, rand } from "../test/WindowScene";

export type Beats = {
  hook: number;
  notOne: number;
  sting: number;
  three: number;
  scratch: number;
  outer: number;
  hole: number;
  moisture: number;
  acrylic: number;
  outro: number;
  end: number;
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------- how far apart the panes are (0 = assembled window) ----------
export const explodeAt = (t: number, b: Beats) =>
  prog(t, b.sting + 0.7, b.three + 0.6) * (1 - prog(t, b.acrylic + 0.1, b.acrylic + 1.3));

export const paneLayout = (e: number) => ({
  rotY: interpolate(e, [0, 1], [0, -0.25]),
  outer: V(interpolate(e, [0, 1], [0, -0.35]), interpolate(e, [0, 1], [0, 0.25]), interpolate(e, [0, 1], [-0.12, 0.1])),
  middle: V(0, 0, interpolate(e, [0, 1], [0.0, 1.25])),
  inner: V(interpolate(e, [0, 1], [0, 0.35]), interpolate(e, [0, 1], [0, -0.25]), interpolate(e, [0, 1], [0.12, 2.4])),
});

// ---------- camera: a chain of moves, each from its own start to end ----------
type Pose = { pos: THREE.Vector3; target: THREE.Vector3 };
export const camPose = (t: number, b: Beats): Pose => {
  const moves: { from: number; to: number; pos: THREE.Vector3; target: THREE.Vector3; ease?: (n: number) => number }[] = [
    { from: 0, to: 0.75, pos: V(0, -0.15, 6.2), target: V(0, 0, 0), ease: Easing.bezier(0.22, 1, 0.36, 1) },
    { from: 0.75, to: b.sting, pos: V(0, -0.35, 3.7), target: V(0, -0.45, 0) },
    { from: b.sting + 0.7, to: b.three + 0.7, pos: V(4.0, 1.1, 8.6), target: V(0.45, -0.15, 1.2) },
    { from: b.scratch - 0.1, to: b.scratch + 0.9, pos: V(1.7, 0.45, 6.3), target: V(-0.25, -0.2, 2.3) },
    { from: b.outer - 0.1, to: b.outer + 0.9, pos: V(3.8, 1.6, 7.0), target: V(-0.3, 0.2, 0.6) },
    { from: b.hole - 0.1, to: b.hole + 1.0, pos: V(1.05, -0.3, 3.9), target: V(-0.31, -0.62, 1.1) },
    { from: b.moisture - 0.1, to: b.moisture + 0.9, pos: V(1.7, 0.15, 4.9), target: V(-0.31, -0.35, 1.0) },
    { from: b.acrylic, to: b.acrylic + 1.3, pos: V(0, -0.1, 6.3), target: V(0, 0, 0) },
    { from: b.outro, to: b.outro + 1.6, pos: V(0, 0.4, 13), target: V(0, 0.6, 0) },
  ];
  const pos = V(0, -0.15, 16);
  const target = V(0, 0, 0);
  for (const m of moves) {
    const k = prog(t, m.from, m.to, m.ease ?? Easing.inOut(Easing.cubic));
    if (k <= 0) continue;
    pos.lerp(m.pos, k);
    target.lerp(m.target, k);
  }
  // shake on the sting
  const sh = interpolate(t, [b.sting, b.sting + 0.12, b.sting + 0.7], [0, 0.12, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  pos.x += Math.sin(t * 69) * sh;
  pos.y += Math.cos(t * 93) * sh;
  return { pos, target };
};

const CameraRig: React.FC<{ b: Beats }> = ({ b }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera } = useThree();
  const { pos, target } = camPose(frame / fps, b);
  camera.position.copy(pos);
  camera.lookAt(target);
  (camera as THREE.PerspectiveCamera).fov = 40;
  camera.updateProjectionMatrix();
  return null;
};

// ---------- pressure arrows pushing on the outer pane ----------
export const Arrows: React.FC<{ t: number; b: Beats; L: ReturnType<typeof paneLayout> }> = ({ t, b, L }) => {
  const on = Math.min(prog(t, b.outer + 0.6, b.outer + 1.1), 1 - prog(t, b.hole + 0.6, b.hole + 1.2));
  const items = useMemo(
    () => new Array(12).fill(0).map((_, i) => ({ x: ((i % 4) - 1.5) * 0.32, y: (Math.floor(i / 4) - 1) * 0.55, o: rand(i + 400) })),
    [],
  );
  if (on <= 0) return null;
  return (
    <group position={[L.outer.x, L.outer.y, 0]}>
      {items.map((a, i) => {
        const p = (t * 0.9 + a.o) % 1;
        const z = interpolate(p, [0, 1], [1.0, 0.2]);
        const fade = Math.sin(p * Math.PI);
        return (
          <mesh key={i} position={[a.x, a.y, z]} rotation={[-Math.PI / 2, 0, 0]} scale={0.9}>
            <coneGeometry args={[0.05, 0.16, 16]} />
            <meshBasicMaterial color={C.orange} transparent opacity={on * fade} />
          </mesh>
        );
      })}
    </group>
  );
};

// ---------- air flowing through the hole ----------
export const HoleFlow: React.FC<{ t: number; b: Beats; L: ReturnType<typeof paneLayout> }> = ({ t, b, L }) => {
  const on = Math.min(prog(t, b.hole + 1.6, b.hole + 2.1), 1 - prog(t, b.moisture - 0.2, b.moisture + 0.3));
  const items = useMemo(
    () =>
      new Array(28).fill(0).map((_, i) => ({
        sx: (rand(i + 700) - 0.5) * 0.9,
        sy: HOLE_Y + (rand(i + 730) - 0.2) * 0.8,
        ex: (rand(i + 760) - 0.5) * 1.2,
        ey: (rand(i + 790) - 0.5) * 1.7,
        o: rand(i + 820),
      })),
    [],
  );
  if (on <= 0) return null;
  const hole = V(L.middle.x, L.middle.y + HOLE_Y, L.middle.z);
  return (
    <group>
      {items.map((p, i) => {
        const ph = (t * 0.45 + p.o) % 1;
        let pos: THREE.Vector3;
        if (ph < 0.5) {
          const k = Easing.in(Easing.quad)(ph / 0.5);
          pos = V(p.sx, p.sy, L.inner.z - 0.3).lerp(hole, k);
        } else {
          const k = Easing.out(Easing.quad)((ph - 0.5) / 0.5);
          pos = hole.clone().lerp(V(L.outer.x + p.ex, L.outer.y + p.ey, L.outer.z + 0.08), k);
        }
        return (
          <mesh key={i} position={pos}>
            <sphereGeometry args={[0.022, 10, 10]} />
            <meshBasicMaterial color={C.blush} transparent opacity={on * 0.95} />
          </mesh>
        );
      })}
    </group>
  );
};

// ---------- fog in the gap, then droplets leaving through the hole ----------
export const Fog: React.FC<{ t: number; b: Beats; L: ReturnType<typeof paneLayout> }> = ({ t, b, L }) => {
  const fogIn = prog(t, b.moisture + 0.4, b.moisture + 1.2);
  const fogOut = prog(t, b.moisture + 1.8, b.acrylic - 0.1);
  const amount = fogIn * (1 - fogOut);
  const dots = useMemo(
    () =>
      new Array(140).fill(0).map((_, i) => {
        const a = rand(i + 900) * Math.PI * 2;
        const r = Math.sqrt(rand(i + 930));
        return { x: Math.cos(a) * r * W * 0.42, y: Math.sin(a) * r * H * 0.44, s: 0.03 + rand(i + 960) * 0.06, o: rand(i + 990) };
      }),
    [],
  );
  if (fogIn <= 0 || t > b.acrylic + 0.2) return null;
  const hole = V(0, HOLE_Y, 0);
  return (
    <group position={[L.middle.x, L.middle.y, L.middle.z - 0.04]}>
      {dots.map((d, i) => {
        // each droplet leaves at its own moment during the fade-out
        const leave = prog(fogOut, d.o * 0.6, d.o * 0.6 + 0.4);
        const p = V(d.x, d.y, 0).lerp(hole, Easing.in(Easing.quad)(leave));
        p.z += leave > 0.98 ? 0.4 : 0;
        return (
          <mesh key={i} position={p} scale={d.s * (1 - leave * 0.5)}>
            <circleGeometry args={[1, 16]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={fogIn * (1 - leave) * 0.55} depthWrite={false} />
          </mesh>
        );
      })}
      {/* a soft haze over the whole pane while it's fogged */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[W * 0.95, H * 0.95]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={amount * 0.28} depthWrite={false} />
      </mesh>
    </group>
  );
};

// ---------- scratches appearing on the inner pane ----------
export const Scratches: React.FC<{ t: number; b: Beats; L: ReturnType<typeof paneLayout> }> = ({ t, b, L }) => {
  const draw = prog(t, b.scratch + 0.6, b.scratch + 1.4);
  const hide = prog(t, b.outer - 0.2, b.outer + 0.3);
  const lines = [
    { x: -0.15, y: 0.35, r: 0.5, l: 0.55 },
    { x: 0.12, y: 0.1, r: 0.35, l: 0.4 },
    { x: -0.05, y: -0.25, r: 0.65, l: 0.45 },
  ];
  if (draw <= 0 || hide >= 1) return null;
  return (
    <group position={[L.inner.x, L.inner.y, L.inner.z + 0.01]}>
      {lines.map((s, i) => {
        const k = prog(draw, i * 0.2, i * 0.2 + 0.6);
        return (
          <mesh key={i} position={[s.x, s.y, 0]} rotation={[0, 0, s.r]}>
            <planeGeometry args={[s.l * k + 0.001, 0.012]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.95 * (1 - hide)} />
          </mesh>
        );
      })}
    </group>
  );
};

const Assembly: React.FC<{ b: Beats }> = ({ b }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = explodeAt(t, b);
  const L = paneLayout(e);
  const ringOn = prog(t, 1.0, 1.4);
  const pulse = (((t - 1.0) * 30) % 30) / 30;

  const innerGlow = Math.min(prog(t, b.scratch, b.scratch + 0.4), 1 - prog(t, b.outer - 0.2, b.outer + 0.2)) * 0.45;
  const outerGlow =
    Math.min(prog(t, b.outer + 0.3, b.outer + 0.8), 1 - prog(t, b.moisture, b.moisture + 0.4)) * 0.75;
  const middleCalm = prog(t, b.hole, b.hole + 0.4) * (1 - prog(t, b.moisture, b.moisture + 0.4));

  return (
    <group rotation={[0, L.rotY, 0]}>
      <Wall opacity={1 - prog(e, 0, 0.5)} z={-0.2} />
      <Pane p={L.outer} scale={1.02} opacity={0.2} glow={outerGlow} />
      <Pane p={L.middle} scale={1.0} opacity={0.24} highlight={ringOn * (1 - middleCalm * 0.6)}>
        <Hole pulse={t > 1.0 ? pulse : 0} glow={ringOn} />
      </Pane>
      <Pane p={L.inner} scale={0.98} opacity={0.16} glow={innerGlow} />
      <Scratches t={t} b={b} L={L} />
      <Arrows t={t} b={b} L={L} />
      <HoleFlow t={t} b={b} L={L} />
      <Fog t={t} b={b} L={L} />
    </group>
  );
};

export const PlaneScene: React.FC<{ b: Beats }> = ({ b }) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{ backgroundColor: C.midnight }}
      camera={{ fov: 40, position: [0, 0, 16], near: 0.1, far: 100 }}
    >
      <CameraRig b={b} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 6, 8]} intensity={1.4} />
      <pointLight position={[-3, -2, 4]} intensity={6} color={C.orange} distance={12} />
      <Sky />
      <Assembly b={b} />
      <Particles />
    </ThreeCanvas>
  );
};
