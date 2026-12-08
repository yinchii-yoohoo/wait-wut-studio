// "Your power button is a secret code" in the plane-window-v3 pattern (docs/GUIDEBOOK.md), v3 (owner, 8 Dec):
// mostly the real room, one short hologram. Living room: TV, then the laptop and phone on the coffee table,
// then the TV remote's power button -> "Wait… Wut?!" -> hologram: the symbol pulls apart into a 1 and a 0
// (1 = on, 0 = off) -> back in the room: the power strip's lit rocker switch says I / O -> on the TV screen the
// 1 slides into the 0 (1973 world standard) -> the coffee-table devices while ON / EIN / MARCHE / ACCESO give way
// to the one symbol (it works in every language) -> the TV switches on -> end card. Units: METRES.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { HOLO, HoloEnv } from "../common/env";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "tv" | "tease" | "sting" | "split" | "binary" | "strip" | "join" | "world" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  tv: beatOf(tl, "tv"),
  tease: beatOf(tl, "tease"),
  sting: beatOf(tl, "sting"),
  split: beatOf(tl, "split"),
  binary: beatOf(tl, "binary"),
  strip: beatOf(tl, "strip"),
  join: beatOf(tl, "join"),
  world: beatOf(tl, "world"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

const XF = 0.32;
type World = "room" | "holo" | "strip" | "room2";
export const cuts = (b: B) => ({ toHolo: b.sting + 1.3, toStrip: b.strip - 0.15, toRoom2: b.join - 0.15 });
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "room", a: -1 },
    { w: "holo", a: c.toHolo },
    { w: "strip", a: c.toStrip },
    { w: "room2", a: c.toRoom2 },
  ];
};
const worldAt = (t: number, b: B): World => {
  let w: World = "room";
  for (const x of segments(b)) if (t >= x.a) w = x.w;
  return w;
};

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};
/** the power symbol drawn flat (for the remote button and the TV screen) */
const drawSymbol = (g: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string, lw: number) => {
  g.strokeStyle = col;
  g.lineWidth = lw;
  g.lineCap = "round";
  g.beginPath();
  g.arc(cx, cy, r, -Math.PI / 2 + 0.62, -Math.PI / 2 - 0.62 + Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(cx, cy - r * 1.18);
  g.lineTo(cx, cy - r * 0.05);
  g.stroke();
};

// ---------------- the living room ----------------
const REMOTE = V(0.95, 0.66, 1.15); // on the sofa arm
const REMOTE_ROT = new THREE.Euler(-Math.PI / 2, 0, 0.35);
const remoteLocal = (x: number, y: number, z: number) => {
  const o = new THREE.Object3D();
  o.position.copy(REMOTE);
  o.rotation.copy(REMOTE_ROT);
  o.updateMatrixWorld();
  return V(x, y, z).applyMatrix4(o.matrixWorld);
};
const BUTTON = remoteLocal(-0.014, 0.088, 0.016);
const STRIP = V(1.15, 0, -1.55); // power strip on the floor by the TV cabinet
const STRIP_ROT = -0.3;
const stripLocal = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(V(0, 1, 0), STRIP_ROT).add(STRIP);
const ROCKER = stripLocal(0.215, 0.058, 0);
const TV = V(0, 1.12, -2.05);
const TABLE = V(0, 0, 0.15); // coffee table on the rug
const LAPTOP = V(-0.18, 0.445, 0.12);
const PHONE = V(0.27, 0.445, 0.24);
const GLYPH_TV = V(0, 1.12, -2.02); // the symbol drawn on the TV screen (room2)
const GLYPH_S = 0.115;

// Every prop has real thickness, rounded edges and its own material: bevelled wood, fabric with sheen,
// glossy plastic, brushed metal. Soft shadows + the procedural room environment give reflections.
const lathe = (pts: [number, number][], seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const plankTex = () =>
  canvasTex(1024, 1024, (g) => {
    const rows = 8;
    for (let i = 0; i < rows; i++) {
      let x = -((i * 331) % 400);
      while (x < 1024) {
        const w = 300 + ((x * 7 + i * 13) % 180);
        const l = 58 + ((x + i * 17) % 9);
        g.fillStyle = `hsl(30, 36%, ${l}%)`;
        g.fillRect(x, i * 128, w, 128);
        for (let k = 0; k < 14; k++) {
          g.strokeStyle = `rgba(110,70,35,${0.05 + ((k * 13 + i) % 7) / 100})`;
          g.lineWidth = 1 + (k % 3);
          g.beginPath();
          const y0 = i * 128 + 8 + k * 8.5;
          g.moveTo(x, y0);
          g.bezierCurveTo(x + w * 0.3, y0 + 4, x + w * 0.6, y0 - 4, x + w, y0 + 2);
          g.stroke();
        }
        g.fillStyle = "rgba(60,38,20,0.55)";
        g.fillRect(x, i * 128, 3, 128);
        x += w;
      }
      g.fillStyle = "rgba(60,38,20,0.5)";
      g.fillRect(0, i * 128, 1024, 3);
    }
  }, [3, 3]);
const fabricTex = (base: string) =>
  canvasTex(256, 256, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      g.fillStyle = `rgba(255,255,255,${0.025 + (y % 4 ? 0 : 0.02)})`;
      g.fillRect(0, y, 256, 1);
    }
    for (let x = 0; x < 256; x += 2) {
      g.fillStyle = "rgba(0,0,0,0.03)";
      g.fillRect(x, 0, 1, 256);
    }
  }, [6, 6]);

// remote keys in the remote's local frame (x across, y along, metres); legends are printed by legendsTex
type Key = { x: number; y: number; w: number; h: number; c: string; label?: string };
const REMOTE_KEYS: Key[] = [
  { x: 0.014, y: 0.088, w: 0.0105, h: 0.0062, c: "#4A4E57", label: "INPUT" },
  ...["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n, i) => ({ x: ((i % 3) - 1) * 0.0155, y: 0.068 - Math.floor(i / 3) * 0.0155, w: 0.0118, h: 0.0092, c: "#3A3D44", label: n })),
  { x: 0, y: 0.0215, w: 0.0118, h: 0.0092, c: "#3A3D44", label: "0" },
  { x: -0.0155, y: 0.0215, w: 0.0118, h: 0.0092, c: "#3A3D44", label: "MENU" },
  { x: 0.0155, y: 0.0215, w: 0.0118, h: 0.0092, c: "#3A3D44", label: "INFO" },
  { x: -0.016, y: -0.035, w: 0.0115, h: 0.0072, c: "#3A3D44", label: "BACK" },
  { x: 0.016, y: -0.035, w: 0.0115, h: 0.0072, c: "#3A3D44", label: "HOME" },
  { x: -0.0155, y: -0.062, w: 0.0098, h: 0.027, c: "#3A3D44", label: "VOL" },
  { x: 0.0155, y: -0.062, w: 0.0098, h: 0.027, c: "#3A3D44", label: "CH" },
  { x: 0, y: -0.055, w: 0.0095, h: 0.0095, c: "#3A3D44", label: "MUTE" },
  { x: 0, y: -0.07, w: 0.0095, h: 0.0095, c: "#3A3D44", label: "GUIDE" },
  ...["#D83A34", "#3DB25B", "#E8C330", "#2F7BD6"].map((c, i) => ({ x: (i - 1.5) * 0.0108, y: -0.088, w: 0.0088, h: 0.0046, c })),
];
const KEY_GEO = REMOTE_KEYS.map((k) => (k.w === k.h ? null : roundedBoxGeometry(k.w, k.h, 0.0042, Math.min(k.w, k.h) * 0.35, 3)));
const SOCKETS = [-0.235, -0.15, -0.065, 0.02, 0.105];
const PX = 5120; // remote legend texture: pixels per metre
const legendsTex = () =>
  canvasTex(256, 1076, (g) => {
    const X = (x: number) => (x + 0.025) * PX, Y = (y: number) => (0.105 - y) * PX;
    g.fillStyle = "#FFFFFF";
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const k of REMOTE_KEYS) {
      if (!k.label) continue;
      const big = /^[0-9]$/.test(k.label);
      if (k.label === "VOL" || k.label === "CH") {
        g.font = "bold 30px sans-serif";
        g.fillText("+", X(k.x), Y(k.y + 0.0085));
        g.fillText("–", X(k.x), Y(k.y - 0.0085));
        g.font = "bold 15px sans-serif";
        g.fillText(k.label, X(k.x), Y(k.y));
        continue;
      }
      g.font = big ? "bold 34px sans-serif" : "bold 13px sans-serif";
      g.fillText(k.label, X(k.x), Y(k.y));
    }
    g.font = "bold 18px sans-serif";
    g.fillText("OK", X(0), Y(-0.008));
    // d-pad arrows
    g.fillStyle = "#2B2E35";
    for (const [dx, dy, r] of [[0, 0.0122, 0], [0, -0.0122, Math.PI], [-0.0122, 0, -Math.PI / 2], [0.0122, 0, Math.PI / 2]]) {
      g.save();
      g.translate(X(dx), Y(-0.008 + dy));
      g.rotate(r);
      g.beginPath();
      g.moveTo(0, -9);
      g.lineTo(8, 5);
      g.lineTo(-8, 5);
      g.fill();
      g.restore();
    }
  });

const Room: React.FC<{ t: number; b: B; tl: Timeline; mode: "open" | "strip" | "end"; glyph?: GlyphState }> = ({ t, b, tl, mode, glyph }) => {
  const tex = useMemo(
    () => ({
      floor: plankTex(),
      sofa: fabricTex("#5F7FA6"),
      rug: fabricTex("#E3C9A3"),
      button: canvasTex(128, 128, (g) => {
        const gr = g.createRadialGradient(54, 50, 6, 64, 64, 64);
        gr.addColorStop(0, "#F05A47");
        gr.addColorStop(1, "#C42A22");
        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
        drawSymbol(g, 64, 70, 30, "#FFFFFF", 10);
      }),
      rocker: canvasTex(256, 192, (g) => {
        g.clearRect(0, 0, 256, 192);
        g.fillStyle = "#FFFFFF";
        g.fillRect(60, 56, 16, 80); // I (left end)
        g.lineWidth = 15;
        g.strokeStyle = "#FFFFFF";
        g.beginPath();
        g.arc(190, 96, 36, 0, Math.PI * 2); // O (right end)
        g.stroke();
      }),
      socket: canvasTex(256, 256, (g) => {
        // looking into the well: lighter floor, darker wall towards the rim, two pin holes
        const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
        gr.addColorStop(0, "#E2E2DC");
        gr.addColorStop(0.72, "#CFCFC8");
        gr.addColorStop(0.9, "#A9A9A2");
        gr.addColorStop(1, "#8E8E88");
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 256);
        for (const x of [82, 174]) {
          g.fillStyle = "#121316";
          g.beginPath();
          g.arc(x, 128, 17, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = "rgba(255,255,255,0.35)";
          g.lineWidth = 3;
          g.beginPath();
          g.arc(x, 128, 19, Math.PI * 1.1, Math.PI * 1.9);
          g.stroke();
        }
      }),
      legends: legendsTex(),
      keys: canvasTex(512, 220, (g) => {
        g.fillStyle = "#2A2D33";
        g.fillRect(0, 0, 512, 220);
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 14; c++) {
            g.fillStyle = "#3D4149";
            g.fillRect(8 + c * 36, 8 + r * 42, 30, 34);
          }
        g.fillStyle = "#3D4149";
        g.fillRect(150, 178, 210, 34);
      }),
      devScreen: canvasTex(512, 320, (g) => {
        const gr = g.createLinearGradient(0, 0, 512, 320);
        gr.addColorStop(0, "#1E5FB8");
        gr.addColorStop(1, "#5EC3F5");
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 320);
        drawSymbol(g, 256, 168, 64, "#FFFFFF", 18);
      }),
      phoneScreen: canvasTex(256, 552, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 552);
        gr.addColorStop(0, "#14284D");
        gr.addColorStop(1, "#2C5FA8");
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 552);
        g.fillStyle = "rgba(255,255,255,0.16)";
        g.beginPath();
        g.roundRect(38, 210, 180, 180, 90);
        g.fill();
        drawSymbol(g, 128, 304, 46, "#FFFFFF", 14);
      }),
      screen: canvasTex(512, 288, (g) => {
        const gr = g.createLinearGradient(0, 0, 512, 288);
        gr.addColorStop(0, "#2A7FD4");
        gr.addColorStop(1, "#7FD8FF");
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 288);
        drawSymbol(g, 256, 150, 62, "#FFFFFF", 18);
      }),
      screenNavy: canvasTex(512, 288, (g) => {
        const gr = g.createRadialGradient(256, 144, 20, 256, 144, 300);
        gr.addColorStop(0, "#1F3A6B");
        gr.addColorStop(1, "#0E1A33");
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 288);
      }),
      screenOff: canvasTex(512, 288, (g) => {
        const gr = g.createLinearGradient(0, 0, 512, 288);
        gr.addColorStop(0, "#1A1E26");
        gr.addColorStop(0.45, "#0B0D12");
        gr.addColorStop(1, "#14171E");
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 288);
        g.fillStyle = "rgba(255,255,255,0.05)";
        g.beginPath();
        g.moveTo(40, 0);
        g.lineTo(200, 0);
        g.lineTo(60, 288);
        g.lineTo(-100, 288);
        g.fill();
      }),
    }),
    [],
  );
  const G = useMemo(
    () => ({
      tvBody: roundedBoxGeometry(1.42, 0.83, 0.045, 0.012),
      tvBack: roundedBoxGeometry(1.0, 0.55, 0.05, 0.02),
      cab: roundedBoxGeometry(2.0, 0.46, 0.45, 0.02),
      drawer: roundedBoxGeometry(0.62, 0.34, 0.02, 0.008),
      handle: roundedBoxGeometry(0.16, 0.018, 0.022, 0.008),
      seat: roundedBoxGeometry(0.92, 0.17, 0.82, 0.07, 6),
      backC: roundedBoxGeometry(0.92, 0.5, 0.2, 0.08, 6),
      base: roundedBoxGeometry(2.1, 0.28, 0.95, 0.05),
      backF: roundedBoxGeometry(2.1, 0.42, 0.2, 0.07),
      arm: roundedBoxGeometry(0.24, 0.6, 0.95, 0.1, 6),
      remote: roundedBoxGeometry(0.05, 0.21, 0.02, 0.0085, 5),
      keyRound: new THREE.CylinderGeometry(0.00475, 0.005, 0.0042, 24),
      strip: roundedBoxGeometry(0.6, 0.045, 0.086, 0.014, 5),
      bezel: roundedBoxGeometry(0.052, 0.008, 0.042, 0.004, 3),
      rocker: roundedBoxGeometry(0.044, 0.012, 0.034, 0.005, 4),
      tableTop: roundedBoxGeometry(1.0, 0.04, 0.55, 0.015, 4),
      shelf: roundedBoxGeometry(0.9, 0.025, 0.46, 0.01, 3),
      lapBase: roundedBoxGeometry(0.31, 0.016, 0.22, 0.006, 4),
      lapLid: roundedBoxGeometry(0.31, 0.21, 0.007, 0.003, 4),
      phone: roundedBoxGeometry(0.072, 0.15, 0.009, 0.004, 5),
      pot: lathe([[0, 0], [0.12, 0], [0.155, 0.04], [0.17, 0.38], [0.19, 0.42], [0.185, 0.44], [0.16, 0.44], [0.16, 0.4], [0, 0.4]]),
      shade: lathe([[0.12, 0], [0.2, 0], [0.13, 0.26], [0.11, 0.26]], 48),
      leaf: (() => {
        const s = new THREE.Shape();
        s.moveTo(0, 0);
        s.bezierCurveTo(0.09, 0.12, 0.08, 0.32, 0, 0.42);
        s.bezierCurveTo(-0.08, 0.32, -0.09, 0.12, 0, 0);
        const geo = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2 });
        return geo;
      })(),
      cable: new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([stripLocal(0.02, 0.07, 0), stripLocal(0.01, 0.075, -0.05), stripLocal(-0.02, 0.01, -0.14), V(0.8, 0.012, -1.78), V(0.4, 0.012, -1.9), V(0.15, 0.05, -1.97), V(0.1, 0.45, -2.18)]),
        64,
        0.0065,
        8,
        false,
      ),
      mains: new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([stripLocal(-0.33, 0.02, 0), stripLocal(-0.45, 0.008, 0.02), V(0.75, 0.008, -2.1), V(0.62, 0.008, -2.4), V(0.6, 0.25, -2.47)]),
        48,
        0.0055,
        8,
        false,
      ),
    }),
    [],
  );
  const iAt = word(tl, "strip", "i", b.strip + 2.3);
  const switchOn = mode === "strip" ? prog(t, iAt, iAt + 0.15) : mode === "end" ? 1 : 0;
  const tvOn = mode === "end" ? prog(t, b.outro + 0.3, b.outro + 0.7) : 0;
  const press = mode === "open" ? Math.sin(Math.PI * prog(t, b.tv + 0.6, b.tv + 1.0)) : 0;
  const wood = <meshStandardMaterial color="#B98A5C" roughness={0.55} />;
  return (
    <>
      <mesh>
        <sphereGeometry args={[40, 32, 16]} />
        <meshBasicMaterial color="#F3EADB" side={THREE.BackSide} />
      </mesh>
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#FFF6E8", "#B48A62", 0.4]} />
      {/* daylight from the window, casting soft shadows across the room */}
      <directionalLight position={[-3.5, 4, 1.5]} intensity={1.8} color="#FFF0DA" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <pointLight position={[-1.9, 1.5, -2.2]} intensity={1.2} color="#E9F5FF" distance={5} />
      {/* floor lamp glow */}
      <pointLight position={[-1.85, 1.45, 0.9]} intensity={0.9} color="#FFD9A8" distance={4} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={tex.floor} roughness={0.45} metalness={0} />
      </mesh>
      {/* back wall, skirting, window with a deep frame, sill and curtains */}
      <mesh position={[0, 1.5, -2.5]} receiveShadow>
        <planeGeometry args={[12, 3]} />
        <meshStandardMaterial color="#F4EBDD" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.06, -2.48]} castShadow receiveShadow>
        <boxGeometry args={[12, 0.12, 0.03]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
      </mesh>
      <mesh position={[-1.9, 1.65, -2.495]}>
        <planeGeometry args={[1.2, 1.4]} />
        <meshBasicMaterial color="#DDF1FF" />
      </mesh>
      {[[-1.9 - 0.63, 1.65, 0.07, 1.5], [-1.9 + 0.63, 1.65, 0.07, 1.5], [-1.9, 2.38, 1.33, 0.07], [-1.9, 0.92, 1.33, 0.07], [-1.9, 1.65, 0.035, 1.4], [-1.9, 1.65, 1.2, 0.035]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, -2.46]} castShadow>
          <boxGeometry args={[w, h, i < 4 ? 0.08 : 0.03]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[-1.9, 0.875, -2.4]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.04, 0.2]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[-1.9 + s * 0.9, 1.5, -2.38]}>
          {new Array(6).fill(0).map((_, k) => (
            <mesh key={k} position={[(k - 2.5) * 0.065, 0, Math.sin(k * 1.7) * 0.025]} castShadow>
              <cylinderGeometry args={[0.04, 0.045, 2.0, 12]} />
              <meshStandardMaterial color="#E9DCC6" roughness={0.95} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[-3.5, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[8, 3]} />
        <meshStandardMaterial color="#D5E8F3" roughness={0.92} />
      </mesh>
      {/* framed picture on the wall */}
      <group position={[1.35, 1.75, -2.47]}>
        <mesh castShadow>
          <boxGeometry args={[0.62, 0.46, 0.035]} />
          <meshStandardMaterial color="#2B2D31" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.5, 0.34]} />
          <meshStandardMaterial color="#F6C27A" roughness={0.8} />
        </mesh>
        <mesh position={[0.06, -0.04, 0.021]}>
          <circleGeometry args={[0.08, 24]} />
          <meshStandardMaterial color="#FF4F28" roughness={0.8} />
        </mesh>
      </group>
      {/* rug with real thickness */}
      <mesh position={[0, 0.008, 0.1]} receiveShadow>
        <cylinderGeometry args={[1.6, 1.6, 0.016, 64]} />
        <meshStandardMaterial map={tex.rug} roughness={1} />
      </mesh>
      {/* TV cabinet: bevelled body, drawer fronts with gaps, handles, tapered legs */}
      <group position={[0, 0, -2.15]}>
        <mesh geometry={G.cab} position={[0, 0.39, 0]} castShadow receiveShadow>
          {wood}
        </mesh>
        {[-0.66, 0, 0.66].map((x) => (
          <group key={x} position={[x, 0.39, 0.232]}>
            <mesh geometry={G.drawer} castShadow>
              <meshStandardMaterial color="#C79A6B" roughness={0.5} />
            </mesh>
            <mesh geometry={G.handle} position={[0, 0.1, 0.02]}>
              <meshStandardMaterial color="#C9C9C4" roughness={0.25} metalness={1} />
            </mesh>
          </group>
        ))}
        {[[-0.9, -0.17], [0.9, -0.17], [-0.9, 0.17], [0.9, 0.17]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.08, z]} rotation={[z * 0.6, 0, -x * 0.08]} castShadow>
            <cylinderGeometry args={[0.022, 0.014, 0.17, 12]} />
            <meshStandardMaterial color="#8A6440" roughness={0.5} />
          </mesh>
        ))}
      </group>
      {/* TV: thin rounded bezel, deeper back, two angled feet, glossy screen */}
      <group position={[TV.x, TV.y, TV.z - 0.03]}>
        <mesh geometry={G.tvBody} castShadow>
          <meshStandardMaterial color="#1B1D22" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh geometry={G.tvBack} position={[0, -0.03, -0.04]} castShadow>
          <meshStandardMaterial color="#24272D" roughness={0.5} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.55, -0.47, 0.02]} rotation={[0, 0, s * 0.5]} castShadow>
            <boxGeometry args={[0.025, 0.14, 0.12]} />
            <meshStandardMaterial color="#3A3D44" roughness={0.3} metalness={0.8} />
          </mesh>
        ))}
        <mesh position={[0, 0.0, 0.024]}>
          <planeGeometry args={[1.36, 0.765]} />
          <meshStandardMaterial color="#FFFFFF" map={tvOn > 0 ? tex.screen : glyph ? tex.screenNavy : tex.screenOff} emissive="#FFFFFF" emissiveMap={tvOn > 0 ? tex.screen : tex.screenNavy} emissiveIntensity={tvOn > 0 ? tvOn * 0.9 : glyph ? 0.55 : 0} roughness={0.08} metalness={0.1} />
        </mesh>
      </group>
      {/* plant: ceramic pot and real leaves */}
      <group position={[1.6, 0, -2.0]}>
        <mesh geometry={G.pot} castShadow receiveShadow>
          <meshStandardMaterial color="#F4F1EC" roughness={0.3} />
        </mesh>
        {new Array(16).fill(0).map((_, i) => {
          const a = i * 2.4;
          const up = 0.5 + (i % 4) * 0.12;
          return (
            <mesh key={i} geometry={G.leaf} position={[Math.cos(a) * 0.05, 0.4, Math.sin(a) * 0.05]} rotation={[Math.sin(a) * up, a, Math.cos(a) * up]} scale={0.9 + (i % 3) * 0.25} castShadow>
              <meshStandardMaterial color={i % 2 ? "#4FA857" : "#5DBB63"} roughness={0.6} side={THREE.DoubleSide} />
            </mesh>
          );
        })}
      </group>
      {/* floor lamp */}
      <group position={[-1.85, 0, 0.9]}>
        <mesh position={[0, 0.015, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 0.03, 32]} />
          <meshStandardMaterial color="#2B2D31" roughness={0.3} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.7, 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 1.4, 10]} />
          <meshStandardMaterial color="#2B2D31" roughness={0.3} metalness={0.8} />
        </mesh>
        <mesh geometry={G.shade} position={[0, 1.36, 0]} castShadow>
          <meshStandardMaterial color="#F6EAD4" roughness={0.9} side={THREE.DoubleSide} emissive="#FFD9A8" emissiveIntensity={0.25} />
        </mesh>
      </group>
      {/* sofa: soft cushions with fabric sheen on a bevelled frame, wooden feet */}
      <group position={[0, 0, 1.5]}>
        <mesh geometry={G.base} position={[0, 0.24, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial map={tex.sofa} roughness={0.9} sheen={0.6} sheenColor="#9DB6D6" />
        </mesh>
        <mesh geometry={G.backF} position={[0, 0.55, 0.38]} castShadow>
          <meshPhysicalMaterial map={tex.sofa} roughness={0.9} sheen={0.6} sheenColor="#9DB6D6" />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={G.arm} position={[s * 0.95, 0.4, 0]} castShadow>
            <meshPhysicalMaterial map={tex.sofa} roughness={0.9} sheen={0.6} sheenColor="#9DB6D6" />
          </mesh>
        ))}
        {[-0.46, 0.46].map((x) => (
          <group key={x}>
            <mesh geometry={G.seat} position={[x, 0.46, -0.04]} castShadow receiveShadow>
              <meshPhysicalMaterial map={tex.sofa} roughness={0.9} sheen={0.7} sheenColor="#A9C0DE" />
            </mesh>
            <mesh geometry={G.backC} position={[x, 0.78, 0.26]} rotation={[-0.15, 0, 0]} castShadow>
              <meshPhysicalMaterial map={tex.sofa} roughness={0.9} sheen={0.7} sheenColor="#A9C0DE" />
            </mesh>
          </group>
        ))}
        {[[-0.98, -0.4], [0.98, -0.4], [-0.98, 0.4], [0.98, 0.4]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.05, z]} castShadow>
            <cylinderGeometry args={[0.025, 0.018, 0.1, 12]} />
            <meshStandardMaterial color="#8A6440" roughness={0.5} />
          </mesh>
        ))}
      </group>
      {/* coffee table with a laptop and a phone: the symbol on both screens */}
      <group position={TABLE.toArray()}>
        <mesh geometry={G.tableTop} position={[0, 0.42, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#D9B98F" roughness={0.45} />
        </mesh>
        <mesh geometry={G.shelf} position={[0, 0.12, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#C9A57A" roughness={0.5} />
        </mesh>
        {[[-0.46, -0.22], [0.46, -0.22], [-0.46, 0.22], [0.46, 0.22]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.2, z]} castShadow>
            <cylinderGeometry args={[0.02, 0.016, 0.4, 12]} />
            <meshStandardMaterial color="#8A6440" roughness={0.5} />
          </mesh>
        ))}
        {/* books on the lower shelf */}
        {[["#FF4F28", -0.3, 0.03], ["#13203F", -0.3, 0.06], ["#F4F1EC", -0.28, 0.09]].map(([c, x, y], i) => (
          <mesh key={i} position={[x as number, 0.14 + (y as number) - 0.03, 0]} rotation={[0, 0.1 * i, 0]} castShadow>
            <boxGeometry args={[0.24, 0.028, 0.17]} />
            <meshStandardMaterial color={c as string} roughness={0.7} />
          </mesh>
        ))}
      </group>
      <group position={LAPTOP.toArray()} rotation={[0, 0.05, 0]}>
        <mesh geometry={G.lapBase} position={[0, 0.008, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#C9CDD3" roughness={0.3} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.0165, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.28, 0.12]} />
          <meshStandardMaterial map={tex.keys} roughness={0.6} />
        </mesh>
        <group position={[0, 0.016, -0.108]} rotation={[-0.32, 0, 0]}>
          <mesh geometry={G.lapLid} position={[0, 0.105, -0.004]} castShadow>
            <meshStandardMaterial color="#C9CDD3" roughness={0.3} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.107, 0.0045]}>
            <planeGeometry args={[0.29, 0.18]} />
            <meshStandardMaterial map={tex.devScreen} emissive="#FFFFFF" emissiveMap={tex.devScreen} emissiveIntensity={0.85} roughness={0.15} />
          </mesh>
        </group>
      </group>
      <group position={PHONE.toArray()} rotation={[0, -0.5, 0]}>
        <mesh geometry={G.phone} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0045, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#1C1E23" roughness={0.25} metalness={0.5} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0092, 0]}>
          <planeGeometry args={[0.066, 0.142]} />
          <meshStandardMaterial map={tex.phoneScreen} emissive="#FFFFFF" emissiveMap={tex.phoneScreen} emissiveIntensity={0.8} roughness={0.1} />
        </mesh>
      </group>
      {/* the TV remote on the sofa arm: a full keypad (power, input, 0-9, d-pad + OK, back / home,
          volume and channel rockers, mute, four colour keys); printed legends sit on the keys */}
      <group position={REMOTE.toArray()} rotation={REMOTE_ROT}>
        <mesh geometry={G.remote} castShadow>
          <meshStandardMaterial color="#25272C" roughness={0.38} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.104, 0.002]}>
          <boxGeometry args={[0.03, 0.006, 0.012]} />
          <meshStandardMaterial color="#3A0E10" roughness={0.1} />
        </mesh>
        {REMOTE_KEYS.map((k, i) => (
          <mesh key={i} geometry={KEY_GEO[i] ?? G.keyRound} position={[k.x, k.y, 0.0118]} rotation={KEY_GEO[i] ? [0, 0, 0] : [Math.PI / 2, 0, 0]}>
            <meshStandardMaterial color={k.c} roughness={0.42} />
          </mesh>
        ))}
        {/* d-pad ring and OK */}
        <mesh position={[0, -0.008, 0.0116]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0158, 0.0162, 0.0036, 40]} />
          <meshStandardMaterial color="#9BA2AD" roughness={0.3} metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.008, 0.0128]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0074, 0.0078, 0.0044, 32]} />
          <meshStandardMaterial color="#3A3D44" roughness={0.4} />
        </mesh>
        {/* power key */}
        <group position={[-0.014, 0.088, 0.0118 - press * 0.0022]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0066, 0.007, 0.0044, 32]} />
            <meshStandardMaterial color="#C42A22" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.00225]}>
            <circleGeometry args={[0.0066, 32]} />
            <meshStandardMaterial map={tex.button} emissive="#FF4F28" emissiveIntensity={0.12 + press * 0.6} roughness={0.25} />
          </mesh>
        </group>
        <mesh position={[0, 0, 0.0149]} renderOrder={2}>
          <planeGeometry args={[0.05, 0.21]} />
          <meshBasicMaterial map={tex.legends} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} />
        </mesh>
      </group>
      {/* power strip: five recessed sockets angled at 45°, a plug in one of them, and a lit rocker switch */}
      <group position={STRIP.toArray()} rotation={[0, STRIP_ROT, 0]}>
        <mesh geometry={G.strip} position={[0, 0.0225, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#F3F3F0" roughness={0.32} />
        </mesh>
        {SOCKETS.map((x, i) => (
          <group key={x} position={[x, 0.045, 0]}>
            <mesh position={[0, 0.0012, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.0285, 0.0028, 12, 48]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.0006, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
              <circleGeometry args={[0.0275, 48]} />
              <meshStandardMaterial map={tex.socket} roughness={0.6} />
            </mesh>
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[0, 0.0012, sd * 0.0262]}>
                <boxGeometry args={[0.012, 0.0016, 0.0032]} />
                <meshStandardMaterial color="#C8CCD2" roughness={0.2} metalness={1} />
              </mesh>
            ))}
            {i === 3 ? (
              // the TV's plug sits in this socket
              <group position={[0, 0.0, 0]}>
                <mesh position={[0, 0.014, 0]} castShadow>
                  <cylinderGeometry args={[0.0185, 0.0205, 0.028, 32]} />
                  <meshStandardMaterial color="#2B2D31" roughness={0.45} />
                </mesh>
                <mesh position={[0, 0.028, 0]} castShadow>
                  <sphereGeometry args={[0.0185, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial color="#2B2D31" roughness={0.45} />
                </mesh>
              </group>
            ) : null}
          </group>
        ))}
        {/* switch: black bezel, translucent red rocker with I and O, glowing when on */}
        <mesh geometry={G.bezel} position={[0.215, 0.047, 0]}>
          <meshStandardMaterial color="#1E2024" roughness={0.5} />
        </mesh>
        <group position={[0.215, 0.05, 0]} rotation={[0, 0, -0.1 + 0.2 * switchOn]}>
          <mesh geometry={G.rocker} position={[0, 0.006, 0]} castShadow>
            <meshPhysicalMaterial color="#D9232C" roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} transparent opacity={0.92} emissive="#FF3A2E" emissiveIntensity={0.08 + switchOn * 0.5} />
          </mesh>
          <mesh position={[0, 0.0122, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.04, 0.03]} />
            <meshStandardMaterial map={tex.rocker} transparent roughness={0.3} emissive="#FFFFFF" emissiveMap={tex.rocker} emissiveIntensity={0.2 + switchOn * 0.6} />
          </mesh>
        </group>
        {/* the strip's own lead runs off from the far end */}
        <mesh position={[-0.315, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.009, 0.012, 0.03, 16]} />
          <meshStandardMaterial color="#E6E6E2" roughness={0.4} />
        </mesh>
      </group>
      <mesh geometry={G.cable} castShadow>
        <meshStandardMaterial color="#2B2D31" roughness={0.5} />
      </mesh>
      <mesh geometry={G.mains} castShadow>
        <meshStandardMaterial color="#EDEDEA" roughness={0.5} />
      </mesh>
      {/* room2: the symbol forms on the TV screen */}
      {glyph ? (
        <group position={GLYPH_TV.toArray()} scale={GLYPH_S}>
          <PowerGlyph {...glyph} />
          <pointLight position={[0, 0, 2]} intensity={0.6} distance={3} color="#FFFFFF" />
        </group>
      ) : null}
    </>
  );
};

const roomPose = (b: B, tl: Timeline) => {
  const phone = word(tl, "tv", "phone", b.tv + 1.6) - 0.3;
  const keys = movesToKeys({ pos: V(2.9, 1.7, 3.9), target: V(-0.2, 0.9, -1.8), fov: 40 }, [
    { from: 0, to: phone, pos: V(2.0, 1.4, 2.6), target: V(0.0, 0.95, -1.6) },
    // the laptop and the phone on the coffee table
    { from: phone, to: b.tease - 0.7, pos: V(0.6, 1.2, 1.5), target: V(0.04, 0.47, 0.16), ease: Easing.inOut(Easing.cubic) },
    // swing up and over to the sofa arm (stays high, never dips into the coffee table)
    { from: b.tease - 0.7, to: b.tease, pos: V(1.35, 1.25, 1.75), target: REMOTE.clone(), ease: Easing.inOut(Easing.sin) },
    // then right down onto the remote's power key
    { from: b.tease, to: b.tease + 1.2, pos: BUTTON.clone().add(V(0.07, 0.16, 0.12)), target: BUTTON.clone().add(V(0, 0, 0.02)), ease: Easing.inOut(Easing.cubic) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.02), fov: 40 });
};
const stripPose = (b: B) => {
  // low along the strip from the switch end, so the sockets recede behind the lit rocker
  const keys = movesToKeys({ pos: stripLocal(0.75, 0.5, 0.8), target: stripLocal(0.1, 0.04, 0), fov: 40 }, [
    { from: b.strip - 0.2, to: b.strip + 1.6, pos: stripLocal(0.4, 0.2, 0.29), target: stripLocal(0.19, 0.045, 0), ease: Easing.out(Easing.cubic) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.006), fov: 40 });
};
const room2Pose = (b: B, tl: Timeline) => {
  const sym = word(tl, "world", "symbol", b.world + 1.0) - 0.4;
  const keys = movesToKeys({ pos: V(0.15, 1.17, -0.25), target: V(0, 1.1, -2.05), fov: 40 }, [
    { from: b.join, to: b.join + 2.5, pos: V(0.06, 1.13, -0.55), target: V(0, 1.11, -2.05) },
    // pull back over the coffee table from the other side: the laptop and phone show the same symbol
    { from: sym, to: sym + 1.6, pos: V(-0.55, 1.3, 1.5), target: V(0.05, 0.52, 0.15), ease: Easing.inOut(Easing.cubic) },
    { from: b.outro - 0.2, to: b.end, pos: V(1.9, 1.5, 3.4), target: V(0, 1.0, -2.0) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.015), fov: 40 });
};

// ---------------- hologram: the symbol is a 1 and a 0 ----------------
const R = 1.0;
const TUBE = 0.15;
const PowerGlyph: React.FC<{ gap: number; barX: number; barY: number; ringX: number; accentBar: number; accentRing: number }> = ({ gap, barX, barY, ringX, accentBar, accentRing }) => {
  const q = Math.round(gap * 200) / 200;
  const ring = useMemo(() => new THREE.TorusGeometry(R, TUBE, 32, 128, Math.PI * 2 - q), [q]);
  const bar = useMemo(() => new THREE.CapsuleGeometry(TUBE, 1.05, 16, 32), []);
  const col = (a: number) => new THREE.Color(HOLO.line).lerp(new THREE.Color("#FF4F28"), a);
  return (
    <group>
      <mesh geometry={ring} position={[ringX, 0, 0]} rotation={[0, 0, Math.PI / 2 + q / 2]}>
        <meshPhysicalMaterial color={col(accentRing)} emissive={col(accentRing)} emissiveIntensity={0.55} roughness={0.15} metalness={0.2} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <mesh geometry={bar} position={[barX, barY, 0]}>
        <meshPhysicalMaterial color={col(accentBar)} emissive={col(accentBar)} emissiveIntensity={0.55} roughness={0.15} metalness={0.2} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
    </group>
  );
};
const GAP = 1.24; // radians of the gap at the top of the symbol
type GlyphState = { gap: number; barX: number; barY: number; ringX: number; accentBar: number; accentRing: number };
const glyphState = (t: number, b: B, tl: Timeline, second: boolean): GlyphState => {
  if (!second) {
    const zero = word(tl, "split", "one", b.split + 1.4) - 0.2;
    const u = prog(t, zero, zero + 0.9, Easing.inOut(Easing.cubic));
    const onW = word(tl, "binary", "on", b.binary + 2.6);
    const offW = word(tl, "binary", "off", b.binary + 3.6);
    return { gap: GAP * (1 - u), barX: -1.55 * u, barY: 0.55 * (1 - u), ringX: 0.75 * u, accentBar: prog(t, onW - 0.2, onW + 0.1), accentRing: 0.0 * offW };
  }
  const ins = word(tl, "join", "inside", b.join + 1.0) - 0.3;
  const u = prog(t, ins, ins + 1.0, Easing.inOut(Easing.cubic));
  return { gap: GAP * u, barX: -1.55 * (1 - u), barY: 0.55 * u, ringX: 0.75 * (1 - u), accentBar: 0, accentRing: 0 };
};
const Holo: React.FC<{ t: number; b: B; tl: Timeline; second?: boolean }> = ({ t, b, tl, second }) => {
  const s = glyphState(t, b, tl, !!second);
  const spin = second ? Math.sin(t * 0.6) * 0.12 : Math.sin(t * 0.7) * 0.18;
  return (
    <>
      <HoloEnv amount={1} floorY={-1.7} />
      <pointLight position={[0, 2, 3]} intensity={6} color={HOLO.line} />
      <directionalLight position={[2, 3, 4]} intensity={1.2} color="#FFFFFF" />
      <pointLight position={[-3, -1, 2]} intensity={3} color="#FF8A5C" />
      <group rotation={[0, spin, 0]}>
        <PowerGlyph {...s} />
      </group>
    </>
  );
};
const holoPose = (b: B) => {
  const keys = movesToKeys({ pos: V(0, 0.7, 6.4), target: V(0, 0.2, 0), fov: 40 }, [
        { from: b.sting + 1.3, to: b.split + 0.6, pos: V(0.1, 0.6, 9.2), target: V(0.1, 0.2, 0), ease: Easing.out(Easing.cubic) },
        { from: b.split + 0.6, to: b.binary + 1.5, pos: V(0.1, 0.5, 12.2), target: V(0.1, 0.15, 0) },
      ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.04), fov: 40 });
};

// ---------------- compositing ----------------
const Layer: React.FC<{ opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>{children}</AbsoluteFill>
);
const usePoses = (b: B, tl: Timeline) => ({
  room: useMemo(() => roomPose(b, tl), [b, tl]),
  holo: useMemo(() => holoPose(b), [b]),
  strip: useMemo(() => stripPose(b), [b]),
  room2: useMemo(() => room2Pose(b, tl), [b, tl]),
});
const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const P = usePoses(b, tl);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => {
    if (w === "room" || w === "strip" || w === "room2")
      return (
        <SceneCanvas pose={P[w]} shadows>
          <Room t={t} b={b} tl={tl} mode={w === "room" ? "open" : w === "strip" ? "strip" : "end"} glyph={w === "room2" && t < b.outro + 0.3 ? glyphState(t, b, tl, true) : undefined} />
        </SceneCanvas>
      );
    return (
      <SceneCanvas pose={P[w]}>
        <Holo t={t} b={b} tl={tl} />
      </SceneCanvas>
    );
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
        if (arriving) bloom = Math.max(bloom, bell(kin));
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

// "it works in every language": the word for ON in a few languages gives way to the one symbol
const LANG = ["ON", "EIN", "MARCHE", "ACCESO", "ENCENDIDO"];
const LanguageChips: React.FC<{ t: number; from: number; to: number; merge: number }> = ({ t, from, to, merge }) => {
  const { fps } = useVideoConfig();
  if (t < from - 0.1 || t > to + 0.1) return null;
  const out = 1 - prog(t, to - 0.3, to);
  const m = prog(t, merge, merge + 0.45, Easing.inOut(Easing.cubic));
  const sym = spring({ frame: Math.max(0, Math.round((t - merge - 0.3) * fps)), fps, config: { damping: 11, stiffness: 170 } }) * (t > merge + 0.3 ? 1 : 0);
  const pos = [
    [300, 620],
    [700, 600],
    [250, 760],
    [690, 780],
    [470, 900],
  ];
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: out }}>
      {LANG.map((w, i) => {
        const a = spring({ frame: Math.max(0, Math.round((t - from - i * 0.18) * fps)), fps, config: { damping: 13, stiffness: 190 } }) * (t > from + i * 0.18 ? 1 : 0);
        const [x, y] = pos[i];
        const cx = x + (540 - x) * m, cy = y + (760 - y) * m;
        return (
          <div key={w} style={{ position: "absolute", left: cx, top: cy, transform: `translate(-50%,-50%) scale(${(0.6 + 0.4 * a) * (1 - 0.7 * m)})`, opacity: a * (1 - m), fontFamily: FONT, fontWeight: 700, fontSize: 56, color: C.midnight, background: "#FFFFFF", padding: "10px 28px", borderRadius: 999, boxShadow: "0 10px 24px rgba(14,21,48,0.3)", whiteSpace: "nowrap" }}>
            {w}
          </div>
        );
      })}
      {sym > 0 ? (
        <div style={{ position: "absolute", left: 540, top: 760, transform: `translate(-50%,-50%) scale(${0.5 + 0.5 * sym})`, opacity: Math.min(1, sym * 1.3), width: 230, height: 230, borderRadius: 115, background: C.orange, boxShadow: "0 16px 36px rgba(14,21,48,0.35)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width={140} height={140} viewBox="-70 -70 140 140">
            <path d="M -32.3 -36.7 A 48 48 0 1 0 32.3 -36.7" fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
            <line x1={0} y1={-58} x2={0} y2={-6} stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
          </svg>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const PowerSymbol: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = usePoses(b, tl);
  const main = (t: number) => P[worldAt(t, b)](t);
  const c = cuts(b);
  const zero = word(tl, "split", "one", b.split + 1.4);
  const ins = word(tl, "join", "inside", b.join + 1.0);
  const y1973 = word(tl, "join", "1973", b.join + 4.5);
  const phone = word(tl, "tv", "phone", b.tv + 1.6);
  const notW = word(tl, "world", "not", b.world + 1.6);
  const every = word(tl, "world", "every", b.world + 3.0);
  const glyphAt = (x: number, y: number) => () => GLYPH_TV.clone().add(V(x * GLYPH_S, y * GLYPH_S, 0));
  const labels: PinnedLabel[] = [
    { from: b.tv + 0.2, to: phone - 0.4, text: "TV", at: () => TV.clone().add(V(0.5, 0.25, 0.05)) },
    { from: phone + 0.4, to: b.tease - 0.6, text: "laptop", at: () => LAPTOP.clone().add(V(0, 0.16, -0.06)) },
    { from: phone + 0.7, to: b.tease - 0.6, text: "phone", at: () => PHONE.clone().add(V(0, 0.01, 0)), accent: true },
    { from: b.tease + 0.6, to: c.toHolo - 0.4, text: "the power button", at: () => BUTTON.clone(), accent: true },
    { from: zero + 0.8, to: b.binary - 0.1, text: "1", at: () => V(-1.55, 0.75, 0) },
    { from: zero + 0.9, to: b.binary - 0.1, text: "0", at: () => V(0.75, 1.15, 0) },
    { from: b.binary + 0.3, to: c.toStrip - 0.3, text: "1 = on", at: () => V(-1.55, 0.75, 0), accent: true },
    { from: b.binary + 0.6, to: c.toStrip - 0.3, text: "0 = off", at: () => V(0.75, 1.15, 0) },
    { from: b.strip + 0.6, to: c.toRoom2 - 0.3, text: "I = on, O = off", at: () => ROCKER.clone(), accent: true },
    { from: b.join - 0.05, to: ins + 0.25, text: "1", at: glyphAt(-1.55, 0.75) },
    { from: b.join + 0.05, to: ins + 0.25, text: "0", at: glyphAt(0.75, 1.15) },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Your power button", "is a [secret code]"]}
      question={["Did you already", "know this one?"]}
      labels={labels}
      extras={(t) => (
        <>
          <FactCard t={t} from={y1973 - 0.3} to={b.world - 0.1} big="1973" small="a world standard (IEC)" top={1190} />
          <LanguageChips t={t} from={notW - 0.2} to={b.outro + 0.6} merge={every - 0.1} />
        </>
      )}
    />
  );
};
