// LEGO 1958 brick, remake in the plane-window-v3 pattern (docs/GUIDEBOOK.md):
// a sunny playroom -> a faded 1958 brick and a brick from today -> the old one lifts and clicks on
// ("Wait… Wut?!") -> dolly-through into the hologram: the brick flips, its tubes light up ->
// 2D clutch diagram drawn in code (tubes squeeze between the studs) -> a 1958 desk: the sketch draws
// itself, the calendar flips 23 -> 28 January, "1:58 pm" -> back to the playroom: old on new, six
// bricks re-stacking for the 915 million fact -> end card.
// Units in 3D: CENTIMETRES (a 2x4 brick is 3.18 cm long). Bricks: src/common/brick3d.tsx.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { SAFE } from "../common/Captions";
import { HOLO, HoloEnv } from "../common/env";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { BRICK, Brick, studPositions, tubePositions } from "../common/brick3d";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "apart" | "try" | "sting" | "fits" | "tubes" | "clutch" | "inventor" | "patent" | "same" | "bonus" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  apart: beatOf(tl, "apart"),
  try: beatOf(tl, "try"),
  sting: beatOf(tl, "sting"),
  fits: beatOf(tl, "fits"),
  tubes: beatOf(tl, "tubes"),
  clutch: beatOf(tl, "clutch"),
  inventor: beatOf(tl, "inventor"),
  patent: beatOf(tl, "patent"),
  same: beatOf(tl, "same"),
  bonus: beatOf(tl, "bonus"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().startsWith(w));
  return hit ? hit.start : fallback;
};

// ---------------- worlds and cuts ----------------
const XF = 0.32;
type World = "room" | "holo" | "clutch" | "desk" | "room2";
export const cuts = (b: B, tl: Timeline) => ({
  toHolo: word(tl, "fits", "underneath", b.fits + 1.7) - 0.1,
  toClutch: b.clutch - 0.1,
  toDesk: b.inventor - 0.2,
  toRoom: b.same - 0.2,
});
const segments = (b: B, tl: Timeline): { w: World; a: number }[] => {
  const c = cuts(b, tl);
  return [
    { w: "room", a: -1 },
    { w: "holo", a: c.toHolo },
    { w: "clutch", a: c.toClutch },
    { w: "desk", a: c.toDesk },
    { w: "room2", a: c.toRoom },
  ];
};
const worldAt = (t: number, b: B, tl: Timeline): World => {
  const s = segments(b, tl);
  let w: World = "room";
  for (const x of s) if (t >= x.a) w = x.w;
  return w;
};

// ---------------- colours ----------------
const OLD = { color: "#B5473D", roughness: 0.55 }; // faded 1958 red
const NEW = { color: "#F5C02E", roughness: 0.24 }; // today's bright yellow
const BONUS = "#3E97DD";
const PALETTE = ["#F6C343", "#4FA3E0", "#F4F1EC", "#5DBB63", "#E0533D"];

// ---------------- shared textures ----------------
const blobTexture = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, "rgba(40,30,20,0.55)");
    r.addColorStop(1, "rgba(40,30,20,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    tex = new THREE.CanvasTexture(c);
    return tex;
  };
})();
const Shadow: React.FC<{ x: number; z: number; w: number; d: number; o?: number }> = ({ x, z, w, d, o = 1 }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.06, z]}>
    <planeGeometry args={[w, d]} />
    <meshBasicMaterial map={blobTexture()} transparent opacity={o} depthWrite={false} />
  </mesh>
);
const woodTexture = (base: string, line: string, planks: number) => {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < planks; i++) {
    const y = (i * 512) / planks;
    g.fillStyle = line;
    g.fillRect(0, y, 512, 2);
    for (let k = 0; k < 6; k++) {
      g.globalAlpha = 0.07;
      g.fillRect(0, y + 8 + k * ((512 / planks - 12) / 6) + Math.sin(i * 3 + k) * 3, 512, 1.5);
      g.globalAlpha = 1;
    }
    g.fillStyle = line;
    g.fillRect(((i * 197) % 400) + 40, y, 2, 512 / planks);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// ---------------- the playroom ----------------
type Placed = { nx: number; nz: number; x: number; y: number; z: number; ry: number; color: string };
const house = (): Placed[] => {
  const out: Placed[] = [];
  const P = BRICK.pitch;
  for (let k = 0; k < 4; k++) {
    const y = k * BRICK.h;
    const row = k % 2 === 0 ? [[4, -6.4], [4, -3.2], [4, 0]] : [[2, -7.2], [4, -4.8], [4, -1.6], [2, 1.2]];
    row.forEach(([n, x], i) => out.push({ nx: n, nz: 2, x: x - 2, y, z: -6.5, ry: 0, color: PALETTE[(k * 3 + i) % PALETTE.length] }));
  }
  for (let k = 0; k < 6; k++) out.push({ nx: 2, nz: 2, x: 3.4, y: k * BRICK.h, z: -6.5, ry: 0, color: PALETTE[(k + 1) % PALETTE.length] });
  out.push({ nx: 4, nz: 2, x: -9.5, y: 0, z: 3.5, ry: 0.7, color: PALETTE[1] });
  out.push({ nx: 2, nz: 2, x: -13, y: 0, z: -1.5, ry: -0.4, color: PALETTE[3] });
  out.push({ nx: 4, nz: 2, x: -13, y: 0, z: 5, ry: 2.2, color: PALETTE[2] });
  void P;
  return out;
};
// the old brick: lifts, flies over and clicks on at the sting
const oldPose = (t: number, b: B) => {
  const up = prog(t, b.try - 0.1, b.try + 0.7, Easing.inOut(Easing.cubic));
  const over = prog(t, b.try + 0.4, b.sting - 0.05, Easing.inOut(Easing.cubic));
  const drop = prog(t, b.sting, b.sting + 0.16, Easing.in(Easing.quad));
  const settle = t > b.sting + 0.16 ? Math.sin(Math.min(1, (t - b.sting - 0.16) / 0.25) * Math.PI) * 0.06 : 0;
  const x = interpolate(over, [0, 1], [-4.2, 0]);
  const z = interpolate(over, [0, 1], [0.8, 0]);
  const hover = interpolate(up, [0, 1], [0, 2.3]);
  const y = hover + (BRICK.h - 2.3) * drop * up + settle;
  const ry = interpolate(over, [0, 1], [0.35, 0]);
  return { x, y: t > b.sting ? Math.max(BRICK.h, y) : y, z, ry };
};
// six bricks of one colour, re-stacking through four of the 915 million ways
const P = BRICK.pitch;
const CONFIGS: [number, number, number, number][][] = [
  [0, 1, 2, 3, 4, 5].map((k) => [0, k, 0, 0]),
  [0, 1, 2, 3, 4, 5].map((k) => [k * P - 2 * P, k, 0, 0]),
  [
    [0, 0, -2 * P, 0],
    [0, 0, 0, 0],
    [0, 0, 2 * P, 0],
    [0, 1, -P, 0],
    [0, 1, P, 0],
    [0, 2, 0, 0],
  ],
  [0, 1, 2, 3, 4, 5].map((k) => [0, k, 0, k % 2 ? Math.PI / 2 : 0]),
];
const BONUS_AT = V(9.5, 0, 1.5);
const bonusBricks = (t: number, b: B) => {
  const steps = [b.bonus + 0.9, b.bonus + 2.2, b.bonus + 3.5];
  let from = CONFIGS[0];
  let to = CONFIGS[0];
  let u = 0;
  for (let i = 0; i < steps.length; i++) {
    if (t >= steps[i] - 0.5) {
      from = CONFIGS[i];
      to = CONFIGS[i + 1];
      u = prog(t, steps[i] - 0.5, steps[i] + 0.2, Easing.inOut(Easing.cubic));
    }
  }
  return from.map((f, i) => {
    const g = to[i];
    const k = Math.min(1, Math.max(0, u * 1.25 - i * 0.05));
    return { x: f[0] + (g[0] - f[0]) * k, y: (f[1] + (g[1] - f[1]) * k) * BRICK.h + Math.sin(k * Math.PI) * 0.8, z: f[2] + (g[2] - f[2]) * k, ry: f[3] + (g[3] - f[3]) * k };
  });
};

export const Room: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const floor = useMemo(() => {
    const tx = woodTexture("#E9D5B3", "#CDB28B", 6);
    tx.repeat.set(5, 5);
    return tx;
  }, []);
  const bricks = useMemo(house, []);
  const o = oldPose(t, b);
  const bonus = bonusBricks(t, b);
  return (
    <>
      <mesh>
        <sphereGeometry args={[180, 32, 16]} />
        <meshBasicMaterial color="#EAF5FB" side={THREE.BackSide} />
      </mesh>
      <ambientLight intensity={0.55} />
      <directionalLight position={[-30, 60, 40]} intensity={1.5} color="#FFF6E8" />
      <directionalLight position={[40, 20, -20]} intensity={0.35} color="#CFE8FF" />
      {/* floor, rug, walls, window */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial map={floor} roughness={0.75} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -1]}>
        <circleGeometry args={[34, 64]} />
        <meshStandardMaterial color="#9ED3F0" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -1]}>
        <ringGeometry args={[29, 30.5, 64]} />
        <meshStandardMaterial color="#F4F1EC" roughness={0.95} />
      </mesh>
      <mesh position={[0, 60, -70]}>
        <planeGeometry args={[400, 140]} />
        <meshStandardMaterial color="#F6F0E6" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4, -69.9]}>
        <planeGeometry args={[400, 8]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
      </mesh>
      <group position={[18, 42, -69.8]}>
        <mesh>
          <planeGeometry args={[46, 40]} />
          <meshBasicMaterial color="#A9DAF4" />
        </mesh>
        <mesh position={[-6, 6, 0.05]} scale={[1, 0.45, 1]}>
          <circleGeometry args={[7, 32]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[3, 7, 0.05]} scale={[1, 0.5, 1]}>
          <circleGeometry args={[5.5, 32]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        {[
          [0, 20.5, 50, 2],
          [0, -20.5, 50, 2],
          [-24, 0, 2, 43],
          [24, 0, 2, 43],
          [0, 0, 1.2, 40],
          [0, 0, 46, 1.2],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.2]}>
            <boxGeometry args={[w, h, 1]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
          </mesh>
        ))}
      </group>
      {/* the brick house and loose bricks */}
      {bricks.map((p, i) => (
        <Brick key={i} nx={p.nx} nz={p.nz} color={p.color} position={[p.x, p.y, p.z]} rotation={[0, p.ry, 0]} />
      ))}
      <Shadow x={-2} z={-6.5} w={15} d={4.5} o={0.6} />
      <Shadow x={3.4} z={-6.5} w={3.2} d={3.2} o={0.7} />
      {/* hero bricks */}
      <Brick {...NEW} position={[0, 0, 0]} />
      <Shadow x={0} z={0} w={5} d={3.2} o={0.75} />
      <Brick {...OLD} position={[o.x, o.y, o.z]} rotation={[0, o.ry, 0]} />
      <Shadow x={o.x} z={o.z} w={5} d={3.2} o={0.75 * (1 - Math.min(1, o.y / 2.5))} />
      {/* six of one colour */}
      {bonus.map((p, i) => (
        <Brick key={`b${i}`} color={BONUS} position={[BONUS_AT.x + p.x, p.y, BONUS_AT.z + p.z]} rotation={[0, p.ry, 0]} />
      ))}
      <Shadow x={BONUS_AT.x} z={BONUS_AT.z} w={6} d={6} o={0.6} />
    </>
  );
};

// ---------------- hologram: the brick flips, tubes light up ----------------
const holoBrick = (t: number, b: B, tl: Timeline) => {
  const c = cuts(b, tl);
  const flip = prog(t, c.toHolo + 0.25, c.toHolo + 1.5, Easing.inOut(Easing.cubic)) * Math.PI;
  const yaw = 0.18 * (t - c.toHolo) - 0.35;
  return { flip, yaw };
};
const HoloBrickScene: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const { flip, yaw } = holoBrick(t, b, tl);
  const hollow = word(tl, "tubes", "hollow", b.tubes + 1.0);
  const acc = prog(t, hollow - 0.1, hollow + 0.4) * (0.75 + 0.25 * Math.sin((t - hollow) * 7));
  return (
    <>
      <HoloEnv amount={1} floorY={-1.6} />
      <group position={[0, BRICK.h / 2 + 0.2, 0]} rotation={[0, yaw, 0]}>
        <group rotation={[flip, 0, 0]}>
          <Brick holo={1} tubeAccent={acc} position={[0, -BRICK.h / 2, 0]} />
        </group>
      </group>
    </>
  );
};

// ---------------- the 1958 desk ----------------
type Stroke = { pts: [number, number][]; color: string; w: number };
const sketchStrokes = (): Stroke[] => {
  const S: Stroke[] = [];
  const pencil = "#4B505E";
  const red = "#C2412F";
  const jit = (i: number) => Math.sin(i * 12.9898) * 2.2;
  const rect = (x: number, y: number, w: number, h: number, c = pencil, lw = 5) =>
    S.push({ pts: [[x, y], [x + w + jit(1), y + jit(2)], [x + w, y + h], [x + jit(3), y + h + jit(4)], [x, y]], color: c, w: lw });
  const circ = (cx: number, cy: number, r: number, c = pencil, lw = 4, dash = false) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2 + 0.4;
      pts.push([cx + Math.cos(a) * (r + jit(i) * 0.3), cy + Math.sin(a) * (r + jit(i + 9) * 0.3)]);
    }
    if (dash) for (let i = 0; i < 40; i += 4) S.push({ pts: pts.slice(i, i + 3), color: c, w: lw });
    else S.push({ pts, color: c, w: lw });
  };
  // plan view from below: walls, studs (dashed), the three tubes
  const X = 192, Y = 250, Wd = 640, Hd = 318, k = Wd / 31.8;
  rect(X, Y, Wd, Hd);
  rect(X + 1.5 * k, Y + 1.5 * k, Wd - 3 * k, Hd - 3 * k, pencil, 3);
  studPositions(4, 2).forEach(([sx, sz]) => circ(X + Wd / 2 + sx * 10 * k, Y + Hd / 2 + sz * 10 * k, 2.4 * k, pencil, 3, true));
  tubePositions(4, 2).forEach(([sx, sz]) => {
    circ(X + Wd / 2 + sx * 10 * k, Y + Hd / 2 + sz * 10 * k, 3.255 * k, pencil, 5);
    circ(X + Wd / 2 + sx * 10 * k, Y + Hd / 2 + sz * 10 * k, 2.4 * k, pencil, 3);
  });
  // side elevation with studs
  const sy = 760;
  rect(X, sy, Wd, 9.6 * k * 0.55);
  for (let i = 0; i < 4; i++) rect(X + (2 + i * 8 - 2.4) * k, sy - 1.7 * k * 0.55, 4.8 * k, 1.7 * k * 0.55, pencil, 4);
  // dimension line
  S.push({ pts: [[X, sy + 9.6 * k * 0.55 + 60], [X + Wd, sy + 9.6 * k * 0.55 + 60]], color: pencil, w: 3 });
  S.push({ pts: [[X, sy + 9.6 * k * 0.55 + 40], [X, sy + 9.6 * k * 0.55 + 80]], color: pencil, w: 3 });
  S.push({ pts: [[X + Wd, sy + 9.6 * k * 0.55 + 40], [X + Wd, sy + 9.6 * k * 0.55 + 80]], color: pencil, w: 3 });
  // scribbled notes (no words)
  for (let r = 0; r < 4; r++) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 30; i++) pts.push([X + i * (380 - r * 60) / 30, 1060 + r * 56 + Math.sin(i * 1.7 + r) * 9]);
    S.push({ pts, color: pencil, w: 3 });
  }
  // the idea, circled in red pencil
  circ(X + Wd / 2, Y + Hd / 2, 3.255 * k + 34, red, 7);
  S.push({ pts: [[X + Wd / 2 + 3.255 * k + 30, Y + Hd / 2 + 40], [X + Wd / 2 + 230, Y + Hd / 2 + 230], [X + Wd / 2 + 300, Y + Hd / 2 + 236]], color: red, w: 7 });
  return S;
};
const STROKES = sketchStrokes();
const STROKE_LEN = STROKES.map((s) => s.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - s.pts[i - 1][0], p[1] - s.pts[i - 1][1]) : 0), 0));
const TOTAL_LEN = STROKE_LEN.reduce((a, b) => a + b, 0);
const drawSketch = (g: CanvasRenderingContext2D, p: number) => {
  g.fillStyle = "#FBF8F1";
  g.fillRect(0, 0, 1024, 1448);
  g.strokeStyle = "#D9E6F2";
  g.lineWidth = 2;
  for (let y = 120; y < 1448; y += 52) {
    g.beginPath();
    g.moveTo(40, y);
    g.lineTo(984, y);
    g.stroke();
  }
  let left = p * TOTAL_LEN;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (let i = 0; i < STROKES.length && left > 0; i++) {
    const s = STROKES[i];
    g.strokeStyle = s.color;
    g.lineWidth = s.w;
    g.beginPath();
    g.moveTo(s.pts[0][0], s.pts[0][1]);
    for (let j = 1; j < s.pts.length && left > 0; j++) {
      const [ax, ay] = s.pts[j - 1];
      const [bx, by] = s.pts[j];
      const d = Math.hypot(bx - ax, by - ay);
      const u = Math.min(1, left / Math.max(d, 1e-6));
      g.lineTo(ax + (bx - ax) * u, ay + (by - ay) * u);
      left -= d;
    }
    g.stroke();
  }
};
const calendarTex = (() => {
  const m = new Map<number, THREE.CanvasTexture>();
  return (day: number) => {
    const hit = m.get(day);
    if (hit) return hit;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 600;
    const g = c.getContext("2d")!;
    g.fillStyle = "#FFFFFF";
    g.fillRect(0, 0, 512, 600);
    g.fillStyle = "#D63A14";
    g.fillRect(0, 0, 512, 150);
    g.fillStyle = "#FFFFFF";
    g.font = "700 96px Fredoka";
    g.textAlign = "center";
    g.fillText("JAN", 256, 112);
    g.fillStyle = C.midnight;
    g.font = "700 300px Fredoka";
    g.fillText(String(day), 256, 450);
    g.font = "600 70px Fredoka";
    g.fillText("1958", 256, 560);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    m.set(day, t);
    return t;
  };
})();
const PAPER = { x: -1, z: 0.5, ry: -0.1 };
const CAL = V(-17, 0, -7);
const Desk: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const wood = useMemo(() => {
    const tx = woodTexture("#C99B6D", "#A97C52", 4);
    tx.repeat.set(2, 2);
    return tx;
  }, []);
  const paper = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 1448;
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    return { c, tx, last: -1 };
  }, []);
  const p = prog(t, b.inventor + 0.2, b.patent - 0.2, Easing.inOut(Easing.sin));
  const q = Math.round(p * 120) / 120;
  if (q !== paper.last) {
    drawSketch(paper.c.getContext("2d")!, q);
    paper.tx.needsUpdate = true;
    paper.last = q;
  }
  const day = 23 + Math.round(5 * prog(t, b.patent + 0.1, b.patent + 1.4, Easing.inOut(Easing.cubic)));
  // the pencil follows the drawing loosely
  const px = interpolate(p, [0, 0.5, 1], [-6, 4, 2]) + Math.sin(t * 9) * 0.4 * (p > 0 && p < 1 ? 1 : 0);
  const pz = interpolate(p, [0, 0.5, 1], [-6, -3, 4]);
  return (
    <>
      <mesh>
        <sphereGeometry args={[180, 32, 16]} />
        <meshBasicMaterial color="#F4E7D3" side={THREE.BackSide} />
      </mesh>
      <ambientLight intensity={0.6} />
      <directionalLight position={[-20, 50, 30]} intensity={1.4} color="#FFEBD0" />
      <pointLight position={[14, 22, -8]} intensity={260} distance={70} color="#FFD9A0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[160, 110]} />
        <meshStandardMaterial map={wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 40, -55]}>
        <planeGeometry args={[220, 90]} />
        <meshStandardMaterial color="#EFE2CC" roughness={0.95} />
      </mesh>
      {/* paper with the sketch */}
      <mesh rotation={[-Math.PI / 2, 0, PAPER.ry]} position={[PAPER.x, 0.05, PAPER.z]}>
        <planeGeometry args={[21, 29.7]} />
        <meshStandardMaterial map={paper.tx} roughness={0.9} />
      </mesh>
      <Shadow x={PAPER.x + 0.5} z={PAPER.z + 0.5} w={26} d={34} o={0.35} />
      {/* pencil */}
      <group position={[px + 2, 0.45, pz]} rotation={[0, -0.9, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.38, 0.38, 15, 6]} />
          <meshStandardMaterial color="#F2C230" roughness={0.5} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-8.1, 0, 0]}>
          <coneGeometry args={[0.38, 1.4, 6]} />
          <meshStandardMaterial color="#E8C9A0" roughness={0.7} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-8.95, 0, 0]}>
          <coneGeometry args={[0.12, 0.45, 8]} />
          <meshStandardMaterial color="#3A3D45" roughness={0.4} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[7.8, 0, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.8, 12]} />
          <meshStandardMaterial color="#E58A8A" roughness={0.8} />
        </mesh>
      </group>
      {/* the 1958 brick on the desk */}
      <Brick {...OLD} position={[14, 0, 6]} rotation={[0, -0.5, 0]} />
      <Shadow x={14} z={6} w={5} d={3.4} o={0.7} />
      {/* desk calendar: 23 -> 28 January */}
      <group position={CAL.toArray()} rotation={[0, 0.45, 0]}>
        <mesh position={[0, 3.4, 0]} rotation={[-0.18, 0, 0]}>
          <boxGeometry args={[6, 7, 0.4]} />
          <meshStandardMaterial color="#E9E3D8" roughness={0.8} />
        </mesh>
        <mesh position={[0, 3.45, 0.32]} rotation={[-0.18, 0, 0]}>
          <planeGeometry args={[5.4, 6.3]} />
          <meshStandardMaterial map={calendarTex(day)} roughness={0.8} />
        </mesh>
      </group>
      <Shadow x={CAL.x} z={CAL.z + 0.5} w={8} d={4} o={0.5} />
      {/* desk lamp */}
      <group position={[16, 0, -9]}>
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[3, 3.4, 0.8, 32]} />
          <meshStandardMaterial color="#2F6E62" roughness={0.4} />
        </mesh>
        <mesh position={[0, 8, 0]} rotation={[0, 0, 0.25]}>
          <cylinderGeometry args={[0.35, 0.35, 15, 12]} />
          <meshStandardMaterial color="#2F6E62" roughness={0.4} />
        </mesh>
        <mesh position={[-3.5, 15.2, 2]} rotation={[0.5, 0, 0.9]}>
          <coneGeometry args={[3.6, 5, 32, 1, true]} />
          <meshStandardMaterial color="#2F6E62" roughness={0.4} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
  );
};

// ---------------- 2D: clutch power (drawn in code, hologram style) ----------------
const MM = 26; // px per mm
const CX = 515;
const CY = 960;
const Clutch: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const squeeze = word(tl, "clutch", "squeeze", b.clutch + 0.5);
  const power = word(tl, "clutch", "clutch", b.clutch + 3.0);
  const studsIn = (i: number) => prog(t, b.clutch - 0.1 + i * 0.05, b.clutch + 0.25 + i * 0.05, Easing.out(Easing.back(1.6)));
  const upper = prog(t, b.clutch + 0.4, b.clutch + 1.0, Easing.out(Easing.cubic));
  const sq = prog(t, squeeze, squeeze + 0.5);
  const pulse = sq * (0.6 + 0.4 * Math.sin((t - squeeze) * 8));
  const studs = studPositions(4, 2).map(([x, z]) => ({ x: CX + x * 10 * MM, y: CY + z * 10 * MM }));
  const tubes = tubePositions(4, 2).map(([x, z]) => ({ x: CX + x * 10 * MM, y: CY + z * 10 * MM }));
  const L = 31.8 * MM, W = 15.8 * MM, wall = 1.5 * MM;
  const contacts: { x: number; y: number }[] = [];
  tubes.forEach((tb) =>
    studs.forEach((s) => {
      const d = Math.hypot(s.x - tb.x, s.y - tb.y);
      if (d < 6 * MM) contacts.push({ x: s.x + ((tb.x - s.x) / d) * 2.4 * MM, y: s.y + ((tb.y - s.y) / d) * 2.4 * MM });
    }),
  );
  studs.forEach((s) => contacts.push({ x: s.x, y: s.y + Math.sign(s.y - CY) * 2.4 * MM }));
  const tubeCol = sq > 0 ? C.orange : HOLO.line;
  const lab = (x: number, y: number, text: string, accent: boolean, op: number) =>
    op > 0 ? (
      <div
        style={{
          position: "absolute",
          left: Math.min(Math.max(SAFE.left, x), SAFE.right - 330),
          top: y,
          opacity: op,
          background: accent ? C.orange : C.offWhite,
          color: accent ? C.offWhite : C.midnight,
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: accent ? 54 : 42,
          padding: accent ? "14px 34px" : "10px 26px",
          borderRadius: 40,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    ) : null;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="cgrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
          <radialGradient id="cvig" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#163266" />
            <stop offset="100%" stopColor={HOLO.bg} />
          </radialGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#cvig)" />
        <rect width={1080} height={1920} fill="url(#cgrid)" />
        {/* the brick below: its top and eight studs */}
        <rect x={CX - L / 2} y={CY - W / 2} width={L} height={W} rx={10} fill="#0F2550" stroke={HOLO.line} strokeOpacity={0.35} strokeWidth={3} strokeDasharray="14 10" opacity={studsIn(0)} />
        {studs.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={2.4 * MM * studsIn(i)} fill={HOLO.fill} fillOpacity={0.45} stroke={HOLO.line} strokeWidth={5} />
        ))}
        {/* the brick on top, seen from below: walls and three tubes */}
        <g opacity={upper} transform={`translate(${CX},${CY}) scale(${1.08 - 0.08 * upper}) translate(${-CX},${-CY})`}>
          <path
            d={`M ${CX - L / 2} ${CY - W / 2} h ${L} v ${W} h ${-L} Z M ${CX - L / 2 + wall} ${CY - W / 2 + wall} v ${W - 2 * wall} h ${L - 2 * wall} v ${-(W - 2 * wall)} Z`}
            fill={HOLO.line}
            fillOpacity={0.25}
            fillRule="evenodd"
            stroke={HOLO.line}
            strokeWidth={4}
          />
          {tubes.map((tb, i) => (
            <g key={i}>
              <circle cx={tb.x} cy={tb.y} r={(3.255 + 2.4) / 2 * MM} fill="none" stroke={tubeCol} strokeOpacity={0.35 + 0.4 * sq} strokeWidth={(3.255 - 2.4) * MM} />
              <circle cx={tb.x} cy={tb.y} r={3.255 * MM} fill="none" stroke={tubeCol} strokeWidth={5} />
              <circle cx={tb.x} cy={tb.y} r={2.4 * MM} fill="none" stroke={tubeCol} strokeWidth={3} />
            </g>
          ))}
        </g>
        {/* where they grip */}
        {contacts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={9 + 6 * pulse} fill={C.orange} opacity={pulse} />
        ))}
      </svg>
      {lab(studs[0].x - 60, CY - W / 2 - 115, "stud", false, prog(t, b.clutch + 0.3, b.clutch + 0.6) * (1 - prog(t, power - 0.2, power + 0.1)))}
      {lab(tubes[1].x - 60, CY - W / 2 - 115, "tube", false, prog(t, b.clutch + 0.9, b.clutch + 1.2) * (1 - prog(t, power - 0.2, power + 0.1)))}
      {lab(CX - 200, CY + W / 2 + 90, "clutch power", true, prog(t, power, power + 0.3))}
    </AbsoluteFill>
  );
};

// ---------------- cameras (cm) ----------------
export const roomPose = (b: B, tl: Timeline) => {
  const keys = movesToKeys({ pos: V(14, 14, 31), target: V(-2, 1.5, -2), fov: 40 }, [
    { from: 0, to: b.apart, pos: V(2, 9, 25), target: V(-2, 1.0, -1) },
    { from: b.apart, to: b.try, pos: V(-0.5, 6.5, 21), target: V(-2, 1.0, 0) },
    { from: b.try, to: b.sting + 0.1, pos: V(2, 6, 17), target: V(-1.0, 1.6, 0) },
    { from: b.sting + 0.1, to: cuts(b, tl).toHolo + XF, pos: V(3.4, 3.8, 9.6), target: V(0, 1.0, 0) },
  ]);
  const keys2 = movesToKeys({ pos: V(-7, 4.2, 9), target: V(0, 1.1, 0), fov: 40 }, [
    { from: b.same, to: b.bonus, pos: V(4.5, 3.6, 8.5), target: V(0.6, 1.2, 0) },
    { from: b.bonus, to: b.bonus + 1.2, pos: V(16.5, 12, 19), target: V(9.5, 1.0, 1.0) },
    { from: b.outro - 0.2, to: b.outro + 2.4, pos: V(22, 15, 32), target: V(2, 2, -2) },
  ]);
  const c = cuts(b, tl);
  return (t: number): Pose => ({ ...float(keysPose(t, t >= c.toRoom - XF ? keys2 : keys), t, 0.25), fov: 40 });
};
export const holoPose = (b: B, tl: Timeline) => {
  const c = cuts(b, tl);
  const keys = movesToKeys({ pos: V(5.2, 3.6, 7.2), target: V(0, 0.5, 0), fov: 40 }, [
    { from: c.toHolo, to: c.toHolo + 1.6, pos: V(3.6, 5.6, 5.4), target: V(0, 0.55, 0) },
    { from: c.toHolo + 1.6, to: c.toClutch + XF, pos: V(2.6, 6.0, 4.0), target: V(0, 0.6, 0) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.2), fov: 40 });
};
export const deskPose = (b: B) => {
  const keys = movesToKeys({ pos: V(6, 34, 26), target: V(-1, 0, 0), fov: 40 }, [
    { from: b.inventor - 0.2, to: b.patent - 0.3, pos: V(3, 26, 17), target: V(-1, 0, -1) },
    { from: b.patent - 0.3, to: b.patent + 1.2, pos: V(-4, 16, 15), target: V(-16.5, 2.6, -7) },
    { from: b.patent + 1.2, to: b.same + XF, pos: V(-3, 17, 17), target: V(-15.5, 2.4, -6.5) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.4), fov: 40 });
};

// ---------------- compositing ----------------
const Layer: React.FC<{ opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>{children}</AbsoluteFill>
);
const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b, tl);
  const rPose = useMemo(() => roomPose(b, tl), [b, tl]);
  const hPose = useMemo(() => holoPose(b, tl), [b, tl]);
  const dPose = useMemo(() => deskPose(b), [b]);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => {
    if (w === "room" || w === "room2")
      return (
        <SceneCanvas pose={rPose}>
          <Room t={t} b={b} />
        </SceneCanvas>
      );
    if (w === "holo")
      return (
        <SceneCanvas pose={hPose}>
          <HoloBrickScene t={t} b={b} tl={tl} />
        </SceneCanvas>
      );
    if (w === "desk")
      return (
        <SceneCanvas pose={dPose}>
          <Desk t={t} b={b} />
        </SceneCanvas>
      );
    return <Clutch t={t} b={b} tl={tl} />;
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
        if (arriving && (s.w === "desk" || s.w === "room2" || s.w === "holo")) bloom = Math.max(bloom, bell(kin));
        const scale = leaving ? 1 + 0.3 * kout : arriving ? 0.92 + 0.08 * kin : 1;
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

// documentary-style credit (name, role, year)
const Credit: React.FC<{ t: number; from: number; to: number; name: string; role: string; chip: string }> = ({ t, from, to, name, role, chip }) => {
  const s = prog(t, from, from + 0.5, Easing.out(Easing.cubic)) * (1 - prog(t, to - 0.4, to));
  if (s <= 0) return null;
  return (
    <div style={{ position: "absolute", left: SAFE.left + 10, top: 1180, opacity: s, transform: `translateX(${(1 - s) * -40}px)`, fontFamily: FONT, display: "flex" }}>
      <div style={{ width: 14, background: C.orange, borderRadius: 7 }} />
      <div style={{ background: "rgba(244,241,236,0.96)", padding: "22px 34px", borderRadius: "0 26px 26px 0", boxShadow: "0 12px 30px rgba(14,21,48,0.25)" }}>
        <div style={{ fontSize: 56, fontWeight: 700, color: C.midnight, lineHeight: 1.05 }}>{name}</div>
        <div style={{ fontSize: 38, fontWeight: 600, color: C.midnight, opacity: 0.85 }}>{role}</div>
        <div style={{ marginTop: 10, display: "inline-block", background: C.midnight, color: C.offWhite, fontSize: 34, fontWeight: 700, padding: "6px 18px", borderRadius: 20 }}>{chip}</div>
      </div>
    </div>
  );
};

export const Lego2: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const rPose = useMemo(() => roomPose(b, tl), [b, tl]);
  const hPose = useMemo(() => holoPose(b, tl), [b, tl]);
  const dPose = useMemo(() => deskPose(b), [b]);
  const main = (t: number) => {
    const w = worldAt(t, b, tl);
    return w === "holo" ? hPose(t) : w === "desk" ? dPose(t) : rPose(t);
  };
  const top = BRICK.h + BRICK.studH + 0.15;
  const labels: PinnedLabel[] = [
    { from: b.apart + 0.3, to: b.try + 0.5, text: "1958", at: (t) => { const o = oldPose(t, b); return V(o.x, o.y + top, o.z); }, accent: true },
    { from: b.apart + 0.6, to: b.try + 0.5, text: "today", at: () => V(0, top, 0) },
    { from: word(tl, "tubes", "hollow", b.tubes + 1) + 0.2, to: cuts(b, tl).toClutch - 0.1, text: "hollow tubes", at: () => V(0, BRICK.h + 0.25, 0), accent: true },
    { from: b.same + 0.5, to: b.bonus - 0.1, text: "1958", at: () => V(0, 2 * BRICK.h + BRICK.studH + 0.2, 0), accent: true },
    { from: b.same + 0.8, to: b.bonus - 0.1, text: "today", at: () => V(1.9, 0.5, 0.4) },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Will a [1958] LEGO brick", "fit one made [today]?"]}
      question={["What was your", "first LEGO set?"]}
      labels={labels}
      extras={(t) => (
        <>
          <Credit t={t} from={b.inventor + 0.3} to={b.patent - 0.1} name="Godtfred Kirk Christiansen" role="LEGO owner and managing director" chip="sketch · Jan 1958" />
          <FactCard t={t} from={b.patent + 1.4} to={b.same - 0.1} big="1:58 pm" small="28 Jan 1958: patent filed" top={1190} />
          <FactCard t={t} from={b.bonus + 0.5} to={b.outro + 0.2} big="915,103,765" small="ways to join six 2×4 bricks" top={1250} bigSize={130} />
        </>
      )}
    />
  );
};
