import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { Move, Pose, SceneCanvas, Studio, V, chainCamera } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

type B = Record<"hook" | "notOne" | "snap" | "sting" | "fits" | "tubes" | "clutch" | "same" | "bonus" | "outro", number>;
const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  notOne: beatOf(tl, "notOne"),
  snap: beatOf(tl, "snap"),
  sting: beatOf(tl, "sting"),
  fits: beatOf(tl, "fits"),
  tubes: beatOf(tl, "tubes"),
  clutch: beatOf(tl, "clutch"),
  same: beatOf(tl, "same"),
  bonus: beatOf(tl, "bonus"),
  outro: beatOf(tl, "outro"),
});

// ---- a generic 2x4 brick (proportions of the classic 8 mm system) ----
const P = 0.8; // stud pitch
const BW = 2 * P; // 1.6
const BL = 4 * P; // 3.2
const BH = 0.96;
const WALL = 0.12;
const STUD_R = 0.24;
const STUD_H = 0.17;
const STUDS: [number, number][] = [-0.4, 0.4].flatMap((x) => [-1.2, -0.4, 0.4, 1.2].map((z) => [x, z] as [number, number]));
const TUBES = [-0.8, 0, 0.8];
const FLOOR = -1.2;
const BASE_Y = FLOOR + BH / 2;

const Brick: React.FC<{
  color: string;
  pos: THREE.Vector3;
  rot?: [number, number, number];
  opacity?: number;
  tubeGlow?: number;
  studGlow?: number;
}> = ({ color, pos, rot = [0, 0, 0], opacity = 1, tubeGlow = 0, studGlow = 0 }) => {
  const mat = (c: string, glow = 0) => (
    <meshStandardMaterial
      color={glow > 0 ? new THREE.Color(c).lerp(new THREE.Color(C.orange), glow) : c}
      emissive={C.orange}
      emissiveIntensity={glow * 0.6}
      roughness={0.32}
      transparent={opacity < 1}
      opacity={opacity}
      side={THREE.DoubleSide}
      depthWrite={opacity >= 1}
    />
  );
  const inner = new THREE.Color(color).multiplyScalar(0.7).getStyle();
  return (
    <group position={pos} rotation={rot}>
      {/* top plate */}
      <mesh position={[0, BH / 2 - WALL / 2, 0]}>
        <boxGeometry args={[BW, WALL, BL]} />
        {mat(color)}
      </mesh>
      {/* walls (the brick is hollow underneath) */}
      {[-1, 1].map((s) => (
        <mesh key={`l${s}`} position={[s * (BW / 2 - WALL / 2), -WALL / 2, 0]}>
          <boxGeometry args={[WALL, BH - WALL, BL]} />
          {mat(color)}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`s${s}`} position={[0, -WALL / 2, s * (BL / 2 - WALL / 2)]}>
          <boxGeometry args={[BW - WALL * 2, BH - WALL, WALL]} />
          {mat(color)}
        </mesh>
      ))}
      {/* studs */}
      {STUDS.map(([x, z], i) => (
        <mesh key={i} position={[x, BH / 2 + STUD_H / 2, z]}>
          <cylinderGeometry args={[STUD_R, STUD_R, STUD_H, 32]} />
          {mat(color, studGlow)}
        </mesh>
      ))}
      {/* hollow tubes underneath */}
      {TUBES.map((z, i) => (
        <group key={i} position={[0, -WALL / 2, z]}>
          <mesh>
            <cylinderGeometry args={[0.325, 0.325, BH - WALL, 32, 1, true]} />
            {mat(inner, tubeGlow)}
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.24, 0.24, BH - WALL, 32, 1, true]} />
            {mat(inner, tubeGlow)}
          </mesh>
          <mesh position={[0, -(BH - WALL) / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.24, 0.325, 32]} />
            {mat(inner, tubeGlow)}
          </mesh>
        </group>
      ))}
    </group>
  );
};

const OLD = "#E6DBC3"; // aged cream, the 1958 brick
const NEW = C.orange; // today's brick

// ---- choreography ----
const topBrick = (t: number, b: B) => {
  // floats above, lowers on "let's try", clicks on the sting, lifts + flips to show tubes, back down
  const lower = prog(t, b.snap, b.sting, Easing.in(Easing.cubic));
  const lift = prog(t, b.tubes + 0.3, b.tubes + 1.4) * (1 - prog(t, b.clutch - 0.2, b.clutch + 0.6));
  const y0 = BASE_Y + BH + 1.6;
  const ySeat = BASE_Y + BH;
  let y = interpolate(lower, [0, 1], [y0, ySeat]);
  y += lift * 2.2;
  const flip = lift * Math.PI;
  const bob = (1 - lower) * Math.sin(t * 2) * 0.08;
  return { pos: V(0, y + bob, 0), rot: [flip, (1 - lower) * Math.sin(t * 0.8) * 0.25, 0] as [number, number, number] };
};

const stackBricks = [
  { color: C.navy, k: 0 },
  { color: C.blush, k: 1 },
  { color: C.offWhite, k: 2 },
];

const randAt = (n: number) => {
  const x = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return x - Math.floor(x);
};

export const legoPose = (b: B) => (t: number): Pose => {
  const moves: Move[] = [
    { from: 0, to: 0.8, pos: V(6.4, 3.4, 9.6), target: V(0, 0.3, 0), ease: Easing.bezier(0.22, 1, 0.36, 1) },
    { from: 0.8, to: b.sting, pos: V(5.4, 2.6, 8.2), target: V(0, 0.0, 0) },
    { from: b.fits, to: b.tubes, pos: V(-5.6, 2.6, 7.6), target: V(0, -0.2, 0) },
    { from: b.tubes + 0.2, to: b.tubes + 1.4, pos: V(3.0, 6.6, 5.2), target: V(0, 2.3, 0) },
    { from: b.clutch - 0.1, to: b.clutch + 1.0, pos: V(4.6, 1.8, 6.8), target: V(0, -0.1, 0) },
    { from: b.same, to: b.same + 2.0, pos: V(6.0, 3.0, 9.0), target: V(0, 1.2, 0) },
    { from: b.bonus - 0.1, to: b.bonus + 1.0, pos: V(7.0, 3.6, 10.5), target: V(0, 1.6, 0) },
    { from: b.outro, to: b.outro + 1.6, pos: V(0, 4, 18), target: V(0, 1, 0) },
  ];
  return chainCamera(t, { pos: V(7, 4, 14), target: V(0, 0.3, 0), fov: 40 }, moves, b.sting);
};

const LegoScene: React.FC<{ b: B; pose: (t: number) => Pose }> = ({ b, pose }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const top = topBrick(t, b);
  const xray = prog(t, b.clutch + 0.6, b.clutch + 1.1) * (1 - prog(t, b.same, b.same + 0.5));
  const tubeGlow = prog(t, b.tubes + 1.2, b.tubes + 1.6) * (1 - prog(t, b.same, b.same + 0.4));
  const studGlow = prog(t, b.clutch + 1.0, b.clutch + 1.4) * (1 - prog(t, b.same, b.same + 0.4));
  const hideMain = prog(t, b.bonus - 0.2, b.bonus + 0.3);
  const bonusOn = prog(t, b.bonus, b.bonus + 0.4);
  return (
    <SceneCanvas pose={pose}>
      <Studio floorY={FLOOR} />
      {hideMain < 1 ? (
        <group scale={1 - hideMain} position={[0, 0, 0]}>
          <Brick color={OLD} pos={V(0, BASE_Y, 0)} opacity={1 - xray * 0.75} studGlow={studGlow} />
          <Brick color={NEW} pos={top.pos} rot={top.rot} opacity={1 - xray * 0.75} tubeGlow={tubeGlow} />
          {stackBricks.map((s) => {
            const k = prog(t, b.same + 0.6 + s.k * 0.7, b.same + 1.2 + s.k * 0.7, Easing.in(Easing.cubic));
            if (k <= 0) return null;
            const seat = BASE_Y + BH * (2 + s.k);
            return <Brick key={s.k} color={s.color} pos={V(0, interpolate(k, [0, 1], [seat + 3, seat]), 0)} />;
          })}
        </group>
      ) : null}
      {bonusOn > 0
        ? new Array(6).fill(0).map((_, i) => {
            // a new random (but valid-looking) stack about 4 times a second
            const n = Math.floor((t - b.bonus) * 4);
            const turn = randAt(n * 7 + i) > 0.6 && i > 0;
            const dz = i === 0 ? 0 : (Math.floor(randAt(n * 13 + i) * 5) - 2) * 0.4;
            const dx = i === 0 ? 0 : (Math.floor(randAt(n * 17 + i) * 3) - 1) * 0.4;
            const drop = prog(t, b.bonus + i * 0.08, b.bonus + 0.3 + i * 0.08);
            return (
              <Brick
                key={i}
                color={i % 2 ? C.orange : "#FF7A55"}
                pos={V(dx, BASE_Y + i * BH + (1 - drop) * 2, dz)}
                rot={[0, turn ? Math.PI / 2 : 0, 0]}
              />
            );
          })
        : null}
    </SceneCanvas>
  );
};

export const Lego1958: React.FC<ExplainerProps> = (props) => {
  const b = beats(props.timeline);
  const pose = legoPose(b);
  const labels: PinnedLabel[] = [
    { from: 0.6, to: b.sting, text: "1958", at: () => V(BW / 2, BASE_Y, 0) },
    { from: 0.9, to: b.sting, text: "today", at: (t) => topBrick(t, b).pos.clone().add(V(BW / 2, 0, 0)), accent: true },
    { from: b.tubes + 1.5, to: b.clutch, text: "hollow tubes", at: (t) => topBrick(t, b).pos.clone().add(V(0, 0.35, 0)), accent: true },
    { from: b.clutch + 1.3, to: b.same - 0.1, text: "studs", at: () => V(0.4, BASE_Y + BH / 2 + STUD_H, 1.2) },
  ];
  return (
    <Explainer
      {...props}
      scene={<LegoScene b={b} pose={pose} />}
      pose={pose}
      hook={["Will a LEGO brick", "from [1958] fit", "one made today?"]}
      question={["What was your", "first LEGO set?"]}
      labels={labels}
      extras={(t) => (
        <>
          <FactCard t={t} from={b.notOne + 0.2} to={b.snap} big="68 years" bigSize={150} small="1958 → 2026" top={1300} />
          <FactCard t={t} from={b.bonus + 2.0} to={b.outro + 0.3} big="915,103,765" bigSize={120} small="ways to combine six 2×4 bricks of one colour" top={1380} />
        </>
      )}
    />
  );
};
