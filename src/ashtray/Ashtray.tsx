// "Why do planes still have ashtrays?" in the plane-window-v3 pattern (docs/GUIDEBOOK.md):
// our Blender airliner in the sky -> zoom into a rear window and dolly through -> down the aisle to the
// toilet door: no-smoking sign + ashtray -> "Wait… Wut?!" -> hologram door + the rule card ->
// 2D in code: cigarette in the bin = fire, in the ashtray = safe -> back in the cabin, "1990" ->
// pull back out of the window, the plane flies on -> end card.
// Units: exterior in plane scene units (M_PER_UNIT), cabin and hologram in METRES.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { SAFE } from "../common/Captions";
import { Clouds, DaySky, HOLO, HoloEnv, HoloShape } from "../common/env";
import { AIRPLANE, BlenderAirplane, M_PER_UNIT } from "../common/airplane3d";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, logZoom, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "door" | "tiny" | "tease" | "sting" | "rule" | "even" | "reason" | "safe" | "history" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  door: beatOf(tl, "door"),
  tiny: beatOf(tl, "tiny"),
  tease: beatOf(tl, "tease"),
  sting: beatOf(tl, "sting"),
  rule: beatOf(tl, "rule"),
  even: beatOf(tl, "even"),
  reason: beatOf(tl, "reason"),
  safe: beatOf(tl, "safe"),
  history: beatOf(tl, "history"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

// ---------------- worlds and cuts ----------------
const XF = 0.32;
type World = "ext" | "cabin" | "holo" | "reason" | "cabin2" | "ext2";
export const cuts = (b: B) => ({
  toCabin: b.door + 2.6,
  toHolo: b.sting + 0.45,
  toReason: b.reason - 0.1,
  toCabin2: b.history - 0.2,
  toExt2: b.outro - 0.35,
});
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "ext", a: -1 },
    { w: "cabin", a: c.toCabin },
    { w: "holo", a: c.toHolo },
    { w: "reason", a: c.toReason },
    { w: "cabin2", a: c.toCabin2 },
    { w: "ext2", a: c.toExt2 },
  ];
};
const worldAt = (t: number, b: B): World => {
  let w: World = "ext";
  for (const x of segments(b)) if (t >= x.a) w = x.w;
  return w;
};

// ---------------- exterior: our airliner, zoom into the last cabin window ----------------
// bird's-eye opening (owner, 6 Dec: not the plane-window angle): the plane flies nose-up the tall frame
const PLANE_ROT: [number, number, number] = [0, 0, 0];
const WIN_R = 1.894 / M_PER_UNIT;
const planeWorld = (local: THREE.Vector3) => local.clone().applyEuler(new THREE.Euler(...PLANE_ROT));
const REAR_X = AIRPLANE.windowXs[AIRPLANE.windowXs.length - 1];
export const WIN = planeWorld(V(REAR_X, AIRPLANE.windowY, WIN_R));
const WIN_N = planeWorld(V(0, 0.3, 0.95).normalize());
const flyAway = (t: number, b: B) => {
  const k = t >= cuts(b).toExt2 + 1.2 ? prog(t, cuts(b).toExt2 + 1.2, b.end, Easing.in(Easing.quad)) : 0;
  return V(k * 26, 0, 0);
};
export const Exterior: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const ring = prog(t, b.door + 0.2, b.door + 0.6) * (1 - prog(t, cuts(b).toCabin - 0.5, cuts(b).toCabin));
  const pulse = ((t * 1.6) % 1 + 1) % 1;
  const o = flyAway(t, b);
  const bobY = Math.sin(t * 0.8) * 0.06 * (1 - prog(t, b.door - 0.6, b.door + 0.4));
  return (
    <>
      <DaySky />
      {/* far below: blue sea under scattered clouds, so the bird's-eye view reads as altitude */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -45, 0]}>
        <planeGeometry args={[700, 700]} />
        <meshBasicMaterial color="#4C9BD6" />
      </mesh>
      <Clouds center={V(0, -7, 0)} area={[90, 2, 60]} speed={-0.9} scale={2.2} seed={7} count={22} />
      <Clouds center={V(0, -14, 0)} area={[130, 3, 90]} speed={-0.6} scale={3.6} seed={40} count={30} />
      <group position={[o.x, o.y + bobY, o.z]}>
        <group rotation={PLANE_ROT}>
          <BlenderAirplane controls={{ gear: 1 }} fanSpin={t * 5} />
        </group>
        {ring > 0 ? (
          <mesh position={WIN.clone().add(WIN_N.clone().multiplyScalar(0.02))} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), WIN_N)} scale={1 + pulse * 0.5}>
            <torusGeometry args={[0.16, 0.014, 12, 48]} />
            <meshBasicMaterial color={C.orange} transparent opacity={ring * (1 - pulse * 0.7)} />
          </mesh>
        ) : null}
      </group>
    </>
  );
};
const extPose = (b: B) => {
  const c = cuts(b);
  // straight down from above, nose to the top of the frame; then swing down beside the tail
  const keys = movesToKeys({ pos: V(-5.5, 36, 0.01), target: V(1.2, 0, 0) }, [
    { from: 0, to: b.door, pos: V(-4.5, 29, 0.6), target: V(0.9, 0, 0) },
    { from: b.door, to: b.door + 1.4, pos: V(REAR_X - 1.6, 2.4, 6.8), target: V(REAR_X + 0.3, 0.2, 0), ease: Easing.inOut(Easing.cubic) },
  ]);
  const zs = b.door + 1.4;
  const ze = c.toCabin + XF;
  const out0 = c.toExt2 - XF;
  const outEnd = c.toExt2 + 2.8;
  return (t: number): Pose => {
    if (t < out0) {
      if (t <= zs) return { ...float(keysPose(t, keys), t), fov: 40 };
      const base = float(keysPose(zs, keys), zs);
      const u = prog(t, zs, ze, Easing.bezier(0.42, 0, 0.7, 0.75));
      const pos = logZoom(WIN, base.pos, 0.09, WIN_N, u);
      const target = base.target.clone().lerp(WIN, Easing.bezier(0.3, 0, 0.3, 1)(Math.min(1, u * 1.5)));
      return { pos, target, fov: 40 };
    }
    // pull straight back out of the window, then the plane flies on
    const u = prog(t, out0, outEnd, Easing.bezier(0.25, 0.45, 0.3, 1));
    const w = WIN.clone().add(flyAway(t, b));
    const endPos = V(-7, 32, 0.6), endTarget = V(3, 0, 0);
    const startPos = w.clone().add(WIN_N.clone().multiplyScalar(0.09));
    const pos = logZoom(w, startPos, endPos.distanceTo(w), endPos.clone().sub(w), u, 1.0);
    const pos2 = pos.lerp(endPos, Easing.inOut(Easing.cubic)(prog(t, out0 + 1.4, outEnd)));
    const target = w.clone().lerp(endTarget, Easing.inOut(Easing.sin)(Math.min(1, u * 1.2)));
    return { pos: pos2, target, fov: 40 };
  };
};

// ---------------- the cabin (metres) ----------------
const DOOR_Z = -7.58;
const ASH = V(0.17, 1.0, DOOR_Z + 0.035); // ashtray centre on the door
const SIGN = V(0.0, 1.42, DOOR_Z + 0.025);
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const noSmokingTex = () =>
  canvasTex(512, 640, (g) => {
    g.fillStyle = "#FFFFFF";
    g.beginPath();
    g.roundRect(0, 0, 512, 640, 40);
    g.fill();
    // cigarette
    g.fillStyle = "#F4F1EC";
    g.strokeStyle = C.midnight;
    g.lineWidth = 10;
    g.fillRect(110, 230, 230, 50);
    g.strokeRect(110, 230, 230, 50);
    g.fillStyle = "#E8A35C";
    g.fillRect(340, 230, 60, 50);
    g.strokeRect(340, 230, 60, 50);
    g.strokeStyle = "#9AA3B2";
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(130, 210);
    g.bezierCurveTo(110, 170, 160, 150, 140, 110);
    g.stroke();
    // red ring and slash
    g.strokeStyle = "#D7262E";
    g.lineWidth = 34;
    g.beginPath();
    g.arc(256, 255, 190, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(122, 121);
    g.lineTo(390, 389);
    g.stroke();
    g.fillStyle = C.midnight;
    g.font = "700 64px Fredoka";
    g.textAlign = "center";
    g.fillText("NO SMOKING", 256, 560);
  });
const lavSignTex = () =>
  canvasTex(512, 160, (g) => {
    g.fillStyle = "#1C2433";
    g.beginPath();
    g.roundRect(0, 0, 512, 160, 30);
    g.fill();
    const fig = (x: number, skirt: boolean) => {
      g.fillStyle = "#EAF4FF";
      g.beginPath();
      g.arc(x, 38, 16, 0, Math.PI * 2);
      g.fill();
      if (skirt) {
        g.beginPath();
        g.moveTo(x, 60);
        g.lineTo(x + 26, 112);
        g.lineTo(x - 26, 112);
        g.fill();
      } else g.fillRect(x - 15, 60, 30, 52);
      g.fillRect(x - 12, 112, 9, 34);
      g.fillRect(x + 3, 112, 9, 34);
    };
    fig(190, false);
    fig(320, true);
    g.fillStyle = "#3BD16F";
    g.beginPath();
    g.arc(450, 80, 22, 0, Math.PI * 2);
    g.fill();
  });
const windowTex = () =>
  canvasTex(256, 360, (g) => {
    g.fillStyle = "#F4F1EC";
    g.fillRect(0, 0, 256, 360);
    const sky = g.createLinearGradient(0, 40, 0, 320);
    sky.addColorStop(0, "#7CC4F0");
    sky.addColorStop(1, "#D6EEFB");
    g.fillStyle = sky;
    g.beginPath();
    g.roundRect(48, 48, 160, 264, 70);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath();
    g.ellipse(110, 230, 50, 16, 0, 0, Math.PI * 2);
    g.fill();
  });

const Seat: React.FC<{ g: ReturnType<typeof seatGeoms>; x: number; z: number }> = ({ g, x, z }) => (
  <group position={[x, 0, z]}>
    <mesh geometry={g.cushion} position={[0, 0.45, 0.02]}>
      <meshStandardMaterial color="#2C4A8C" roughness={0.85} />
    </mesh>
    <mesh geometry={g.back} position={[0, 0.86, 0.25]} rotation={[-0.12, 0, 0]}>
      <meshStandardMaterial color="#2C4A8C" roughness={0.85} />
    </mesh>
    <mesh geometry={g.head} position={[0, 1.12, 0.2]} rotation={[-0.12, 0, 0]}>
      <meshStandardMaterial color="#F4F1EC" roughness={0.9} />
    </mesh>
  </group>
);
const seatGeoms = () => ({
  cushion: roundedBoxGeometry(0.44, 0.12, 0.46, 0.04),
  back: roundedBoxGeometry(0.44, 0.74, 0.12, 0.05),
  head: roundedBoxGeometry(0.4, 0.18, 0.02, 0.01),
});

const Cabin: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const g = useMemo(seatGeoms, []);
  const tex = useMemo(() => ({ no: noSmokingTex(), lav: lavSignTex(), win: windowTex() }), []);
  const door = useMemo(() => roundedBoxGeometry(0.62, 1.86, 0.04, 0.015), []);
  const ash = useMemo(() => roundedBoxGeometry(0.13, 0.08, 0.03, 0.012), []);
  const lidG = useMemo(() => roundedBoxGeometry(0.125, 0.05, 0.008, 0.006), []);
  const rows = useMemo(() => new Array(8).fill(0).map((_, i) => -0.5 - i * 0.81), []);
  const lid = 0.9 * prog(t, b.tiny + 1.8, b.tiny + 2.4, Easing.out(Easing.back(1.5))) * (1 - prog(t, b.tease + 1.4, b.tease + 1.9));
  const glow = prog(t, b.tiny + 1.6, b.tiny + 2.0) * (0.55 + 0.45 * Math.sin(t * 7));
  return (
    <>
      <ambientLight intensity={0.22} />
      <hemisphereLight args={["#FFF8EE", "#5E6A88", 0.35]} />
      <pointLight position={[0, 2.1, -1]} intensity={2.2} distance={8} color="#FFF4E2" />
      <pointLight position={[0, 2.1, -5.2]} intensity={2.2} distance={8} color="#FFF4E2" />
      <directionalLight position={[1.5, 2.2, -4]} intensity={0.9} color="#FFFFFF" />
      {/* shell */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.05, -3]}>
        <cylinderGeometry args={[1.98, 1.98, 12, 48, 1, true]} />
        <meshStandardMaterial color="#E2DACD" roughness={0.9} side={THREE.BackSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -3]}>
        <planeGeometry args={[4, 12]} />
        <meshStandardMaterial color="#5D6B8A" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, -3]}>
        <planeGeometry args={[0.5, 12]} />
        <meshStandardMaterial color="#73809E" roughness={1} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.28, -3]}>
        <planeGeometry args={[1.6, 12]} />
        <meshStandardMaterial color="#F7F4EE" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 2.26, -3]}>
        <boxGeometry args={[0.12, 0.02, 11]} />
        <meshStandardMaterial color="#CFE3F2" emissive="#DDF0FF" emissiveIntensity={0.25} />
      </mesh>
      {/* overhead bins */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.25, 1.98, -3.6]}>
          <boxGeometry args={[0.72, 0.44, 7.6]} />
          <meshStandardMaterial color="#F2EFE9" roughness={0.6} />
        </mesh>
      ))}
      {/* windows */}
      {rows.map((z, i) =>
        [-1, 1].map((s) => (
          <mesh key={`w${i}${s}`} position={[s * 1.955, 1.2, z + 0.1]} rotation={[0, -s * Math.PI / 2, 0]}>
            <planeGeometry args={[0.26, 0.37]} />
            <meshStandardMaterial map={tex.win} roughness={0.5} emissive="#FFFFFF" emissiveIntensity={0.15} emissiveMap={tex.win} />
          </mesh>
        )),
      )}
      {/* seats, 3 + 3 */}
      {rows.map((z, i) => [-1.45, -0.95, -0.45, 0.45, 0.95, 1.45].map((x) => <Seat key={`${i}${x}`} g={g} x={x} z={z} />))}
      {/* rear bulkhead and the toilet door */}
      <mesh position={[0, 1.2, DOOR_Z - 0.03]}>
        <planeGeometry args={[4, 2.6]} />
        <meshStandardMaterial color="#D6CFC2" roughness={0.9} />
      </mesh>
      <mesh geometry={door} position={[0, 0.95, DOOR_Z]}>
        <meshStandardMaterial color="#C9CED8" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.95, DOOR_Z + 0.022]}>
        <boxGeometry args={[0.012, 1.7, 0.004]} />
        <meshStandardMaterial color="#B8BCC5" roughness={0.6} />
      </mesh>
      <mesh position={[-0.2, 1.0, DOOR_Z + 0.04]}>
        <boxGeometry args={[0.16, 0.03, 0.03]} />
        <meshStandardMaterial color="#9AA0AA" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 2.03, DOOR_Z + 0.01]}>
        <planeGeometry args={[0.42, 0.13]} />
        <meshStandardMaterial map={tex.lav} emissive="#FFFFFF" emissiveMap={tex.lav} emissiveIntensity={0.6} />
      </mesh>
      <mesh position={SIGN.toArray()}>
        <planeGeometry args={[0.2, 0.25]} />
        <meshStandardMaterial map={tex.no} roughness={0.6} />
      </mesh>
      {/* the ashtray: stainless box with a flip lid */}
      <group position={ASH.toArray()}>
        <mesh geometry={ash}>
          <meshStandardMaterial color="#C9CED6" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.006, 0.016]}>
          <planeGeometry args={[0.1, 0.045]} />
          <meshStandardMaterial color="#3A3F48" roughness={0.8} />
        </mesh>
        <group position={[0, 0.022, 0.017]} rotation={[-lid, 0, 0]}>
          <mesh geometry={lidG} position={[0, -0.025, 0.004]}>
            <meshStandardMaterial color="#D7DBE2" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
        {glow > 0 ? (
          <mesh position={[0, 0, 0.03]} scale={1 + 0.15 * Math.sin(t * 7)}>
            <ringGeometry args={[0.1, 0.112, 48]} />
            <meshBasicMaterial color={C.orange} transparent opacity={glow} />
          </mesh>
        ) : null}
      </group>
    </>
  );
};
const cabinPose = (b: B) => {
  const c = cuts(b);
  const keys = movesToKeys({ pos: V(0, 1.5, 2.6), target: V(0, 1.25, -7.6), fov: 40 }, [
    { from: c.toCabin - XF, to: b.tiny, pos: V(0, 1.45, -3.6), target: V(0, 1.2, -7.6), ease: Easing.out(Easing.cubic) },
    { from: b.tiny, to: b.tiny + 1.5, pos: V(0.15, 1.32, -6.0), target: V(0.04, 1.2, DOOR_Z) },
    { from: b.tiny + 1.5, to: b.tease + 0.4, pos: V(0.3, 1.08, -7.05), target: V(0.16, 1.0, DOOR_Z) },
    { from: b.tease + 0.4, to: c.toHolo + XF, pos: V(0.32, 1.1, -6.8), target: V(0.14, 1.02, DOOR_Z) },
  ]);
  keys[1].hold = false;
  keys[1].v = V(0, 0, -2.2);
  const keys2 = movesToKeys({ pos: V(0.25, 1.3, -5.4), target: V(0.05, 1.15, DOOR_Z), fov: 40 }, [
    { from: c.toCabin2, to: c.toExt2 + XF, pos: V(0.05, 1.5, -2.0), target: V(0, 1.2, DOOR_Z) },
  ]);
  return (t: number): Pose => {
    const p = float(keysPose(t, t >= c.toCabin2 - XF ? keys2 : keys), t, 0.25);
    const sh = interpolate(t, [b.sting, b.sting + 0.1, b.sting + 0.7], [0, 0.03, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    p.pos.x += Math.sin(t * 61) * sh;
    p.pos.y += Math.cos(t * 83) * sh;
    return { pos: p.pos, target: p.target, fov: 40 };
  };
};

// ---------------- hologram: the same door, the ashtray in orange ----------------
const rrShape = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
};
const HoloDoor: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const shapes = useMemo(() => ({ door: rrShape(0.62, 1.86, 0.05), sign: rrShape(0.2, 0.25, 0.03), ash: rrShape(0.13, 0.08, 0.012), handle: rrShape(0.16, 0.03, 0.01), lav: rrShape(0.42, 0.13, 0.03) }), []);
  const acc = prog(t, b.rule + 0.3, b.rule + 0.8) * (0.75 + 0.25 * Math.sin(t * 7));
  const signAcc = prog(t, b.even, b.even + 0.4) * (1 - prog(t, b.even + 2.4, b.even + 2.9)) * 0.6;
  return (
    <>
      <HoloEnv amount={1} floorY={-0.05} />
      <HoloShape shape={shapes.door} amount={1} position={V(0, 0.95, 0)} />
      <HoloShape shape={shapes.lav} amount={1} position={V(0, 2.03, 0.01)} />
      <HoloShape shape={shapes.sign} amount={1} accent={signAcc} position={V(SIGN.x, SIGN.y, 0.02)} />
      <HoloShape shape={shapes.handle} amount={1} position={V(-0.2, 1.0, 0.02)} />
      <HoloShape shape={shapes.ash} amount={1} accent={acc} position={V(ASH.x, ASH.y, 0.03)} />
    </>
  );
};
const holoPose = (b: B) => {
  const c = cuts(b);
  const keys = movesToKeys({ pos: V(0.45, 1.05, 0.5), target: V(0.17, 1.0, 0), fov: 40 }, [
    { from: c.toHolo - XF, to: c.toHolo + 1.4, pos: V(1.4, 1.35, 3.9), target: V(0.05, 0.75, 0), ease: Easing.out(Easing.cubic) },
    { from: c.toHolo + 1.4, to: c.toReason + XF, pos: V(-1.0, 1.3, 4.0), target: V(0.05, 0.75, 0) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.15), fov: 40 });
};
const RuleCard: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const s = prog(t, b.rule + 0.9, b.rule + 1.4, Easing.out(Easing.cubic)) * (1 - prog(t, cuts(b).toReason - 0.3, cuts(b).toReason));
  if (s <= 0) return null;
  const hi = prog(t, b.even, b.even + 0.4);
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.left + 10,
        width: SAFE.right - SAFE.left - 30,
        top: 1130,
        opacity: s,
        transform: `translateY(${(1 - s) * 40}px)`,
        background: "rgba(244,241,236,0.97)",
        borderRadius: 30,
        padding: "26px 34px",
        fontFamily: FONT,
        boxShadow: "0 16px 40px rgba(0,0,0,0.35)",
        borderLeft: `14px solid ${C.orange}`,
      }}
    >
      <div style={{ fontSize: 32, fontWeight: 700, color: "#D63A14", letterSpacing: 1 }}>US RULE · 14 CFR 25.853(g)</div>
      <div style={{ fontSize: 44, fontWeight: 600, color: C.midnight, lineHeight: 1.18, marginTop: 8 }}>
        Every airliner toilet needs an ashtray by the door,{" "}
        <span style={{ color: hi > 0.5 ? "#D63A14" : C.midnight }}>even if smoking is banned everywhere else.</span>
      </div>
    </div>
  );
};

// ---------------- 2D in code: bin = fire, ashtray = safe ----------------
const BIN = { x: 330, y: 980 };
const TRAY = { x: 760, y: 1030 };
const Reason: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const tossed = word(tl, "reason", "tossed", b.reason + 2.6);
  const fireW = word(tl, "reason", "fire", b.reason + 5.2);
  const fall = prog(t, tossed - 0.1, tossed + 0.6, Easing.in(Easing.quad));
  const fire = prog(t, fireW - 0.9, fireW + 0.3) * (1 - prog(t, b.safe, b.safe + 0.5));
  const toTray = prog(t, b.safe + 0.3, b.safe + 1.3, Easing.inOut(Easing.cubic));
  const safeOn = prog(t, b.safe + 1.2, b.safe + 1.6);
  const binIn = prog(t, b.reason - 0.1, b.reason + 0.4, Easing.out(Easing.back(1.4)));
  const trayIn = prog(t, b.safe - 0.2, b.safe + 0.3, Easing.out(Easing.back(1.4)));
  // cigarette path: falls into the bin, then arcs over to the ashtray
  const cx0 = BIN.x + 20, cy0 = 600, cyBin = BIN.y - 150;
  let cx = cx0, cy = cy0 + (cyBin - cy0) * fall, rot = -20 + 60 * fall;
  if (toTray > 0) {
    cx = BIN.x + 20 + (TRAY.x - BIN.x - 20) * toTray;
    cy = cyBin + (TRAY.y - 40 - cyBin) * toTray - Math.sin(toTray * Math.PI) * 260;
    rot = 40 - 40 * toTray;
  }
  const cigOp = prog(t, b.reason + 0.2, b.reason + 0.6) * (1 - prog(t, b.safe + 1.4, b.safe + 1.8));
  const flick = (i: number) => 0.85 + 0.15 * Math.sin(t * 18 + i * 2.1);
  const pill = (x: number, y: number, text: string, bg: string, op: number) =>
    op > 0 ? (
      <div style={{ position: "absolute", left: Math.min(Math.max(SAFE.left, x), SAFE.right - 380), top: y, opacity: op, background: bg, color: "#FFFFFF", fontFamily: FONT, fontWeight: 700, fontSize: 48, padding: "12px 30px", borderRadius: 40, whiteSpace: "nowrap" }}>
        {text}
      </div>
    ) : null;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="rgrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
          <radialGradient id="rvig" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#163266" />
            <stop offset="100%" stopColor={HOLO.bg} />
          </radialGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#rvig)" />
        <rect width={1080} height={1920} fill="url(#rgrid)" />
        {/* the bin with paper towels */}
        <g transform={`translate(${BIN.x},${BIN.y}) scale(${binIn * 1.3})`}>
          {[[-70, -150, -20], [-10, -170, 15], [55, -150, -10], [20, -135, 30]].map(([x, y, r], i) => (
            <path key={i} d="M -45 0 L -30 -38 L 5 -48 L 40 -30 L 45 5 L 10 22 L -30 18 Z" transform={`translate(${x},${y}) rotate(${r})`} fill="#E9F4FF" fillOpacity={0.85} stroke={HOLO.line} strokeWidth={3} />
          ))}
          <path d="M -130 -140 L 130 -140 L 100 150 L -100 150 Z" fill={HOLO.fill} fillOpacity={0.45} stroke={HOLO.line} strokeWidth={5} strokeLinejoin="round" />
          <path d="M -140 -150 L 140 -150 L 140 -130 L -140 -130 Z" fill={HOLO.line} fillOpacity={0.5} stroke={HOLO.line} strokeWidth={4} />
          {/* flames */}
          {fire > 0
            ? [-60, 0, 60].map((x, i) => (
                <path
                  key={i}
                  d="M 0 0 C -40 -40 -20 -100 0 -150 C 20 -100 40 -40 0 0 Z"
                  transform={`translate(${x},-150) scale(${fire * flick(i) * (i === 1 ? 1.2 : 0.85)})`}
                  fill={i === 1 ? "#FFB23E" : C.orange}
                  opacity={0.95}
                />
              ))
            : null}
        </g>
        {/* the ashtray */}
        <g transform={`translate(${TRAY.x},${TRAY.y}) scale(${trayIn * 1.2})`}>
          <rect x={-110} y={-60} width={220} height={120} rx={22} fill={safeOn > 0 ? C.orange : HOLO.fill} fillOpacity={0.35 + 0.4 * safeOn} stroke={safeOn > 0 ? C.orange : HOLO.line} strokeWidth={6} />
          <rect x={-80} y={-20} width={160} height={50} rx={10} fill="#0B1A3A" stroke={HOLO.line} strokeWidth={3} />
          <rect x={-104} y={-62} width={208} height={28} rx={10} fill={HOLO.line} fillOpacity={0.6} transform={`rotate(${-25 * (1 - safeOn)} -104 -48)`} />
        </g>
        {/* the cigarette */}
        <g transform={`translate(${cx},${cy}) rotate(${rot})`} opacity={cigOp}>
          <rect x={-55} y={-10} width={80} height={20} rx={4} fill="#F4F1EC" />
          <rect x={25} y={-10} width={30} height={20} rx={4} fill="#E8A35C" />
          <circle cx={-56} cy={0} r={11} fill={C.orange} opacity={0.6 + 0.4 * Math.sin(t * 12)} />
        </g>
        {/* red cross over the bin */}
        {fire > 0.6 ? (
          <g transform={`translate(${BIN.x},${BIN.y - 30})`} opacity={(fire - 0.6) / 0.4}>
            <path d="M -110 -110 L 110 110 M 110 -110 L -110 110" stroke="#FF4D57" strokeWidth={22} strokeLinecap="round" />
          </g>
        ) : null}
      </svg>
      {pill(BIN.x - 150, BIN.y + 200, "✗ fire risk", "#E23B45", prog(t, fireW - 0.2, fireW + 0.2) * (1 - prog(t, b.safe, b.safe + 0.4)))}
      {pill(TRAY.x - 230, TRAY.y + 120, "✓ safe place", C.orange, safeOn)}
    </AbsoluteFill>
  );
};

// ---------------- compositing ----------------
const Layer: React.FC<{ opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>{children}</AbsoluteFill>
);
const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const ePose = useMemo(() => extPose(b), [b]);
  const cPose = useMemo(() => cabinPose(b), [b]);
  const hPose = useMemo(() => holoPose(b), [b]);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => {
    if (w === "ext" || w === "ext2")
      return (
        <SceneCanvas pose={ePose}>
          <Exterior t={t} b={b} />
        </SceneCanvas>
      );
    if (w === "cabin" || w === "cabin2")
      return (
        <SceneCanvas pose={cPose}>
          <Cabin t={t} b={b} />
        </SceneCanvas>
      );
    if (w === "holo")
      return (
        <SceneCanvas pose={hPose}>
          <HoloDoor t={t} b={b} />
        </SceneCanvas>
      );
    return <Reason t={t} b={b} tl={tl} />;
  };
  let bloom = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: C.midnight }}>
      {segs.map((s, i) => {
        const next = segs[i + 1]?.a ?? Infinity;
        if (t < s.a - XF || t > next + XF) return null;
        const kin = i === 0 ? 1 : k(s.a);
        const kout = next === Infinity ? 0 : k(next);
        const leaving = Math.abs(t - next) <= XF;
        const arriving = i > 0 && Math.abs(t - s.a) <= XF;
        if (arriving && s.w !== "reason") bloom = Math.max(bloom, bell(kin));
        // going out to the exterior we pull back, so that cut runs the other way
        const back = s.w === "ext2" || segs[i + 1]?.w === "ext2";
        const scale = leaving ? (back ? 1 - 0.2 * kout : 1 + 0.3 * kout) : arriving ? (back ? 1.25 - 0.25 * kin : 0.92 + 0.08 * kin) : 1;
        const blur = leaving ? 9 * bell(kout) : arriving ? 7 * bell(kin) : 0;
        return (
          <Layer key={s.w} opacity={kin} scale={scale} blur={blur}>
            {render(s.w)}
          </Layer>
        );
      })}
      <AbsoluteFill style={{ backgroundColor: "#F4FAFF", opacity: 0.2 * bloom, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const Ashtray: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const ePose = useMemo(() => extPose(b), [b]);
  const cPose = useMemo(() => cabinPose(b), [b]);
  const hPose = useMemo(() => holoPose(b), [b]);
  const main = (t: number) => {
    const w = worldAt(t, b);
    return w === "holo" ? hPose(t) : w === "cabin" || w === "cabin2" ? cPose(t) : ePose(t);
  };
  const ashW = word(tl, "tiny", "ashtray", b.tiny + 3);
  const labels: PinnedLabel[] = [
    { from: b.tiny + 0.6, to: b.tiny + 1.8, text: "no-smoking sign", at: () => V(SIGN.x - 0.12, SIGN.y + 0.16, SIGN.z) },
    { from: ashW, to: cuts(b).toHolo - 0.1, text: "ashtray", at: () => V(ASH.x + 0.08, ASH.y + 0.07, ASH.z), accent: true },
    { from: b.rule + 0.4, to: cuts(b).toReason - 0.1, text: "ashtray", at: () => V(ASH.x + 0.09, ASH.y + 0.06, 0.03), accent: true },
    { from: b.history + 0.3, to: cuts(b).toExt2 - 0.1, text: "still there", at: () => V(ASH.x, ASH.y + 0.08, ASH.z), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Smoking is banned.", "So why the [ashtrays?]"]}
      question={["Have you ever", "spotted one?"]}
      labels={labels}
      extras={(t) => (
        <>
          <RuleCard t={t} b={b} />
          <FactCard t={t} from={b.history + 0.6} to={b.outro + 0.2} big="1990" small="Most US flights go smoke-free" top={1190} />
        </>
      )}
    />
  );
};
