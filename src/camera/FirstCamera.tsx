// The first digital camera (style v2, 13 Dec 2026). Cold-open hook: the 1975 camera mid-recording, tape reels
// turning, a bench stopwatch racing to 23 s -> hint "the slow part isn't the picture" -> silent stamp ->
// wide: the camera next to a toaster, credit card Steve Sasson -> exploded view (v2): lens, sensor, converter,
// memory chips, cassette recorder (the answer), batteries -> snap back, click: the photo in a blink -> 2D: bits
// stream from the memory chips onto the tape, a 100 x 100 picture fills row by row while the timer crawls to
// 23 s -> real world: the tape played back on an old TV, a blocky picture of the plant -> a manager in a suit
// thinks it over by the TV -> a box comes down over the camera: patented 1978, never sold -> 2D timeline to
// 2012 (digital takes over, Kodak files for bankruptcy) -> payoff on the boxed camera -> cta: the box lifts off,
// back to the frame-1 framing, stopwatch reset, so it loops.
// Our own camera design built in code (the real one was a metal frame of boards with a movie lens and a
// cassette deck); no brand marks anywhere. Units: metres. Bench top y = BENCH; the camera's lens points +x.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { SAFE } from "../common/Captions";
import { CLOSE, ExplodePart, ExplodedView, explodeLabels, orbitBlend, slowmo } from "../common/exploded";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { HOLO } from "../common/env";
import { Person } from "../common/people";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

const XF = 0.32;
const BENCH = 0.9;
const CAM_Y = BENCH + 0.095; // camera body centre
const CAM = V(0, CAM_Y, 0);
const PLANT = V(0.95, BENCH, 0.05);
const TV = V(-1.35, BENCH, -0.05);
const TOASTER = V(-0.46, BENCH, 0.04);
const WATCH = V(0.16, BENCH, 0.24);

type B = Record<"hook" | "hint" | "sting" | "who" | "explode" | "assemble" | "tape" | "pixels" | "answer" | "tv" | "bosses" | "shelf" | "later" | "twist" | "payoff" | "cta" | "end", number>;
const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  hint: beatOf(tl, "hint"),
  sting: beatOf(tl, "sting"),
  who: beatOf(tl, "who"),
  explode: beatOf(tl, "explode"),
  assemble: beatOf(tl, "assemble"),
  tape: beatOf(tl, "tape"),
  pixels: beatOf(tl, "pixels"),
  answer: beatOf(tl, "answer"),
  tv: beatOf(tl, "tv"),
  bosses: beatOf(tl, "bosses"),
  shelf: beatOf(tl, "shelf"),
  later: beatOf(tl, "later"),
  twist: beatOf(tl, "twist"),
  payoff: beatOf(tl, "payoff"),
  cta: beatOf(tl, "cta"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

type World = "open" | "who" | "bench" | "tape" | "answer" | "tv" | "boss" | "shelf" | "timeline" | "payoff" | "back";
const cuts = (b: B) => ({
  toWho: b.sting + 0.15, // the stamp sits over the cut
  toBench: b.explode - 0.45, // close on the camera for the exploded view
  toTape: b.tape - 0.1,
  toAnswer: b.answer - 0.1,
  toTv: b.tv - 0.1,
  toBoss: b.bosses - 0.1,
  toShelf: b.shelf - 0.1,
  toTimeline: b.later - 0.1,
  toPayoff: b.payoff - 0.1,
  toBack: b.cta - 0.1,
});
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "open", a: -1 },
    { w: "who", a: c.toWho },
    { w: "bench", a: c.toBench },
    { w: "tape", a: c.toTape },
    { w: "answer", a: c.toAnswer },
    { w: "tv", a: c.toTv },
    { w: "boss", a: c.toBoss },
    { w: "shelf", a: c.toShelf },
    { w: "timeline", a: c.toTimeline },
    { w: "payoff", a: c.toPayoff },
    { w: "back", a: c.toBack },
  ];
};
const worldAt = (t: number, b: B): World => {
  let w: World = "open";
  for (const x of segments(b)) if (t >= x.a) w = x.w;
  return w;
};

// ---------------- materials ----------------
const M = {
  frame: <meshStandardMaterial color="#B8C2CC" metalness={0.85} roughness={0.32} />,
  dark: <meshStandardMaterial color="#20242C" roughness={0.6} />,
  pcb: <meshStandardMaterial color="#2E7D4F" roughness={0.55} />,
  chip: <meshStandardMaterial color="#15171C" roughness={0.4} />,
  gold: <meshStandardMaterial color="#D9B35A" metalness={0.9} roughness={0.3} />,
  glass: <meshPhysicalMaterial color="#9DC6E8" roughness={0.05} transmission={0.6} transparent opacity={0.55} />,
  deck: <meshStandardMaterial color="#3B5C8C" roughness={0.45} />, // our own blue
  cream: <meshStandardMaterial color="#EFE6D2" roughness={0.6} />,
  orange: <meshStandardMaterial color={C.orange} roughness={0.45} />,
  chrome: <meshStandardMaterial color="#D8DEE4" metalness={1} roughness={0.15} />,
};

const box = (w: number, h: number, d: number, r = 0.004) => roundedBoxGeometry(w, h, d, r);

const Reel: React.FC<{ angle: number; x: number }> = ({ angle, x }) => (
  <group position={[x, 0, 0]} rotation={[0, 0, angle]}>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.014, 0.014, 0.004, 20]} />
      <meshStandardMaterial color="#F2F2F2" roughness={0.5} />
    </mesh>
    {[0, 1, 2].map((k) => (
      <mesh key={k} rotation={[0, 0, (k * Math.PI * 2) / 3]} position={[0, 0, 0.0025]}>
        <boxGeometry args={[0.022, 0.003, 0.001]} />
        <meshStandardMaterial color="#333" />
      </mesh>
    ))}
  </group>
);

/** the cassette recorder on top of the camera: window with two turning reels, a red REC lamp */
const Recorder: React.FC<{ reel: number; rec: number }> = ({ reel, rec }) => (
  <group>
    <mesh geometry={box(0.17, 0.05, 0.11, 0.006)}>{M.deck}</mesh>
    {/* cassette window on the +z side */}
    <group position={[0, 0.004, 0.0555]}>
      <mesh>
        <planeGeometry args={[0.1, 0.036]} />
        <meshStandardMaterial color="#1B2333" roughness={0.3} />
      </mesh>
      <group position={[0, 0, 0.002]}>
        <Reel angle={reel} x={-0.026} />
        <Reel angle={reel * 1.3} x={0.026} />
        <mesh position={[0, -0.012, 0.001]}>
          <boxGeometry args={[0.05, 0.004, 0.001]} />
          <meshStandardMaterial color="#5A3A22" />
        </mesh>
      </group>
    </group>
    {/* keys on top */}
    {[0, 1, 2, 3].map((k) => (
      <mesh key={k} position={[-0.05 + k * 0.022, 0.027, 0.03]} geometry={box(0.018, 0.008, 0.022, 0.002)}>
        {k === 1 ? M.orange : M.cream}
      </mesh>
    ))}
    <mesh position={[0.065, 0.027, 0.03]}>
      <sphereGeometry args={[0.006, 12, 8]} />
      <meshBasicMaterial color={rec > 0.5 ? "#FF2A1A" : "#5A1A14"} toneMapped={false} />
    </mesh>
  </group>
);

const Board: React.FC<{ w: number; h: number; chips: number; cols?: number }> = ({ w, h, chips, cols = 4 }) => (
  <group>
    <mesh>
      <boxGeometry args={[0.004, h, w]} />
      {M.pcb}
    </mesh>
    {Array.from({ length: chips }, (_, i) => {
      const r = Math.floor(i / cols), c = i % cols;
      const rows = Math.ceil(chips / cols);
      return (
        <mesh key={i} position={[0.005, h / 2 - (h / (rows + 1)) * (r + 1), -w / 2 + (w / (cols + 1)) * (c + 1)]}>
          <boxGeometry args={[0.005, h / (rows + 2), w / (cols + 2.2)]} />
          {M.chip}
        </mesh>
      );
    })}
    <mesh position={[0, -h / 2 + 0.004, 0]}>
      <boxGeometry args={[0.006, 0.006, w * 0.9]} />
      {M.gold}
    </mesh>
  </group>
);

const Frame: React.FC = () => {
  // an open metal frame, 0.30 x 0.17 x 0.15, with corner posts and rails
  const W = 0.3, H = 0.17, D = 0.15, r = 0.006;
  const rails: [number, number, number, number, number, number][] = [];
  for (const y of [-H / 2, H / 2]) for (const z of [-D / 2, D / 2]) rails.push([0, y, z, W, r * 2, r * 2]);
  for (const y of [-H / 2, H / 2]) for (const x of [-W / 2, W / 2]) rails.push([x, y, 0, r * 2, r * 2, D]);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) rails.push([x, 0, z, r * 2, H, r * 2]);
  return (
    <group>
      {rails.map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, y, z]}>
          <boxGeometry args={[w, h, d]} />
          {M.frame}
        </mesh>
      ))}
      {/* base plate and the front plate the lens mounts on */}
      <mesh position={[0, -H / 2 + 0.003, 0]}>
        <boxGeometry args={[W, 0.006, D]} />
        {M.frame}
      </mesh>
      <mesh position={[W / 2 - 0.003, 0, 0]}>
        <boxGeometry args={[0.006, H, D]} />
        {M.frame}
      </mesh>
      {/* side grip */}
      <mesh position={[-0.02, 0, -D / 2 - 0.02]} geometry={box(0.12, 0.05, 0.03, 0.012)}>{M.dark}</mesh>
    </group>
  );
};

/** the camera, assembled; parts each in place, for the exploded view */
const cameraParts = (reel: number, rec: number, sensorGlow: number): ExplodePart[] => [
  { id: "frame", node: <Frame />, offset: V(0, 0, 0) },
  {
    id: "lens",
    node: (
      <group position={[0.19, 0.0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <mesh>
          <cylinderGeometry args={[0.036, 0.04, 0.08, 32]} />
          {M.dark}
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.041, 0.041, 0.018, 32]} />
          {M.chrome}
        </mesh>
        <mesh position={[0, 0.0405, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.002, 32]} />
          {M.glass}
        </mesh>
      </group>
    ),
    offset: V(0.08, 0.06, 0.16),
    label: "Movie lens",
    anchor: V(0.22, 0.045, 0),
  },
  {
    id: "sensor",
    node: (
      <group position={[0.12, 0.0, 0]}>
        <Board w={0.06} h={0.06} chips={0} />
        <mesh position={[0.006, 0, 0]}>
          <boxGeometry args={[0.006, 0.018, 0.018]} />
          <meshStandardMaterial color="#4A3E8C" emissive="#8F7BFF" emissiveIntensity={sensorGlow * 2} toneMapped={false} />
        </mesh>
      </group>
    ),
    offset: V(0.1, 0.22, 0.1),
    spin: -Math.PI / 2,
    label: "Sensor: 100 × 100 px",
    anchor: V(0, 0.03, 0.125), // where it sits once turned to face the camera
  },
  {
    id: "converter",
    node: (
      <group position={[0.05, 0.0, 0]}>
        <Board w={0.12} h={0.13} chips={6} cols={3} />
      </group>
    ),
    offset: V(0.12, 0.38, -0.02),
    spin: -Math.PI / 2,
    label: "Converter",
    anchor: V(0, 0.065, 0.055),
  },
  {
    id: "memory",
    node: (
      <group position={[-0.03, 0.0, 0]}>
        <Board w={0.12} h={0.13} chips={12} cols={4} />
      </group>
    ),
    offset: V(-0.16, 0.24, 0.06),
    spin: -Math.PI / 2,
    label: "Memory chips",
    anchor: V(0, 0.065, -0.025),
  },
  {
    id: "batteries",
    node: (
      <group position={[-0.09, -0.06, 0]}>
        {Array.from({ length: 16 }, (_, i) => (
          <mesh key={i} position={[-0.03 + (i % 4) * 0.0145, 0, -0.03 + Math.floor(i / 4) * 0.0145]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.007, 0.007, 0.05, 12]} />
            <meshStandardMaterial color={i % 2 ? "#D8A838" : "#C9CED6"} metalness={0.4} roughness={0.35} />
          </mesh>
        ))}
      </group>
    ),
    offset: V(-0.06, -0.26, 0.1),
    label: "16 AA batteries",
    anchor: V(-0.09, -0.05, 0.02),
  },
  {
    id: "recorder",
    node: (
      <group position={[-0.06, 0.11, 0]}>
        <Recorder reel={reel} rec={rec} />
      </group>
    ),
    offset: V(-0.04, 0.4, 0.04),
    label: "Tape recorder",
    anchor: V(-0.06, 0.14, 0.05),
    accent: true,
  },
];

// ---------------- props ----------------
/** a canvas texture that redraws when `key` changes */
const useCanvasTex = (w: number, h: number, key: string, draw: (g: CanvasRenderingContext2D) => void) =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

const Stopwatch: React.FC<{ secs: number; done: boolean }> = ({ secs, done }) => {
  const txt = secs.toFixed(1).padStart(4, "0");
  const tex = useCanvasTex(256, 112, txt + done, (g) => {
    g.fillStyle = "#16100C";
    g.fillRect(0, 0, 256, 112);
    g.font = "bold 84px monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = done ? "#7CFF8A" : "#FF4A2A";
    g.shadowColor = g.fillStyle;
    g.shadowBlur = 14;
    g.fillText(txt, 128, 60);
  });
  return (
    <group>
      <mesh position={[0, 0.045, 0]} geometry={box(0.16, 0.09, 0.06, 0.01)}>
        <meshStandardMaterial color="#C9B48E" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.05, 0.0305]}>
        <planeGeometry args={[0.13, 0.057]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0.05, 0.095, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.012, 12]} />
        {M.chrome}
      </mesh>
    </group>
  );
};

const Toaster: React.FC = () => (
  <group>
    <mesh position={[0, 0.095, 0]} geometry={box(0.27, 0.19, 0.16, 0.04)}>
      {M.chrome}
    </mesh>
    {[-0.035, 0.035].map((z) => (
      <mesh key={z} position={[0, 0.191, z]}>
        <boxGeometry args={[0.2, 0.004, 0.022]} />
        {M.dark}
      </mesh>
    ))}
    <mesh position={[0.14, 0.12, 0]} geometry={box(0.02, 0.025, 0.04, 0.006)}>
      {M.dark}
    </mesh>
  </group>
);

const Plant: React.FC = () => (
  <group>
    <mesh position={[0, 0.07, 0]}>
      <cylinderGeometry args={[0.08, 0.06, 0.14, 24]} />
      <meshStandardMaterial color="#C8643C" roughness={0.8} />
    </mesh>
    {Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      return (
        <mesh key={i} position={[Math.cos(a) * 0.06, 0.24 + (i % 3) * 0.04, Math.sin(a) * 0.06]} rotation={[Math.sin(a) * 0.6, a, Math.cos(a) * 0.6]} scale={[0.6, 1.6, 0.25]}>
          <sphereGeometry args={[0.07, 14, 10]} />
          <meshStandardMaterial color={i % 2 ? "#4E9A57" : "#64B36B"} roughness={0.7} />
        </mesh>
      );
    })}
  </group>
);

/** the plant as a 100 x 100 black-and-white picture, revealed row by row (0..1) */
const PIC = (() => {
  const n = 100;
  const px: number[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x - 50) / 50, v = (y - 50) / 50;
      // pot (lower), leaves (an oval of blobs above), wall behind (light)
      const pot = v > 0.35 && v < 0.85 && Math.abs(u) < 0.32 - (v - 0.35) * 0.12;
      let leaf = false;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI - Math.PI;
        const cx = Math.cos(a) * 0.38, cy = 0.05 + Math.sin(a) * 0.55;
        if (((u - cx) / 0.2) ** 2 + ((v - cy) / 0.36) ** 2 < 1) leaf = true;
      }
      const bench = v > 0.85;
      px.push(pot || bench ? 0.12 : leaf ? 0.3 : 0.92);
    }
  return px;
})();
const drawPic = (g: CanvasRenderingContext2D, size: number, rows: number, cell?: number) => {
  const c = cell ?? size / 100;
  for (let y = 0; y < 100; y++)
    for (let x = 0; x < 100; x++) {
      const on = y < rows;
      const v = PIC[y * 100 + x];
      const lv = on ? Math.round(255 * (v > 0.5 ? 0.92 : 0.1)) : 30;
      g.fillStyle = `rgb(${lv},${lv},${lv})`;
      g.fillRect(x * c, y * c, Math.ceil(c), Math.ceil(c));
    }
};

const OldTV: React.FC<{ rows: number; on: number; t: number }> = ({ rows, on, t }) => {
  const r = Math.round(rows);
  const tex = useCanvasTex(400, 400, `${r}-${on > 0.5}-${Math.floor(t * 12) % 2}`, (g) => {
    if (on < 0.5) {
      g.fillStyle = "#1E2420";
      g.fillRect(0, 0, 400, 400);
      return;
    }
    drawPic(g, 400, r);
    // scanlines + a faint roll
    g.fillStyle = "rgba(0,0,0,0.18)";
    for (let y = 0; y < 400; y += 4) g.fillRect(0, y, 400, 2);
    g.fillStyle = "rgba(255,255,255,0.05)";
    g.fillRect(0, (Math.floor(t * 60) * 7) % 400, 400, 30);
  });
  return (
    <group>
      <mesh position={[0, 0.2, 0]} geometry={box(0.5, 0.4, 0.4, 0.03)}>
        <meshStandardMaterial color="#7A4E2C" roughness={0.55} />
      </mesh>
      <mesh position={[0.0, 0.21, 0.201]} geometry={box(0.36, 0.3, 0.01, 0.004)}>
        <meshStandardMaterial color="#2A2A2A" roughness={0.4} />
      </mesh>
      <mesh position={[-0.02, 0.21, 0.207]}>
        <planeGeometry args={[0.27, 0.27]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {[0.07, 0.13].map((y) => (
        <mesh key={y} position={[0.2, y + 0.12, 0.205]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.012, 18]} />
          {M.cream}
        </mesh>
      ))}
      {/* the playback box and its cable */}
      <mesh position={[0.36, 0.035, 0.08]} geometry={box(0.16, 0.07, 0.12, 0.01)}>
        {M.deck}
      </mesh>
    </group>
  );
};

const Lab: React.FC<{ t: number; b: B; tl: Timeline; showBoss: boolean }> = ({ t, b, tl, showBoss }) => {
  const ex = { at: b.explode, back: b.assemble };
  const st = slowmo(t, ex.at - 0.3, ex.back + CLOSE + 0.2, 0.2);
  // the stopwatch: races 0 -> 23 s through the hook (frame 1 is already counting), holds, resets for the loop
  const race = prog(t, 0, Math.max(1.6, b.hint - 0.3), Easing.inOut(Easing.quad));
  const loopReset = t > b.cta + 0.6 ? prog(t, b.cta + 0.6, b.end, Easing.in(Easing.quad)) * race : race;
  const secs = t > b.cta + 0.6 ? 23 * loopReset * 0 + 23 * race * (1 - prog(t, b.cta + 0.6, b.cta + 0.9)) : 23 * race;
  const done = race >= 1 && t < b.cta + 0.6;
  const rec = t < b.hint - 0.3 || t > b.payoff - 0.3 ? 1 : 0;
  const reel = st * 7;
  const click = word(tl, "assemble", "click", b.assemble + 0.1);
  const sensorGlow = Math.max(0, 1 - Math.abs(t - (click + 0.05)) / 0.12);
  const tvOn = prog(t, b.tv + 0.35, b.tv + 0.5);
  const rows = 100 * prog(t, b.tv + 0.5, b.tv + 2.6);
  void loopReset;
  return (
    <>
      <color attach="background" args={["#EFE3CC"]} />
      <hemisphereLight args={["#FFF6E6", "#C9B18E", 0.8]} />
      <directionalLight position={[1.5, 3.2, 2.2]} intensity={1.6} color="#FFF1DA" />
      {/* room: floor, back wall in warm 70s cream with a wood dado, a window of daylight */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#8C6A4A" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.6, -1.1]}>
        <planeGeometry args={[12, 3.2]} />
        <meshStandardMaterial color="#F1E4C8" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.45, -1.09]}>
        <planeGeometry args={[12, 0.9]} />
        <meshStandardMaterial color="#9B6E45" roughness={0.75} />
      </mesh>
      <mesh position={[1.4, 1.75, -1.08]}>
        <planeGeometry args={[1.1, 0.9]} />
        <meshBasicMaterial color="#CFE8F7" />
      </mesh>
      <mesh position={[1.4, 1.75, -1.075]}>
        <boxGeometry args={[0.03, 0.9, 0.01]} />
        <meshStandardMaterial color="#F7F3EA" />
      </mesh>
      {/* bench */}
      <mesh position={[0, BENCH - 0.02, 0]} geometry={box(3.2, 0.04, 0.9, 0.01)}>
        <meshStandardMaterial color="#D9C29A" roughness={0.7} />
      </mesh>
      <mesh position={[0, (BENCH - 0.04) / 2, -0.3]}>
        <boxGeometry args={[3.1, BENCH - 0.04, 0.05]} />
        <meshStandardMaterial color="#8F6A47" roughness={0.8} />
      </mesh>
      {/* the camera on a small stand, lens to the plant */}
      <group position={[CAM.x, CAM.y, CAM.z]}>
        <ExplodedView t={t} timing={ex} parts={cameraParts(reel, rec, sensorGlow)} />
      </group>
      <ShelfBox t={t} down={[b.shelf + 0.2, b.shelf + 1.2]} up={[b.cta + 0.4, b.cta + 1.3]} stampAt={word(tl, "shelf", "never", b.shelf + 2.0)} />
      <group position={[PLANT.x, PLANT.y, PLANT.z]}>
        <Plant />
      </group>
      <group position={[TOASTER.x, TOASTER.y, TOASTER.z]} rotation={[0, 0.25, 0]}>
        <Toaster />
      </group>
      {/* the stopwatch steps aside while the box is down (it would cover the stamp) */}
      {t < b.shelf || t > b.cta + 0.4 ? (
        <group position={[WATCH.x, WATCH.y, WATCH.z]} rotation={[0, 0.55, 0]}>
          <Stopwatch secs={secs} done={done} />
        </group>
      ) : null}
      <group position={[TV.x, TV.y, TV.z]} rotation={[0, 0.35, 0]}>
        <OldTV rows={rows} on={tvOn} t={t} />
      </group>
      {showBoss ? <Person who="louise" t={t} acts={[{ clip: "Thinking", from: b.bosses - 1, loop: true }]} position={[-0.8, 0, 0.85]} facing={-2.55} /> : null}
    </>
  );
};

// ---------------- cameras ----------------
const OPEN_POS = V(0.62, CAM_Y + 0.3, 0.86);
const OPEN_TGT = V(0.1, CAM_Y + 0.06, 0.08);
const poseFor = (w: World, b: B) => {
  const c = cuts(b);
  let keys;
  if (w === "open")
    keys = movesToKeys({ pos: OPEN_POS, target: OPEN_TGT, fov: 38 }, [
      // frame 1 already moving: slide past the turning reels towards the stopwatch
      { from: 0, to: b.hint, pos: V(0.5, CAM_Y + 0.26, 0.84), target: V(0.08, CAM_Y + 0.07, 0.08) },
      // hint: push in on the recorder
      { from: b.hint - 0.1, to: c.toWho + XF, pos: V(-0.04, CAM_Y + 0.19, 0.34), target: V(-0.06, CAM_Y + 0.115, 0.05), ease: Easing.inOut(Easing.cubic) },
    ]);
  else if (w === "who")
    // wide: the camera next to the toaster, the plant it is pointed at
    keys = movesToKeys({ pos: V(-0.05, BENCH + 0.55, 2.6), target: V(-0.12, BENCH + 0.12, 0), fov: 38 }, [
      { from: c.toWho - XF, to: c.toBench + XF, pos: V(-0.12, BENCH + 0.5, 2.35), target: V(-0.14, BENCH + 0.12, 0) },
    ]);
  else if (w === "bench") {
    const main = movesToKeys({ pos: V(0.75, CAM_Y + 0.25, 1.2), target: V(0, CAM_Y + 0.06, 0), fov: 38 }, [
      { from: c.toBench - XF, to: b.tape, pos: V(0.7, CAM_Y + 0.22, 1.1), target: V(0, CAM_Y + 0.06, 0) },
    ]);
    const ex = { at: b.explode, back: b.assemble };
    return (t: number): Pose => {
      const p = float(keysPose(t, main), t, 0.05);
      return orbitBlend({ ...p, fov: 50 }, t, ex, CAM.clone().add(V(0, 0.24, 0)), { radius: 1.5, startAngle: 0.35, sweep: -0.6, height: 0.2, lift: 0.08 });
    };
  } else if (w === "tv")
    keys = movesToKeys({ pos: V(-0.75, BENCH + 0.4, 1.75), target: TV.clone().add(V(0.12, 0.18, 0.2)), fov: 38 }, [
      { from: c.toTv - XF, to: c.toBoss + XF, pos: V(-0.95, BENCH + 0.34, 1.35), target: TV.clone().add(V(0.05, 0.2, 0.2)) },
    ]);
  else if (w === "boss")
    // the manager by the TV, seen past her shoulder onto the blocky picture
    keys = movesToKeys({ pos: V(-2.6, 1.5, 2.7), target: V(-0.95, 1.15, 0.5), fov: 44 }, [
      { from: c.toBoss - XF, to: c.toPayoff + XF, pos: V(-2.4, 1.45, 2.45), target: V(-0.95, 1.15, 0.5) },
    ]);
  else if (w === "answer")
    // close on the tape turning: the answer
    keys = movesToKeys({ pos: V(-0.06, CAM_Y + 0.17, 0.36), target: V(-0.06, CAM_Y + 0.11, 0.05), fov: 38 }, [
      { from: c.toAnswer - XF, to: c.toTv + XF, pos: V(0.0, CAM_Y + 0.16, 0.3), target: V(-0.06, CAM_Y + 0.11, 0.05) },
    ]);
  else if (w === "shelf")
    // a cardboard box comes down over the camera: patented, never sold
    keys = movesToKeys({ pos: V(0.45, CAM_Y + 0.42, 2.05), target: V(0, CAM_Y + 0.12, 0), fov: 38 }, [
      { from: c.toShelf - XF, to: c.toTimeline + XF, pos: V(0.3, CAM_Y + 0.36, 1.8), target: V(0.02, CAM_Y + 0.08, 0) },
    ]);
  else if (w === "payoff")
    // the boxed camera, pushing in slowly on the stamp
    keys = movesToKeys({ pos: V(-0.35, CAM_Y + 0.3, 1.75), target: V(0.02, CAM_Y + 0.05, 0), fov: 38 }, [
      { from: c.toPayoff - XF, to: c.toBack + XF, pos: V(-0.25, CAM_Y + 0.24, 1.55), target: V(0.02, CAM_Y + 0.05, 0) },
    ]);
  else
    keys = movesToKeys({ pos: V(0.4, CAM_Y + 0.25, 0.7), target: V(0, CAM_Y + 0.08, 0.05), fov: 38 }, [
      { from: c.toBack - XF, to: b.end, pos: OPEN_POS, target: OPEN_TGT, ease: Easing.inOut(Easing.cubic) },
    ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.04), fov: w === "boss" ? 44 : 38 });
};

// ---------------- 2D: bits onto the tape, the picture filling ----------------
const Tape2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const k = prog(t, b.tape - 0.2, b.tape + 0.4, Easing.out(Easing.cubic));
  // 0..23 s counter across both lines; the picture fills row by row on the pixels line
  const clock = 23 * prog(t, b.tape + 0.3, b.tv - 0.35, Easing.inOut(Easing.sin));
  const rows = 100 * prog(t, b.tape + 0.3, b.tv - 0.35);
  const pic = prog(t, b.pixels - 0.3, b.pixels + 0.2);
  const tenK = word(tl, "pixels", "ten", b.pixels + 0.4);
  const reelA = t * 5;
  const bits = useMemo(() => Array.from({ length: 40 }, (_, i) => (Math.sin(i * 12.9898) * 43758.5453) % 1 > 0 ? "1" : "0"), []);
  const cassetteX = 540, cassetteY = 1120;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="tgrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
        </defs>
        <rect width={1080} height={1920} fill="url(#tgrid)" />
        <g opacity={k}>
          {/* the memory chips (top) */}
          <g transform={`translate(540,560) scale(${1 - 0.35 * pic})`} opacity={1 - 0.7 * pic}>
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x={-330 + (i % 6) * 112} y={-80 + Math.floor(i / 6) * 100} width={90} height={70} rx={8} fill="#15171C" stroke={HOLO.line} strokeWidth={4} />
            ))}
            <text x={0} y={-110} fill={HOLO.line} fontSize={42} fontFamily={FONT} fontWeight={700} textAnchor="middle">memory chips</text>
          </g>
          {/* the bit stream, flowing down into the tape */}
          {bits.map((bit, i) => {
            const y = 640 + (((t * 260 + i * 34) % 360) + 360) % 360;
            const x = 540 + Math.sin(i * 1.7) * 26;
            const o = (1 - pic * 0.6) * Math.min(1, (y - 640) / 40) * Math.min(1, (1000 - y) / 40);
            return (
              <text key={i} x={x} y={y} fill={HOLO.line} fontSize={52} fontFamily="monospace" fontWeight={700} textAnchor="middle" opacity={o}>
                {bit}
              </text>
            );
          })}
          {/* cassette */}
          <g transform={`translate(${cassetteX},${cassetteY}) scale(1.35)`}>
            <rect x={-230} y={-130} width={460} height={260} rx={22} fill="#24406E" stroke={HOLO.line} strokeWidth={6} />
            <rect x={-150} y={-70} width={300} height={100} rx={14} fill="#0B1A3A" stroke={HOLO.line} strokeWidth={3} />
            {[-85, 85].map((x, i) => (
              <g key={i} transform={`translate(${x},-20) rotate(${(reelA * (i ? 1.2 : 1) * 180) / Math.PI})`}>
                <circle r={38} fill="none" stroke={HOLO.line} strokeWidth={5} />
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <line key={a} x1={0} y1={0} x2={Math.cos((a * Math.PI) / 180) * 30} y2={Math.sin((a * Math.PI) / 180) * 30} stroke={HOLO.line} strokeWidth={4} />
                ))}
              </g>
            ))}
            <path d="M -120 70 L -60 100 L 60 100 L 120 70" fill="none" stroke={C.orange} strokeWidth={6} />
          </g>
          {/* the timer */}
          <text x={540} y={1440} fill={C.orange} fontSize={120} fontFamily={FONT} fontWeight={700} textAnchor="middle">
            {clock.toFixed(1)} s
          </text>
        </g>
        {/* the picture building up, row by row (on the pixels line) */}
        {pic > 0 ? (
          <g opacity={pic} transform="translate(540,640)">
            <foreignObject x={-200} y={-200} width={400} height={400}>
              <PicCanvas rows={rows} />
            </foreignObject>
            <rect x={-200} y={-200} width={400} height={400} fill="none" stroke={HOLO.line} strokeWidth={6} />
          </g>
        ) : null}
      </svg>
      {pic > 0 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 860, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 56, color: "#FFFFFF", opacity: prog(t, tenK - 0.2, tenK + 0.2) }}>
          100 × 100 = 10,000 pixels
        </div>
      ) : (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1310, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 48, color: HOLO.line, opacity: prog(t, b.tape + 1.0, b.tape + 1.4) }}>
          one bit at a time
        </div>
      )}
    </AbsoluteFill>
  );
};
const PicCanvas: React.FC<{ rows: number }> = ({ rows }) => {
  const r = Math.round(rows);
  const url = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 400;
    c.height = 400;
    drawPic(c.getContext("2d")!, 400, r, 4);
    return c.toDataURL();
  }, [r]);
  return <img src={url} width={400} height={400} style={{ imageRendering: "pixelated", display: "block" }} />;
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

/** a cardboard box lowered over the camera on the shelf line, lifted off again on the cta for the loop */
const ShelfBox: React.FC<{ t: number; down: [number, number]; up: [number, number]; stampAt: number }> = ({ t, down, up, stampAt }) => {
  const k = prog(t, down[0], down[1], Easing.out(Easing.bounce)) * (1 - prog(t, up[0], up[1], Easing.in(Easing.cubic)));
  const stamp = prog(t, stampAt - 0.05, stampAt + 0.12);
  const tex = useCanvasTex(512, 300, `stamp-${stamp > 0.5}`, (g) => {
    g.fillStyle = "#C79A62";
    g.fillRect(0, 0, 512, 300);
    g.fillStyle = "rgba(90,60,30,0.25)";
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % 512, (i * 53) % 300, 60, 2);
    g.strokeStyle = "#1E2A4A";
    g.lineWidth = 6;
    g.font = "bold 58px monospace";
    g.textAlign = "center";
    g.fillStyle = "#1E2A4A";
    g.fillText("PROTOTYPE", 256, 110);
    g.font = "bold 40px monospace";
    g.fillText("PATENT 1978", 256, 170);
    if (stamp > 0.5) {
      g.save();
      g.translate(256, 230);
      g.rotate(-0.12);
      g.strokeStyle = "#C8321C";
      g.lineWidth = 8;
      g.strokeRect(-150, -38, 300, 76);
      g.fillStyle = "#C8321C";
      g.font = "bold 52px sans-serif";
      g.fillText("NOT FOR SALE", 0, 18);
      g.restore();
    }
  });
  if (k <= 0.001) return null;
  const y = CAM_Y + 0.02 + (1 - k) * 1.1;
  return (
    <group position={[0.02, y, 0]}>
      <mesh geometry={box(0.5, 0.3, 0.32, 0.01)}>
        <meshStandardMaterial color="#C79A62" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.162]}>
        <planeGeometry args={[0.44, 0.26]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      {/* tape strip across the top */}
      <mesh position={[0, 0.151, 0]}>
        <boxGeometry args={[0.08, 0.004, 0.33]} />
        <meshStandardMaterial color="#D9C08A" roughness={0.6} />
      </mesh>
    </group>
  );
};

// ---------------- 2D: what happened next, a timeline ----------------
const Timeline2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const k = prog(t, b.later - 0.2, b.later + 0.4, Easing.out(Easing.cubic));
  const twentyW = word(tl, "later", "twenty", b.later + 0.5);
  const tookW = word(tl, "later", "took", b.later + 1.4);
  const y2012 = word(tl, "twist", "2012", b.twist + 0.5);
  const bankW = word(tl, "twist", "bankruptcy", b.twist + 2.2);
  // year counter: 1978 -> 1998 on "twenty", -> 2012 on "2012"
  const year = Math.round(
    t < y2012 - 0.4 ? 1978 + 20 * prog(t, twentyW - 0.2, twentyW + 0.9, Easing.inOut(Easing.cubic)) : 1998 + 14 * prog(t, y2012 - 0.4, y2012 + 0.3, Easing.inOut(Easing.cubic)),
  );
  const stops = [
    { y: 1975, label: "1975 · built", at: b.later - 0.2 },
    { y: 1978, label: "1978 · patent, never sold", at: b.later - 0.1 },
    { y: 1998, label: "~1995–2000 · digital takes over", at: twentyW + 0.6 },
    { y: 2012, label: "2012 · Kodak files for bankruptcy", at: y2012 + 0.1 },
  ];
  const yToPx = (yr: number) => 640 + ((yr - 1975) / (2012 - 1975)) * 700;
  const cams = prog(t, tookW - 0.3, tookW + 0.8);
  const film = prog(t, bankW - 0.4, bankW + 0.2);
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="lgrid2" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
        </defs>
        <rect width={1080} height={1920} fill="url(#lgrid2)" />
        <g opacity={k}>
          <text x={540} y={560} fill={C.orange} fontSize={150} fontFamily={FONT} fontWeight={700} textAnchor="middle">
            {year}
          </text>
          <line x1={200} y1={yToPx(1975)} x2={200} y2={yToPx(1975) + 700 * Math.min(1, (year - 1975) / 37 + 0.1)} stroke={HOLO.line} strokeWidth={6} />
          {stops.map((st, i) => {
            const o = prog(t, st.at, st.at + 0.3);
            if (o <= 0) return null;
            const py = yToPx(st.y);
            return (
              <g key={i} opacity={o}>
                <circle cx={200} cy={py} r={18} fill={i === 3 ? C.orange : HOLO.line} />
                <text x={245} y={py + 16} fill="#FFFFFF" fontSize={46} fontFamily={FONT} fontWeight={700}>
                  {st.label}
                </text>
              </g>
            );
          })}
          {/* digital cameras and phones popping up along the 'took over' stop */}
          {Array.from({ length: 9 }, (_, i) => {
            const o = Math.max(0, Math.min(1, cams * 9 - i));
            const x = 300 + (i % 5) * 120, y = yToPx(1998) + 50 + Math.floor(i / 5) * 90;
            return (
              <g key={i} opacity={o} transform={`translate(${x},${y}) scale(${0.6 + 0.4 * o})`}>
                {i % 2 ? (
                  <rect x={-22} y={-38} width={44} height={76} rx={9} fill="none" stroke={HOLO.line} strokeWidth={4} />
                ) : (
                  <>
                    <rect x={-36} y={-24} width={72} height={48} rx={8} fill="none" stroke={HOLO.line} strokeWidth={4} />
                    <circle r={13} fill="none" stroke={HOLO.line} strokeWidth={4} />
                  </>
                )}
              </g>
            );
          })}
          {/* a roll of film fading out on 'bankruptcy' */}
          {film > 0 ? (
            <g transform={`translate(800,${yToPx(2012) + 110})`} opacity={1 - 0.6 * film}>
              <rect x={-60} y={-45} width={120} height={90} rx={16} fill="none" stroke="#C9DBF5" strokeWidth={5} />
              <rect x={60} y={-20} width={70} height={40} fill="none" stroke="#C9DBF5" strokeWidth={5} />
              <line x1={-80} y1={-60} x2={150} y2={60} stroke={C.orange} strokeWidth={8 * film} />
            </g>
          ) : null}
        </g>
      </svg>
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
  const poses = useMemo(() => {
    const o: Partial<Record<World, (t: number) => Pose>> = {};
    for (const s of segs) o[s.w] = poseFor(s.w, b);
    return o as Record<World, (t: number) => Pose>;
  }, [b]); // eslint-disable-line react-hooks/exhaustive-deps
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) =>
    w === "tape" ? (
      <Tape2D t={t} b={b} tl={tl} />
    ) : w === "timeline" ? (
      <Timeline2D t={t} b={b} tl={tl} />
    ) : (
      <SceneCanvas pose={poses[w]} env={0.35}>
        <Lab t={t} b={b} tl={tl} showBoss={w === "boss"} />
      </SceneCanvas>
    );
  let bloom = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#EFE3CC" }}>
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
      <AbsoluteFill style={{ backgroundColor: "#FFF8EC", opacity: 0.14 * bloom, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const FirstCamera: React.FC<ExplainerProps> = (props) => {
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
    return w === "tape" || w === "timeline" ? P.open(0) : P[w](t);
  };
  const ex = { at: b.explode, back: b.assemble };
  const toWorld = (local: THREE.Vector3) => local.clone().add(CAM);
  const sizeW = word(tl, "who", "it", b.who + 2.2);
  const labels: PinnedLabel[] = [
    { from: 0.9, to: b.hint - 0.15, text: "cassette tape", at: () => V(-0.06, CAM_Y + 0.135, 0.06), accent: true },
    { from: sizeW, to: c.toBench - 0.1, text: "toaster", at: () => TOASTER.clone().add(V(0, 0.2, 0)) },
    ...explodeLabels(cameraParts(0, 0, 0), ex, toWorld),
    { from: c.toTv + 0.4, to: c.toBoss - 0.1, text: "playback on a TV", at: () => TV.clone().add(V(0, 0.42, 0.2)) },
    { from: c.toAnswer + 0.3, to: c.toTv - 0.1, text: "the slow part", at: () => V(-0.06, CAM_Y + 0.12, 0.06), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["This camera needs", "[23 seconds] per photo."]}
      question={["", ""]}
      labels={labels}
      extras={(t) => <Credit t={t} from={b.who + 0.3} to={c.toBench - 0.1} name="Steve Sasson" role="Kodak engineer" chip="built it · 1975" />}
    />
  );
};
