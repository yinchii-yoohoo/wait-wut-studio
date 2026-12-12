// Exploded-view demo (v2 look, 13 Dec 2026): a click pen, built in code.
// Click -> slow motion, camera swings round -> pen comes apart with thin labels -> snaps back -> pen tips
// over onto the desk and the action carries on. Shows the parts in src/common/exploded.tsx working
// together; copy the pattern for real videos (guidebook section 18).
import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { CLOSE, ExplodePart, ExplodedView, explodeLabels, orbitBlend, slowmo } from "../common/exploded";
import { Explainer, ExplainerProps } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys } from "../common/three";
import { Line, Timeline } from "../common/timeline";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ---- a hand-made timeline (no voice in the demo; captions still show the v2 text style)
const words = (say: string, a: number, b: number) => {
  const ws = say.split(" ");
  const d = (b - a) / ws.length;
  return ws.map((w, i) => ({ text: w, start: a + i * d, end: a + (i + 1) * d - 0.03 }));
};
const line = (id: string, say: string, a: number, b: number, captions = true, emph: string[] = []): Line => ({
  id, say, start: a, end: b, pos: "top", captions, emph, words: captions ? words(say, a, b) : [],
});
export const DEMO_TIMELINE: Timeline = {
  seconds: 7.5,
  lines: [
    line("hook", "Click. Click.", 0, 1.2, false),
    line("explode", "A tiny cam turns one notch every click.", 1.45, 3.7, true, ["cam"]),
    line("assemble", "That notch holds the tip out.", 4.1, 5.5, true, ["holds"]),
  ],
};
// SFX for the demo, made with: python music/compose.py --sfx --seconds 7.5 --out public/audio/explode-demo-sfx.wav
//   --hits 0.62:part,1.45:explode,1.75:part*0.5,1.82:part*0.5,1.89:part*0.5,1.96:part*0.5,4.52:assemble,4.55:click-firm,5.5:land,5.62:drop*0.5

// ---- the pen, assembled along +Y, tip at y = 0, 1.4 long (1 unit = 10 cm)
const mat = {
  navy: <meshPhysicalMaterial color={C.navy} roughness={0.28} clearcoat={0.8} clearcoatRoughness={0.2} />,
  orange: <meshPhysicalMaterial color={C.orange} roughness={0.35} clearcoat={0.5} />,
  metal: <meshStandardMaterial color="#C9CED6" metalness={1} roughness={0.22} />,
  clear: <meshPhysicalMaterial color="#BFD9F2" roughness={0.08} transparent opacity={0.28} clearcoat={1} depthWrite={false} />,
  grip: <meshStandardMaterial color="#1E2A4A" roughness={0.85} />,
  white: <meshStandardMaterial color="#F3F4F6" roughness={0.45} />,
  ink: <meshStandardMaterial color="#2F6FD6" roughness={0.4} />,
};

const Spring: React.FC = () => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 9, h = 0.13, r = 0.026;
    for (let i = 0; i <= turns * 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pts.push(V(Math.cos(a) * r, (i / (turns * 24)) * h, Math.sin(a) * r));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, 0.0045, 6);
  }, []);
  return <mesh geometry={geo}>{mat.metal}</mesh>;
};

const Cam: React.FC = () => (
  <group>
    <mesh>
      <cylinderGeometry args={[0.03, 0.03, 0.1, 24]} />
      {mat.white}
    </mesh>
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return (
        <mesh key={i} position={[Math.cos(a) * 0.03, -0.055, Math.sin(a) * 0.03]} rotation={[0, -a, Math.PI / 4]}>
          <boxGeometry args={[0.014, 0.014, 0.012]} />
          {mat.white}
        </mesh>
      );
    })}
  </group>
);

const PARTS = (press: number, tipOut: number): ExplodePart[] => [
  {
    id: "button",
    node: (
      <mesh position={[0, 1.36 - press * 0.04, 0]}>
        <cylinderGeometry args={[0.033, 0.036, 0.14, 24]} />
        {mat.orange}
      </mesh>
    ),
    offset: V(0, 0.45, 0),
    label: "Push button",
    anchor: V(0.03, 1.38, 0),
  },
  {
    id: "cam",
    node: <group position={[0, 1.24 - press * 0.04, 0]}><Cam /></group>,
    offset: V(0.22, 0.28, 0),
    spin: Math.PI / 4,
    label: "Rotating cam",
    anchor: V(0.03, 1.24, 0),
    accent: true,
  },
  {
    id: "upper",
    node: (
      <group>
        <mesh position={[0, 1.04, 0]}>
          <cylinderGeometry args={[0.056, 0.056, 0.5, 32]} />
          {mat.navy}
        </mesh>
        <mesh position={[0, 1.08, 0.066]}>
          <boxGeometry args={[0.022, 0.36, 0.012]} />
          {mat.metal}
        </mesh>
      </group>
    ),
    offset: V(0, 0.14, 0),
  },
  {
    id: "refill",
    node: (
      <group position={[0, -tipOut * 0.05, 0]}>
        <mesh position={[0, 0.66, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 1.04, 16]} />
          {mat.white}
        </mesh>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.7, 12]} />
          {mat.ink}
        </mesh>
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.016, 0.006, 0.08, 16]} />
          {mat.metal}
        </mesh>
      </group>
    ),
    offset: V(-0.26, 0.02, 0),
    label: "Ink refill",
    anchor: V(-0.016, 0.8, 0),
  },
  {
    id: "spring",
    node: <group position={[0, 0.17, 0]}><Spring /></group>,
    offset: V(0.22, -0.12, 0),
    label: "Spring",
    anchor: V(0.03, 0.24, 0),
  },
  {
    id: "lower",
    node: (
      <group>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.056, 0.056, 0.58, 32]} />
          {mat.clear}
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <cylinderGeometry args={[0.059, 0.059, 0.22, 32]} />
          {mat.grip}
        </mesh>
      </group>
    ),
    offset: V(0, -0.16, 0),
  },
  {
    id: "nose",
    node: (
      <mesh position={[0, 0.145, 0]}>
        <cylinderGeometry args={[0.052, 0.02, 0.15, 32]} />
        {mat.metal}
      </mesh>
    ),
    offset: V(0, -0.32, 0),
  },
];

// ---- timing
const EX = { at: 1.45, back: 4.1 };
const PEN_C = V(0, 1.05, 0); // centre of the upright pen (orbit focus)
const FALL = 5.05; // pen starts to tip over (real time)

const press = (t: number) => interpolate(t, [0.5, 0.6, 0.72], [0, 1, 0], clamp);
const tip = (t: number) => interpolate(t, [0.55, 0.62], [0, 1], clamp);
const fallAngle = (t: number) => {
  // gravity-like ease in, a little bounce on landing
  const u = interpolate(t, [FALL, FALL + 0.45], [0, 1], clamp);
  const a = (Math.PI / 2) * u * u;
  const bounce = Math.sin(interpolate(t, [FALL + 0.45, FALL + 0.85], [0, Math.PI], clamp)) * 0.06;
  return a - bounce;
};
const roll = (t: number) => interpolate(t, [FALL + 0.4, FALL + 2.4], [0, 0.55], { ...clamp, easing: Easing.out(Easing.quad) });

// the pen turns slowly on its stand; slow motion around the exploded view
const sceneTime = (t: number) => slowmo(t, EX.at - 0.35, EX.back + CLOSE + 0.25, 0.18);
const spinY = (t: number) => 0.6 + sceneTime(t) * 0.35;

/** local pen point -> world, for labels (the pen is upright while it is apart) */
const toWorld = (local: THREE.Vector3, t: number) => local.clone().applyAxisAngle(V(0, 1, 0), spinY(t));

const mainPose = (t: number): Pose => {
  const keys = movesToKeys({ pos: V(1.0, 1.25, 3.6), target: V(0, 0.95, 0) }, [
    { from: 0, to: 1.3, pos: V(0.75, 1.15, 3.1), target: V(0, 0.9, 0) },
    { from: 4.7, to: 6.3, pos: V(1.4, 1.3, 3.5), target: V(1.25, 0.15, 0) },
  ]);
  const p = float(keysPose(t, keys), t);
  return { pos: p.pos, target: p.target, fov: 38 };
};
const pose = (t: number) => orbitBlend(mainPose(t), t, EX, PEN_C, { radius: 4.3, startAngle: 0.45, sweep: 1.1, height: 0.2, lift: 0.4 });

const Desk: React.FC = () => (
  <>
    <color attach="background" args={["#DCEBF6"]} />
    <fog attach="fog" args={["#DCEBF6", 5, 13]} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[200, 200]} />
      <meshStandardMaterial color="#E2D3BC" roughness={0.9} />
    </mesh>
    <hemisphereLight args={["#FFFFFF", "#D9CDBB", 0.75]} />
    <directionalLight position={[2.5, 5, 3]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} />
  </>
);

const Scene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const parts = PARTS(press(t), tip(t));
  return (
    <SceneCanvas pose={pose} shadows env={0.55}>
      <Desk />
      {/* pivot on the tip so the pen can tip over; after landing it rolls along the desk */}
      <group position={[roll(t), -0.05 + 0.11 * Math.min(1, fallAngle(t) / (Math.PI / 2)), 0]} rotation={[0, 0, -fallAngle(t)]}>
        <group rotation={[0, spinY(t), 0]}>
          <ExplodedView t={t} timing={EX} parts={parts} />
        </group>
      </group>
    </SceneCanvas>
  );
};

export const ExplodeDemo: React.FC<ExplainerProps> = (props) => {
  const labels = explodeLabels(PARTS(0, 1), EX, toWorld);
  return (
    <Explainer
      {...props}
      timeline={props.timeline ?? DEMO_TIMELINE}
      scene={<Scene />}
      pose={pose}
      hook={["Click. Click.", "So what [holds] the tip out?"]}
      question={["", ""]}
      labels={labels}
    />
  );
};
