// The first digital camera, v3 (13 Dec 2026, owner: "too many still shots, the cassette doesn't look real,
// too long: cut it at the Kodak bosses"). About 35 s, 13 shots, every one moving, joined by whips, push-throughs,
// punch-ins and one glitch match cut (no soft cross-fades):
//  open: macro track along the running camera (frame 1 already moving) -> whip down -> the stopwatch lands on
//  23.0, pull back past it to the camera -> whip -> low on the lens, crane up and over to the tape recorder,
//  smash zoom under the stamp -> pull out wide: toaster-sized, toast pops, credit card -> push through -> exploded
//  orbit -> punch: parts slam back, shutter flash, push into the lens -> whip up -> the recorder door drops open, a
//  real compact cassette spins out to camera, goes back in -> whip: bits stream into the recorder -> glitch to the
//  hologram: the picture builds row by row into a cassette, timer to 23 s -> whip: the cassette slides into the
//  playback box, the TV rolls on -> the manager at the TV, camera arcs round her -> whip: a box drops over the camera
//  (NOT FOR SALE) -> punch: the box yanks off, slam in on the cassette (the payoff) -> pull back to frame 1 (loop).
// Our own camera design built in code (the real one was a metal frame of boards with a movie lens and a
// cassette deck); no brand marks anywhere. Units: metres. Bench top y = BENCH; the camera's lens points +x.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { SAFE } from "../common/Captions";
import { CLOSE, ExplodePart, ExplodedView, explodeLabels, orbitBlend, slowmo } from "../common/exploded";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { HOLO } from "../common/env";
import { Person } from "../common/people";
import { Pose, SceneCanvas, V, float, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

const BENCH = 0.9;
const CAM_Y = BENCH + 0.095; // camera body centre
const CAM = V(0, CAM_Y, 0);
const PLANT = V(0.95, BENCH, 0.05);
const TV = V(-1.35, BENCH, -0.05);
const TV_ROT = 0.35;
const TOASTER = V(-0.46, BENCH, 0.04);
const WATCH = V(0.16, BENCH, 0.24);
const WATCH_ROT = 0.55;
const BOSS = V(-0.8, 0, 0.85);
const BOSS_FACING = -2.55;
const UP = new THREE.Vector3(0, 1, 0);
const rotY = (v: THREE.Vector3, a: number) => v.clone().applyAxisAngle(UP, a);
const tvAt = (v: THREE.Vector3) => TV.clone().add(rotY(v, TV_ROT));
const watchAt = (v: THREE.Vector3) => WATCH.clone().add(rotY(v, WATCH_ROT));
// the tape recorder on top of the camera (local to the camera) and the cassette window on its front
const REC_LOCAL = V(-0.06, 0.1275, 0);
const REC_H = 0.085;
const REC_D = 0.09;
const WIN = CAM.clone().add(REC_LOCAL).add(V(0, -0.003, REC_D / 2 + 0.007)); // world, the cassette face behind the door

type B = {
  hook: number; hint: number; sting: number; who: number; explode: number; assemble: number; tape: number;
  pixels: number; tv: number; bosses: number; payoff: number; cta: number; end: number;
  w23: number; isnt: number; built: number; y1975: number; cass: number; px23: number; ten: number; tvW: number;
  so: number; never: number; photo: number; tapeW: number; follow: number;
};
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};
const beats = (tl: Timeline): B => {
  const o = {
    hook: beatOf(tl, "hook"), hint: beatOf(tl, "hint"), sting: beatOf(tl, "sting"), who: beatOf(tl, "who"),
    explode: beatOf(tl, "explode"), assemble: beatOf(tl, "assemble"), tape: beatOf(tl, "tape"), pixels: beatOf(tl, "pixels"),
    tv: beatOf(tl, "tv"), bosses: beatOf(tl, "bosses"), payoff: beatOf(tl, "payoff"), cta: beatOf(tl, "cta"), end: tl.seconds,
  };
  return {
    ...o,
    w23: word(tl, "hook", "23", o.hook + 1.1),
    isnt: word(tl, "hint", "isn", o.hint + 0.55),
    built: word(tl, "who", "built", o.who + 1.5),
    y1975: word(tl, "who", "1975", o.who + 2.1),
    cass: word(tl, "tape", "cassette", o.tape + 1.9),
    px23: word(tl, "pixels", "23", o.pixels + 3.2),
    ten: word(tl, "pixels", "ten", o.pixels + 0.3),
    tvW: word(tl, "tv", "tv", o.tv + 2.1),
    so: word(tl, "bosses", "so", o.bosses + 2.5),
    never: word(tl, "bosses", "never", o.bosses + 3.0),
    photo: word(tl, "payoff", "photo", o.payoff + 1.5),
    tapeW: word(tl, "payoff", "tape", o.payoff + 2.6),
    follow: word(tl, "cta", "follow", o.cta + 0.8),
  };
};

// ---------------- shots and the transitions into them ----------------
type World = "open" | "watch" | "lens" | "who" | "bench" | "click" | "eject" | "bits" | "holo" | "tv" | "boss" | "shelf" | "payoff";
type Tr = "none" | "cut" | "punch" | "whipL" | "whipR" | "whipU" | "whipD" | "push" | "glitch";
const TR_HALF: Record<Tr, number> = { none: 0, cut: 0, punch: 0, whipL: 0.13, whipR: 0.13, whipU: 0.13, whipD: 0.13, push: 0.24, glitch: 0.12 };
const segments = (b: B): { w: World; a: number; tr: Tr }[] => [
  { w: "open", a: -1, tr: "none" },
  { w: "watch", a: b.w23 - 0.1, tr: "whipU" }, // tilt down onto the stopwatch as it lands on 23
  { w: "lens", a: b.hint - 0.1, tr: "whipL" },
  { w: "who", a: b.sting + 0.15, tr: "cut" }, // under the stamp
  { w: "bench", a: b.explode - 0.35, tr: "push" },
  { w: "click", a: b.assemble - 0.05, tr: "punch" },
  { w: "eject", a: b.tape - 0.1, tr: "whipU" },
  { w: "bits", a: b.cass + 0.5, tr: "whipL" },
  { w: "holo", a: b.pixels - 0.1, tr: "glitch" },
  { w: "tv", a: b.tv - 0.1, tr: "whipL" },
  { w: "boss", a: b.bosses - 0.1, tr: "whipR" },
  { w: "shelf", a: b.so - 0.15, tr: "whipL" },
  { w: "payoff", a: b.payoff - 0.05, tr: "punch" },
];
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

// ---------------- the compact cassette (real proportions: 100.4 x 63.8 x 12 mm), our own label ----------------
const CW = 0.1004, CH = 0.0638, CD = 0.012;
const HUB_X = 0.02125; // hubs 42.5 mm apart
const HUB_Y = CH / 2 - 0.028; // hub centres 28 mm from the top edge
/** the face of a cassette drawn in mm on a canvas; the window band and hub holes are see-through */
const drawCassetteFace = (g: CanvasRenderingContext2D, W: number, side: "A" | "B") => {
  const s = W / 100.4;
  const H = Math.round(63.8 * s);
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.moveTo((x + r) * s, y * s);
    g.arcTo((x + w) * s, y * s, (x + w) * s, (y + h) * s, r * s);
    g.arcTo((x + w) * s, (y + h) * s, x * s, (y + h) * s, r * s);
    g.arcTo(x * s, (y + h) * s, x * s, y * s, r * s);
    g.arcTo(x * s, y * s, (x + w) * s, y * s, r * s);
    g.closePath();
  };
  g.clearRect(0, 0, W, H);
  // shell: dark smoky plastic
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#3A3E46");
  grad.addColorStop(1, "#24272D");
  g.fillStyle = grad;
  rr(0, 0, 100.4, 63.8, 3);
  g.fill();
  // label: cream with our orange stripe, writing lines, the side letter
  g.fillStyle = "#F3EAD6";
  rr(6, 3.5, 88.4, 46, 2);
  g.fill();
  g.fillStyle = C.orange;
  g.fillRect(6 * s, 7 * s, 88.4 * s, 4.2 * s);
  g.fillStyle = "#1E2A4A";
  g.fillRect(6 * s, 11.2 * s, 88.4 * s, 0.8 * s);
  g.strokeStyle = "rgba(30,42,74,0.45)";
  g.lineWidth = 0.35 * s;
  for (const y of [15.5, 43.5]) {
    g.beginPath();
    g.moveTo(16 * s, y * s);
    g.lineTo(90 * s, y * s);
    g.stroke();
  }
  g.fillStyle = "#1E2A4A";
  g.font = `bold ${7.5 * s}px sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.beginPath();
  g.arc(11 * s, 27.5 * s, 4.2 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#F3EAD6";
  g.fillText(side, 11 * s, 27.9 * s);
  g.fillStyle = "#1E2A4A";
  g.font = `bold ${5.5 * s}px sans-serif`;
  g.fillText("60", 89.5 * s, 27.9 * s);
  // the window band: a stadium across both hubs, smoky see-through; the hub holes fully open
  const cy = 28;
  g.save();
  g.globalCompositeOperation = "destination-out";
  rr(19.5, cy - 8.5, 61.4, 17, 8.5);
  g.fill();
  g.restore();
  g.fillStyle = "rgba(28,30,36,0.28)";
  rr(19.5, cy - 8.5, 61.4, 17, 8.5);
  g.fill();
  g.strokeStyle = "#1E2A4A";
  g.lineWidth = 0.6 * s;
  rr(19.5, cy - 8.5, 61.4, 17, 8.5);
  g.stroke();
  g.save();
  g.globalCompositeOperation = "destination-out";
  for (const hx of [50.2 - 21.25, 50.2 + 21.25]) {
    g.beginPath();
    g.arc(hx * s, cy * s, 6.6 * s, 0, Math.PI * 2);
    g.fill();
  }
  // the clear centre window (shows the tape packs)
  g.fillStyle = "rgba(0,0,0,0.75)";
  rr(36, cy - 6, 28.4, 12, 1.5);
  g.fill();
  g.restore();
  // lower shell: the trapezoid where the tape runs past the head, capstan holes, the head opening
  g.fillStyle = "#2E3138";
  g.beginPath();
  g.moveTo(14 * s, 63.8 * s);
  g.lineTo(20 * s, 52.5 * s);
  g.lineTo(80.4 * s, 52.5 * s);
  g.lineTo(86.4 * s, 63.8 * s);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.12)";
  g.lineWidth = 0.4 * s;
  g.stroke();
  g.fillStyle = "#0C0D10";
  for (const hx of [33.5, 66.9]) {
    g.beginPath();
    g.arc(hx * s, 59.5 * s, 1.7 * s, 0, Math.PI * 2);
    g.fill();
  }
  g.fillRect(44.5 * s, 57.2 * s, 11.4 * s, 5 * s);
  g.fillStyle = "#6B4426";
  g.fillRect(44.5 * s, 61.6 * s, 11.4 * s, 0.9 * s); // the brown tape showing at the head opening
  // five screws
  for (const [x, y] of [[3.6, 3.6], [96.8, 3.6], [3.6, 60.2], [96.8, 60.2], [50.2, 54.8]]) {
    g.fillStyle = "#8C939E";
    g.beginPath();
    g.arc(x * s, y * s, 1.5 * s, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#3A3E46";
    g.lineWidth = 0.4 * s;
    g.beginPath();
    g.moveTo((x - 0.9) * s, y * s);
    g.lineTo((x + 0.9) * s, y * s);
    g.moveTo(x * s, (y - 0.9) * s);
    g.lineTo(x * s, (y + 0.9) * s);
    g.stroke();
  }
};
const useCassetteTex = (side: "A" | "B") =>
  useMemo(() => {
    const W = 1024;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = Math.round((63.8 * W) / 100.4);
    drawCassetteFace(c.getContext("2d")!, W, side);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [side]);

const Hub: React.FC<{ angle: number }> = ({ angle }) => (
  <group rotation={[0, 0, angle]}>
    {/* white hub ring with six teeth pointing in */}
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.0062, 0.0062, CD * 0.62, 24, 1, true]} />
      <meshStandardMaterial color="#F4F4F2" roughness={0.4} side={THREE.DoubleSide} />
    </mesh>
    {[0, 1, 2, 3, 4, 5].map((k) => (
      <group key={k} rotation={[0, 0, (k * Math.PI) / 3]}>
        <mesh position={[0, 0.0047, 0]}>
          <boxGeometry args={[0.0016, 0.0027, CD * 0.6]} />
          <meshStandardMaterial color="#E9E9E6" roughness={0.45} />
        </mesh>
      </group>
    ))}
    <mesh>
      <circleGeometry args={[0.0062, 24]} />
      <meshStandardMaterial color="#D9D9D4" roughness={0.6} side={THREE.DoubleSide} />
    </mesh>
  </group>
);

/** a compact cassette; `reel` turns the hubs, `wound` (0..1) moves tape from the left pack to the right */
const Cassette: React.FC<{ reel: number; wound?: number }> = ({ reel, wound = 0.35 }) => {
  const texA = useCassetteTex("A");
  const texB = useCassetteTex("B");
  const rL = 0.0075 + 0.0145 * Math.sqrt(1 - wound);
  const rR = 0.0075 + 0.0145 * Math.sqrt(wound);
  const shell = <meshStandardMaterial color="#2C2F35" roughness={0.45} />;
  return (
    <group>
      {/* faces (see-through window band) */}
      <mesh position={[0, 0, CD / 2]}>
        <planeGeometry args={[CW, CH]} />
        <meshStandardMaterial map={texA} transparent alphaTest={0.02} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, -CD / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[CW, CH]} />
        <meshStandardMaterial map={texB} transparent alphaTest={0.02} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      {/* edges */}
      <mesh position={[0, CH / 2 - 0.0012, 0]}>
        <boxGeometry args={[CW - 0.002, 0.0024, CD]} />
        {shell}
      </mesh>
      <mesh position={[0, -CH / 2 + 0.0012, 0]}>
        <boxGeometry args={[CW * 0.72, 0.0024, CD]} />
        {shell}
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (CW / 2 - 0.0012), 0, 0]}>
          <boxGeometry args={[0.0024, CH - 0.002, CD]} />
          {shell}
        </mesh>
      ))}
      {/* tape packs (brown, shiny) and the hubs */}
      {[
        [-HUB_X, rL, reel],
        [HUB_X, rR, reel * (rL / rR)],
      ].map(([x, r, a], i) => (
        <group key={i} position={[x, HUB_Y, 0]}>
          {/* the wound tape: a ring around the hub (outer wall + two faces) */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[r, r, CD * 0.55, 40, 1, true]} />
            <meshStandardMaterial color="#5E3B22" roughness={0.28} metalness={0.25} side={THREE.DoubleSide} />
          </mesh>
          {[-1, 1].map((sz) => (
            <mesh key={sz} position={[0, 0, (sz * CD * 0.55) / 2]}>
              <ringGeometry args={[0.0062, r, 40]} />
              <meshStandardMaterial color="#4E3019" roughness={0.3} metalness={0.2} side={THREE.DoubleSide} />
            </mesh>
          ))}
          <group position={[0, 0, 0]}>
            <Hub angle={a} />
          </group>
        </group>
      ))}
      {/* the tape running along the bottom edge between the packs */}
      <mesh position={[0, -CH / 2 + 0.0045, 0]}>
        <boxGeometry args={[0.064, 0.0007, CD * 0.32]} />
        <meshStandardMaterial color="#5E3B22" roughness={0.3} />
      </mesh>
    </group>
  );
};

/** the cassette tape recorder on top of the camera: a clear door on the front shows the cassette; keys and a
 *  REC lamp on top. `door` 0..1 drops the door open; `eject` 0..1 brings the cassette out to the viewer
 *  (with one turn on the way out); `spin` 0..1 is that turn's progress. */
const Recorder: React.FC<{ reel: number; rec: number; door?: number; eject?: number; spin?: number }> = ({ reel, rec, door = 0, eject = 0, spin = 0 }) => {
  const W = 0.17, H = REC_H, D = REC_D;
  const doorA = door * 1.15;
  return (
    <group>
      <mesh geometry={box(W, H, D, 0.007)}>{M.deck}</mesh>
      {/* the cassette well (dark) */}
      <mesh position={[0, -0.003, D / 2 + 0.0006]}>
        <planeGeometry args={[0.118, 0.074]} />
        <meshStandardMaterial color="#14181F" roughness={0.7} />
      </mesh>
      {/* the cassette: in the well, or on its way out */}
      <group
        position={[0, -0.003 + 0.035 * eject, D / 2 + 0.0012 + 0.115 * eject]}
        rotation={[-0.18 * Math.sin(Math.PI * eject), Math.PI * 2 * spin, 0]}
        scale={1 + 0.0 * eject}
      >
        <Cassette reel={reel} />
      </group>
      {/* the door, hinged at its bottom edge */}
      <group position={[0, -0.003 - 0.038, D / 2 + 0.0095]} rotation={[doorA, 0, 0]}>
        <group position={[0, 0.038, 0]}>
          <mesh>
            <planeGeometry args={[0.112, 0.07]} />
            <meshStandardMaterial color="#CFE6F5" transparent opacity={0.16} roughness={0.08} side={THREE.DoubleSide} />
          </mesh>
          {[
            [0, 0.036, 0.118, 0.006],
            [0, -0.036, 0.118, 0.006],
            [-0.057, 0, 0.006, 0.078],
            [0.057, 0, 0.006, 0.078],
          ].map(([x, y, w, h], i) => (
            <mesh key={i} position={[x, y, 0.001]}>
              <boxGeometry args={[w, h, 0.003]} />
              {M.cream}
            </mesh>
          ))}
        </group>
      </group>
      {/* piano keys on top (one orange = record) and the REC lamp */}
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k} position={[-0.05 + k * 0.021, H / 2 + 0.004, D / 2 - 0.016]} geometry={box(0.018, 0.009, 0.026, 0.002)}>
          {k === 1 ? M.orange : M.cream}
        </mesh>
      ))}
      <mesh position={[0.066, H / 2 + 0.003, D / 2 - 0.014]}>
        <sphereGeometry args={[0.0065, 14, 10]} />
        <meshBasicMaterial color={rec > 0.5 ? "#FF2A1A" : "#5A1A14"} toneMapped={false} />
      </mesh>
      {/* a small speaker grille on the side */}
      <mesh position={[W / 2 + 0.0006, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[0.026, 28]} />
        <meshStandardMaterial color="#2A3A55" roughness={0.8} />
      </mesh>
    </group>
  );
};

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
const cameraParts = (reel: number, rec: number, sensorGlow: number, door: number, eject: number, spin: number): ExplodePart[] => [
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
      <group position={[REC_LOCAL.x, REC_LOCAL.y, REC_LOCAL.z]}>
        <Recorder reel={reel} rec={rec} door={door} eject={eject} spin={spin} />
      </group>
    ),
    offset: V(-0.04, 0.4, 0.04),
    label: "Tape recorder",
    anchor: V(-0.06, 0.175, 0.04),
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

const ToasterPop: React.FC<{ pop: number }> = ({ pop }) => (
  <group>
    <Toaster />
    {/* two slices: sitting low in the slots, popped up on `pop` (0..1, with a bounce) */}
    {[-0.035, 0.035].map((z) => (
      <mesh key={z} position={[0, 0.135 + 0.085 * pop, z]} geometry={box(0.15, 0.1, 0.014, 0.01)}>
        <meshStandardMaterial color="#D9A35B" roughness={0.85} />
      </mesh>
    ))}
  </group>
);

const OldTV: React.FC<{ rows: number; on: number; roll: number; t: number }> = ({ rows, on, roll, t }) => {
  const r = Math.round(rows);
  const rollPx = Math.round(roll * 400) % 400;
  const tex = useCanvasTex(400, 400, `${r}-${on > 0.5}-${rollPx}-${Math.floor(t * 12) % 2}`, (g) => {
    if (on < 0.5) {
      g.fillStyle = "#1E2420";
      g.fillRect(0, 0, 400, 400);
      return;
    }
    // the picture, rolling vertically until it locks (old TVs did this while the signal settled)
    g.save();
    g.translate(0, -rollPx);
    drawPic(g, 400, r);
    g.translate(0, 400);
    drawPic(g, 400, r);
    g.restore();
    if (rollPx > 0) {
      g.fillStyle = "#050505";
      g.fillRect(0, 400 - rollPx - 10, 400, 14);
    }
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
    </group>
  );
};

/** the playback box next to the TV: a cassette slot on top; `slide` 0..1 drops the cassette in */
const PB_LOCAL = V(0.4, 0, 0.12);
const PlaybackBox: React.FC<{ slide: number; reel: number; lamp: number }> = ({ slide, reel, lamp }) => (
  <group>
    <mesh position={[0, 0.045, 0]} geometry={box(0.17, 0.09, 0.12, 0.01)}>
      {M.deck}
    </mesh>
    <mesh position={[0, 0.0905, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.112, 0.016]} />
      <meshStandardMaterial color="#0E1116" roughness={0.8} />
    </mesh>
    <mesh position={[0.06, 0.06, 0.0605]}>
      <circleGeometry args={[0.006, 14]} />
      <meshBasicMaterial color={lamp > 0.5 ? "#7CFF8A" : "#24402A"} toneMapped={false} />
    </mesh>
    {/* the cassette, standing on its long edge, sliding down into the slot */}
    <group position={[0, 0.09 + CH / 2 - 0.035 + 0.075 * (1 - slide), 0]} rotation={[0, 0, 0]}>
      <Cassette reel={reel} wound={0.7} />
    </group>
  </group>
);

/** glowing 0 / 1 bits flying from the memory board into the recorder */
const useBitTex = (ch: string) =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.font = "bold 54px monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = HOLO.line;
    g.shadowBlur = 12;
    g.fillStyle = "#DFF6FF";
    g.fillText(ch, 32, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [ch]);
const Bits3D: React.FC<{ t: number; on: number }> = ({ t, on }) => {
  const t0 = useBitTex("0");
  const t1 = useBitTex("1");
  if (on <= 0) return null;
  const p0 = CAM.clone().add(V(-0.02, 0.0, 0.07));
  const p1 = CAM.clone().add(V(0.0, 0.08, 0.2));
  const p2 = WIN.clone().add(V(0, 0, 0.012));
  const N = 14;
  return (
    <group>
      {Array.from({ length: N }, (_, i) => {
        const s = (((t * 1.25 + i / N) % 1) + 1) % 1;
        const a = p0.clone().lerp(p1, s), bb = p1.clone().lerp(p2, s);
        const p = a.lerp(bb, s);
        const o = on * Math.min(1, s / 0.15) * Math.min(1, (1 - s) / 0.15);
        return (
          <sprite key={i} position={[p.x, p.y, p.z]} scale={[0.016, 0.016, 1]}>
            <spriteMaterial map={(i * 7) % 3 ? t1 : t0} transparent opacity={o} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

// ---------------- the lab bench (every 3D shot is this one set, seen from a new place) ----------------
const Lab: React.FC<{ t: number; b: B; showBoss: boolean }> = ({ t, b, showBoss }) => {
  const ex = { at: b.explode, back: b.assemble };
  const st = slowmo(t, ex.at - 0.3, ex.back + CLOSE + 0.2, 0.2);
  // the stopwatch: races 0 -> 23 s through the hook (frame 1 already counting), lands on "23", resets for the loop
  const race = prog(t, 0, b.w23 + 0.08, Easing.in(Easing.quad));
  const reset = prog(t, b.cta + 0.6, b.cta + 1.0);
  const secs = 23 * race * (1 - reset);
  const done = race >= 1 && reset < 0.5;
  const recording = t < b.hint || (t > b.tape && t < b.pixels) || t > b.payoff;
  const rec = recording && Math.floor(t * 3) % 2 === 0 ? 1 : 0;
  const reel = st * 7;
  const snap = b.assemble + CLOSE;
  const sensorGlow = Math.max(0, 1 - Math.abs(t - (snap + 0.02)) / 0.12);
  // the cassette comes out on the tape line, turns once towards us, goes back in
  const door = prog(t, b.tape + 0.15, b.tape + 0.45, Easing.out(Easing.cubic)) * (1 - prog(t, b.cass + 0.5, b.cass + 0.72, Easing.in(Easing.cubic)));
  const out = prog(t, b.tape + 0.35, b.cass - 0.05, Easing.out(Easing.cubic));
  const eject = out * (1 - prog(t, b.cass + 0.25, b.cass + 0.55, Easing.in(Easing.cubic)));
  const toast = prog(t, b.built - 0.05, b.built + 0.35, Easing.out(Easing.back(2.2)));
  const slide = prog(t, b.tv - 0.1, b.tv + 0.5, Easing.out(Easing.bounce));
  const tvOn = prog(t, b.tvW - 0.25, b.tvW - 0.1);
  const rows = 100 * prog(t, b.tvW - 0.1, b.tvW + 0.5);
  const roll = 1.6 * (1 - prog(t, b.tvW - 0.1, b.tvW + 0.9, Easing.out(Easing.cubic)));
  const bitsOn = t > b.cass + 0.35 && t < b.pixels + 0.2 ? 1 : 0;
  const boxOn = t > b.so - 0.2 && t < b.payoff + 0.4;
  return (
    <>
      <color attach="background" args={["#EFE3CC"]} />
      <hemisphereLight args={["#FFF6E6", "#C9B18E", 0.8]} />
      <directionalLight position={[1.5, 3.2, 2.2]} intensity={1.6} color="#FFF1DA" />
      <pointLight position={[0.2, CAM_Y + 0.3, 0.5]} intensity={0.25} color="#FFE9C8" />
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
      {/* the camera, lens to the plant */}
      <group position={[CAM.x, CAM.y, CAM.z]}>
        <ExplodedView t={t} timing={ex} parts={cameraParts(reel, rec, sensorGlow, door, eject, out)} />
      </group>
      <Bits3D t={t} on={bitsOn} />
      {boxOn ? <ShelfBox t={t} down={[b.so - 0.15, b.so + 0.45]} up={[b.payoff - 0.02, b.payoff + 0.3]} stampAt={Math.max(b.never, b.so + 0.5)} /> : null}
      <group position={[PLANT.x, PLANT.y, PLANT.z]}>
        <Plant />
      </group>
      <group position={[TOASTER.x, TOASTER.y, TOASTER.z]} rotation={[0, 0.25, 0]}>
        <ToasterPop pop={toast} />
      </group>
      {!boxOn ? (
        <group position={[WATCH.x, WATCH.y, WATCH.z]} rotation={[0, WATCH_ROT, 0]}>
          <Stopwatch secs={secs} done={done} />
        </group>
      ) : null}
      <group position={[TV.x, TV.y, TV.z]} rotation={[0, TV_ROT, 0]}>
        <OldTV rows={rows} on={tvOn} roll={roll} t={t} />
        <group position={[PB_LOCAL.x, PB_LOCAL.y, PB_LOCAL.z]}>
          <PlaybackBox slide={slide} reel={t * 4} lamp={tvOn} />
        </group>
      </group>
      {showBoss ? <Person who="louise" t={t} acts={[{ clip: "Thinking", from: b.bosses - 1, loop: true }]} position={[BOSS.x, BOSS.y, BOSS.z]} facing={BOSS_FACING} /> : null}
    </>
  );
};

// ---------------- cameras: one path per shot ----------------
type K = { t: number; pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; ease?: (n: number) => number };
/** keyframed camera: eases between keys (each key's `ease` shapes the move INTO it), plus a little handheld float */
const path = (ks: K[], fl = 0.05) => (t: number): Pose => {
  let pos: THREE.Vector3, tgt: THREE.Vector3, fov: number;
  if (t <= ks[0].t) {
    pos = ks[0].pos.clone();
    tgt = ks[0].tgt.clone();
    fov = ks[0].fov ?? 38;
  } else if (t >= ks[ks.length - 1].t) {
    const k = ks[ks.length - 1];
    pos = k.pos.clone();
    tgt = k.tgt.clone();
    fov = k.fov ?? 38;
  } else {
    let i = 0;
    while (t >= ks[i + 1].t) i++;
    const a = ks[i], c = ks[i + 1];
    const e = (c.ease ?? Easing.inOut(Easing.cubic))((t - a.t) / (c.t - a.t));
    pos = a.pos.clone().lerp(c.pos, e);
    tgt = a.tgt.clone().lerp(c.tgt, e);
    fov = (a.fov ?? 38) + ((c.fov ?? 38) - (a.fov ?? 38)) * e;
  }
  const p = float({ pos, target: tgt }, t, fl);
  return { pos: p.pos, target: p.target, fov };
};
const lin = (n: number) => n;
const OPEN_K = { pos: V(0.47, CAM_Y + 0.05, 0.37), tgt: V(0.15, CAM_Y + 0.03, 0.0) };
const poseFor = (w: World, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  const D = watchAt(V(0, 0.05, 0.031));
  const n = rotY(V(0, 0, 1), WATCH_ROT);
  const lensTip = V(0.24, CAM_Y, 0);
  const tvN = rotY(V(0, 0, 1), TV_ROT);
  const screen = tvAt(V(-0.02, 0.21, 0.207));
  const pb = tvAt(PB_LOCAL.clone().add(V(0, 0.07, 0)));
  switch (w) {
    case "open":
      // frame 1 is already moving fast: a macro track from the lens, along the boards, onto the recorder
      return path([
        { t: 0, ...OPEN_K },
        { t: z + 0.15, pos: V(0.1, CAM_Y + 0.21, 0.42), tgt: V(-0.05, CAM_Y + 0.11, 0.03), ease: Easing.out(Easing.quad) },
      ]);
    case "watch":
      // close on the display as it lands on 23.0 (a punch-in with overshoot), then pull back past it to the camera
      return path([
        { t: a - 0.15, pos: D.clone().add(n.clone().multiplyScalar(0.55)).add(V(0, 0.04, 0)), tgt: D },
        { t: b.w23 + 0.3, pos: D.clone().add(n.clone().multiplyScalar(0.38)).add(V(0, 0.02, 0)), tgt: D, ease: Easing.out(Easing.back(1.6)) },
        { t: z + 0.15, pos: D.clone().add(n.clone().multiplyScalar(0.95)).add(V(-0.05, 0.3, 0)), tgt: V(0.06, CAM_Y + 0.03, 0.08), ease: Easing.inOut(Easing.cubic) },
      ]);
    case "lens":
      // low and close on the lens (the picture)... then up and over it to the recorder, smash zoom under the stamp
      return path([
        { t: a - 0.15, pos: V(0.72, CAM_Y + 0.0, 0.24), tgt: lensTip },
        { t: b.isnt, pos: V(0.44, CAM_Y + 0.01, 0.1), tgt: lensTip, ease: Easing.out(Easing.cubic) },
        { t: b.sting - 0.02, pos: V(0.14, CAM_Y + 0.42, 0.36), tgt: WIN.clone().add(V(0, 0.02, 0)), ease: Easing.inOut(Easing.cubic) },
        { t: z + 0.05, pos: WIN.clone().add(V(0.0, 0.06, 0.2)), tgt: WIN, ease: Easing.in(Easing.cubic) },
      ]);
    case "who":
      // from the recorder, a big fast pull-out to the whole bench: the camera is as big as the toaster beside it
      return path([
        { t: a, pos: WIN.clone().add(V(0.0, 0.05, 0.26)), tgt: WIN },
        { t: b.who + 1.0, pos: V(-0.16, BENCH + 0.56, 2.5), tgt: V(-0.2, BENCH + 0.13, 0), ease: Easing.out(Easing.cubic) },
        { t: z - 0.4, pos: V(-0.3, BENCH + 0.48, 2.1), tgt: V(-0.16, BENCH + 0.12, 0), ease: lin },
        { t: z + 0.2, pos: V(0.3, CAM_Y + 0.22, 0.85), tgt: V(0, CAM_Y + 0.08, 0), ease: Easing.in(Easing.cubic) },
      ]);
    case "bench": {
      const main = path([
        { t: a - 0.2, pos: V(0.85, CAM_Y + 0.28, 1.35), tgt: V(0, CAM_Y + 0.06, 0) },
        { t: b.explode, pos: V(0.75, CAM_Y + 0.25, 1.2), tgt: V(0, CAM_Y + 0.06, 0) },
      ]);
      const ex = { at: b.explode, back: b.assemble };
      return (t: number): Pose => orbitBlend({ ...main(t), fov: 50 }, t, ex, CAM.clone().add(V(0, 0.24, 0)), { radius: 1.45, startAngle: 0.55, sweep: -1.55, height: 0.22, lift: 0.14 });
    }
    case "click":
      // from the front: the parts slam back together, shutter flash, then we push into the lens
      return path([
        { t: a, pos: V(1.05, CAM_Y + 0.16, 0.42), tgt: V(0, CAM_Y + 0.12, 0), fov: 44 },
        { t: b.assemble + 0.75, pos: V(0.62, CAM_Y + 0.05, 0.2), tgt: V(0.12, CAM_Y + 0.02, 0), fov: 40, ease: Easing.out(Easing.cubic) },
        { t: z - 0.3, pos: V(0.5, CAM_Y + 0.02, 0.12), tgt: V(0.15, CAM_Y + 0.0, 0), fov: 40, ease: lin },
        { t: z + 0.15, pos: V(0.33, CAM_Y + 0.0, 0.03), tgt: V(0.2, CAM_Y, 0), fov: 36, ease: Easing.in(Easing.cubic) },
      ]);
    case "eject": {
      const out = WIN.clone().add(V(0, 0.032, 0.115));
      return path([
        { t: a - 0.15, pos: WIN.clone().add(V(0.09, 0.06, 0.34)), tgt: WIN },
        { t: b.tape + 0.5, pos: WIN.clone().add(V(0.06, 0.05, 0.36)), tgt: WIN.clone().add(V(0, 0.01, 0.03)), ease: Easing.out(Easing.cubic) },
        { t: b.cass, pos: out.clone().add(V(0.0, 0.015, 0.25)), tgt: out, ease: Easing.inOut(Easing.cubic) },
        { t: z + 0.15, pos: out.clone().add(V(-0.05, 0.02, 0.21)), tgt: WIN.clone().add(V(0, 0.01, 0.05)), ease: lin },
      ]);
    }
    case "bits":
      // tracking left to right as the bits fly from the memory board into the recorder
      return path([
        { t: a - 0.15, pos: V(-0.36, CAM_Y + 0.07, 0.46), tgt: V(-0.04, CAM_Y + 0.06, 0.06) },
        { t: z + 0.15, pos: V(0.16, CAM_Y + 0.2, 0.4), tgt: WIN.clone().add(V(0, -0.01, 0)), ease: lin },
      ]);
    case "tv":
      // follow the cassette dropping into the playback box, then rise onto the TV as the picture rolls in
      return path([
        { t: a - 0.15, pos: pb.clone().add(V(0.5, 0.16, 0.62)), tgt: pb.clone().add(V(0, 0.06, 0)) },
        { t: b.tv + 0.8, pos: pb.clone().add(V(0.34, 0.12, 0.5)), tgt: pb.clone().add(V(0, 0.02, 0)), ease: Easing.out(Easing.cubic) },
        { t: b.tvW - 0.05, pos: screen.clone().add(tvN.clone().multiplyScalar(0.85)).add(V(0.12, 0.06, 0)), tgt: screen, ease: Easing.inOut(Easing.cubic) },
        { t: z + 0.15, pos: screen.clone().add(tvN.clone().multiplyScalar(0.62)).add(V(0.06, 0.03, 0)), tgt: screen, ease: lin },
      ]);
    case "boss": {
      // arc round the manager by the TV, past her shoulder onto the blocky picture
      const head = BOSS.clone().add(V(0, 1.55, 0));
      const behind = V(-Math.sin(BOSS_FACING), 0, -Math.cos(BOSS_FACING));
      const at = (ang: number, r: number) => BOSS.clone().add(rotY(behind, ang).multiplyScalar(r)).add(V(0, 1.55, 0));
      const look = head.clone().lerp(screen, 0.55);
      return (t: number): Pose => {
        const u = prog(t, a - 0.15, z + 0.15, lin);
        const p = float({ pos: at(0.75 - 1.25 * u, 1.55 - 0.2 * u), target: look.clone() }, t, 0.04);
        return { pos: p.pos, target: p.target, fov: 44 };
      };
    }
    case "shelf":
      return path([
        { t: a - 0.15, pos: V(0.55, CAM_Y + 0.46, 2.15), tgt: V(0, CAM_Y + 0.12, 0) },
        { t: z + 0.1, pos: V(0.3, CAM_Y + 0.33, 1.7), tgt: V(0.02, CAM_Y + 0.1, 0), ease: Easing.out(Easing.quad) },
      ]);
    case "payoff":
    default:
      // the box yanks off, we slam in on the cassette (the slow part), then pull back to frame 1 for the loop
      return path([
        { t: a, pos: V(0.12, CAM_Y + 0.22, 0.95), tgt: V(-0.03, CAM_Y + 0.12, 0) },
        { t: b.payoff + 0.75, pos: WIN.clone().add(V(0.04, 0.035, 0.3)), tgt: WIN, ease: Easing.inOut(Easing.cubic) },
        { t: b.tapeW + 0.15, pos: WIN.clone().add(V(-0.01, 0.02, 0.19)), tgt: WIN, ease: lin },
        { t: b.cta + 0.2, pos: WIN.clone().add(V(-0.01, 0.02, 0.18)), tgt: WIN, ease: lin },
        { t: b.end, ...OPEN_K, ease: Easing.in(Easing.quad) },
      ], 0.03);
  }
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
  const y = CAM_Y + 0.05 + (1 - k) * 1.1;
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

// ---------------- 2D hologram: the picture builds row by row and pours into a (real-looking) cassette ----------------
/** a compact cassette in hologram line style; mm coordinates scaled to width `w`, centred on 0,0 */
const CassetteSVG: React.FC<{ w: number; reel: number; wound: number }> = ({ w, reel, wound }) => {
  const s = w / 100.4;
  const X = (mm: number) => (mm - 50.2) * s;
  const Y = (mm: number) => (mm - 31.9) * s;
  const rL = (7.5 + 14.5 * Math.sqrt(1 - wound)) * s;
  const rR = (7.5 + 14.5 * Math.sqrt(wound)) * s;
  const hubs: [number, number, number][] = [
    [X(28.95), rL, reel],
    [X(71.45), rR, reel * (rL / rR)],
  ];
  return (
    <g>
      <rect x={X(0)} y={Y(0)} width={100.4 * s} height={63.8 * s} rx={3 * s} fill="#1B2F55" stroke={HOLO.line} strokeWidth={5} />
      {/* label with our orange stripe */}
      <rect x={X(6)} y={Y(3.5)} width={88.4 * s} height={46 * s} rx={2 * s} fill="rgba(243,234,214,0.14)" stroke={HOLO.line} strokeWidth={2} />
      <rect x={X(6)} y={Y(7)} width={88.4 * s} height={4.2 * s} fill={C.orange} opacity={0.9} />
      <text x={X(11)} y={Y(29.6)} fill={HOLO.line} fontSize={7 * s} fontFamily={FONT} fontWeight={700} textAnchor="middle">A</text>
      {/* window band with the tape packs inside */}
      <rect x={X(19.5)} y={Y(19.5)} width={61.4 * s} height={17 * s} rx={8.5 * s} fill="#0B1A3A" stroke={HOLO.line} strokeWidth={3} />
      {hubs.map(([x, r, a], i) => (
        <g key={i} transform={`translate(${x},${Y(28)})`}>
          <circle r={r} fill="#7A4A2A" opacity={0.85} />
          <g transform={`rotate(${(a * 180) / Math.PI})`}>
            <circle r={6.2 * s} fill="#0B1A3A" stroke="#FFFFFF" strokeWidth={4} />
            {[0, 60, 120, 180, 240, 300].map((d) => (
              <rect key={d} x={-1} y={-6.2 * s} width={2 + 0.8 * s} height={2.6 * s} fill="#FFFFFF" transform={`rotate(${d})`} />
            ))}
          </g>
        </g>
      ))}
      {/* the bottom: trapezoid, capstan holes, head opening with the tape showing */}
      <path d={`M ${X(14)} ${Y(63.8)} L ${X(20)} ${Y(52.5)} L ${X(80.4)} ${Y(52.5)} L ${X(86.4)} ${Y(63.8)}`} fill="rgba(127,216,255,0.08)" stroke={HOLO.line} strokeWidth={3} />
      {[33.5, 66.9].map((x) => (
        <circle key={x} cx={X(x)} cy={Y(59.5)} r={1.7 * s} fill="#0B1A3A" stroke={HOLO.line} strokeWidth={2} />
      ))}
      <rect x={X(44.5)} y={Y(57.2)} width={11.4 * s} height={5 * s} fill="#0B1A3A" stroke={HOLO.line} strokeWidth={2} />
      <rect x={X(30)} y={Y(61.4)} width={40.4 * s} height={1.1 * s} fill={C.orange} />
      {[[3.6, 3.6], [96.8, 3.6], [3.6, 60.2], [96.8, 60.2], [50.2, 54.8]].map(([x, y], i) => (
        <circle key={i} cx={X(x)} cy={Y(y)} r={1.5 * s} fill="none" stroke={HOLO.line} strokeWidth={2} />
      ))}
    </g>
  );
};

const Holo2D: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const a = b.pixels - 0.1, z = b.tv - 0.1;
  const k = prog(t, a - 0.05, a + 0.3, Easing.out(Easing.cubic));
  const run = prog(t, b.pixels + 0.05, b.px23, lin);
  const rows = 100 * run;
  const clock = 23 * run;
  const done = t >= b.px23;
  const pop = done ? 1 + 0.22 * Math.sin(Math.PI * prog(t, b.px23, b.px23 + 0.35)) : 1;
  const tenK = prog(t, b.ten - 0.1, b.ten + 0.25, Easing.out(Easing.back(1.6)));
  // the whole hologram keeps drifting: a slow zoom and a little parallax between picture and cassette
  const u = prog(t, a, z + 0.2, lin);
  const zoom = 1 + 0.12 * u;
  const tilt = -1.2 + 2.4 * u;
  const bits = useMemo(() => Array.from({ length: 22 }, (_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 > 0 ? "1" : "0")), []);
  const picY = 760 - 10 * u, cassY = 1190 + 6 * u;
  const scanY = picY - 210 + 4.2 * rows;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="hgrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
          <linearGradient id="scan" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={HOLO.line} stopOpacity={0} />
            <stop offset="1" stopColor={HOLO.line} stopOpacity={0.9} />
          </linearGradient>
        </defs>
        <g transform={`translate(540,960) rotate(${tilt}) scale(${zoom}) translate(-540,-960)`}>
          <rect x={-200} y={-200} width={1480} height={2320} fill="url(#hgrid)" transform={`translate(0,${-40 * u})`} />
          <g opacity={k}>
            {/* the picture: 100 x 100 pixels, filling row by row behind a bright scan line */}
            <g transform={`translate(540,${picY})`}>
              <foreignObject x={-210} y={-210} width={420} height={420}>
                <PicCanvas rows={rows} />
              </foreignObject>
              <rect x={-210} y={-210} width={420} height={420} fill="none" stroke={HOLO.line} strokeWidth={6} />
            </g>
            {run > 0 && run < 1 ? (
              <g>
                <rect x={330} y={scanY - 40} width={420} height={40} fill="url(#scan)" />
                <rect x={322} y={scanY - 3} width={436} height={6} fill="#FFFFFF" />
              </g>
            ) : null}
            {/* bits pour from the picture into the cassette */}
            {bits.map((bit, i) => {
              const top = picY + 215, bot = cassY - 125;
              const y = top + (((t * 300 + i * 29) % (bot - top)) + (bot - top)) % (bot - top);
              const x = 540 + Math.sin(i * 1.7 + t * 2) * 60;
              const o = (run > 0 && run < 1 ? 1 : 0.25) * Math.min(1, (y - top) / 30) * Math.min(1, (bot - y) / 30);
              return (
                <text key={i} x={x} y={y} fill={HOLO.line} fontSize={44} fontFamily="monospace" fontWeight={700} textAnchor="middle" opacity={o}>
                  {bit}
                </text>
              );
            })}
            <g transform={`translate(540,${cassY})`}>
              <CassetteSVG w={400} reel={t * 6} wound={0.15 + 0.6 * run} />
            </g>
          </g>
        </g>
      </svg>
      {/* 100 x 100 = 10,000 pixels, popping onto the picture's bottom edge */}
      <AbsoluteFill style={{ rotate: `${tilt}deg`, scale: String(zoom) }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: picY + 180, textAlign: "center", opacity: Math.min(1, tenK), scale: String(0.7 + 0.3 * tenK) }}>
          <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 50, color: C.midnight, background: HOLO.line, padding: "8px 26px", borderRadius: 30 }}>100 × 100 = 10,000 pixels</span>
        </div>
      </AbsoluteFill>
      {/* the timer */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1362, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 100, color: done ? "#7CFF8A" : C.orange, opacity: k, scale: String(pop), textShadow: done ? "0 0 30px rgba(124,255,138,0.7)" : "none" }}>
        {clock.toFixed(1)} s
      </div>
    </AbsoluteFill>
  );
};


// ---------------- transitions ----------------
const BLUR_LEVELS = [8, 18, 34, 56, 84];
/** directional (motion) blur filters for the whips: horizontal bx0..4, vertical by0..4 */
const WhipFilters: React.FC = () => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      {BLUR_LEVELS.map((v, i) => (
        <React.Fragment key={i}>
          <filter id={`bx${i}`} x="-20%" y="0%" width="140%" height="100%">
            <feGaussianBlur stdDeviation={`${v} 0`} />
          </filter>
          <filter id={`by${i}`} x="0%" y="-20%" width="100%" height="140%">
            <feGaussianBlur stdDeviation={`0 ${v}`} />
          </filter>
        </React.Fragment>
      ))}
    </defs>
  </svg>
);
type LayerStyle = { opacity: number; dx: number; dy: number; scale: number; filter?: string; visible: boolean };
const blurId = (axis: "x" | "y", amt: number) => {
  if (amt < 0.08) return undefined;
  const i = Math.min(BLUR_LEVELS.length - 1, Math.floor(amt * BLUR_LEVELS.length));
  return `url(#b${axis}${i})`;
};
const eIn = Easing.in(Easing.cubic);
const eOut = Easing.out(Easing.cubic);
/** how a shot looks while the cut INTO it (side "in") or OUT of it (side "out") is happening */
const trStyle = (tr: Tr, side: "in" | "out", t: number, a: number): LayerStyle | null => {
  const d = TR_HALF[tr];
  if (tr === "punch") {
    if (side === "out") return t < a ? null : { opacity: 0, dx: 0, dy: 0, scale: 1, visible: false };
    if (t < a) return { opacity: 0, dx: 0, dy: 0, scale: 1, visible: false };
    const k = prog(t, a, a + 0.28, eOut);
    return { opacity: 1, dx: 0, dy: 0, scale: 1.16 - 0.16 * k, visible: true };
  }
  if (d === 0) {
    const vis = side === "in" ? t >= a : t < a;
    return Math.abs(t - a) < 1 ? { opacity: vis ? 1 : 0, dx: 0, dy: 0, scale: 1, visible: vis } : null;
  }
  if (Math.abs(t - a) > d) return null;
  const u = (t - (a - d)) / (2 * d); // 0..1 across the cut
  if (tr.startsWith("whip")) {
    // L: picture flies left (the camera whips right); U: picture flies up (the camera tilts down)
    const dir = tr === "whipL" ? [-1, 0] : tr === "whipR" ? [1, 0] : tr === "whipU" ? [0, -1] : [0, 1];
    const axis = dir[0] !== 0 ? "x" : "y";
    const span = axis === "x" ? 1080 : 1920;
    if (side === "out") {
      if (u >= 0.5) return { opacity: 0, dx: 0, dy: 0, scale: 1, visible: false };
      const k = eIn(u * 2);
      return { opacity: 1, dx: dir[0] * k * span * 0.85, dy: dir[1] * k * span * 0.85, scale: 1, filter: blurId(axis, k), visible: true };
    }
    if (u < 0.5) return { opacity: 0, dx: 0, dy: 0, scale: 1, visible: false };
    const k = 1 - eOut((u - 0.5) * 2);
    return { opacity: 1, dx: -dir[0] * k * span * 0.85, dy: -dir[1] * k * span * 0.85, scale: 1, filter: blurId(axis, k), visible: true };
  }
  if (tr === "push") {
    // fly through: the old shot rushes past us, the new one settles in from a little further back
    if (side === "out") {
      const k = prog(u, 0, 0.7, Easing.in(Easing.quad));
      return { opacity: 1 - prog(u, 0.35, 0.75, lin), dx: 0, dy: 0, scale: 1 + 2.6 * k, filter: k > 0.05 ? `blur(${(18 * k).toFixed(1)}px)` : undefined, visible: true };
    }
    const k = eOut(prog(u, 0.4, 1, lin));
    return { opacity: prog(u, 0.4, 0.75, lin), dx: 0, dy: 0, scale: 0.8 + 0.2 * k, filter: k < 0.9 ? `blur(${(8 * (1 - k)).toFixed(1)}px)` : undefined, visible: true };
  }
  // glitch: a hard swap at the middle with a sideways jitter and a colour kick on both sides
  const jit = Math.sin(Math.floor(t * 60) * 12.9898) * 46 * Math.sin(Math.PI * u);
  const f = `saturate(${1 + 0.6 * Math.sin(Math.PI * u)}) contrast(${1 + 0.3 * Math.sin(Math.PI * u)}) brightness(${1 + 0.25 * Math.sin(Math.PI * u)})`;
  const vis = side === "in" ? u >= 0.5 : u < 0.5;
  return { opacity: vis ? 1 : 0, dx: jit, dy: 0, scale: 1 + 0.04 * Math.sin(Math.PI * u), filter: f, visible: vis };
};

const Layer: React.FC<{ s: LayerStyle; children: React.ReactNode }> = ({ s, children }) => (
  <AbsoluteFill style={{ opacity: s.opacity, translate: `${s.dx.toFixed(1)}px ${s.dy.toFixed(1)}px`, scale: String(s.scale), filter: s.filter }}>{children}</AbsoluteFill>
);

const Scene: React.FC<{ b: B; poses: Record<World, (t: number) => Pose> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const render = (w: World) =>
    w === "holo" ? (
      <Holo2D t={t} b={b} />
    ) : (
      <SceneCanvas pose={poses[w]} env={0.35}>
        <Lab t={t} b={b} showBoss={w === "boss"} />
      </SceneCanvas>
    );
  // white flashes: the shutter (the parts snap together), and a soft one on the push-through
  const shutter = Math.max(0, 1 - Math.abs(t - (b.assemble + CLOSE + 0.02)) / 0.12);
  const pushFlash = segs.filter((s) => s.tr === "push").reduce((m, s) => Math.max(m, Math.max(0, 1 - Math.abs(t - s.a) / 0.12)), 0);
  const glitch = segs.filter((s) => s.tr === "glitch").reduce((m, s) => Math.max(m, Math.abs(t - s.a) < TR_HALF.glitch ? Math.sin(Math.PI * ((t - s.a + TR_HALF.glitch) / (2 * TR_HALF.glitch))) : 0), 0);
  return (
    <AbsoluteFill style={{ backgroundColor: "#EFE3CC", overflow: "hidden" }}>
      <WhipFilters />
      {segs.map((s, i) => {
        const next = segs[i + 1];
        const startT = s.a - TR_HALF[s.tr];
        const endT = next ? next.a + TR_HALF[next.tr] : Infinity;
        if (t < startT || t >= endT) return null;
        let st: LayerStyle = { opacity: 1, dx: 0, dy: 0, scale: 1, visible: true };
        const inS = i > 0 ? trStyle(s.tr, "in", t, s.a) : null;
        const outS = next ? trStyle(next.tr, "out", t, next.a) : null;
        if (inS) st = inS;
        if (outS && next && Math.abs(t - next.a) <= Math.max(TR_HALF[next.tr], 0.001)) st = outS;
        if (next && next.tr === "punch" && t >= next.a) st = { ...st, visible: false };
        if (!st.visible || st.opacity <= 0.001) return null;
        return (
          <Layer key={s.w} s={st}>
            {render(s.w)}
          </Layer>
        );
      })}
      {glitch > 0 ? (
        <AbsoluteFill style={{ pointerEvents: "none", opacity: glitch, background: `repeating-linear-gradient(0deg, rgba(127,216,255,0.0) 0px, rgba(127,216,255,0.0) ${10 + Math.floor(t * 90) % 7}px, rgba(127,216,255,0.35) ${12 + Math.floor(t * 90) % 7}px, rgba(127,216,255,0.0) ${16 + Math.floor(t * 90) % 7}px)` }} />
      ) : null}
      <AbsoluteFill style={{ backgroundColor: "#FFFBF2", opacity: Math.min(0.85, 0.85 * shutter + 0.35 * pushFlash), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const FirstCamera: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = useMemo(() => {
    const o: Partial<Record<World, (t: number) => Pose>> = {};
    for (const s of segments(b)) o[s.w] = poseFor(s.w, b);
    return o as Record<World, (t: number) => Pose>;
  }, [b]);
  const main = (t: number) => {
    const w = worldAt(t, b);
    return w === "holo" ? P.open(0) : P[w](t);
  };
  const ex = { at: b.explode, back: b.assemble };
  const toWorld = (local: THREE.Vector3) => local.clone().add(CAM);
  const cassOut = () => WIN.clone().add(V(0, 0.032 + CH / 2 + 0.006, 0.115));
  const labels: PinnedLabel[] = [
    { from: b.built + 0.25, to: b.explode - 0.45, text: "size of a toaster", at: () => TOASTER.clone().add(V(0, 0.3, 0)) },
    ...explodeLabels(cameraParts(0, 0, 0, 0, 0, 0), ex, toWorld),
    { from: b.cass - 0.25, to: b.cass + 0.4, text: "cassette tape", at: cassOut, accent: true },
    { from: b.tvW + 0.1, to: b.bosses - 0.2, text: "playback on a TV", at: () => tvAt(V(0, 0.44, 0.2)) },
    { from: b.tapeW - 0.25, to: b.cta - 0.1, text: "the slow part", at: () => WIN.clone().add(V(HUB_X, HUB_Y - 0.004, 0.012)), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["This camera needs", "[23 seconds] for one photo."]}
      question={["", ""]}
      labels={labels}
      extras={(t) => <Credit t={t} from={b.who + 0.3} to={b.explode - 0.4} name="Steve Sasson" role="Kodak engineer" chip="built it · 1975" />}
    />
  );
};
