import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { Move, Pose, SceneCanvas, Studio, V, chainCamera, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

type B = Record<"hook" | "notOne" | "sting" | "wood" | "wheels" | "button" | "who" | "demo" | "outro", number>;
const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  notOne: beatOf(tl, "notOne"),
  sting: beatOf(tl, "sting"),
  wood: beatOf(tl, "wood"),
  wheels: beatOf(tl, "wheels"),
  button: beatOf(tl, "button"),
  who: beatOf(tl, "who"),
  demo: beatOf(tl, "demo"),
  outro: beatOf(tl, "outro"),
});

const FLOOR = -1.05;
const MOUSE_H = 0.7;
const REST_Y = FLOOR + MOUSE_H / 2;
const WHEEL_A = V(-0.2, -0.33, 0.12); // rolls side to side (x)
const WHEEL_B = V(0.18, -0.33, -0.22); // rolls up and down (z)
const BUTTON = V(0.18, 0.36, -0.36);

// flipped upside down during the wheels beat
const flipAt = (t: number, b: B) => prog(t, b.wheels - 0.2, b.wheels + 0.9) * (1 - prog(t, b.button - 0.3, b.button + 0.5));
const woodX = (t: number, b: B) => interpolate(prog(t, b.demo + 1.2, b.demo + 2.4), [0, 1], [0, -0.85]);
const mouseTransform = (t: number, b: B) => {
  const f = flipAt(t, b);
  return { pos: V(woodX(t, b), REST_Y + Math.sin(f * Math.PI) * 0.35 + f * 0.75, 0), rotX: f * Math.PI };
};
const onMouse = (t: number, b: B, local: THREE.Vector3) => {
  const m = mouseTransform(t, b);
  return local.clone().applyAxisAngle(V(1, 0, 0), m.rotX).add(m.pos);
};

export const mousePose = (b: B) => (t: number): Pose => {
  const moves: Move[] = [
    { from: 0, to: 0.8, pos: V(2.4, 0.9, 4.4), target: V(0, -0.8, 0), ease: Easing.bezier(0.22, 1, 0.36, 1) },
    { from: 0.8, to: b.sting, pos: V(1.8, 0.6, 3.7), target: V(0, -0.75, 0) },
    { from: b.wood, to: b.wheels - 0.1, pos: V(-2.3, 0.8, 3.6), target: V(0, -0.75, 0) },
    { from: b.wheels - 0.1, to: b.wheels + 1.0, pos: V(0.3, 2.7, 3.4), target: V(0, 0.15, 0) },
    { from: b.button - 0.2, to: b.button + 0.8, pos: V(1.2, 1.5, 2.9), target: V(0.1, -0.6, -0.2) },
    { from: b.who - 0.1, to: b.who + 1.0, pos: V(-1.2, 0.5, 4.6), target: V(0, -0.65, 0) },
    { from: b.demo + 1.0, to: b.demo + 2.4, pos: V(0, 0.7, 5.0), target: V(0, -0.65, 0) },
    { from: b.outro, to: b.outro + 1.6, pos: V(0, 1.6, 11), target: V(0, -0.5, 0) },
  ];
  return chainCamera(t, { pos: V(2.6, 1.0, 8), target: V(0, -0.7, 0), fov: 40 }, moves, b.sting);
};

const woodTexture = () => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#B06A36";
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    const y0 = (i / 70) * 512;
    x.strokeStyle = i % 3 === 0 ? "rgba(90,45,18,0.55)" : "rgba(214,150,96,0.35)";
    x.lineWidth = 1 + (i % 4);
    x.beginPath();
    for (let px = 0; px <= 512; px += 8) {
      const yy = y0 + Math.sin(px * 0.018 + i * 1.7) * 6 + Math.sin(px * 0.05 + i) * 2;
      if (px === 0) x.moveTo(px, yy);
      else x.lineTo(px, yy);
    }
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const Arrow2: React.FC<{ axis: "x" | "z"; pos: THREE.Vector3; on: number }> = ({ axis, pos, on }) => {
  if (on <= 0) return null;
  const r = axis === "x" ? [0, 0, -Math.PI / 2] : [Math.PI / 2, 0, 0];
  const r2 = axis === "x" ? [0, 0, Math.PI / 2] : [-Math.PI / 2, 0, 0];
  const d = 0.33;
  const off = axis === "x" ? V(d, 0, 0) : V(0, 0, d);
  return (
    <group position={pos}>
      <mesh position={off} rotation={r as [number, number, number]}>
        <coneGeometry args={[0.06, 0.14, 16]} />
        <meshBasicMaterial color={C.orange} transparent opacity={on} />
      </mesh>
      <mesh position={off.clone().negate()} rotation={r2 as [number, number, number]}>
        <coneGeometry args={[0.06, 0.14, 16]} />
        <meshBasicMaterial color={C.orange} transparent opacity={on} />
      </mesh>
    </group>
  );
};

const WoodMouse: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const tex = useMemo(woodTexture, []);
  const geo = useMemo(() => roundedBoxGeometry(1.0, MOUSE_H, 1.35, 0.12), []);
  const cable = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([V(0, -0.15, -0.68), V(0, -0.3, -1.1), V(0.3, -0.34, -1.8), V(-0.4, -0.34, -2.8), V(0.2, -0.34, -4)]);
    return new THREE.TubeGeometry(curve, 64, 0.035, 10, false);
  }, []);
  const m = mouseTransform(t, b);
  // material story: dark silhouette -> plastic? -> metal? -> wood!
  const plastic = t >= b.notOne + 0.05 && t < b.notOne + 0.75;
  const metal = t >= b.notOne + 0.75 && t < b.sting;
  const woodOn = prog(t, b.sting + 0.1, b.sting + 0.5);
  const silhouette = t < b.notOne + 0.05;
  const wheelsOn = prog(t, b.wheels + 0.8, b.wheels + 1.2) * (1 - prog(t, b.button - 0.4, b.button));
  const spinA = wheelsOn * t * 6;
  const buttonOn = prog(t, b.button + 0.6, b.button + 1.0) * (1 - prog(t, b.who, b.who + 0.4));
  const press = buttonOn * Math.max(0, Math.sin((t - b.button) * 10)) * 0.02;
  const genericColor = silhouette ? "#10162E" : plastic ? "#F4F1EC" : "#C9CCD6";
  return (
    <group position={m.pos} rotation={[m.rotX, 0, 0]}>
      {woodOn < 1 ? (
        <mesh geometry={geo}>
          <meshStandardMaterial
            color={genericColor}
            metalness={metal ? 0.95 : 0.05}
            roughness={metal ? 0.22 : plastic ? 0.25 : 0.6}
            transparent
            opacity={1 - woodOn}
          />
        </mesh>
      ) : null}
      {woodOn > 0 ? (
        <mesh geometry={geo}>
          <meshStandardMaterial map={tex} roughness={0.75} transparent opacity={woodOn} />
        </mesh>
      ) : null}
      {/* button */}
      <mesh position={[BUTTON.x, BUTTON.y - press, BUTTON.z]}>
        <boxGeometry args={[0.28, 0.06, 0.22]} />
        <meshStandardMaterial color={buttonOn > 0 ? C.orange : "#D9D4CC"} emissive={C.orange} emissiveIntensity={buttonOn * 0.5} />
      </mesh>
      {/* wheels underneath, in slots */}
      <mesh position={[WHEEL_A.x, -0.352, WHEEL_A.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.44, 0.1]} />
        <meshBasicMaterial color="#2A1608" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[WHEEL_B.x, -0.352, WHEEL_B.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.1, 0.44]} />
        <meshBasicMaterial color="#2A1608" side={THREE.DoubleSide} />
      </mesh>
      <group position={WHEEL_A}>
        <mesh rotation={[Math.PI / 2, 0, spinA]}>
          <cylinderGeometry args={[0.17, 0.17, 0.035, 32]} />
          <meshStandardMaterial color="#D6D9E0" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>
      <group position={WHEEL_B}>
        <mesh rotation={[spinA, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.17, 0.17, 0.035, 32]} />
          <meshStandardMaterial color="#D6D9E0" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>
      <Arrow2 axis="x" pos={WHEEL_A.clone().add(V(0, -0.2, 0))} on={wheelsOn} />
      <Arrow2 axis="z" pos={WHEEL_B.clone().add(V(0, -0.2, 0))} on={wheelsOn} />
      {/* cable stays on the desk (undo the flip so it doesn't fly) */}
      <mesh geometry={cable} visible={m.rotX < 0.05}>
        <meshStandardMaterial color="#2B2F3A" roughness={0.7} />
      </mesh>
    </group>
  );
};

const ModernMouse: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const k = prog(t, b.demo + 1.2, b.demo + 2.4, Easing.out(Easing.cubic));
  if (k <= 0) return null;
  return (
    <group position={[interpolate(k, [0, 1], [3.5, 0.85]), FLOOR + 0.3, 0]} rotation={[0, interpolate(k, [0, 1], [-1.2, -0.15]), 0]}>
      <mesh scale={[0.55, 0.32, 0.85]}>
        <sphereGeometry args={[1, 48, 32]} />
        <meshStandardMaterial color={C.offWhite} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.3, -0.35]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, 0.06, 24]} />
        <meshStandardMaterial color="#1B2547" />
      </mesh>
      <mesh position={[0, 0.25, -0.15]} rotation={[-0.55, 0, 0]}>
        <boxGeometry args={[0.012, 0.01, 0.8]} />
        <meshBasicMaterial color="#B9B4AC" />
      </mesh>
    </group>
  );
};

const MouseScene: React.FC<{ b: B; pose: (t: number) => Pose }> = ({ b, pose }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // a spotlight cone feel for the "mystery" opening
  const spot = 1 - prog(t, b.sting, b.sting + 0.4);
  return (
    <SceneCanvas pose={pose}>
      <Studio floorY={FLOOR} />
      <spotLight position={[0, 3, 1]} angle={0.5} penumbra={0.6} intensity={30 * spot} color={C.blush} />
      <WoodMouse t={t} b={b} />
      <ModernMouse t={t} b={b} />
    </SceneCanvas>
  );
};

export const WoodenMouse: React.FC<ExplainerProps> = (props) => {
  const b = beats(props.timeline);
  const pose = mousePose(b);
  const labels: PinnedLabel[] = [
    { from: b.wood + 0.8, to: b.wheels - 0.2, text: "redwood", at: (t) => onMouse(t, b, V(0.5, 0.2, 0.3)), accent: true },
    { from: b.wheels + 1.2, to: b.button - 0.3, text: "side to side", at: (t) => onMouse(t, b, WHEEL_A.clone().add(V(-0.3, -0.2, 0))) },
    { from: b.wheels + 2.4, to: b.button - 0.3, text: "up and down", at: (t) => onMouse(t, b, WHEEL_B.clone().add(V(0, -0.2, -0.35))) },
    { from: b.button + 0.7, to: b.who - 0.1, text: "the only button", at: (t) => onMouse(t, b, BUTTON), accent: true },
    { from: b.demo + 2.4, to: b.outro, text: "1964", at: (t) => onMouse(t, b, V(0, 0.4, 0)) },
    { from: b.demo + 2.6, to: b.outro, text: "today", at: () => V(0.85, FLOOR + 0.62, 0) },
  ];
  return (
    <Explainer
      {...props}
      scene={<MouseScene b={b} pose={pose} />}
      pose={pose}
      hook={["What was the first", "computer mouse", "[made of?]"]}
      question={["What's the oldest gadget", "you still use?"]}
      labels={labels}
      extras={(t) => (
        <>
          <FactCard t={t} from={b.who + 0.3} to={b.demo - 0.1} big="Engelbart + English" bigSize={92} small="the idea · the build · SRI" top={1290} />
          <FactCard t={t} from={b.demo + 0.1} to={b.demo + 2.2} big="1968" small="first shown to the public" top={1290} />
        </>
      )}
    />
  );
};
