// Fuel-gauge arrow, remake in the plane-window-v3 pattern (see docs/GUIDEBOOK.md):
// sunny petrol station -> the car pulls up on the wrong side -> dolly through the windshield ->
// "Wait… What?!" -> the gauge (2D, drawn in code, hologram style) -> the car as a hologram, the
// arrow's line lands on the fuel door -> the hose on the icon flips both ways -> back to the
// station in the rain for the inventor -> sunny again for 1989 -> end card.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { SAFE } from "../common/Captions";
import { Clouds, DaySky, HOLO, HoloEnv } from "../common/env";
import { BlenderHatchback, HATCHBACK } from "../common/hatchback3d";
import { Move, Pose, SceneCanvas, V, float, keysPose, logZoom, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "pump" | "check" | "tell" | "sting" | "gauge" | "points" | "hose" | "inventor" | "first" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  pump: beatOf(tl, "pump"),
  check: beatOf(tl, "check"),
  tell: beatOf(tl, "tell"),
  sting: beatOf(tl, "sting"),
  gauge: beatOf(tl, "gauge"),
  points: beatOf(tl, "points"),
  hose: beatOf(tl, "hose"),
  inventor: beatOf(tl, "inventor"),
  first: beatOf(tl, "first"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().startsWith(w));
  return hit ? hit.start : fallback;
};

// ---------------- scene timing ----------------
const XF = 0.32; // cross-fade half-width (s)
type Seg = "station" | "gauge" | "holo";
/** which world is on screen, and the cut times between them */
export const cuts = (b: B) => ({
  toGauge: b.sting, // dolly through the windshield
  toHolo: b.points + 0.9, // the arrow's line shoots off to the car
  toGauge2: b.hose - 0.15, // back to the icon for the hose
  toStation: b.inventor - 0.2, // back outside, in the rain
});
const segAt = (t: number, b: B): Seg => {
  const c = cuts(b);
  if (t < c.toGauge) return "station";
  if (t < c.toHolo) return "gauge";
  if (t < c.toGauge2) return "holo";
  if (t < c.toStation) return "gauge";
  return "station";
};

// ---------------- station (metres; car nose +x, its RIGHT side +z) ----------------
const ISLAND_Z = -2.6; // the pump island is on the car's LEFT: the wrong side
const PUMP_X = [-1.4, 2.2];
const carX = (t: number, b: B) => interpolate(prog(t, b.hook, b.pump + 1.7, Easing.out(Easing.cubic)), [0, 1], [-11, 0]);
const NOZZLE = V(-1.4, 1.05, ISLAND_Z + 0.33);
const RAIN = (t: number, b: B) => prog(t, b.inventor - 0.1, b.inventor + 0.6) * (1 - prog(t, b.first - 0.3, b.first + 0.6));

export const Station: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const box = useMemo(() => roundedBoxGeometry(0.8, 1.75, 0.52, 0.08), []);
  const island = useMemo(() => roundedBoxGeometry(9, 1.3, 0.2, 0.06), []);
  const hose = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([V(0.38, 1.45, 0.2), V(0.55, 0.9, 0.42), V(0.32, 0.35, 0.4), V(0.0, 1.0, 0.3)]);
    return new THREE.TubeGeometry(c, 40, 0.025, 8, false);
  }, []);
  const x = carX(t, b);
  const rain = RAIN(t, b);
  const doorGlow = prog(t, b.check + 0.4, b.check + 0.9) * (1 - prog(t, b.tell + 0.2, b.tell + 0.8));
  const fuelOpen = prog(t, b.inventor + 1.4, b.inventor + 2.2, Easing.out(Easing.back(1.4))) * (1 - prog(t, b.first + 0.6, b.first + 1.4));
  return (
    <>
      <DaySky opacity={1 - 0.35 * rain} />
      <Clouds center={V(0, 22, -40)} area={[120, 6, 30]} speed={-0.15} scale={2.4} count={12} />
      {/* forecourt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color={rain > 0.3 ? "#9EA3A9" : "#B7B2A9"} roughness={0.9 - 0.5 * rain} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -1]}>
        <planeGeometry args={[18, 10]} />
        <meshStandardMaterial color={rain > 0.3 ? "#ABAEB1" : "#C6C1B8"} roughness={0.85 - 0.5 * rain} />
      </mesh>
      {[-6, 6].map((zz, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, zz * 0.5 + 2.2]}>
          <planeGeometry args={[16, 0.09]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      ))}
      {/* a road and a row of trees behind the station (light and friendly) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, -10]}>
        <planeGeometry args={[160, 6]} />
        <meshStandardMaterial color="#8E949C" roughness={0.9} />
      </mesh>
      {[-30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30].map((px, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[px, 0.01, -10]}>
          <planeGeometry args={[2.4, 0.16]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      ))}
      {[-26, -19, -13, -7.5, -2, 4, 9.5, 15, 21, 27].map((px, i) => (
        <group key={i} position={[px + Math.sin(i * 7.1), 0, -15 - (i % 3)]}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 2, 8]} />
            <meshStandardMaterial color="#8A6A4F" roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.0, 0]} scale={[1, 1.15, 1]}>
            <sphereGeometry args={[1.7 + 0.3 * Math.sin(i * 3.3), 16, 12]} />
            <meshStandardMaterial color={i % 2 ? "#6DBB6A" : "#5FAE63"} roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* canopy */}
      <mesh position={[0.4, 5.1, -1.6]}>
        <boxGeometry args={[14, 0.55, 9]} />
        <meshStandardMaterial color="#F7F5F0" roughness={0.6} />
      </mesh>
      <mesh position={[0.4, 5.1, 2.92]}>
        <boxGeometry args={[14.02, 0.56, 0.04]} />
        <meshStandardMaterial color={C.orange} roughness={0.5} />
      </mesh>
      {[-3.2, 0.4, 4.0].map((px, i) => (
        <mesh key={i} position={[px, 4.81, -1.6]}>
          <boxGeometry args={[2.2, 0.02, 6]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      ))}
      {[-3.6, 4.4].map((px, i) => (
        <mesh key={i} position={[px, 2.5, ISLAND_Z]}>
          <boxGeometry args={[0.36, 5, 0.36]} />
          <meshStandardMaterial color="#E4E1DA" roughness={0.6} />
        </mesh>
      ))}
      {/* island + pumps (hoses on the side that faces the car) */}
      <mesh geometry={island} rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.1, ISLAND_Z]}>
        <meshStandardMaterial color="#D8D3CA" roughness={0.8} />
      </mesh>
      {PUMP_X.map((px, i) => (
        <group key={i} position={[px, 0.2, ISLAND_Z]}>
          <mesh geometry={box} position={[0, 0.875, 0]}>
            <meshStandardMaterial color="#FBFAF7" roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.62, 0]}>
            <boxGeometry args={[0.82, 0.22, 0.54]} />
            <meshStandardMaterial color={C.orange} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.18, 0.265]}>
            <boxGeometry args={[0.5, 0.3, 0.01]} />
            <meshStandardMaterial color={C.midnight} roughness={0.3} />
          </mesh>
          <mesh geometry={hose}>
            <meshStandardMaterial color="#1E2433" roughness={0.6} />
          </mesh>
          <mesh position={[0.36, 1.05, 0.33]} rotation={[0, 0, 0.4]}>
            <boxGeometry args={[0.1, 0.26, 0.08]} />
            <meshStandardMaterial color="#2B3245" roughness={0.4} />
          </mesh>
        </group>
      ))}
      {/* the car */}
      <group position={[x, 0, 0]}>
        <BlenderHatchback controls={{ distance: x + 11, fuelDoor: fuelOpen }} />
      </group>
      {/* glow on the fuel door while we hunt for it */}
      {doorGlow > 0 ? (
        <mesh position={HATCHBACK.fuelDoor.clone().add(V(x, 0, 0.03))}>
          <ringGeometry args={[0.17, 0.24, 48]} />
          <meshBasicMaterial color={C.orange} transparent opacity={doorGlow * (0.7 + 0.3 * Math.sin(t * 9))} depthWrite={false} />
        </mesh>
      ) : null}
    </>
  );
};

// ---------------- hologram car ----------------
const holoArc = (k: number) => {
  const a = HATCHBACK.fuelGaugeArrow.clone();
  const d = HATCHBACK.fuelDoor.clone();
  const mid = a.clone().lerp(d, 0.5).add(V(0, 1.1, 0.35));
  const curve = new THREE.QuadraticBezierCurve3(a, mid, d);
  return curve.getPoints(60).slice(0, Math.max(2, Math.round(60 * k)));
};
const HoloCar: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const k = prog(t, b.points + 0.9, b.points + 2.0, Easing.inOut(Easing.cubic));
  const open = prog(t, b.points + 2.0, b.points + 2.6, Easing.out(Easing.back(1.6)));
  const line = useMemo(() => new THREE.BufferGeometry(), []);
  line.setFromPoints(holoArc(k));
  return (
    <>
      <HoloEnv amount={1} floorY={0} />
      <BlenderHatchback holo={1} controls={{ fuelDoor: open }} />
      {/* @ts-expect-error three line element */}
      <line geometry={line}>
        <lineBasicMaterial color={C.orange} />
      </line>
      {k > 0.98 ? (
        <mesh position={HATCHBACK.fuelDoor.clone().add(V(0, 0, 0.05))}>
          <ringGeometry args={[0.16, 0.23, 48]} />
          <meshBasicMaterial color={C.orange} transparent opacity={0.6 + 0.4 * Math.sin(t * 9)} depthWrite={false} />
        </mesh>
      ) : null}
    </>
  );
};

// ---------------- cameras ----------------
const CLUSTER = HATCHBACK.cluster;
export const stationPose = (b: B) => {
  const keys = movesToKeys({ pos: V(10.5, 3.4, 9.5), target: V(-3.0, 1.1, -1.2), fov: 40 }, [
    { from: 0, to: b.pump + 1.7, pos: V(6.9, 2.4, 7.6), target: V(-0.2, 0.9, -0.8) },
    { from: b.check - 0.2, to: b.check + 1.6, pos: V(-4.6, 1.8, 6.2), target: V(-1.2, 0.85, -0.3) },
    { from: b.tell - 0.1, to: b.tell + 1.7, pos: V(6.6, 1.7, 1.6), target: V(0.6, 1.0, 0.2) },
  ]);
  const zs = b.tell + 1.7;
  const ze = b.sting + XF;
  // after the cut back outside: rain, then the slow orbit for 1989
  const keys2 = movesToKeys({ pos: V(-1.4, 1.5, 7.2), target: V(-0.6, 0.85, 0), fov: 40 }, [
    { from: b.inventor, to: b.inventor + 3, pos: V(-2.2, 1.25, 4.6), target: V(-1.3, 0.9, 0.4) },
    { from: b.first - 0.3, to: b.first + 1.4, pos: V(1.6, 2.0, 9.4), target: V(0.0, 0.8, 0) },
    { from: b.first + 1.4, to: b.outro + 1.4, pos: V(7.4, 2.4, 7.8), target: V(0.0, 0.75, 0) },
  ]);
  return (t: number): Pose => {
    if (t >= cuts(b).toStation - XF) return { ...float(keysPose(t, keys2), t), fov: 40 };
    if (t <= zs) return { ...float(keysPose(t, keys), t), fov: 40 };
    // dolly through the windshield onto the driver's display
    const base = float(keysPose(zs, keys), zs);
    const u = prog(t, zs, ze, Easing.bezier(0.42, 0, 0.7, 0.75));
    const pos = logZoom(CLUSTER, base.pos, 0.22, V(-1, 0.32, 0.02).negate(), u);
    const target = base.target.clone().lerp(CLUSTER, Easing.bezier(0.3, 0, 0.3, 1)(Math.min(1, u * 1.5)));
    return { pos, target, fov: 40 };
  };
};
export const holoPose = (b: B) => {
  const moves: Move[] = [{ from: b.points + 0.6, to: b.hose, pos: V(4.3, 4.0, 7.1), target: V(-0.4, 0.6, 0.3) }];
  const keys = movesToKeys({ pos: V(6.3, 5.3, 8.2), target: V(-0.1, 0.55, 0.2), fov: 40 }, moves);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t), fov: 40 });
};

// ---------------- the gauge (2D, drawn in code) ----------------
const GX = 540;
const GY = 1010;
const GR = 330;
export const PumpIcon: React.FC<{ hoseSide: number; stroke: string }> = ({ hoseSide, stroke }) => (
  <g>
    <rect x={-38} y={-52} width={58} height={96} rx={8} fill="none" stroke={stroke} strokeWidth={8} />
    <rect x={-28} y={-40} width={38} height={24} rx={3} fill={stroke} opacity={0.9} />
    <rect x={-48} y={44} width={78} height={10} rx={4} fill={stroke} />
    {/* the hose: flips side to side */}
    <g transform={`scale(${hoseSide},1) translate(${hoseSide > 0 ? 0 : 18},0)`}>
      <path d="M 20 -30 L 38 -30 L 46 -10 L 46 22 Q 46 32 38 32 Q 30 32 30 22 L 30 0" fill="none" stroke={stroke} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </g>
);
export const Gauge: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const tiny = word(tl, "gauge", "tiny", b.gauge + 2.6);
  const needle = interpolate(prog(t, b.sting + 0.3, b.gauge + 1.6, Easing.inOut(Easing.cubic)), [0, 1], [62, -58]); // F -> near E
  // zoom onto the icon + arrow
  const z = prog(t, tiny - 0.4, tiny + 0.6, Easing.inOut(Easing.cubic));
  const zoom = 1 + 1.25 * z;
  const icon = { x: GX - 20, y: GY + 120 };
  // keep the icon + arrow centre P moving to the middle of the frame as we zoom
  const P = { x: icon.x + 55, y: icon.y };
  const S = { x: P.x + (GX - P.x) * z, y: P.y + (GY - 60 - P.y) * z };
  const tx = S.x - zoom * P.x;
  const ty = S.y - zoom * P.y;
  const scr = (x: number, y: number) => ({ x: tx + zoom * x, y: ty + zoom * y });
  const pulse = prog(t, tiny, tiny + 0.4) * (0.5 + 0.5 * Math.sin((t - tiny) * 8));
  const shoot = prog(t, b.points + 0.3, b.points + 0.95, Easing.in(Easing.cubic));
  // hose flips during the hose line
  const hk = prog(t, b.hose + 0.4, b.hose + 3.2);
  const hoseSide = t > b.hose ? (Math.sin(hk * Math.PI * 3) >= 0 ? 1 : -1) : 1;
  const hoseMode = prog(t, b.hose + 0.2, b.hose + 0.6);
  const lab = (x: number, y: number, text: string, accent: boolean, op: number) => (
    <div
      style={{
        position: "absolute",
        left: Math.min(Math.max(SAFE.left, x), SAFE.right - 260),
        top: y,
        opacity: op,
        background: accent ? C.orange : C.offWhite,
        color: accent ? C.offWhite : C.midnight,
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: 42,
        padding: "10px 26px",
        borderRadius: 40,
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
  const ticks = [];
  for (let i = 0; i <= 8; i++) {
    const a = THREE.MathUtils.degToRad(-60 + (120 * i) / 8 - 90);
    const r1 = GR - (i % 4 === 0 ? 70 : 46);
    ticks.push(<line key={i} x1={GX + Math.cos(a) * r1} y1={GY + Math.sin(a) * r1} x2={GX + Math.cos(a) * (GR - 18)} y2={GY + Math.sin(a) * (GR - 18)} stroke={HOLO.line} strokeWidth={i % 4 === 0 ? 12 : 7} strokeLinecap="round" />);
  }
  const na = THREE.MathUtils.degToRad(needle - 90);
  const arrowX = icon.x + 92;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
          <radialGradient id="vig" cx="50%" cy="52%" r="65%">
            <stop offset="0%" stopColor="#163266" />
            <stop offset="100%" stopColor={HOLO.bg} />
          </radialGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#vig)" />
        <rect width={1080} height={1920} fill="url(#grid)" />
        <g transform={`translate(${tx},${ty}) scale(${zoom})`}>
          {/* dial */}
          <circle cx={GX} cy={GY} r={GR + 26} fill="#0F2550" stroke={HOLO.line} strokeWidth={5} opacity={0.95} />
          <path d={`M ${GX + Math.cos(THREE.MathUtils.degToRad(-150)) * (GR - 6)} ${GY + Math.sin(THREE.MathUtils.degToRad(-150)) * (GR - 6)} A ${GR - 6} ${GR - 6} 0 0 1 ${GX + Math.cos(THREE.MathUtils.degToRad(-120)) * (GR - 6)} ${GY + Math.sin(THREE.MathUtils.degToRad(-120)) * (GR - 6)}`} stroke={C.orange} strokeWidth={22} fill="none" strokeLinecap="round" />
          {ticks}
          <text x={GX - 230} y={GY - 110} fill={HOLO.line} opacity={1 - z} fontFamily={FONT} fontWeight={700} fontSize={70} textAnchor="middle">E</text>
          <text x={GX + 230} y={GY - 110} fill={HOLO.line} opacity={1 - z} fontFamily={FONT} fontWeight={700} fontSize={70} textAnchor="middle">F</text>
          <line x1={GX} y1={GY} x2={GX + Math.cos(na) * (GR - 60)} y2={GY + Math.sin(na) * (GR - 60)} stroke={C.orange} strokeWidth={16} strokeLinecap="round" />
          <circle cx={GX} cy={GY} r={34} fill={C.offWhite} />
          {/* pump icon + the arrow */}
          <g transform={`translate(${icon.x},${icon.y})`}>
            <PumpIcon hoseSide={hoseSide} stroke={C.offWhite} />
          </g>
          <g transform={`translate(${arrowX},${icon.y - 4}) scale(${1 + 0.25 * pulse})`}>
            <path d="M -14 -22 L 22 0 L -14 22 Z" fill={C.orange} />
          </g>
          {pulse > 0 ? <circle cx={arrowX + 2} cy={icon.y - 4} r={44} fill="none" stroke={C.orange} strokeWidth={6} opacity={0.5 + 0.5 * pulse} /> : null}
        </g>
        {/* the arrow's line shooting off to the car */}
        {shoot > 0 ? <line x1={scr(arrowX, icon.y).x + 50} y1={scr(arrowX, icon.y).y} x2={scr(arrowX, icon.y).x + 50 + 620 * shoot} y2={scr(arrowX, icon.y).y} stroke={C.orange} strokeWidth={12} strokeDasharray="28 18" strokeLinecap="round" /> : null}
      </svg>
      {lab(scr(arrowX, icon.y).x - 120, scr(arrowX, icon.y).y - 190, "the tiny arrow", true, prog(t, tiny + 0.3, tiny + 0.6) * (1 - shoot) * (1 - hoseMode))}
      {lab(scr(arrowX, icon.y).x - 60, scr(arrowX, icon.y).y - 190, "✓ the arrow", true, hoseMode)}
      {lab(scr(icon.x, icon.y).x - 200, scr(icon.x, icon.y).y + 150, "✗ not the hose", false, hoseMode * prog(t, b.hose + 0.6, b.hose + 1.0))}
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
  const c = cuts(b);
  const sPose = useMemo(() => stationPose(b), [b]);
  const hPose = useMemo(() => holoPose(b), [b]);
  // cross-fade weights: the leaving layer scales on and softens, the arriving one is already moving
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const kG = k(c.toGauge), kH = k(c.toHolo), kG2 = k(c.toGauge2), kS = k(c.toStation);
  const near = (at: number) => Math.abs(t - at) <= XF;
  const show = { station: segAt(t, b) === "station" || near(c.toGauge) || near(c.toStation), gauge: segAt(t, b) === "gauge" || near(c.toGauge) || near(c.toHolo) || near(c.toGauge2) || near(c.toStation), holo: segAt(t, b) === "holo" || near(c.toHolo) || near(c.toGauge2) };
  // opacity of each layer
  const stationOp = t < (c.toGauge + c.toStation) / 2 ? 1 - kG : kS;
  const gaugeOp = t < (c.toHolo + c.toGauge2) / 2 ? kG * (1 - kH) : kG2 * (1 - kS);
  const holoOp = kH * (1 - kG2);
  return (
    <AbsoluteFill style={{ backgroundColor: C.midnight }}>
      {show.station ? (
        <Layer opacity={stationOp} scale={near(c.toGauge) ? 1 + 0.35 * kG : 1 + 0.2 * (1 - kS)} blur={9 * (near(c.toGauge) ? bell(kG) : near(c.toStation) ? bell(kS) : 0)}>
          <SceneCanvas pose={sPose}>
            <Station t={t} b={b} />
          </SceneCanvas>
        </Layer>
      ) : null}
      {show.holo ? (
        <Layer opacity={holoOp} scale={near(c.toHolo) ? 0.9 + 0.1 * kH : 1 + 0.25 * kG2} blur={7 * (near(c.toHolo) ? bell(kH) : near(c.toGauge2) ? bell(kG2) : 0)}>
          <SceneCanvas pose={hPose}>
            <HoloCar t={t} b={b} />
          </SceneCanvas>
        </Layer>
      ) : null}
      {show.gauge ? (
        <Layer opacity={gaugeOp} scale={near(c.toGauge) ? 1.25 - 0.25 * kG : near(c.toHolo) ? 1 + 0.3 * kH : near(c.toGauge2) ? 0.9 + 0.1 * kG2 : near(c.toStation) ? 1 + 0.3 * kS : 1} blur={7 * (near(c.toGauge) ? bell(kG) : near(c.toHolo) ? bell(kH) : 0)}>
          <Gauge t={t} b={b} tl={tl} />
        </Layer>
      ) : null}
      {/* rain over the station while we hear about 1986 */}
      <Rain amount={RAIN(t, b)} t={t} />
      <AbsoluteFill style={{ backgroundColor: "#F4FAFF", opacity: 0.2 * Math.max(bell(kG), bell(kS)), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

const Rain: React.FC<{ amount: number; t: number }> = ({ amount, t }) => {
  const drops = useMemo(() => new Array(140).fill(0).map((_, i) => ({ x: ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1, y: ((Math.sin(i * 37.3) * 12345.6) % 1 + 1) % 1, s: 0.7 + (((Math.sin(i * 13.1) * 999.1) % 1) + 1) % 1 * 0.6 })), []);
  if (amount <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: amount, pointerEvents: "none" }}>
      <AbsoluteFill style={{ backgroundColor: "#5C6F8A", opacity: 0.18 }} />
      <svg width={1080} height={1920}>
        {drops.map((d, i) => {
          const y = ((d.y + t * 1.6 * d.s) % 1) * 2100 - 120;
          const x = d.x * 1180 - 60 + y * 0.12;
          return <line key={i} x1={x} y1={y} x2={x + 10 * d.s} y2={y + 70 * d.s} stroke="#EAF4FF" strokeWidth={3} strokeLinecap="round" opacity={0.65} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// documentary-style credit (name, role, year)
const Credit: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const s = prog(t, from, from + 0.5, Easing.out(Easing.cubic)) * (1 - prog(t, to - 0.4, to));
  if (s <= 0) return null;
  return (
    <div style={{ position: "absolute", left: SAFE.left + 10, top: 1180, opacity: s, transform: `translateX(${(1 - s) * -40}px)`, fontFamily: FONT, display: "flex" }}>
      <div style={{ width: 14, background: C.orange, borderRadius: 7 }} />
      <div style={{ background: "rgba(244,241,236,0.96)", padding: "22px 34px", borderRadius: "0 26px 26px 0", boxShadow: "0 12px 30px rgba(14,21,48,0.25)" }}>
        <div style={{ fontSize: 66, fontWeight: 700, color: C.midnight, lineHeight: 1.05 }}>James “Jim” Moylan</div>
        <div style={{ fontSize: 40, fontWeight: 600, color: C.midnight, opacity: 0.85 }}>Ford engineer</div>
        <div style={{ marginTop: 10, display: "inline-block", background: C.midnight, color: C.offWhite, fontSize: 36, fontWeight: 700, padding: "6px 18px", borderRadius: 20 }}>idea · 1986</div>
      </div>
    </div>
  );
};

export const FuelArrow2: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const sPose = useMemo(() => stationPose(b), [b]);
  const hPose = useMemo(() => holoPose(b), [b]);
  const c = cuts(b);
  const main = (t: number) => (segAt(t, b) === "holo" ? hPose(t) : sPose(t));
  const labels: PinnedLabel[] = [
    { from: b.check + 0.5, to: b.tell + 0.3, text: "fuel door", at: (t) => HATCHBACK.fuelDoor.clone().add(V(carX(t, b), 0, 0)), accent: true },
    { from: b.pump + 1.9, to: b.check + 0.2, text: "pump", at: () => NOZZLE },
    { from: c.toHolo + 1.5, to: c.toGauge2 - 0.1, text: "fuel door", at: () => HATCHBACK.fuelDoor, accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Which side is your", "[fuel door] on?"]}
      question={["Which way does", "yours point?"]}
      labels={labels}
      extras={(t) => (
        <>
          <Credit t={t} from={b.inventor + 0.3} to={b.first - 0.1} />
          <FactCard t={t} from={b.first + 0.2} to={b.outro + 0.4} big="1989" small="First Ford cars get the arrow" top={1190} />
        </>
      )}
    />
  );
};
