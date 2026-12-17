// Reusable 3D pieces: camera moves, studio backdrop, screen projection.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { C } from "../brand/brand";
import { prog } from "./timeline";

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export type Pose = { pos: THREE.Vector3; target: THREE.Vector3; fov?: number };
export type Move = { from: number; to: number; pos: THREE.Vector3; target: THREE.Vector3; ease?: (n: number) => number };

/** Start at `start`, then apply each move in order between its from/to times. */
export const chainCamera = (t: number, start: Pose, moves: Move[], shakeAt?: number): Pose => {
  const pos = start.pos.clone();
  const target = start.target.clone();
  for (const m of moves) {
    const k = prog(t, m.from, m.to, m.ease ?? Easing.inOut(Easing.cubic));
    if (k <= 0) continue;
    pos.lerp(m.pos, k);
    target.lerp(m.target, k);
  }
  if (shakeAt !== undefined) {
    const sh = interpolate(t, [shakeAt, shakeAt + 0.12, shakeAt + 0.7], [0, 0.12, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    pos.x += Math.sin(t * 69) * sh;
    pos.y += Math.cos(t * 93) * sh;
  }
  return { pos, target, fov: start.fov ?? 40 };
};

export const CameraRig: React.FC<{ pose: (t: number) => Pose }> = ({ pose }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera } = useThree();
  const p = pose(frame / fps);
  camera.position.copy(p.pos);
  camera.lookAt(p.target);
  (camera as THREE.PerspectiveCamera).fov = p.fov ?? 40;
  camera.updateProjectionMatrix();
  return null;
};

/** World point -> pixel position on the 1080x1920 frame. */
export const projectToScreen = (pose: Pose, world: THREE.Vector3) => {
  const cam = new THREE.PerspectiveCamera(pose.fov ?? 40, 1080 / 1920, 0.1, 1e7);
  cam.position.copy(pose.pos);
  cam.lookAt(pose.target);
  cam.updateMatrixWorld();
  const v = world.clone().project(cam);
  return { x: (v.x * 0.5 + 0.5) * 1080, y: (-v.y * 0.5 + 0.5) * 1920, behind: v.z > 1 };
};

const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Navy studio: gradient backdrop dome, glossy floor with a soft glow, drifting dust. */
export const Studio: React.FC<{ floorY?: number; glow?: string }> = ({ floorY = -1.2, glow = C.orange }) => {
  const frame = useCurrentFrame();
  const dome = useMemo(() => {
    const g = new THREE.SphereGeometry(60, 32, 24);
    const top = new THREE.Color(C.midnight);
    const mid = new THREE.Color("#22397A");
    const pos = g.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 60; // -1..1
      const c = y > 0 ? mid.clone().lerp(top, Math.min(1, y * 1.6)) : mid.clone().lerp(top, Math.min(1, -y * 3));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, []);
  const glowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, []);
  const dust = useMemo(
    () => new Array(40).fill(0).map((_, i) => ({ x: (rand(i) - 0.5) * 14, y: rand(i + 40) * 8 + floorY, z: (rand(i + 80) - 0.5) * 10, s: 0.01 + rand(i + 120) * 0.025 })),
    [floorY],
  );
  return (
    <group>
      <mesh geometry={dome}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY, 0]}>
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial color="#16224A" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.005, 0]}>
        <planeGeometry args={[9, 9]} />
        <meshBasicMaterial map={glowTex} color={glow} transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {dust.map((d, i) => (
        <mesh key={i} position={[d.x + Math.sin(frame * 0.02 + i) * 0.15, ((d.y - floorY + frame * 0.004) % 8) + floorY, d.z]}>
          <sphereGeometry args={[d.s, 8, 8]} />
          <meshBasicMaterial color={i % 4 === 0 ? C.orange : C.offWhite} transparent opacity={0.6} />
        </mesh>
      ))}
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 7, 6]} intensity={1.5} />
      <directionalLight position={[-6, 3, -4]} intensity={0.6} color="#8FA8FF" />
      <pointLight position={[-3, 0.5, 3]} intensity={5} color={C.orange} distance={10} />
    </group>
  );
};

/** Soft studio reflections from a procedural room (no photo HDRI), plus clipping support. */
const EnvLight: React.FC<{ intensity?: number }> = ({ intensity = 0.4 }) => {
  const { gl, scene } = useThree();
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return tex;
  }, [gl]);
  gl.localClippingEnabled = true;
  scene.environment = env;
  (scene as unknown as { environmentIntensity: number }).environmentIntensity = intensity;
  return null;
};

export const SceneCanvas: React.FC<{ pose: (t: number) => Pose; children: React.ReactNode; size?: [number, number]; shadows?: boolean; env?: number; far?: number; near?: number; logDepth?: boolean }> = ({ pose, children, size, shadows, env, far = 200, near = 0.05, logDepth }) => {
  const cfg = useVideoConfig();
  const [width, height] = size ?? [cfg.width, cfg.height];
  return (
    <ThreeCanvas
      width={width}
      height={height}
      flat
      shadows={shadows ? "soft" : undefined}
      style={{ backgroundColor: C.midnight }}
      gl={logDepth ? { logarithmicDepthBuffer: true } : undefined}
      camera={{ fov: 40, position: [0, 0, 10], near, far }}
    >
      <CameraRig pose={pose} />
      <EnvLight intensity={env} />
      {children}
    </ThreeCanvas>
  );
};

/** Rounded box (bevelled) — handy for gadgets, cars, bricks. */
export const roundedBoxGeometry = (W: number, H: number, d: number, r: number, seg = 4) => {
  // the bevel grows the shape outward, so shrink it to keep the requested outer size
  const w = W - r * 1.8;
  const h = H - r * 1.8;
  r = Math.min(r, w / 2, h / 2);
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, d - r * 2),
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r * 0.9,
    bevelSegments: seg,
    curveSegments: 12,
  });
  g.translate(0, 0, -(d - r * 2) / 2);
  return g;
};

// ---------------- smooth camera paths ----------------
// chainCamera stops dead between moves (each move eases in and out on its own), which reads as
// stop-and-go. smoothCamera turns the same moves into one continuous path: back-to-back moves
// flow into each other with no stop (cubic Hermite, Catmull-Rom tangents in time), moves after a
// pause start and stop with zero acceleration (smootherstep), and a faint "float" keeps the
// camera alive while it holds. Labels stay pinned because they read the same pose function.
export type Key = { t: number; pos: THREE.Vector3; target: THREE.Vector3; hold?: boolean; ease?: (n: number) => number; v?: THREE.Vector3 };
const smootherstep = (s: number) => s * s * s * (s * (s * 6 - 15) + 10);
const hermite = (a: THREE.Vector3, b: THREE.Vector3, ma: THREE.Vector3, mb: THREE.Vector3, h: number, s: number) => {
  const s2 = s * s, s3 = s2 * s;
  return a.clone().multiplyScalar(2 * s3 - 3 * s2 + 1)
    .add(ma.clone().multiplyScalar(h * (s3 - 2 * s2 + s)))
    .add(b.clone().multiplyScalar(-2 * s3 + 3 * s2))
    .add(mb.clone().multiplyScalar(h * (s3 - s2)));
};
export const keysPose = (t: number, keys: Key[]): { pos: THREE.Vector3; target: THREE.Vector3 } => {
  if (t <= keys[0].t) return { pos: keys[0].pos.clone(), target: keys[0].target.clone() };
  const n = keys.length;
  if (t >= keys[n - 1].t) return { pos: keys[n - 1].pos.clone(), target: keys[n - 1].target.clone() };
  let i = 0;
  while (i < n - 2 && t >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], h = b.t - a.t;
  const tan = (k: number, f: "pos" | "target") => {
    const K = keys[k];
    if (f === "pos" && K.v) return K.v.clone();
    if (K.hold || k === 0 || k === n - 1) return new THREE.Vector3();
    return keys[k + 1][f].clone().sub(keys[k - 1][f]).divideScalar(keys[k + 1].t - keys[k - 1].t);
  };
  const s = (t - a.t) / h;
  const both = (a.hold || i === 0) && (b.hold || i + 1 === n - 1) && !a.v;
  if (both) {
    const e = (b.ease ?? smootherstep)(s);
    return { pos: a.pos.clone().lerp(b.pos, e), target: a.target.clone().lerp(b.target, e) };
  }
  return { pos: hermite(a.pos, b.pos, tan(i, "pos"), tan(i + 1, "pos"), h, s), target: hermite(a.target, b.target, tan(i, "target"), tan(i + 1, "target"), h, s) };
};
/** Moves -> continuous path. Moves closer than `join` seconds flow into each other. */
export const movesToKeys = (start: Pose, moves: Move[], join = 0.35): Key[] => {
  const keys: Key[] = [{ t: -1e6, pos: start.pos.clone(), target: start.target.clone(), hold: true }];
  let last = -1e6;
  for (const m of moves) {
    const prev = keys[keys.length - 1];
    if (m.from - last > join) keys.push({ t: m.from, pos: prev.pos.clone(), target: prev.target.clone(), hold: true });
    keys.push({ t: m.to, pos: m.pos.clone(), target: m.target.clone(), ease: m.ease });
    last = m.to;
  }
  keys[keys.length - 1].hold = true;
  // a key is a stop when the next move starts after a pause
  for (let k = 1; k < keys.length - 1; k++) if (keys[k + 1].hold && keys[k + 1].t - keys[k].t > 1e-6 && keys[k + 1].pos.equals(keys[k].pos)) keys[k].hold = true;
  return keys;
};
/** Gentle float: under 1% of the camera distance, smooth in time. */
export const float = (p: { pos: THREE.Vector3; target: THREE.Vector3 }, t: number, amount = 1) => {
  const d = p.pos.distanceTo(p.target);
  const k = 0.0045 * d * amount;
  p.pos.x += Math.sin(t * 0.61) * k;
  p.pos.y += Math.sin(t * 0.43 + 1.3) * k * 0.8;
  p.pos.lerp(p.target, 0.006 * amount * (1 + Math.sin(t * 0.27)));
  return p;
};
export const smoothCamera = (t: number, start: Pose, moves: Move[], opts: { shakeAt?: number; float?: number; join?: number } = {}): Pose => {
  const p = float(keysPose(t, movesToKeys(start, moves, opts.join)), t, opts.float ?? 1);
  if (opts.shakeAt !== undefined) {
    const sh = interpolate(t, [opts.shakeAt, opts.shakeAt + 0.1, opts.shakeAt + 0.8], [0, 0.1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    p.pos.x += Math.sin(t * 61) * sh;
    p.pos.y += Math.cos(t * 83) * sh;
  }
  return { pos: p.pos, target: p.target, fov: start.fov ?? 40 };
};
/** Log-distance zoom: constant perceived zoom speed (each frame grows the subject by the same %). */
export const logZoom = (focus: THREE.Vector3, from: THREE.Vector3, toDist: number, toDir: THREE.Vector3, u: number, align = 1.3) => {
  const off = from.clone().sub(focus);
  const d0 = off.length();
  const dir0 = off.normalize();
  const a = smootherstep(Math.min(1, u * align));
  const dir = dir0.clone().lerp(toDir.clone().normalize(), a).normalize();
  const d = Math.exp(Math.log(d0) + (Math.log(toDist) - Math.log(d0)) * u);
  return focus.clone().add(dir.multiplyScalar(d));
};
