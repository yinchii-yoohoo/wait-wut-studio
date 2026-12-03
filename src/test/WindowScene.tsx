import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";

// ---------- helpers ----------
export const roundedRect = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const clampOpts = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

// pseudo-random but deterministic
export const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- timeline (frames @30fps) ----------
export const T = {
  punchEnd: 22,
  pushEnd: 120,
  stingStart: 120,
  explodeStart: 172,
  explodeEnd: 228,
  end: 300,
};

// ---------- camera (pure function, shared with the 2D overlay) ----------
export const getCam = (frame: number) => {
  const z1 = interpolate(frame, [0, T.punchEnd], [16, 6.2], { ...clampOpts, easing: ease });
  const z2 = interpolate(frame, [T.punchEnd, T.pushEnd], [0, -2.6], {
    ...clampOpts,
    easing: Easing.inOut(Easing.quad),
  });
  const swing = getExplode(frame);
  const shakeAmt = interpolate(
    frame,
    [T.stingStart, T.stingStart + 4, T.stingStart + 22],
    [0, 0.12, 0],
    clampOpts,
  );
  const front = new THREE.Vector3(0, -0.15, z1 + z2);
  const side = new THREE.Vector3(4.0, 1.1, 8.6);
  const pos = front.clone().lerp(side, swing);
  pos.x += Math.sin(frame * 2.3) * shakeAmt;
  pos.y += Math.cos(frame * 3.1) * shakeAmt;
  const targetFront = new THREE.Vector3(
    0,
    interpolate(frame, [T.punchEnd, T.pushEnd], [0, -0.45], clampOpts),
    0,
  );
  const target = targetFront.lerp(new THREE.Vector3(0.45, -0.15, 1.2), swing);
  return { pos, target, fov: 40 };
};

export const getExplode = (frame: number) =>
  interpolate(frame, [T.explodeStart, T.explodeEnd], [0, 1], {
    ...clampOpts,
    easing: Easing.inOut(Easing.cubic),
  });

// where each pane sits (used by the 3D scene and to place 2D labels)
export const paneLayout = (explode: number) => ({
  rotY: interpolate(explode, [0, 1], [0, -0.25]),
  outer: new THREE.Vector3(interpolate(explode, [0, 1], [0, -0.35]), interpolate(explode, [0, 1], [0, 0.25]), interpolate(explode, [0, 1], [-0.12, 0.1])),
  middle: new THREE.Vector3(0, 0, interpolate(explode, [0, 1], [0.0, 1.25])),
  inner: new THREE.Vector3(interpolate(explode, [0, 1], [0, 0.35]), interpolate(explode, [0, 1], [0, -0.25]), interpolate(explode, [0, 1], [0.12, 2.4])),
});

const CameraRig: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera } = useThree();
  const { pos, target, fov } = getCam(frame);
  camera.position.copy(pos);
  camera.lookAt(target);
  (camera as THREE.PerspectiveCamera).fov = fov;
  camera.updateProjectionMatrix();
  return null;
};

// ---------- sky + clouds behind the window ----------
export const Sky: React.FC = () => {
  const frame = useCurrentFrame();
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(60, 60, 1, 40);
    const colors: number[] = [];
    const stops = [
      { t: 0.0, c: new THREE.Color(C.orange) },
      { t: 0.36, c: new THREE.Color("#FF9A6E") },
      { t: 0.5, c: new THREE.Color("#5B6FB3") },
      { t: 0.72, c: new THREE.Color("#22397A") },
      { t: 1.0, c: new THREE.Color(C.midnight) },
    ];
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) + 30) / 60;
      let k = 0;
      while (k < stops.length - 2 && t > stops[k + 1].t) k++;
      const a = stops[k];
      const b = stops[k + 1];
      const c = a.c.clone().lerp(b.c, Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, []);

  const clouds = useMemo(
    () =>
      new Array(9).fill(0).map((_, i) => ({
        x: (rand(i) - 0.5) * 22,
        y: -2.5 + rand(i + 50) * 3.5,
        z: -5 - rand(i + 90) * 4,
        s: 0.8 + rand(i + 20) * 1.4,
      })),
    [],
  );

  return (
    <group>
      <mesh geometry={geo} position={[0, 0, -12]}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {clouds.map((c, i) => {
        const drift = ((c.x + frame * 0.02 + 11) % 22) - 11;
        return (
          <group key={i} position={[drift, c.y, c.z]} scale={c.s}>
            {[0, 1, 2, 3].map((k) => (
              <mesh
                key={k}
                position={[(k - 1.5) * 0.55, rand(i * 7 + k) * 0.25, 0]}
                scale={0.55 + rand(i * 3 + k) * 0.35}
              >
                <icosahedronGeometry args={[1, 1]} />
                <meshStandardMaterial color="#FFF4EE" flatShading roughness={1} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

// ---------- the window itself ----------
export const W = 1.45;
export const H = 2.05;
export const R = 0.68;
export const HOLE_Y = -0.74;

export const Pane: React.FC<{
  p: THREE.Vector3;
  scale: number;
  highlight?: number;
  glow?: number;
  opacity: number;
  children?: React.ReactNode;
}> = ({ p, scale, highlight = 0, glow = 0, opacity, children }) => {
  const shape = useMemo(() => roundedRect(W * scale, H * scale, R * scale), [scale]);
  const fill = useMemo(() => new THREE.ShapeGeometry(shape, 24), [shape]);
  const rim = useMemo(() => {
    const ring = roundedRect(W * scale + 0.07, H * scale + 0.07, R * scale + 0.035);
    ring.holes.push(shape as unknown as THREE.Path);
    return new THREE.ShapeGeometry(ring, 32);
  }, [shape, scale]);
  const rimColor = new THREE.Color(C.offWhite).lerp(new THREE.Color(C.orange), Math.max(highlight, glow));

  return (
    <group position={p}>
      <mesh geometry={fill}>
        <meshStandardMaterial
          color={glow > 0 ? new THREE.Color(C.offWhite).lerp(new THREE.Color(C.orange), glow * 0.8) : C.offWhite}
          emissive={C.orange}
          emissiveIntensity={glow * 0.9}
          transparent
          opacity={opacity + glow * 0.35}
          roughness={0.05}
          metalness={0.1}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={rim}>
        <meshBasicMaterial color={rimColor} side={THREE.DoubleSide} />
      </mesh>
      {children}
    </group>
  );
};

export const Wall: React.FC<{ opacity: number; z: number; color?: string }> = ({ opacity, z, color = "#24345F" }) => {
  const geo = useMemo(() => {
    const outer = new THREE.Shape();
    outer.moveTo(-7, -9);
    outer.lineTo(7, -9);
    outer.lineTo(7, 9);
    outer.lineTo(-7, 9);
    outer.lineTo(-7, -9);
    outer.holes.push(roundedRect(W * 1.08, H * 1.08, R * 1.08) as unknown as THREE.Path);
    return new THREE.ExtrudeGeometry(outer, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 4,
      curveSegments: 32,
    });
  }, []);
  return (
    <mesh geometry={geo} position={[0, 0, z]} visible={opacity > 0.02}>
      <meshStandardMaterial
        color={color}
        roughness={0.45}
        transparent
        opacity={opacity}
      />
    </mesh>
  );
};

export const Hole: React.FC<{ pulse: number; glow: number }> = ({ pulse, glow }) => (
  <group position={[0, HOLE_Y, 0.002]}>
    <mesh>
      <circleGeometry args={[0.032, 24]} />
      <meshBasicMaterial color={C.midnight} />
    </mesh>
    <mesh scale={1 + pulse * 0.6}>
      <torusGeometry args={[0.1, 0.012, 12, 48]} />
      <meshBasicMaterial color={C.orange} transparent opacity={glow * (1 - pulse * 0.7)} />
    </mesh>
    <mesh scale={0.75}>
      <torusGeometry args={[0.1, 0.01, 12, 48]} />
      <meshBasicMaterial color={C.orange} transparent opacity={glow} />
    </mesh>
  </group>
);

export const Particles: React.FC = () => {
  const frame = useCurrentFrame();
  const items = useMemo(
    () =>
      new Array(22).fill(0).map((_, i) => ({
        x: (rand(i + 3) - 0.5) * 9,
        y: (rand(i + 33) - 0.5) * 12,
        z: 0.3 + rand(i + 63) * 1.0,
        r: 0.008 + rand(i + 93) * 0.016,
        sp: 0.004 + rand(i + 13) * 0.01,
        orange: rand(i + 7) > 0.75,
      })),
    [],
  );
  return (
    <group>
      {items.map((p, i) => (
        <mesh
          key={i}
          position={[
            p.x + Math.sin(frame * 0.03 + i) * 0.2,
            ((p.y + frame * p.sp + 6) % 12) - 6,
            p.z,
          ]}
        >
          <sphereGeometry args={[p.r, 12, 12]} />
          <meshStandardMaterial
            color={p.orange ? C.orange : C.offWhite}
            emissive={p.orange ? C.orange : "#000000"}
            emissiveIntensity={0.4}
          />
        </mesh>
      ))}
    </group>
  );
};

const WindowAssembly: React.FC = () => {
  const frame = useCurrentFrame();
  const explode = getExplode(frame);
  const L = paneLayout(explode);
  const ringOn = interpolate(frame, [40, 52], [0, 1], clampOpts);
  const pulse = ((frame - 40) % 30) / 30;

  return (
    <group rotation={[0, L.rotY, 0]}>
      <Wall opacity={interpolate(explode, [0, 0.5], [1, 0], clampOpts)} z={-0.2} />
      {/* outer pane (fuselage side) */}
      <Pane p={L.outer} scale={1.02} opacity={0.2} />
      {/* middle pane: the one with the hole */}
      <Pane p={L.middle} scale={1.0} opacity={0.24} highlight={ringOn}>
        <Hole pulse={frame > 40 ? pulse : 0} glow={ringOn} />
      </Pane>
      {/* inner scratch pane (cabin side) */}
      <Pane p={L.inner} scale={0.98} opacity={0.16} />
    </group>
  );
};

export const WindowScene: React.FC = () => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{ backgroundColor: C.midnight }}
      camera={{ fov: 40, position: [0, 0, 16], near: 0.1, far: 100 }}
    >
      <CameraRig />
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 6, 8]} intensity={1.4} />
      <pointLight position={[-3, -2, 4]} intensity={6} color={C.orange} distance={12} />
      <Sky />
      <WindowAssembly />
      <Particles />
    </ThreeCanvas>
  );
};
