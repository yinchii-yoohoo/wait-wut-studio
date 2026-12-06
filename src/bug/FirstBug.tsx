// "Was the first computer bug a real bug?" in the plane-window-v3 pattern (docs/GUIDEBOOK.md):
// a bright desk, a laptop error ("we say it has a bug") -> "Wait… Wut?!" -> the year rolls back
// 2026 -> 1947 -> the Harvard Mark II room, a moth flutters in -> dolly into a 2D relay drawn in code:
// it clicks, then the moth jams the contacts -> the logbook page: moth taped in, the note writes itself,
// credit cards for Edison and Grace Hopper -> a glass case drops over the book (Smithsonian) -> end card.
// Units: METRES. No photos of people; credits are cards only.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { SAFE } from "../common/Captions";
import { HOLO } from "../common/env";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, logZoom, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, endOf, prog } from "../common/timeline";

export type B = Record<"hook" | "crash" | "tease" | "sting" | "stingEnd" | "rewind" | "relay" | "moth" | "log" | "joke" | "hopper" | "museum" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  crash: beatOf(tl, "crash"),
  tease: beatOf(tl, "tease"),
  sting: beatOf(tl, "sting"),
  stingEnd: endOf(tl, "sting"),
  rewind: beatOf(tl, "rewind"),
  relay: beatOf(tl, "relay"),
  moth: beatOf(tl, "moth"),
  log: beatOf(tl, "log"),
  joke: beatOf(tl, "joke"),
  hopper: beatOf(tl, "hopper"),
  museum: beatOf(tl, "museum"),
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
type World = "desk" | "lab" | "relay" | "log";
export const cuts = (b: B, tl: Timeline) => ({
  toLab: b.sting + 1.3,
  toRelay: word(tl, "relay", "relays", b.relay + 2.2) - 0.2,
  toLog: b.log - 0.15,
});
const segments = (b: B, tl: Timeline): { w: World; a: number }[] => {
  const c = cuts(b, tl);
  return [
    { w: "desk", a: -1 },
    { w: "lab", a: c.toLab },
    { w: "relay", a: c.toRelay },
    { w: "log", a: c.toLog },
  ];
};
const worldAt = (t: number, b: B, tl: Timeline): World => {
  let w: World = "desk";
  for (const x of segments(b, tl)) if (t >= x.a) w = x.w;
  return w;
};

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
const woodTex = (base: string, line: string, n: number) =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < n; i++) {
      const y = (i * 512) / n;
      g.fillStyle = line;
      g.fillRect(0, y, 512, 2);
      g.globalAlpha = 0.08;
      for (let k = 0; k < 5; k++) g.fillRect(0, y + 10 + k * (512 / n / 6) + Math.sin(i + k) * 3, 512, 1.5);
      g.globalAlpha = 1;
    }
  });

// moth shape used in 2D (SVG) and on canvas
export const mothSvg = (flap: number, col = "#8C7A5B", line = "#4A3F2E") => (
  <g>
    <path d={`M 0 0 C -30 ${-36 * flap} -78 ${-40 * flap} -86 ${-8 * flap} C -80 ${14 * flap} -40 ${18 * flap} 0 6 Z`} fill={col} stroke={line} strokeWidth={3} />
    <path d={`M 0 0 C 30 ${-36 * flap} 78 ${-40 * flap} 86 ${-8 * flap} C 80 ${14 * flap} 40 ${18 * flap} 0 6 Z`} fill={col} stroke={line} strokeWidth={3} />
    <path d={`M 0 6 C -26 ${16 * flap} -52 ${40 * flap} -40 ${50 * flap} C -20 ${46 * flap} -6 ${26 * flap} 0 12 Z`} fill="#A8936C" stroke={line} strokeWidth={3} />
    <path d={`M 0 6 C 26 ${16 * flap} 52 ${40 * flap} 40 ${50 * flap} C 20 ${46 * flap} 6 ${26 * flap} 0 12 Z`} fill="#A8936C" stroke={line} strokeWidth={3} />
    <ellipse cx={0} cy={8} rx={8} ry={26} fill="#5E4F38" />
    <path d="M -3 -16 C -10 -30 -18 -36 -26 -38 M 3 -16 C 10 -30 18 -36 26 -38" stroke={line} strokeWidth={3} fill="none" />
  </g>
);
const drawMoth = (g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) => {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.strokeStyle = "#4A3F2E";
  g.lineWidth = 3;
  const wing = (dir: number, top: boolean) => {
    g.beginPath();
    if (top) {
      g.moveTo(0, 0);
      g.bezierCurveTo(30 * dir, -36, 78 * dir, -40, 86 * dir, -8);
      g.bezierCurveTo(80 * dir, 14, 40 * dir, 18, 0, 6);
      g.fillStyle = "#8C7A5B";
    } else {
      g.moveTo(0, 6);
      g.bezierCurveTo(26 * dir, 16, 52 * dir, 40, 40 * dir, 50);
      g.bezierCurveTo(20 * dir, 46, 6 * dir, 26, 0, 12);
      g.fillStyle = "#A8936C";
    }
    g.closePath();
    g.fill();
    g.stroke();
  };
  wing(-1, false);
  wing(1, false);
  wing(-1, true);
  wing(1, true);
  g.fillStyle = "#5E4F38";
  g.beginPath();
  g.ellipse(0, 8, 8, 26, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
};

// ---------------- 1. the modern desk ----------------
const screenTex = (err: number) =>
  canvasTex(640, 420, (g) => {
    g.fillStyle = "#E9EEF5";
    g.fillRect(0, 0, 640, 420);
    g.fillStyle = "#FFFFFF";
    g.fillRect(30, 30, 580, 360);
    g.fillStyle = "#D7DEE8";
    g.fillRect(30, 30, 580, 34);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = "#E4E9F0";
      g.fillRect(60, 90 + i * 46, 320 - (i % 3) * 60, 18);
    }
    g.fillStyle = "#BFE3F7";
    g.fillRect(420, 90, 160, 120);
    if (err > 0) {
      g.globalAlpha = err;
      g.fillStyle = "rgba(14,21,48,0.25)";
      g.fillRect(30, 30, 580, 360);
      g.fillStyle = "#FFFFFF";
      g.beginPath();
      g.roundRect(120, 110, 400, 210, 24);
      g.fill();
      g.fillStyle = "#E23B45";
      g.beginPath();
      g.arc(190, 175, 34, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#FFFFFF";
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(176, 161);
      g.lineTo(204, 189);
      g.moveTo(204, 161);
      g.lineTo(176, 189);
      g.stroke();
      g.fillStyle = C.midnight;
      g.font = "700 34px Fredoka";
      g.fillText("App crashed", 245, 168);
      g.font = "500 24px Fredoka";
      g.fillText("Something went wrong.", 245, 202);
      g.fillStyle = C.orange;
      g.beginPath();
      g.roundRect(330, 248, 160, 48, 24);
      g.fill();
      g.fillStyle = "#FFFFFF";
      g.font = "700 24px Fredoka";
      g.fillText("Report bug", 350, 280);
      g.globalAlpha = 1;
    }
  });
const Desk: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const wood = useMemo(() => {
    const x = woodTex("#E8D3B0", "#CDB28B", 3);
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    return x;
  }, []);
  const err = prog(t, b.crash + 0.5, b.crash + 0.9, Easing.out(Easing.back(1.6)));
  const scr = useMemo(() => ({ off: screenTex(0), on: screenTex(1) }), []);
  const lid = useMemo(() => roundedBoxGeometry(0.34, 0.23, 0.008, 0.004), []);
  const base = useMemo(() => roundedBoxGeometry(0.34, 0.22, 0.016, 0.006), []);
  return (
    <>
      <mesh>
        <sphereGeometry args={[30, 32, 16]} />
        <meshBasicMaterial color="#EAF5FB" side={THREE.BackSide} />
      </mesh>
      <ambientLight intensity={0.45} />
      <directionalLight position={[-1, 2, 1.5]} intensity={1.5} color="#FFF4E4" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3, 2]} />
        <meshStandardMaterial map={wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.9, -0.9]}>
        <planeGeometry args={[6, 2]} />
        <meshStandardMaterial color="#F6F0E6" roughness={0.9} />
      </mesh>
      {/* laptop */}
      <mesh geometry={base} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <meshStandardMaterial color="#C9CDD4" metalness={0.5} roughness={0.35} />
      </mesh>
      <group position={[0, 0.016, -0.11]} rotation={[-0.25, 0, 0]}>
        <mesh geometry={lid} position={[0, 0.115, -0.004]}>
          <meshStandardMaterial color="#C9CDD4" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.118, 0.001]}>
          <planeGeometry args={[0.31, 0.2]} />
          <meshStandardMaterial map={err > 0.5 ? scr.on : scr.off} emissive="#FFFFFF" emissiveMap={err > 0.5 ? scr.on : scr.off} emissiveIntensity={0.55} />
        </mesh>
      </group>
      <mesh position={[0, 0.0175, 0.03]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.28, 0.1]} />
        <meshStandardMaterial color="#2F3440" roughness={0.6} />
      </mesh>
      {/* mug and plant */}
      <mesh position={[0.32, 0.05, 0.05]}>
        <cylinderGeometry args={[0.04, 0.036, 0.1, 32]} />
        <meshStandardMaterial color={C.orange} roughness={0.4} />
      </mesh>
      <mesh position={[-0.34, 0.05, -0.12]}>
        <cylinderGeometry args={[0.055, 0.045, 0.1, 32]} />
        <meshStandardMaterial color="#F4F1EC" roughness={0.7} />
      </mesh>
      {[[0, 0.15, 0], [0.04, 0.2, 0.02], [-0.04, 0.19, -0.02], [0.01, 0.24, -0.01]].map(([x, y, z], i) => (
        <mesh key={i} position={[-0.34 + x, y, -0.12 + z]} scale={[1, 1.3, 1]}>
          <sphereGeometry args={[0.045, 16, 12]} />
          <meshStandardMaterial color="#5DBB63" roughness={0.8} />
        </mesh>
      ))}
    </>
  );
};
const deskPose = (b: B) => {
  const keys = movesToKeys({ pos: V(0.62, 0.42, 0.85), target: V(0, 0.1, -0.05), fov: 40 }, [
    { from: 0, to: b.crash, pos: V(0.4, 0.33, 0.66), target: V(0, 0.11, -0.08) },
    { from: b.crash, to: b.tease + 1.5, pos: V(0.05, 0.2, 0.38), target: V(0, 0.13, -0.12) },
    { from: b.tease + 1.5, to: b.sting + 1.3 + XF, pos: V(0.02, 0.15, 0.2), target: V(0, 0.13, -0.12) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.04), fov: 40 });
};

// ---------------- 2. the Mark II room, 1947 ----------------
const PANELS = 7;
const PANEL_W = 0.8;
const PANEL_F = 2; // index of "panel F" (the moth's panel)
const panelX = (i: number) => (i - (PANELS - 1) / 2) * (PANEL_W + 0.04);
const RELAY_ROWS = 22, RELAY_COLS = 10;
const relayLocal = (r: number, c: number) => V(-0.3 + c * (0.6 / (RELAY_COLS - 1)), 0.45 + r * (1.35 / (RELAY_ROWS - 1)), 0.21);
export const RELAY_HERO = (() => {
  const p = relayLocal(12, 6);
  return V(panelX(PANEL_F) + p.x, p.y, -1.5 + p.z);
})();
const plateTex = (s: string) =>
  canvasTex(256, 96, (g) => {
    g.fillStyle = "#2F3A36";
    g.beginPath();
    g.roundRect(0, 0, 256, 96, 14);
    g.fill();
    g.fillStyle = "#F4F1EC";
    let size = 60;
    g.font = `700 ${size}px Fredoka`;
    while (g.measureText(s).width > 226 && size > 14) g.font = `700 ${(size -= 2)}px Fredoka`;
    g.textAlign = "center";
    g.fillText(s, 128, 48 + size * 0.34);
  });
const Relays: React.FC<{ t: number }> = ({ t }) => {
  const mesh = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.04, 0.045, 0.035);
    const mat = new THREE.MeshStandardMaterial({ color: "#D8DEE2", metalness: 0.4, roughness: 0.4 });
    const m = new THREE.InstancedMesh(geo, mat, PANELS * RELAY_ROWS * RELAY_COLS);
    const o = new THREE.Object3D();
    let i = 0;
    for (let p = 0; p < PANELS; p++)
      for (let r = 0; r < RELAY_ROWS; r++)
        for (let c = 0; c < RELAY_COLS; c++) {
          const q = relayLocal(r, c);
          o.position.set(panelX(p) + q.x, q.y, -1.5 + q.z);
          o.updateMatrix();
          m.setMatrixAt(i++, o.matrix);
        }
    return m;
  }, []);
  const lamps = useMemo(() => new Array(PANELS * 6).fill(0).map((_, i) => ({ x: panelX(Math.floor(i / 6)) - 0.25 + (i % 6) * 0.1, ph: (i * 7.31) % 6.28 })), []);
  return (
    <>
      <primitive object={mesh} />
      {lamps.map((l, i) => {
        const on = Math.sin(t * 5 + l.ph * 3) > 0.2;
        return (
          <mesh key={i} position={[l.x, 1.95, -1.28]}>
            <sphereGeometry args={[0.014, 10, 8]} />
            <meshStandardMaterial color={on ? "#FFB23E" : "#7C6A4E"} emissive={on ? "#FFB23E" : "#000000"} emissiveIntensity={on ? 1.2 : 0} />
          </mesh>
        );
      })}
    </>
  );
};
const Moth3D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const tex = useMemo(
    () =>
      canvasTex(256, 192, (g) => {
        g.clearRect(0, 0, 256, 192);
        drawMoth(g, 128, 80, 1.3, 0);
      }),
    [],
  );
  const start = b.rewind + 1.0, end = cuts(b, tl).toRelay + XF;
  if (t < start - 0.2 || t > end) return null;
  const u = prog(t, start, end, Easing.inOut(Easing.sin));
  const p = V(0.8, 1.7, 0.7).lerp(RELAY_HERO.clone().add(V(0, 0, 0.06)), u);
  p.y += Math.sin(t * 5) * 0.08 * (1 - u);
  p.x += Math.sin(t * 3.1) * 0.12 * (1 - u);
  const flap = 0.55 + 0.45 * Math.sin(t * 40);
  return (
    <mesh position={p.toArray()} scale={[0.1, 0.075 * flap, 1]}>
      <planeGeometry args={[1, 0.75]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
};
export const Lab: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const floor = useMemo(() => {
    const x = woodTex("#D9BE96", "#B99B72", 8);
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    x.repeat.set(4, 4);
    return x;
  }, []);
  const plates = useMemo(() => "ABCDEFG".split("").map((s) => plateTex(s)), []);
  const title = useMemo(() => plateTex("MARK II"), []);
  return (
    <>
      <mesh>
        <sphereGeometry args={[40, 32, 16]} />
        <meshBasicMaterial color="#F3EADB" side={THREE.BackSide} />
      </mesh>
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 4, 3]} intensity={1.3} color="#FFF0DA" />
      <pointLight position={[-1.5, 2.6, 1]} intensity={4} distance={8} color="#FFE6C0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial map={floor} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.6, -2.2]}>
        <planeGeometry args={[20, 3.2]} />
        <meshStandardMaterial color="#EFE6D6" roughness={0.95} />
      </mesh>
      {/* tall relay cabinets */}
      {new Array(PANELS).fill(0).map((_, i) => (
        <group key={i} position={[panelX(i), 0, -1.5]}>
          <mesh position={[0, 1.05, 0]}>
            <boxGeometry args={[PANEL_W, 2.1, 0.4]} />
            <meshStandardMaterial color="#A9C4BA" roughness={0.6} />
          </mesh>
          <mesh position={[0, 1.15, 0.201]}>
            <planeGeometry args={[PANEL_W - 0.1, 1.55]} />
            <meshStandardMaterial color="#7F9A90" roughness={0.7} />
          </mesh>
          <mesh position={[0, 2.03, 0.202]}>
            <planeGeometry args={[0.16, 0.06]} />
            <meshStandardMaterial map={plates[i]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.35, -1.29]}>
        <planeGeometry args={[0.6, 0.22]} />
        <meshStandardMaterial map={title} />
      </mesh>
      <Relays t={t} />
      {/* operator's desk with the logbook */}
      <mesh position={[1.9, 0.74, 0.2]}>
        <boxGeometry args={[1.1, 0.04, 0.6]} />
        <meshStandardMaterial color="#9C7451" roughness={0.6} />
      </mesh>
      {[[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]].map(([x, z], i) => (
        <mesh key={i} position={[1.9 + x, 0.36, 0.2 + z]}>
          <boxGeometry args={[0.04, 0.72, 0.04]} />
          <meshStandardMaterial color="#7D5C40" />
        </mesh>
      ))}
      <mesh position={[1.85, 0.775, 0.2]} rotation={[-Math.PI / 2, 0, 0.1]}>
        <planeGeometry args={[0.42, 0.3]} />
        <meshStandardMaterial color="#F7F2E6" roughness={0.9} />
      </mesh>
      <Moth3D t={t} b={b} tl={tl} />
    </>
  );
};
const labPose = (b: B, tl: Timeline) => {
  const c = cuts(b, tl);
  const keys = movesToKeys({ pos: V(3.6, 1.9, 3.6), target: V(0.2, 1.1, -1.5), fov: 40 }, [
    { from: c.toLab - XF, to: b.rewind + 2.6, pos: V(2.4, 1.6, 2.5), target: V(-0.2, 1.15, -1.5), ease: Easing.out(Easing.cubic) },
    { from: b.rewind + 2.6, to: c.toRelay - 0.6, pos: V(-0.3, 1.45, 0.9), target: V(RELAY_HERO.x, 1.25, -1.5) },
  ]);
  keys[1].hold = false;
  keys[1].v = V(-0.4, -0.1, -0.5);
  const zs = c.toRelay - 0.6;
  return (t: number): Pose => {
    if (t <= zs) return { ...float(keysPose(t, keys), t, 0.06), fov: 40 };
    const base = keysPose(zs, keys);
    const u = prog(t, zs, c.toRelay + XF, Easing.in(Easing.cubic));
    return { pos: logZoom(RELAY_HERO, base.pos, 0.12, V(0, 0, 1), u), target: base.target.clone().lerp(RELAY_HERO, Math.min(1, u * 1.4)), fov: 40 };
  };
};

// ---------------- 3. 2D in code: how a relay clicks, and how the moth jams it ----------------
const Relay2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const c = cuts(b, tl);
  const stuck = word(tl, "moth", "stuck", b.moth + 1.8);
  const mothW = word(tl, "moth", "moth", b.moth + 3.6);
  const land = prog(t, b.moth - 0.2, stuck + 0.3, Easing.inOut(Easing.cubic));
  // energise in pulses; after the moth lands the arm can't close
  const cycle = ((t - c.toRelay) % 1.2) / 1.2;
  const energised = t < b.moth - 0.3 ? cycle > 0.15 && cycle < 0.65 : t > stuck + 0.3 ? Math.sin(t * 4) > -0.3 : false;
  const travel = land > 0.98 ? 0.55 : 1; // the moth stops the arm halfway
  const arm = energised ? travel : 0;
  const closed = energised && land < 0.98;
  const failed = prog(t, mothW - 0.2, mothW + 0.2);
  const appear = prog(t, c.toRelay - 0.1, c.toRelay + 0.5, Easing.out(Easing.back(1.3)));
  const angle = -7 * arm; // degrees, pivot at the left
  const PX = 250, PY = 860, LEN = 520; // pivot and arm length
  const tip = { x: PX + LEN * Math.cos((angle * Math.PI) / 180), y: PY - LEN * Math.sin((angle * Math.PI) / 180) };
  const CONTACT_Y = 1010;
  const mothPos = { x: 1100 - (1100 - (tip.x - 10)) * land, y: 560 + (CONTACT_Y - 30 - 560) * land + Math.sin(t * 9) * 30 * (1 - land) };
  const flap = land > 0.98 ? 0.35 : 0.5 + 0.5 * Math.sin(t * 38);
  const pill = (x: number, y: number, text: string, bg: string, fg: string, op: number, size = 46) =>
    op > 0 ? (
      <div style={{ position: "absolute", left: Math.min(Math.max(SAFE.left, x), SAFE.right - 360), top: y, opacity: op, background: bg, color: fg, fontFamily: FONT, fontWeight: 700, fontSize: size, padding: "12px 30px", borderRadius: 40, whiteSpace: "nowrap" }}>
        {text}
      </div>
    ) : null;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="bgrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
          <radialGradient id="bvig" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#163266" />
            <stop offset="100%" stopColor={HOLO.bg} />
          </radialGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#bvig)" />
        <rect width={1080} height={1920} fill="url(#bgrid)" />
        <g opacity={appear} transform={`translate(540,1000) scale(${(0.9 + 0.1 * appear) * 1.12}) translate(-540,-1000)`}>
          {/* base */}
          <rect x={160} y={1220} width={760} height={50} rx={14} fill={HOLO.fill} fillOpacity={0.4} stroke={HOLO.line} strokeWidth={4} />
          {/* coil */}
          <rect x={330} y={930} width={150} height={290} rx={18} fill={energised ? C.orange : HOLO.fill} fillOpacity={energised ? 0.45 : 0.35} stroke={energised ? C.orange : HOLO.line} strokeWidth={5} />
          {new Array(10).fill(0).map((_, i) => (
            <line key={i} x1={330} x2={480} y1={955 + i * 26} y2={965 + i * 26} stroke={energised ? "#FFD1B8" : HOLO.line} strokeWidth={3} opacity={0.8} />
          ))}
          <rect x={370} y={900} width={70} height={34} rx={6} fill={HOLO.line} fillOpacity={0.6} />
          {/* pivot post */}
          <rect x={PX - 26} y={PY} width={52} height={360} rx={10} fill={HOLO.fill} fillOpacity={0.35} stroke={HOLO.line} strokeWidth={4} />
          {/* arm (armature) */}
          <line x1={PX} y1={PY} x2={tip.x} y2={tip.y} stroke={HOLO.line} strokeWidth={22} strokeLinecap="round" />
          <circle cx={PX} cy={PY} r={18} fill={HOLO.bg} stroke={HOLO.line} strokeWidth={5} />
          {/* moving contact on the arm, fixed contact below */}
          <rect x={tip.x - 40} y={tip.y + 8} width={60} height={22} rx={6} fill="#FFE2A8" />
          <rect x={tip.x - 50} y={CONTACT_Y} width={80} height={26} rx={6} fill="#FFE2A8" />
          <rect x={tip.x - 26} y={CONTACT_Y + 26} width={32} height={194} fill={HOLO.fill} fillOpacity={0.35} stroke={HOLO.line} strokeWidth={4} />
          {/* lamp the relay switches */}
          <line x1={tip.x + 10} y1={CONTACT_Y + 120} x2={880} y2={CONTACT_Y + 120} stroke={closed ? "#FFD23E" : HOLO.line} strokeWidth={6} strokeDasharray={closed ? "0" : "14 10"} />
          <circle cx={880} cy={CONTACT_Y + 60} r={50} fill={closed ? "#FFD23E" : "#0B1A3A"} stroke={closed ? "#FFD23E" : HOLO.line} strokeWidth={5} />
          {closed ? <circle cx={880} cy={CONTACT_Y + 60} r={90} fill="#FFD23E" opacity={0.25} /> : null}
          {/* the moth */}
          {t > b.moth - 0.4 ? <g transform={`translate(${mothPos.x},${mothPos.y}) scale(1.2)`}>{mothSvg(flap)}</g> : null}
          {failed > 0 ? (
            <g transform={`translate(880,${CONTACT_Y + 60})`} opacity={failed}>
              <path d="M -60 -60 L 60 60 M 60 -60 L -60 60" stroke="#FF4D57" strokeWidth={16} strokeLinecap="round" />
            </g>
          ) : null}
        </g>
      </svg>
      {pill(PX - 60, 700, "relay", C.offWhite, C.midnight, prog(t, c.toRelay + 0.4, c.toRelay + 0.7) * (1 - prog(t, b.moth - 0.4, b.moth)))}
      {pill(640, 1380, "click!", C.offWhite, C.midnight, closed && t < b.moth ? 1 : 0, 40)}
      {pill(tip.x - 170, 1330, "moth!", C.orange, "#FFFFFF", prog(t, mothW, mothW + 0.25), 54)}
      {pill(PX - 60, 700, "✗ relay failed", "#E23B45", "#FFFFFF", failed)}
    </AbsoluteFill>
  );
};

// ---------------- 4. the logbook (1947), then the museum case ----------------
const NOTE = "First actual case of bug being found.";
const drawPage = (g: CanvasRenderingContext2D, write: number) => {
  g.fillStyle = "#FBF6EA";
  g.fillRect(0, 0, 1024, 1400);
  g.strokeStyle = "#C9D8E6";
  g.lineWidth = 2;
  for (let y = 140; y < 1400; y += 62) {
    g.beginPath();
    g.moveTo(30, y);
    g.lineTo(994, y);
    g.stroke();
  }
  g.strokeStyle = "#E6A9A0";
  g.beginPath();
  g.moveTo(170, 0);
  g.lineTo(170, 1400);
  g.stroke();
  // earlier entries: times and scribbles (no real words)
  const ink = "#2F3A5A";
  g.fillStyle = ink;
  g.font = "600 40px Fredoka";
  const times = ["1100", "1300", "1525"];
  times.forEach((s, i) => g.fillText(s, 40, 190 + i * 124));
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.lineCap = "round";
  for (let r = 0; r < 5; r++) {
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const x = 200 + i * (600 - (r % 3) * 120) / 40;
      const y = 176 + r * 62 + Math.sin(i * 1.9 + r) * 8;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // the entry
  g.fillText("1545", 40, 560);
  drawMoth(g, 520, 700, 1.7, -0.12);
  g.fillStyle = "rgba(236,232,214,0.55)";
  g.strokeStyle = "rgba(180,170,140,0.6)";
  g.lineWidth = 2;
  [[-120, -40, 0.35], [140, 60, -0.3]].forEach(([dx, dy, a]) => {
    g.save();
    g.translate(520 + dx, 700 + dy);
    g.rotate(a);
    g.fillRect(-70, -26, 140, 52);
    g.strokeRect(-70, -26, 140, 52);
    g.restore();
  });
  // the note writes itself
  g.save();
  g.translate(200, 930);
  g.transform(1, 0, -0.18, 1, 0, 0);
  g.fillStyle = ink;
  g.font = "500 54px Fredoka";
  const n = Math.round(NOTE.length * write);
  const cut = "First actual case of bug ".length;
  g.fillText(NOTE.slice(0, Math.min(n, cut)), 0, 0);
  if (n > cut) g.fillText(NOTE.slice(cut, n), 0, 66);
  g.restore();
};
const LogScene: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const wood = useMemo(() => {
    const x = woodTex("#A97C52", "#8A6240", 4);
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    return x;
  }, []);
  const page = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 1400;
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    return { c, tx, last: -1 };
  }, []);
  const left = useMemo(() => canvasTex(1024, 1400, (g) => {
    drawPage(g, 0);
    g.fillStyle = "#FBF6EA";
    g.fillRect(180, 520, 844, 880);
  }), []);
  const w = prog(t, b.log + 1.4, b.log + 4.4);
  const q = Math.round(w * 60) / 60;
  if (q !== page.last) {
    drawPage(page.c.getContext("2d")!, q);
    page.tx.needsUpdate = true;
    page.last = q;
  }
  const plaque = useMemo(() => plateTex("LOG BOOK · 1947"), []);
  const caseDrop = prog(t, b.museum + 0.2, b.museum + 1.4, Easing.out(Easing.bounce));
  const museum = prog(t, b.museum, b.museum + 0.8);
  return (
    <>
      <mesh>
        <sphereGeometry args={[30, 32, 16]} />
        <meshBasicMaterial color={new THREE.Color("#F3EADB").lerp(new THREE.Color("#DCE8F2"), museum)} side={THREE.BackSide} />
      </mesh>
      <ambientLight intensity={0.55} />
      <directionalLight position={[-0.6, 1.6, 0.8]} intensity={1.4} color="#FFF0DA" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4, 3]} />
        <meshStandardMaterial map={wood} roughness={0.6} color={new THREE.Color("#FFFFFF").lerp(new THREE.Color("#C9D6E3"), museum * 0.6)} />
      </mesh>
      {/* open logbook: cover, two pages */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.46, 0.33]} />
        <meshStandardMaterial color="#5B3B2A" roughness={0.7} />
      </mesh>
      <mesh position={[-0.11, 0.012, 0]} rotation={[-Math.PI / 2, 0.03, 0]}>
        <planeGeometry args={[0.215, 0.3]} />
        <meshStandardMaterial map={left} roughness={0.9} />
      </mesh>
      <mesh position={[0.11, 0.012, 0]} rotation={[-Math.PI / 2, -0.03, 0]}>
        <planeGeometry args={[0.215, 0.3]} />
        <meshStandardMaterial map={page.tx} roughness={0.9} />
      </mesh>
      {/* pencil */}
      <mesh position={[0.3, 0.008, 0.08]} rotation={[0, 0.6, Math.PI / 2]}>
        <cylinderGeometry args={[0.004, 0.004, 0.17, 6]} />
        <meshStandardMaterial color="#F2C230" />
      </mesh>
      {/* museum case: glass box drops over the book, plinth edge and a plaque */}
      {caseDrop > 0 ? (
        <group position={[0, 0.2 + (1 - caseDrop) * 0.8, 0]}>
          <mesh>
            <boxGeometry args={[0.56, 0.4, 0.44]} />
            <meshStandardMaterial color="#9CCBEB" transparent opacity={0.22} roughness={0.05} metalness={0.1} depthWrite={false} />
          </mesh>
          <lineSegments>
            <edgesGeometry args={[new THREE.BoxGeometry(0.56, 0.4, 0.44)]} />
            <lineBasicMaterial color="#5E8FBF" transparent opacity={0.9} />
          </lineSegments>
        </group>
      ) : null}
      {museum > 0 ? (
        <mesh position={[0, 0.02, 0.2]} rotation={[-0.9, 0, 0]}>
          <planeGeometry args={[0.13, 0.034]} />
          <meshStandardMaterial map={plaque} transparent opacity={museum} />
        </mesh>
      ) : null}
    </>
  );
};
const MOTH_ON_PAGE = V(0.11 + (520 / 1024 - 0.5) * 0.215, 0.014, (700 / 1400 - 0.5) * 0.3);
const logPose = (b: B) => {
  const keys = movesToKeys({ pos: V(0.16, 0.42, 0.3), target: V(0.1, 0, 0.0), fov: 40 }, [
    { from: b.log - 0.4, to: b.log + 1.8, pos: V(0.13, 0.32, 0.2), target: V(MOTH_ON_PAGE.x, 0, MOTH_ON_PAGE.z + 0.03), ease: Easing.out(Easing.cubic) },
    { from: b.log + 1.8, to: b.joke, pos: V(0.12, 0.36, 0.24), target: V(0.11, 0, 0.04) },
    { from: b.joke, to: b.museum, pos: V(-0.04, 0.5, 0.42), target: V(0.05, 0, 0.03) },
    { from: b.museum, to: b.outro + 1.5, pos: V(0.4, 0.6, 1.15), target: V(0, 0.12, 0) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.02), fov: 40 });
};

// ---------------- 2026 -> 1947 counter over the cut ----------------
const YearRoll: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const a = b.sting + 1.25, z = b.rewind + 0.9;
  if (t < a || t > z) return null;
  const u = prog(t, a, a + 1.0, Easing.out(Easing.cubic));
  const year = Math.round(2026 - (2026 - 1947) * u);
  const op = prog(t, a, a + 0.15) * (1 - prog(t, z - 0.3, z));
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: op, pointerEvents: "none" }}>
      {new Array(10).fill(0).map((_, i) => (
        <div key={i} style={{ position: "absolute", left: 0, right: 0, top: 500 + i * 110, height: 6, background: "#FFFFFF", opacity: 0.35 * (1 - u), transform: `translateX(${((t * 3000 + i * 400) % 2200) - 1100}px)` }} />
      ))}
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 230, color: "#FFFFFF", WebkitTextStroke: `10px ${C.midnight}`, paintOrder: "stroke", letterSpacing: 4 }}>{year}</div>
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
  const segs = segments(b, tl);
  const dPose = useMemo(() => deskPose(b), [b]);
  const lPose = useMemo(() => labPose(b, tl), [b, tl]);
  const gPose = useMemo(() => logPose(b), [b]);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => {
    if (w === "desk")
      return (
        <SceneCanvas pose={dPose}>
          <Desk t={t} b={b} />
        </SceneCanvas>
      );
    if (w === "lab")
      return (
        <SceneCanvas pose={lPose}>
          <Lab t={t} b={b} tl={tl} />
        </SceneCanvas>
      );
    if (w === "log")
      return (
        <SceneCanvas pose={gPose}>
          <LogScene t={t} b={b} />
        </SceneCanvas>
      );
    return <Relay2D t={t} b={b} tl={tl} />;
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
        if (arriving && s.w !== "relay") bloom = Math.max(bloom, bell(kin));
        const scale = leaving ? 1 + 0.3 * kout : arriving ? 0.92 + 0.08 * kin : 1;
        const blur = leaving ? 9 * bell(kout) : arriving ? 7 * bell(kin) : 0;
        return (
          <Layer key={s.w} opacity={kin} scale={scale} blur={blur}>
            {render(s.w)}
          </Layer>
        );
      })}
      <AbsoluteFill style={{ backgroundColor: "#F4FAFF", opacity: 0.2 * bloom, pointerEvents: "none" }} />
      <YearRoll t={t} b={b} />
    </AbsoluteFill>
  );
};

const Credit: React.FC<{ t: number; from: number; to: number; name: string; role: string; chip: string }> = ({ t, from, to, name, role, chip }) => {
  const s = prog(t, from, from + 0.5, Easing.out(Easing.cubic)) * (1 - prog(t, to - 0.4, to));
  if (s <= 0) return null;
  return (
    <div style={{ position: "absolute", left: SAFE.left + 10, top: 1180, opacity: s, transform: `translateX(${(1 - s) * -40}px)`, fontFamily: FONT, display: "flex" }}>
      <div style={{ width: 14, background: C.orange, borderRadius: 7 }} />
      <div style={{ background: "rgba(244,241,236,0.96)", padding: "22px 34px", borderRadius: "0 26px 26px 0", boxShadow: "0 12px 30px rgba(14,21,48,0.25)" }}>
        <div style={{ fontSize: 62, fontWeight: 700, color: C.midnight, lineHeight: 1.05 }}>{name}</div>
        <div style={{ fontSize: 38, fontWeight: 600, color: C.midnight, opacity: 0.85 }}>{role}</div>
        <div style={{ marginTop: 10, display: "inline-block", background: C.midnight, color: C.offWhite, fontSize: 34, fontWeight: 700, padding: "6px 18px", borderRadius: 20 }}>{chip}</div>
      </div>
    </div>
  );
};

export const FirstBug: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const dPose = useMemo(() => deskPose(b), [b]);
  const lPose = useMemo(() => labPose(b, tl), [b, tl]);
  const gPose = useMemo(() => logPose(b), [b]);
  const main = (t: number) => {
    const w = worldAt(t, b, tl);
    return w === "desk" ? dPose(t) : w === "lab" ? lPose(t) : gPose(t);
  };
  const edison = word(tl, "joke", "thomas", b.joke + 3.0);
  const labels: PinnedLabel[] = [
    { from: b.rewind + 1.4, to: cuts(b, tl).toRelay - 0.7, text: "Panel F", at: () => RELAY_HERO.clone().add(V(0.12, -0.2, 0.02)) },
    { from: b.log + 0.6, to: b.joke - 0.1, text: "the moth", at: () => MOTH_ON_PAGE.clone().add(V(0.02, 0.002, -0.02)), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Why do we call", "computer glitches [bugs?]"]}
      question={["Weirdest bug", "you've ever hit?"]}
      labels={labels}
      extras={(t) => (
        <>
          <FactCard t={t} from={b.rewind + 0.6} to={b.relay - 0.1} big="1947" small="Harvard Mark II" top={1190} />
          <Credit t={t} from={edison - 0.3} to={b.hopper - 0.1} name="Thomas Edison" role="inventor" chip="wrote 'bugs' · 1878" />
          <Credit t={t} from={b.hopper + 0.2} to={b.museum - 0.1} name="Grace Hopper" role="computer scientist" chip="Mark II team · 1947" />
          <FactCard t={t} from={b.museum + 1.2} to={b.outro + 0.2} big="Smithsonian" small="the moth is still in the logbook" top={1190} bigSize={110} />
        </>
      )}
    />
  );
};
