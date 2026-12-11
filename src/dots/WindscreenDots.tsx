// Windscreen dots (guidebook format, 11-12 Dec): why the black band and the dot fade on a windscreen.
// Frame 1: extreme close-up of the dots on a real (stylised) windscreen corner, camera already sliding,
// pulling back to show the car by ~2 s -> hint "starts in a red-hot oven" (2D oven) -> silent stamp ->
// 2D cross-section: the band hides the glue, then blocks the sun -> second clue: oven heat, black heats
// faster -> a hard edge leaves a wavy line -> payoff: the dots fade it out, grid straight -> real world
// driver view -> cta returns to the frame-1 close-up so it loops.
// Facts: the dots matter when the glass is bent in the oven (Jalopnik/PGW engineer, US10780674).
// Units: metres; nose +x, up +y, car's right +z. Car: warm pearl white (fuel video was blue).
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Clouds, DaySky, HOLO } from "../common/env";
import { BlenderHatchback } from "../common/hatchback3d";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

const XF = 0.32;
const PAINT = "#ECE6DB";
const ORANGE_TEXT = "#D63A14";

type B = Record<"hook" | "hint" | "sting" | "band" | "uv" | "oven" | "faster" | "edge" | "payoff" | "smooth" | "cta" | "end", number>;
const beats = (tl: Timeline): B => {
  const o = beats0(tl);
  o.smooth = word(tl, "payoff", "glass", o.payoff + 4); // the real-world cut lands on "...the glass comes out smooth"
  return o;
};
const beats0 = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  hint: beatOf(tl, "hint"),
  sting: beatOf(tl, "sting"),
  band: beatOf(tl, "band"),
  uv: beatOf(tl, "uv"),
  oven: beatOf(tl, "oven"),
  faster: beatOf(tl, "faster"),
  edge: beatOf(tl, "edge"),
  payoff: beatOf(tl, "payoff"),
  smooth: 0,
  cta: beatOf(tl, "cta"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

type World = "open" | "kiln" | "section" | "oven" | "heat" | "drive" | "back";
const cuts = (b: B) => ({
  toKiln: b.hint + 0.25,
  toSection: b.sting + 0.15, // the stamp sits over the cut
  toOven: b.oven - 0.1,
  toHeat: b.faster - 0.1,
  toDrive: Math.min(b.smooth - 0.1, b.cta - 1.2), // real world for "the glass comes out smooth"
  toBack: b.cta - 0.1,
});
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "open", a: -1 },
    { w: "kiln", a: c.toKiln },
    { w: "section", a: c.toSection },
    { w: "oven", a: c.toOven },
    { w: "heat", a: c.toHeat },
    { w: "drive", a: c.toDrive },
    { w: "back", a: c.toBack },
  ];
};
const worldAt = (t: number, b: B): World => {
  let w: World = "open";
  for (const x of segments(b)) if (t >= x.a) w = x.w;
  return w;
};

// frame 1 and the last frame share this framing: outside, the passenger-side edge of the windscreen beside
// the pillar, band and dots over the light-grey cabin behind the glass
const CORNER = V(0.5, 1.22, -0.58);
const OPEN_POS = V(1.0, 1.36, -0.96);
const OPEN_TGT = V(0.42, 1.27, -0.43);
const WIDE = { pos: V(3.4, 1.75, -3.3), target: V(0.4, 1.0, -0.15) };

const poseFor = (w: World, b: B) => {
  const c = cuts(b);
  let keys;
  if (w === "open")
    keys = movesToKeys({ pos: OPEN_POS, target: OPEN_TGT, fov: 40 }, [
      // slide along the band, then pull back to the driver's eye so it's clearly a car's windscreen by ~2 s
      { from: 0, to: 1.2, pos: V(0.98, 1.3, -0.92), target: V(0.5, 1.19, -0.44) },
      { from: 1.1, to: c.toKiln + XF, pos: WIDE.pos, target: WIDE.target, ease: Easing.inOut(Easing.cubic) },
    ]);
  else if (w === "drive")
    // payoff in the real world: the car driving down the street, low front three-quarter, clear glass
    keys = movesToKeys({ pos: V(4.6, 0.95, -2.5), target: V(0.2, 1.05, 0), fov: 40 }, [
      { from: c.toDrive - XF, to: c.toBack + XF, pos: V(3.9, 1.15, -3.3), target: V(0.3, 1.05, 0) },
    ]);
  else
    // cta: from the front three-quarter view back into the frame-1 close-up
    keys = movesToKeys({ pos: WIDE.pos, target: WIDE.target, fov: 40 }, [
      { from: c.toBack - XF, to: b.end, pos: OPEN_POS, target: OPEN_TGT, ease: Easing.inOut(Easing.cubic) },
    ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.08), fov: 40 });
};

// ---------------- the real world: a quiet street, the car parked ----------------
const Street: React.FC<{ t: number; drive: boolean }> = ({ t, drive }) => {
  const blocks = useMemo(
    () =>
      [
        { x: -9, z: -9, w: 7, h: 6.5, d: 5, c: "#F3E3C7" },
        { x: -1, z: -9.5, w: 6, h: 9, d: 5, c: "#CFE4F2" },
        { x: 6.5, z: -9, w: 7, h: 5.5, d: 5, c: "#F6D9C8" },
        { x: 14, z: -9.5, w: 6, h: 8, d: 5, c: "#E5EEDB" },
        { x: 22, z: -9, w: 8, h: 6, d: 5, c: "#F3E3C7" },
        { x: 30, z: -9.5, w: 6, h: 10, d: 5, c: "#CFE4F2" },
        { x: 4, z: 9.5, w: 7, h: 7, d: 5, c: "#E9DCEF" },
        { x: 13, z: 9, w: 6, h: 5, d: 5, c: "#F6D9C8" },
        { x: 21, z: 9.5, w: 7, h: 9, d: 5, c: "#CFE4F2" },
        { x: 30, z: 9, w: 7, h: 6.5, d: 5, c: "#E5EEDB" },
      ].map((b) => ({ ...b, g: roundedBoxGeometry(b.w, b.h, b.d, 0.15) })),
    [],
  );
  // in the drive shot the street rolls past the car
  const roll = drive ? (t * 6) % 40 : 0;
  return (
    <>
      <DaySky sunDir={V(0.5, 0.65, -0.55)} />
      <Clouds center={V(20, 24, -30)} area={[120, 6, 40]} speed={-0.15} scale={2.4} count={12} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, 0, 0]}>
        <planeGeometry args={[160, 9]} />
        <meshStandardMaterial color="#A9ADB3" roughness={0.92} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[10, 0.06, s * 5.75]}>
          <planeGeometry args={[160, 2.5]} />
          <meshStandardMaterial color="#DDD7CC" roughness={0.85} />
        </mesh>
      ))}
      {new Array(22).fill(0).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-30 + i * 4 - roll, 0.01, 1.6]}>
          <planeGeometry args={[2, 0.14]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      ))}
      <group position={[-roll, 0, 0]}>
        {blocks.map((b, i) => (
          <group key={i}>
            {[0, 40].map((o) => (
              <mesh key={o} geometry={b.g} position={[b.x + o, b.h / 2, b.z]}>
                <meshStandardMaterial color={b.c} roughness={0.8} />
              </mesh>
            ))}
          </group>
        ))}
        {new Array(16).fill(0).map((_, i) => {
          const x = -12 + i * 5;
          const z = i % 2 ? -5.4 : 5.4;
          return (
            <group key={i} position={[x, 0, z]}>
              <mesh position={[0, 1.0, 0]}>
                <cylinderGeometry args={[0.1, 0.13, 2, 10]} />
                <meshStandardMaterial color="#8A6A4F" roughness={0.9} />
              </mesh>
              <mesh position={[0, 2.8, 0]} scale={[1, 1.15, 1]}>
                <sphereGeometry args={[1.1, 18, 14]} />
                <meshStandardMaterial color={i % 3 ? "#6DBB6A" : "#5FAE63"} roughness={0.8} />
              </mesh>
            </group>
          );
        })}
      </group>
      <BlenderHatchback paint={PAINT} frit controls={{ distance: drive ? t * 6 : 0 }} />
    </>
  );
};

// ---------------- 2D helpers ----------------
const Pill: React.FC<{ x: number; y: number; text: string; color: string; o: number; size?: number }> = ({ x, y, text, color, o, size = 44 }) =>
  o > 0 ? (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.85 + 0.15 * o})`, opacity: o, fontFamily: FONT, fontWeight: 700, fontSize: size, color: "#fff", background: color, padding: "10px 28px", borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 10px 26px rgba(0,0,0,0.22)" }}>{text}</div>
  ) : null;
const Tag: React.FC<{ x: number; y: number; text: string; o: number; color?: string; align?: "left" | "right" }> = ({ x, y, text, o, color = C.midnight, align = "left" }) =>
  o > 0 ? (
    <div style={{ position: "absolute", left: align === "left" ? x : undefined, right: align === "right" ? 1080 - x : undefined, top: y, transform: "translateY(-50%)", opacity: o, fontFamily: FONT, fontWeight: 700, fontSize: 40, color }}>{text}</div>
  ) : null;
const HoloGrid: React.FC<{ id: string }> = ({ id }) => (
  <defs>
    <pattern id={id} width="60" height="60" patternUnits="userSpaceOnUse">
      <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
    </pattern>
  </defs>
);

// ---------------- 2D: the hint, a glass sheet glowing in an oven ----------------
const Kiln2D: React.FC<{ t: number; from: number; label?: string; softAt?: number }> = ({ t, from, label = "glass oven · about 600 °C", softAt }) => {
  const k = prog(t, from - 0.2, from + 0.5, Easing.out(Easing.cubic));
  const glow = prog(t, from, from + 1.2);
  const sag = prog(t, from + 0.2, from + 1.8, Easing.inOut(Easing.sin));
  const flick = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
  // glass sheet seen side-on, sagging into its curve
  const glass = (y: number) => `M 250 ${y} Q 540 ${y + 120 * sag} 830 ${y}`;
  return (
    <AbsoluteFill style={{ backgroundColor: "#1A1220" }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="kglow" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#FF8A3D" stopOpacity={0.75 * glow * flick} />
            <stop offset="100%" stopColor="#FF4F28" stopOpacity={0} />
          </radialGradient>
        </defs>
        <g transform={`translate(540,960) scale(${0.9 + 0.1 * k}) translate(-540,-960)`} opacity={k}>
          {/* oven box */}
          <rect x={150} y={600} width={780} height={760} rx={56} fill="#2A2030" stroke="#4A3B52" strokeWidth={14} />
          <rect x={150} y={600} width={780} height={760} rx={56} fill="url(#kglow)" />
          {/* heating bars */}
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={220 + i * 135} y={660} width={100} height={26} rx={13} fill={`rgb(255,${Math.round(120 + 90 * glow * flick)},${Math.round(60 + 40 * glow)})`} opacity={0.4 + 0.6 * glow} />
          ))}
          {/* the curved mould */}
          <path d="M 250 1080 Q 540 1210 830 1080 L 830 1240 L 250 1240 Z" fill="#3B2F45" />
          {/* glass sheet with its black edges */}
          <path d={glass(1040)} stroke="#BFE3F7" strokeWidth={26} fill="none" opacity={0.9} />
          <path d={glass(1040)} stroke="#0D0D12" strokeWidth={26} fill="none" strokeDasharray="90 400 90 0" />
        </g>
      </svg>
      <Pill x={540} y={1440} text={label} color={C.orange} o={prog(t, from + 0.5, from + 0.9) * (softAt ? 1 - prog(t, softAt - 0.2, softAt) : 1)} />
      {softAt ? <Pill x={540} y={1440} text="soft enough to bend" color={C.orange} o={prog(t, softAt, softAt + 0.3)} /> : null}
    </AbsoluteFill>
  );
};

// ---------------- 2D: cross-section of the windscreen edge ----------------
// Side-on cut through the bottom edge: car body flange, glue bead, glass, black band on the inside face.
const Section2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const sIn = prog(t, b.sting, b.sting + 0.6, Easing.out(Easing.cubic));
  const hides = word(tl, "band", "hides", b.band + 1.0);
  const holds = word(tl, "band", "holds", b.band + 2.0);
  const glueIn = prog(t, b.band - 0.2, b.band + 0.3, Easing.out(Easing.back(1.5))); // glue first, seen through clear glass
  const bandIn = prog(t, hides - 0.1, hides + 0.6, Easing.inOut(Easing.cubic)); // then the band slides over and hides it
  const hideNote = prog(t, b.band, b.band + 0.4) * (1 - prog(t, b.uv - 0.3, b.uv));
  void holds;
  const sunIn = prog(t, b.uv - 0.1, b.uv + 0.4);
  const sunW = word(tl, "uv", "sunlight", b.uv + 0.9);
  const rays = prog(t, sunW - 0.2, sunW + 1.0);
  const shield = prog(t, sunW + 0.6, sunW + 1.0, Easing.out(Easing.back(1.6)));
  const wear = word(tl, "uv", "wear", b.uv + 2.0);
  void wear;
  // geometry (px): glass slab runs diagonally like a raked windscreen
  const G = { x0: 90, y0: 1150, x1: 1000, y1: 650, th: 64 };
  const along = (u: number, off = 0) => {
    const dx = G.x1 - G.x0, dy = G.y1 - G.y0, L = Math.hypot(dx, dy);
    const nx = dy / L, ny = -dx / L; // normal pointing up-left (outside)
    return [G.x0 + dx * u + nx * off, G.y0 + dy * u + ny * off];
  };
  const quad = (u0: number, u1: number, o0: number, o1: number) => {
    const p = [along(u0, o0), along(u1, o0), along(u1, o1), along(u0, o1)];
    return "M " + p.map((q) => q.join(" ")).join(" L ") + " Z";
  };
  const glue = along(0.17, -G.th / 2 - 38);
  const sunPos = [230, 640];
  const rayTargets = [0.08, 0.16, 0.24, 0.42, 0.55];
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <HoloGrid id="sgrid" />
        <rect width={1080} height={1920} fill="url(#sgrid)" />
        <g opacity={sIn} transform={`translate(540,1000) scale(${0.92 + 0.08 * sIn}) translate(-540,-1000)`}>
          {/* car body flange (the window frame) */}
          <path d={`M ${along(-0.04, -G.th / 2 - 74).join(" ")} L ${along(0.34, -G.th / 2 - 74).join(" ")} L ${along(0.34, -G.th / 2 - 118).join(" ")} L ${along(0.02, -G.th / 2 - 118).join(" ")} L ${along(0.02, -G.th / 2 - 118)[0]} 1420 L ${along(-0.04, -G.th / 2 - 74)[0]} 1420 Z`} fill="#24406E" stroke={HOLO.line} strokeWidth={4} />
          {/* glue bead */}
          <ellipse cx={glue[0]} cy={glue[1]} rx={92 * glueIn} ry={38 * glueIn} transform={`rotate(-28.8 ${glue[0]} ${glue[1]})`} fill={C.orange} stroke="#FF9E7F" strokeWidth={4} />
          {/* glass slab */}
          <path d={quad(0, 1, -G.th / 2, G.th / 2)} fill="#7FD8FF" opacity={0.28} stroke={HOLO.line} strokeWidth={4} />
          {/* black band printed on the inside face, sliding in from the edge */}
          <path d={quad(0, 0.34 * bandIn, -G.th / 2, -G.th / 2 + 16)} fill="#0A0A0F" />
          {/* dot fade after the band */}
          {bandIn > 0.98
            ? new Array(8).fill(0).map((_, i) => {
                const [x, y] = along(0.35 + i * 0.02, -G.th / 2 + 8);
                return <circle key={i} cx={x} cy={y} r={7.5 * (1 - i / 8)} fill="#0A0A0F" />;
              })
            : null}
          {/* outside viewer's line of sight: blocked once the band is there */}
          {/* someone outside looking at the edge: sees the glue, then only black */}
          <g opacity={hideNote}>
            <line x1={glue[0] + 150} y1={glue[1] - 330} x2={along(0.17, -G.th / 2 + 2)[0] + 14} y2={along(0.17, -G.th / 2 + 2)[1] - 10} stroke="#FFFFFF" strokeWidth={6} strokeDasharray="16 14" />
            <circle cx={glue[0] + 160} cy={glue[1] - 352} r={32} fill="#FFFFFF" />
            <circle cx={glue[0] + 154} cy={glue[1] - 345} r={13} fill={C.midnight} />
          </g>
          {/* the sun and its rays */}
          <g opacity={sunIn}>
            <circle cx={sunPos[0]} cy={sunPos[1]} r={70} fill="#FFC94A" />
            {new Array(10).fill(0).map((_, i) => {
              const a = (i / 10) * Math.PI * 2 + t * 0.6;
              return <line key={i} x1={sunPos[0] + Math.cos(a) * 92} y1={sunPos[1] + Math.sin(a) * 92} x2={sunPos[0] + Math.cos(a) * 122} y2={sunPos[1] + Math.sin(a) * 122} stroke="#FFC94A" strokeWidth={10} strokeLinecap="round" />;
            })}
            {rayTargets.map((u, i) => {
              const blocked = u < 0.34;
              const end = along(u, blocked ? -G.th / 2 + 14 : -G.th / 2 - 220);
              const r = Math.min(1, Math.max(0, rays * 1.4 - i * 0.08));
              const x = sunPos[0] + (end[0] - sunPos[0]) * r, y = sunPos[1] + (end[1] - sunPos[1]) * r;
              return <line key={i} x1={sunPos[0]} y1={sunPos[1]} x2={x} y2={y} stroke="#FFD35C" strokeWidth={7} strokeLinecap="round" opacity={0.9} />;
            })}
          </g>
          {/* shield badge on the band */}
          {shield > 0 ? (
            <g transform={`translate(${along(0.2, -G.th / 2 - 150).join(" ")}) scale(${shield})`}>
              <path d="M 0 -52 L 44 -36 L 40 10 C 34 40 0 56 0 56 C 0 56 -34 40 -40 10 L -44 -36 Z" fill={C.orange} stroke="#fff" strokeWidth={6} />
              <path d="M -18 2 L -4 16 L 20 -12" stroke="#fff" strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : null}
        </g>
      </svg>
      {/* labels */}
      <Tag x={700} y={640} text="glass" color={HOLO.line} o={sIn} />
      <Tag x={190} y={1350} text="car body" color="#9FC3FF" o={sIn} />
      <Pill x={540} y={1440} text={bandIn > 0.5 ? "black band hides it" : "the glue"} color={bandIn > 0.5 ? "#0A0A0F" : C.orange} o={Math.max(glueIn * (1 - prog(t, b.uv, b.uv + 0.3)), 0)} />
      <Pill x={540} y={1440} text="blocks the sun's UV" color={C.orange} o={shield} />
    </AbsoluteFill>
  );
};

// ---------------- 2D: the heat, the wavy line, and the dots ----------------
// Top: front view of a patch of glass at its edge (black band at the top, a grid behind the glass = your view).
// Bottom: a heat graph across that edge (left = black band, right = clear glass): first a sudden cliff,
// then, with the dots, a gentle slope. Thermometers come first (black climbs faster than clear).
const Heat2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const hIn = prog(t, b.faster - 0.2, b.faster + 0.4, Easing.out(Easing.cubic));
  const fasterW = word(tl, "faster", "faster", b.faster + 1.6);
  const heat = prog(t, b.faster + 0.2, fasterW + 0.6); // the band glows hot
  const thermo = prog(t, b.faster + 0.3, fasterW + 0.9);
  const hardW = word(tl, "edge", "hard", b.edge + 1.2);
  const wavyW = word(tl, "edge", "bends", b.edge + 2.4) + 0.5; // the grid starts to wobble on "bends"
  const graph = prog(t, b.edge - 0.1, b.edge + 0.4); // thermometers -> heat graph
  const cliff = prog(t, hardW - 0.3, hardW + 0.3); // highlight the sudden jump
  const wobble = prog(t, wavyW - 0.6, wavyW + 0.3) * (1 - prog(t, b.payoff + 1.0, b.payoff + 2.2));
  const dotsW = word(tl, "payoff", "dots", b.payoff + 0.3);
  const dots = prog(t, dotsW - 0.1, dotsW + 1.4, Easing.inOut(Easing.cubic));
  const gentlyW = word(tl, "payoff", "gently", b.payoff + 3.0);
  const ramp = prog(t, gentlyW - 0.8, gentlyW + 0.2, Easing.inOut(Easing.cubic)); // the cliff melts into a slope
  const ok = prog(t, gentlyW + 0.15, gentlyW + 0.55, Easing.out(Easing.back(1.6)));
  const P = { x: 140, y: 470, w: 800, h: 540, band: 170 };
  const edgeY = P.y + P.band;
  const dotRows = 9, pitch = 26;
  const bend = (y: number) => {
    const d = (y - edgeY) / (40 + 160 * dots);
    return 36 * wobble * Math.exp(-d * d);
  };
  const vLines = new Array(13).fill(0).map((_, i) => P.x + 30 + i * 65);
  const hLines = new Array(6).fill(0).map((_, i) => edgeY + 40 + i * 64);
  // heat graph
  const G = { x: 190, y: 1070, w: 700, h: 210 };
  const heatAt = (u: number) => {
    const step = u < 0.42 ? 1 : 0.15; // sudden cliff at the hard edge
    const slope = u < 0.28 ? 1 : u > 0.72 ? 0.15 : 1 - (0.85 * (u - 0.28)) / 0.44; // gentle fade with the dots
    return step + (slope - step) * ramp;
  };
  let curve = "";
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    curve += `${i ? " L" : "M"} ${G.x + u * G.w} ${G.y + G.h - 20 - heatAt(u) * (G.h - 50)}`;
  }
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <HoloGrid id="hgrid" />
        <defs>
          <radialGradient id="ovenGlow" cx="50%" cy="38%" r="55%">
            <stop offset="0%" stopColor="#FF7A3D" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#FF4F28" stopOpacity={0} />
          </radialGradient>
          <clipPath id="panel">
            <rect x={P.x} y={P.y} width={P.w} height={P.h} rx={34} />
          </clipPath>
          <linearGradient id="heatSharp" x1="0" y1="0" x2="0" y2="1">
            <stop offset={0} stopColor="#FF3B1F" />
            <stop offset={P.band / P.h} stopColor="#FF6A2B" />
            <stop offset={(P.band + 6) / P.h} stopColor="#FFD08A" stopOpacity={0.3} />
            <stop offset={1} stopColor="#FFD08A" stopOpacity={0.12} />
          </linearGradient>
          <linearGradient id="heatSmooth" x1="0" y1="0" x2="0" y2="1">
            <stop offset={0} stopColor="#FF3B1F" />
            <stop offset={(P.band - 10) / P.h} stopColor="#FF6A2B" />
            <stop offset={(P.band + dotRows * pitch + 40) / P.h} stopColor="#FFD08A" stopOpacity={0.3} />
            <stop offset={1} stopColor="#FFD08A" stopOpacity={0.12} />
          </linearGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#hgrid)" />
        <rect width={1080} height={1920} fill="url(#ovenGlow)" opacity={heat * (1 - 0.7 * dots) * (0.85 + 0.15 * Math.sin(t * 9))} />
        <g opacity={hIn} transform={`translate(540,800) scale(${0.92 + 0.08 * hIn}) translate(-540,-800)`}>
          <g clipPath="url(#panel)">
            <rect x={P.x} y={P.y} width={P.w} height={P.h} fill="#EAF6FF" />
            {vLines.map((x, i) => {
              let d = `M ${x} ${edgeY}`;
              for (let y = edgeY; y <= P.y + P.h; y += 10) d += ` L ${x + bend(y) * (i % 2 ? 1 : -1)} ${y}`;
              return <path key={i} d={d} stroke={C.midnight} strokeWidth={5} fill="none" opacity={0.75} />;
            })}
            {hLines.map((y, i) => {
              let d = `M ${P.x} ${y}`;
              for (let x = P.x; x <= P.x + P.w; x += 12) d += ` L ${x} ${y + bend(y) * 0.6 * Math.sin(x / 40)}`;
              return <path key={i} d={d} stroke={C.midnight} strokeWidth={5} fill="none" opacity={0.75} />;
            })}
            <rect x={P.x} y={P.y} width={P.w} height={P.band} fill="#0A0A0F" />
            {dots > 0
              ? new Array(dotRows).fill(0).map((_, r) =>
                  new Array(Math.ceil(P.w / pitch) + 1).fill(0).map((__, cIdx) => {
                    const rad = pitch * 0.6 * (1 - (r + 0.5) / dotRows) * Math.min(1, dots * 1.6 - r * 0.07);
                    if (rad <= 0.4) return null;
                    return <circle key={`${r}-${cIdx}`} cx={P.x + cIdx * pitch + (r % 2 ? pitch / 2 : 0)} cy={edgeY + pitch * 0.5 + r * pitch} r={rad} fill="#0A0A0F" />;
                  }),
                )
              : null}
            <rect x={P.x} y={P.y} width={P.w} height={P.h} fill="url(#heatSharp)" opacity={0.75 * heat * (1 - dots)} style={{ mixBlendMode: "screen" }} />
            <rect x={P.x} y={P.y} width={P.w} height={P.h} fill="url(#heatSmooth)" opacity={0.75 * heat * dots} style={{ mixBlendMode: "screen" }} />
          </g>
          <rect x={P.x} y={P.y} width={P.w} height={P.h} rx={34} fill="none" stroke={HOLO.line} strokeWidth={6} />
          <line x1={P.x - 20} y1={edgeY} x2={P.x + P.w + 20} y2={edgeY} stroke={C.orange} strokeWidth={6} strokeDasharray="20 14" opacity={cliff * (1 - dots)} />
        </g>
        {/* thermometers: black vs clear */}
        {[
          { x: 380, v: 0.2 + 0.72 * thermo, c: "#FF3B1F" },
          { x: 700, v: 0.2 + 0.25 * thermo, c: "#FFB25C" },
        ].map((m, i) => {
          const o = thermo * (1 - graph);
          if (o <= 0) return null;
          return (
            <g key={i} opacity={o}>
              <rect x={m.x - 20} y={1070} width={40} height={180} rx={20} fill="#1C2D52" stroke={HOLO.line} strokeWidth={4} />
              <circle cx={m.x} cy={1265} r={36} fill={m.c} stroke={HOLO.line} strokeWidth={4} />
              <rect x={m.x - 10} y={1070 + 180 * (1 - m.v)} width={20} height={180 * m.v + 18} rx={10} fill={m.c} />
            </g>
          );
        })}
        {/* heat graph across the edge */}
        {graph > 0 ? (
          <g opacity={graph}>
            <line x1={G.x} y1={G.y} x2={G.x} y2={G.y + G.h} stroke={HOLO.line} strokeWidth={4} />
            <line x1={G.x} y1={G.y + G.h} x2={G.x + G.w} y2={G.y + G.h} stroke={HOLO.line} strokeWidth={4} />
            <path d={curve} stroke={ramp > 0.5 ? "#7BE3A2" : "#FF6A2B"} strokeWidth={10} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {cliff * (1 - ramp) > 0 ? <circle cx={G.x + 0.42 * G.w} cy={G.y + G.h / 2} r={54} fill="none" stroke={C.orange} strokeWidth={6} opacity={cliff * (1 - ramp)} /> : null}
          </g>
        ) : null}
        {ok > 0 ? (
          <g transform={`translate(880,980) scale(${ok})`}>
            <circle r={58} fill="#2FB36B" stroke="#fff" strokeWidth={8} />
            <path d="M -24 2 L -6 20 L 26 -16" stroke="#fff" strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : null}
      </svg>
      <Tag x={420} y={1150} text="black" color="#FF8A6A" o={thermo * (1 - graph)} />
      <Tag x={740} y={1150} text="clear" color="#FFD08A" o={thermo * (1 - graph)} />
      <Tag x={110} y={1060} text="heat" color={HOLO.line} o={graph} />
      <Tag x={190} y={1320} text="black" color="#FF8A6A" o={graph} />
      <Tag x={800} y={1320} text="clear" color="#FFD08A" o={graph} />
      <Pill x={540} y={1420} text="black heats faster" color={C.orange} o={thermo * (1 - graph)} />
      <Pill x={540} y={1420} text="sudden jump → wavy glass" color={ORANGE_TEXT} o={cliff * Math.max(0, 1 - ramp * 2)} />
      <Pill x={540} y={1420} text="gentle fade → smooth glass" color="#2FB36B" o={Math.max(0, ramp * 2 - 1)} />
    </AbsoluteFill>
  );
};

const Layer: React.FC<{ opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>{children}</AbsoluteFill>
);

const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const c = cuts(b);
  const poses = useMemo(() => {
    const o: Partial<Record<World, (t: number) => Pose>> = {};
    for (const s of segs) o[s.w] = poseFor(s.w, b);
    return o as Record<World, (t: number) => Pose>;
  }, [b]); // eslint-disable-line react-hooks/exhaustive-deps
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const real = (w: World) => (
    <SceneCanvas pose={poses[w]} env={0.35}>
      <Street t={t} drive={w === "drive"} />
    </SceneCanvas>
  );
  const render = (w: World) => {
    if (w === "kiln") return <Kiln2D t={t} from={c.toKiln} />;
    if (w === "oven") return <Kiln2D t={t} from={c.toOven} label="the bending oven" softAt={word(tl, "oven", "soft", b.oven + 2.2)} />;
    if (w === "section") return <Section2D t={t} b={b} tl={tl} />;
    if (w === "heat") return <Heat2D t={t} b={b} tl={tl} />;
    return real(w);
  };
  let bloom = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: C.offWhite }}>
      {segs.map((s, i) => {
        const next = segs[i + 1]?.a ?? Infinity;
        if (t < s.a - XF || t > next + XF) return null;
        const kin = i === 0 ? 1 : k(s.a);
        const kout = next === Infinity ? 0 : k(next);
        const leaving = Math.abs(t - next) <= XF;
        const arriving = i > 0 && Math.abs(t - s.a) <= XF;
        if (arriving) bloom = Math.max(bloom, bell(kin));
        const scale = leaving ? 1 + 0.3 * kout : arriving ? 0.92 + 0.08 * kin : 1;
        const blur = leaving ? 9 * bell(kout) : arriving ? 7 * bell(kin) : 0;
        return (
          <Layer key={s.w} opacity={kin} scale={scale} blur={blur}>
            {render(s.w)}
          </Layer>
        );
      })}
      <AbsoluteFill style={{ backgroundColor: "#F4FAFF", opacity: 0.14 * bloom, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const WindscreenDots: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const c = cuts(b);
  const P = useMemo(() => {
    const o: Partial<Record<World, (t: number) => Pose>> = {};
    for (const s of segments(b)) o[s.w] = poseFor(s.w, b);
    return o as Record<World, (t: number) => Pose>;
  }, [b]);
  const main = (t: number) => {
    const w = worldAt(t, b);
    return w === "kiln" || w === "section" || w === "oven" || w === "heat" ? P.open(0) : P[w](t);
  };
  const labels: PinnedLabel[] = [
    { from: 1.2, to: c.toKiln - 0.15, text: "windscreen dots", at: () => CORNER.clone(), accent: true },
    { from: c.toDrive + 0.3, to: c.toBack - 0.1, text: "smooth, clear glass", at: () => V(0.45, 1.25, -0.2) },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Every car has these [dots].", "Nobody knows why."]}
      question={["", ""]}
      labels={labels}
    />
  );
};
