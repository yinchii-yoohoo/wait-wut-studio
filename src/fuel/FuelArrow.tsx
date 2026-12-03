import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { Move, Pose, SceneCanvas, Studio, V, chainCamera, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

type B = Record<"hook" | "notOne" | "sting" | "arrow" | "hose" | "inventor" | "outro", number>;
const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  notOne: beatOf(tl, "notOne"),
  sting: beatOf(tl, "sting"),
  arrow: beatOf(tl, "arrow"),
  hose: beatOf(tl, "hose"),
  inventor: beatOf(tl, "inventor"),
  outro: beatOf(tl, "outro"),
});

// ---------------- layout ----------------
const GAUGE = V(0, 0.6, 0);
const CAR = V(0, 0, -3);
// car faces -x, so its left side looks toward +z (the camera). Fuel door: rear-left.
const DOOR_LOCAL = V(1.0, -0.55, 0.77);
const ICON_LOCAL = V(0.12, -0.6, 0.09); // pump icon on the gauge face
const ARROW_LOCAL = V(-0.32, -0.6, 0.1);
const HOSE_LOCAL = V(0.33, -0.55, 0.095);

// gauge slides aside so we can see the car
const asideAt = (t: number, b: B) =>
  Math.max(
    prog(t, b.arrow + 2.3, b.arrow + 3.0) * (1 - prog(t, b.hose - 0.3, b.hose + 0.4)),
    prog(t, b.inventor, b.inventor + 0.9) * (1 - prog(t, b.outro + 0.2, b.outro + 1.2)),
  );
const gaugeTransform = (t: number, b: B) => {
  const a = asideAt(t, b);
  return { pos: GAUGE.clone().lerp(V(0.92, 0.5, 2.6), a), scale: interpolate(a, [0, 1], [1, 0.33]) };
};
const carYaw = (t: number, b: B) => interpolate(prog(t, b.notOne, b.arrow + 2.6, Easing.inOut(Easing.quad)), [0, 1], [-2.6, 0]) + prog(t, b.inventor, b.outro + 2) * 0.5;
const doorWorld = (t: number, b: B) => DOOR_LOCAL.clone().applyAxisAngle(V(0, 1, 0), carYaw(t, b)).add(CAR);
const onGauge = (t: number, b: B, local: THREE.Vector3) => {
  const g = gaugeTransform(t, b);
  return local.clone().multiplyScalar(g.scale).add(g.pos);
};

export const fuelPose = (b: B) => (t: number): Pose => {
  const moves: Move[] = [
    { from: 0, to: 0.7, pos: V(0, 0.45, 7.6), target: V(0, 0.45, 0), ease: Easing.bezier(0.22, 1, 0.36, 1) },
    { from: 0.7, to: b.notOne, pos: V(0, 0.25, 5.6), target: V(0, 0.15, 0) },
    { from: b.notOne + 0.2, to: b.notOne + 1.6, pos: V(2.6, 0.9, 10), target: V(0, -0.1, -1.4) },
    { from: b.arrow - 0.1, to: b.arrow + 0.9, pos: V(-0.2, -0.12, 2.5), target: V(-0.15, -0.15, 0) },
    { from: b.arrow + 2.2, to: b.arrow + 3.2, pos: V(2.2, 0.5, 6.4), target: V(0.4, -0.2, -2.0) },
    { from: b.hose - 0.2, to: b.hose + 0.8, pos: V(0.3, -0.12, 2.5), target: V(0.25, -0.15, 0) },
    { from: b.inventor - 0.1, to: b.inventor + 1.2, pos: V(4.2, 1.4, 7.6), target: V(0, -0.2, -2.0) },
    { from: b.outro, to: b.outro + 1.6, pos: V(0, 1.8, 15), target: V(0, 0, -2) },
  ];
  return chainCamera(t, { pos: V(0, 0.6, 12), target: GAUGE.clone(), fov: 40 }, moves, b.sting);
};

// ---------------- gauge ----------------
const gaugeFace = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const x = c.getContext("2d")!;
  const R = 512;
  const g = x.createRadialGradient(R, R, 100, R, R, R);
  g.addColorStop(0, "#1A2650");
  g.addColorStop(1, "#0B1226");
  x.fillStyle = g;
  x.beginPath();
  x.arc(R, R, R - 4, 0, Math.PI * 2);
  x.fill();
  // tick arc from E (210deg) to F (-30deg)
  const a0 = (210 * Math.PI) / 180;
  const a1 = (-30 * Math.PI) / 180;
  for (let i = 0; i <= 8; i++) {
    const a = a0 + ((a1 - a0) * i) / 8;
    const r1 = 400;
    const r2 = i % 4 === 0 ? 320 : 360;
    x.strokeStyle = i === 0 ? C.orange : "#F4F1EC";
    x.lineWidth = i % 4 === 0 ? 18 : 10;
    x.lineCap = "round";
    x.beginPath();
    x.moveTo(R + Math.cos(a) * r1, R - Math.sin(a) * r1);
    x.lineTo(R + Math.cos(a) * r2, R - Math.sin(a) * r2);
    x.stroke();
  }
  x.fillStyle = "#F4F1EC";
  x.font = "bold 110px Fredoka, sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillStyle = C.orange;
  x.fillText("E", R + Math.cos(a0) * 250, R - Math.sin(a0) * 250);
  x.fillStyle = "#F4F1EC";
  x.fillText("F", R + Math.cos(a1) * 250, R - Math.sin(a1) * 250);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const Gauge: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const face = useMemo(gaugeFace, []);
  const g = gaugeTransform(t, b);
  // needle drifts toward E during the hook
  const fuel = interpolate(t, [0, b.notOne], [0.32, 0.1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ang = THREE.MathUtils.degToRad(210 + (-30 - 210) * fuel) - Math.PI / 2;
  const arrowOn = prog(t, b.arrow + 0.5, b.arrow + 0.9) * (1 - prog(t, b.inventor, b.inventor + 0.5));
  const pulse = arrowOn * (0.5 + 0.5 * Math.sin((t - b.arrow) * 9));
  const hoseOn = prog(t, b.hose + 0.4, b.hose + 0.8) * (1 - prog(t, b.inventor - 0.3, b.inventor));
  // the hose flips side to side to show it is not a reliable clue
  const hoseFlip = hoseOn > 0 ? Math.cos((t - b.hose - 0.6) * 4.5) : 1;
  const tri = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.11, 0);
    s.lineTo(0.06, 0.1);
    s.lineTo(0.06, -0.1);
    s.lineTo(-0.11, 0);
    return new THREE.ShapeGeometry(s);
  }, []);
  return (
    <group position={g.pos} scale={g.scale}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.14, 64]} />
        <meshStandardMaterial color="#C9CCD6" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.075]}>
        <circleGeometry args={[1.4, 64]} />
        <meshBasicMaterial map={face} />
      </mesh>
      {/* needle */}
      <group position={[0, 0, 0.1]} rotation={[0, 0, ang]}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.05, 1.0, 0.02]} />
          <meshBasicMaterial color={C.orange} />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.05, 32]} />
        <meshStandardMaterial color="#F4F1EC" />
      </mesh>
      {/* pump icon */}
      <group position={ICON_LOCAL}>
        <mesh position={[0, 0.02, 0]}>
          <planeGeometry args={[0.26, 0.34]} />
          <meshBasicMaterial color={C.offWhite} />
        </mesh>
        <mesh position={[0, 0.09, 0.002]}>
          <planeGeometry args={[0.17, 0.1]} />
          <meshBasicMaterial color="#0B1226" />
        </mesh>
        <mesh position={[0, -0.17, 0]}>
          <planeGeometry args={[0.34, 0.05]} />
          <meshBasicMaterial color={C.offWhite} />
        </mesh>
      </group>
      {/* hose */}
      <group position={[ICON_LOCAL.x, HOSE_LOCAL.y, HOSE_LOCAL.z]} scale={[hoseFlip, 1, 1]}>
        <mesh position={[0.17, 0.08, 0]}>
          <planeGeometry args={[0.035, 0.26]} />
          <meshBasicMaterial color={hoseOn > 0 ? C.blush : C.offWhite} />
        </mesh>
        <mesh position={[0.15, 0.21, 0]}>
          <planeGeometry args={[0.08, 0.035]} />
          <meshBasicMaterial color={hoseOn > 0 ? C.blush : C.offWhite} />
        </mesh>
      </group>
      {/* the arrow */}
      <mesh geometry={tri} position={ARROW_LOCAL} scale={1 + pulse * 0.45}>
        <meshBasicMaterial color={new THREE.Color(C.offWhite).lerp(new THREE.Color(C.orange), arrowOn)} />
      </mesh>
      {arrowOn > 0 ? (
        <mesh position={[ARROW_LOCAL.x, ARROW_LOCAL.y, ARROW_LOCAL.z - 0.005]} scale={1 + pulse * 0.9}>
          <ringGeometry args={[0.13, 0.155, 40]} />
          <meshBasicMaterial color={C.orange} transparent opacity={arrowOn * (1 - pulse) * 0.9} />
        </mesh>
      ) : null}
    </group>
  );
};

// ---------------- car ----------------
const Car: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const body = useMemo(() => roundedBoxGeometry(3.3, 0.62, 1.5, 0.2), []);
  const cabin = useMemo(() => roundedBoxGeometry(1.75, 0.62, 1.32, 0.22), []);
  const doorOn = prog(t, b.arrow + 2.6, b.arrow + 3.0) * (1 - prog(t, b.hose - 0.2, b.hose + 0.2));
  const doorPulse = doorOn * (0.5 + 0.5 * Math.sin((t - b.arrow) * 8));
  const wheels: [number, number][] = [
    [-1.05, 0.72],
    [1.05, 0.72],
    [-1.05, -0.72],
    [1.05, -0.72],
  ];
  return (
    <group position={CAR} rotation={[0, carYaw(t, b), 0]}>
      <mesh geometry={body} position={[0, -0.62, 0]}>
        <meshStandardMaterial color={C.orange} roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh geometry={cabin} position={[0.15, -0.05, 0]}>
        <meshStandardMaterial color="#1B2547" roughness={0.1} metalness={0.6} />
      </mesh>
      {/* headlights at the front (-x) */}
      {[0.45, -0.45].map((z) => (
        <mesh key={z} position={[-1.66, -0.55, z]}>
          <boxGeometry args={[0.04, 0.12, 0.32]} />
          <meshBasicMaterial color={C.offWhite} />
        </mesh>
      ))}
      {wheels.map(([x, z], i) => (
        <mesh key={i} position={[x, -0.87, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.33, 0.33, 0.26, 32]} />
          <meshStandardMaterial color="#0C1022" roughness={0.8} />
        </mesh>
      ))}
      {/* fuel door, rear left */}
      <mesh position={DOOR_LOCAL}>
        <boxGeometry args={[0.24, 0.22, 0.03]} />
        <meshStandardMaterial
          color={new THREE.Color("#D8431F").lerp(new THREE.Color(C.offWhite), doorOn)}
          emissive={C.orange}
          emissiveIntensity={doorPulse * 1.2}
        />
      </mesh>
    </group>
  );
};

// dots flowing from the arrow to the fuel door
const Beam: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const on = prog(t, b.arrow + 2.9, b.arrow + 3.3) * (1 - prog(t, b.hose - 0.4, b.hose));
  if (on <= 0) return null;
  const a = onGauge(t, b, ARROW_LOCAL);
  const d = doorWorld(t, b);
  const mid = a.clone().lerp(d, 0.5).add(V(0, 0.9, 0.6));
  const curve = new THREE.QuadraticBezierCurve3(a, mid, d);
  return (
    <group>
      {new Array(18).fill(0).map((_, i) => {
        const k = (i / 18 + (t * 0.6) % (1 / 18)) % 1;
        return (
          <mesh key={i} position={curve.getPoint(k)}>
            <sphereGeometry args={[0.03, 10, 10]} />
            <meshBasicMaterial color={C.orange} transparent opacity={on * (0.4 + 0.6 * k)} />
          </mesh>
        );
      })}
    </group>
  );
};

const FuelScene: React.FC<{ b: B; pose: (t: number) => Pose }> = ({ b, pose }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <SceneCanvas pose={pose}>
      <Studio floorY={-1.2} />
      <Car t={t} b={b} />
      <Gauge t={t} b={b} />
      <Beam t={t} b={b} />
    </SceneCanvas>
  );
};

export const FuelArrow: React.FC<ExplainerProps> = (props) => {
  const b = beats(props.timeline);
  const pose = fuelPose(b);
  const labels: PinnedLabel[] = [
    { from: b.arrow + 3.1, to: b.hose - 0.2, text: "fuel door", at: (t) => doorWorld(t, b), accent: true },
    { from: b.hose + 0.9, to: b.inventor - 0.2, text: "not a clue", at: (t) => onGauge(t, b, HOSE_LOCAL.clone().add(V(0.17, 0.1, 0))) },
  ];
  return (
    <Explainer
      {...props}
      scene={<FuelScene b={b} pose={pose} />}
      pose={pose}
      hook={["Which side is", "your [fuel cap] on?"]}
      question={["Which way does", "yours point?"]}
      labels={labels}
      extras={(t) => <FactCard t={t} from={b.inventor + 0.8} to={b.outro + 0.4} big="1986" small="Jim Moylan · Ford designer" top={1250} />}
    />
  );
};
