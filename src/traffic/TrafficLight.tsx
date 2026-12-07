// "Are traffic lights older than cars?" in the plane-window-v3 pattern (docs/GUIDEBOOK.md):
// our hatchback waits at a red light -> "Wait… Wut?!" -> the year rolls back to 1868 -> a bright
// London street jammed with carriages, the tall semaphore post outside Parliament, a policeman ->
// 2D in code: arms up = stop, arms down = go; red/green gas lamps at night; a gas leak goes "poof" ->
// the same street years later, a little three-wheeled motor car putters past -> back to today: green,
// the hatchback drives off -> end card. Units: METRES. Generic figures only (no real likeness).
// Horses, cabs and people are the Blender models (src/common/victorian3d.tsx): hansoms (driver high at
// the back) mixed with four-wheelers (driver at the front). The car is repainted red so this street
// doesn't look like the fuel video.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { SAFE } from "../common/Captions";
import { DaySky, HOLO } from "../common/env";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { BlenderHatchback } from "../common/hatchback3d";
import { BlenderMotorCar1886, BlenderPerson, FourWheelerCab, HansomCab } from "../common/victorian3d";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "red" | "tease" | "sting" | "year" | "knight" | "arms" | "lamps" | "boom" | "gone" | "car" | "electric" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  red: beatOf(tl, "red"),
  tease: beatOf(tl, "tease"),
  sting: beatOf(tl, "sting"),
  year: beatOf(tl, "year"),
  knight: beatOf(tl, "knight"),
  arms: beatOf(tl, "arms"),
  lamps: beatOf(tl, "lamps"),
  boom: beatOf(tl, "boom"),
  gone: beatOf(tl, "gone"),
  car: beatOf(tl, "car"),
  electric: beatOf(tl, "electric"),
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
type World = "today" | "london" | "signal" | "london2" | "electric" | "today2";
export const cuts = (b: B) => ({
  toLondon: b.sting + 1.3,
  toSignal: b.arms - 0.1,
  toLondon2: b.gone - 0.15,
  toElectric: b.electric - 0.15,
  toToday2: b.outro - 0.2,
});
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "today", a: -1 },
    { w: "london", a: c.toLondon },
    { w: "signal", a: c.toSignal },
    { w: "london2", a: c.toLondon2 },
    { w: "electric", a: c.toElectric },
    { w: "today2", a: c.toToday2 },
  ];
};
const worldAt = (t: number, b: B): World => {
  let w: World = "today";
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
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};

// ---------------- today: the hatchback at a red light ----------------
const CAR_PAINT = "#A51E2A"; // deep red: different from the blue car in the fuel video
const LIGHT = V(3.2, 0, -3.2); // pole base, on the car's left-front kerb
const ModernLight: React.FC<{ green: number }> = ({ green }) => {
  const box = useMemo(() => roundedBoxGeometry(0.34, 0.95, 0.28, 0.05), []);
  const lamp = (y: number, col: string, on: boolean) => (
    <mesh position={[0, y, 0.15]}>
      <circleGeometry args={[0.11, 32]} />
      <meshStandardMaterial color={on ? col : "#2A2F38"} emissive={on ? col : "#000000"} emissiveIntensity={on ? 2.2 : 0} />
    </mesh>
  );
  return (
    <group position={LIGHT.toArray()} rotation={[0, -0.5, 0]}>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.06, 0.07, 3.2, 16]} />
        <meshStandardMaterial color="#3A4150" roughness={0.5} />
      </mesh>
      <group position={[0, 3.55, 0]}>
        <mesh geometry={box}>
          <meshStandardMaterial color="#2F3540" roughness={0.6} />
        </mesh>
        {lamp(0.3, "#FF3B30", green < 0.5)}
        {lamp(0, "#FFB23E", false)}
        {lamp(-0.3, "#34C759", green >= 0.5)}
      </group>
    </group>
  );
};
const Today: React.FC<{ t: number; b: B; later?: boolean }> = ({ t, b, later }) => {
  const road = useMemo(
    () =>
      canvasTex(256, 256, (g) => {
        g.fillStyle = "#8E929A";
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 400; i++) {
          g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
          g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
      }, [20, 20]),
    [],
  );
  const green = later ? prog(t, b.outro + 0.2, b.outro + 0.3) : 0;
  const drive = later ? prog(t, b.outro + 0.8, b.end, Easing.in(Easing.quad)) * 30 : 0;
  return (
    <>
      <DaySky />
      <ambientLight intensity={0.5} />
      <directionalLight position={[-8, 14, 6]} intensity={1.6} color="#FFF4E4" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial map={road} roughness={0.9} />
      </mesh>
      {/* stop line and lane marks */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.9, 0.01, 0]}>
        <planeGeometry args={[0.3, 6]} />
        <meshStandardMaterial color="#F4F1EC" />
      </mesh>
      {[-14, -9, -4, 6, 11, 16].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, -2.6]}>
          <planeGeometry args={[2.5, 0.14]} />
          <meshStandardMaterial color="#F4F1EC" />
        </mesh>
      ))}
      {/* kerbs and pavements */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0.08, s * 4.6 - 1.3]}>
          <boxGeometry args={[200, 0.16, 2.2]} />
          <meshStandardMaterial color="#C9C4BA" roughness={0.9} />
        </mesh>
      ))}
      {/* trees */}
      {[-12, -6, 8, 14].map((x, i) => (
        <group key={x} position={[x, 0, -6.2]}>
          <mesh position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.12, 0.16, 2.4, 10]} />
            <meshStandardMaterial color="#8A6A4A" />
          </mesh>
          <mesh position={[0, 3.0, 0]} scale={[1, 1.15, 1]}>
            <sphereGeometry args={[1.3 + (i % 2) * 0.2, 18, 14]} />
            <meshStandardMaterial color={i % 2 ? "#7CC37F" : "#5DBB63"} roughness={0.85} />
          </mesh>
        </group>
      ))}
      <ModernLight green={green} />
      <group position={[drive, 0, 0]}>
        <BlenderHatchback controls={{ distance: drive }} paint={CAR_PAINT} />
      </group>
    </>
  );
};
const todayPose = (b: B, later = false) => {
  if (later) {
    const keys = movesToKeys({ pos: V(-6.5, 1.9, 5.2), target: V(2.4, 1.8, -1.6), fov: 40 }, [
      { from: b.outro - 0.2, to: b.outro + 3, pos: V(-9, 3.2, 8.5), target: V(4, 1.2, -1) },
    ]);
    return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.05), fov: 40 });
  }
  const keys = movesToKeys({ pos: V(-7.5, 2.0, 6.2), target: V(1.5, 1.2, -1.2), fov: 40 }, [
    { from: 0, to: b.red + 0.5, pos: V(-5.8, 1.7, 4.4), target: V(2.6, 2.4, -2.2) },
    { from: b.red + 0.5, to: b.tease + 0.5, pos: V(-1.2, 1.5, 2.4), target: V(LIGHT.x, 3.3, LIGHT.z) },
    { from: b.tease + 0.5, to: b.sting + 1.3 + XF, pos: V(1.4, 2.6, -0.9), target: V(LIGHT.x, 3.55, LIGHT.z) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.05), fov: 40 });
};

// ---------------- London, 1868 ----------------
const POST = V(0, 0, -1.2);
const cranking = (t: number, b: B) => {
  const cyc = (((t - b.year) % 5) + 5) % 5 / 5;
  return (cyc > 0.45 && cyc < 0.6) || (cyc > 0.82 && cyc < 0.97);
};
const armsUpAt = (t: number, b: B) => {
  // the policeman raises the arms now and then to let people cross
  const cyc = ((t - b.year) % 5) / 5;
  return cyc > 0.55 && cyc < 0.92 ? 1 : 0;
};
type CabSpec = { x: number; z: number; dir: number; kind: "hansom" | "four"; paint: string; wheels: string; coat?: string; d: number; ph: number };
const Cab: React.FC<{ c: CabSpec; t: number }> = ({ c, t }) => {
  const g = { position: [c.x, 0, c.z] as [number, number, number], rotation: [0, c.dir > 0 ? 0 : Math.PI, 0] as [number, number, number] };
  return c.kind === "hansom" ? (
    <HansomCab {...g} distance={c.d} time={t + c.ph} paint={c.paint} wheels={c.wheels} coat={c.coat} phase={c.ph} />
  ) : (
    <FourWheelerCab {...g} distance={c.d} time={t + c.ph} paint={c.paint} wheels={c.wheels} coat={c.coat} phase={c.ph} />
  );
};
const Semaphore: React.FC<{ up: number; lamp: "red" | "green" | "off"; t: number }> = ({ up, lamp, t }) => {
  const armAngle = interpolate(up, [0, 1], [-1.15, 0]); // down = go, out = stop
  const lampCol = lamp === "red" ? "#FF4A3A" : lamp === "green" ? "#3BD16F" : "#7C7A70";
  return (
    <group position={POST.toArray()}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.38, 0.45, 0.5, 8]} />
        <meshStandardMaterial color="#2F5D50" roughness={0.5} />
      </mesh>
      <mesh position={[0, 3.2, 0]}>
        <cylinderGeometry args={[0.14, 0.2, 5.6, 12]} />
        <meshStandardMaterial color="#2F5D50" roughness={0.5} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[s * 0.16, 5.3, 0]} rotation={[0, 0, s * armAngle]}>
          <mesh position={[s * 0.7, 0, 0]}>
            <boxGeometry args={[1.4, 0.18, 0.05]} />
            <meshStandardMaterial color="#D7262E" roughness={0.5} />
          </mesh>
          <mesh position={[s * 1.25, 0, 0.03]}>
            <planeGeometry args={[0.08, 0.16]} />
            <meshStandardMaterial color="#F4F1EC" />
          </mesh>
        </group>
      ))}
      <group position={[0, 6.25, 0]}>
        <mesh>
          <cylinderGeometry args={[0.22, 0.26, 0.55, 8]} />
          <meshStandardMaterial color={lampCol} emissive={lamp === "off" ? "#000000" : lampCol} emissiveIntensity={lamp === "off" ? 0 : 1.6} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <coneGeometry args={[0.32, 0.3, 8]} />
          <meshStandardMaterial color="#2F5D50" />
        </mesh>
      </group>
      <mesh position={[0, 6.0 + Math.sin(t) * 0, 0]} visible={false}>
        <boxGeometry />
      </mesh>
    </group>
  );
};
const ashlarTex = (base: string) =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      g.fillStyle = "rgba(0,0,0,0.07)";
      g.fillRect(0, y, 512, 2);
      for (let x = (y / 32) % 2 ? 0 : 48; x < 512; x += 96) g.fillRect(x, y, 2, 32);
    }
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${Math.random() * 0.05})`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
  }, [3, 3]);

/** A Victorian terrace block with real depth: string courses, cornice, parapet, framed windows with sills and
 *  hoods, a shopfront on the ground floor and chimney stacks. Trim is merged per material (few draw calls). */
const Building: React.FC<{ x: number; z: number; w: number; h: number; base: string; trim: string; shop: string; tex: THREE.Texture; seed: number }> = ({ x, z, w, h, base, trim, shop, tex, seed }) => {
  const parts = useMemo(() => {
    const D = 6; const fz = D / 2; // front face at local z = +3
    const boxes: Record<"trim" | "frame" | "glass" | "shop" | "dark" | "chimney", THREE.BufferGeometry[]> = { trim: [], frame: [], glass: [], shop: [], dark: [], chimney: [] };
    const add = (k: keyof typeof boxes, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
      const gm = new THREE.BoxGeometry(sx, sy, sz);
      gm.translate(cx, cy, cz);
      boxes[k].push(gm);
    };
    const GF = 3.4; const floors = Math.max(2, Math.round((h - GF - 1.0) / 2.5)); const FH = (h - GF - 1.0) / floors;
    const bays = 4; const bw = w / bays;
    add("trim", 0, 0.3, fz + 0.06, w + 0.1, 0.6, 0.14); // plinth
    add("trim", 0, GF, fz + 0.14, w + 0.2, 0.28, 0.3); // fascia over the shops
    for (let f = 0; f < floors; f++) {
      const y0 = GF + f * FH;
      if (f > 0) add("trim", 0, y0, fz + 0.1, w + 0.1, 0.16, 0.22); // string course
      for (let k = 0; k < bays; k++) {
        const cx = -w / 2 + bw * (k + 0.5); const ww = bw * 0.44; const wh = FH * (f === 0 ? 0.62 : 0.55); const cy = y0 + FH * 0.5;
        add("glass", cx, cy, fz + 0.005, ww, wh, 0.02);
        add("frame", cx, cy, fz + 0.03, 0.05, wh, 0.05); // glazing bar
        add("frame", cx, cy, fz + 0.03, ww, 0.05, 0.05);
        add("trim", cx - ww / 2 - 0.07, cy, fz + 0.06, 0.14, wh + 0.1, 0.14); // surround
        add("trim", cx + ww / 2 + 0.07, cy, fz + 0.06, 0.14, wh + 0.1, 0.14);
        add("trim", cx, cy - wh / 2 - 0.08, fz + 0.1, ww + 0.4, 0.1, 0.24); // sill
        add("trim", cx, cy + wh / 2 + 0.12, fz + 0.1, ww + 0.36, 0.18, 0.2); // hood
        if (f === 0) add("trim", cx, cy + wh / 2 + 0.3, fz + 0.12, ww + 0.2, 0.12, 0.26); // little cornice over first-floor windows
      }
    }
    // shopfronts
    for (let k = 0; k < bays; k++) {
      const cx = -w / 2 + bw * (k + 0.5);
      add("shop", cx, GF * 0.5 + 0.2, fz + 0.04, bw * 0.86, GF - 0.7, 0.1);
      if ((k + seed) % 3 === 0) add("dark", cx, 1.25, fz + 0.1, 0.9, 2.1, 0.04); // door
      else add("glass", cx, 1.75, fz + 0.1, bw * 0.7, 1.9, 0.02);
      add("shop", cx, GF - 0.42, fz + 0.12, bw * 0.86, 0.36, 0.06); // signboard
    }
    // cornice + parapet
    add("trim", 0, h - 0.85, fz + 0.18, w + 0.3, 0.3, 0.42);
    add("trim", 0, h - 0.62, fz + 0.3, w + 0.5, 0.16, 0.66);
    add("trim", 0, h - 0.25, fz - 0.12, w, 0.6, 0.24);
    // chimney stacks with pots
    for (const cxr of [-0.32, 0.08, 0.36]) {
      const cx = cxr * w + ((seed * 0.37) % 0.6) - 0.3;
      add("chimney", cx, h + 0.7, 0.6, 1.1, 1.4, 0.6);
      add("trim", cx, h + 1.45, 0.6, 1.2, 0.1, 0.7);
      for (const px of [-0.3, 0, 0.3]) {
        const pot = new THREE.CylinderGeometry(0.09, 0.11, 0.4, 8);
        pot.translate(cx + px, h + 1.7, 0.6);
        boxes.dark.push(pot);
      }
    }
    const out: Partial<Record<keyof typeof boxes, THREE.BufferGeometry>> = {};
    for (const k of Object.keys(boxes) as (keyof typeof boxes)[]) if (boxes[k].length) out[k] = mergeGeometries(boxes[k]);
    return out;
  }, [w, h, seed]);
  const m = (k: keyof typeof parts, color: string, rough = 0.85, metal = 0) =>
    parts[k] ? (
      <mesh geometry={parts[k]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
      </mesh>
    ) : null;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, 6]} />
        <meshStandardMaterial map={tex} color={base} roughness={0.9} />
      </mesh>
      {m("trim", trim)}
      {m("frame", "#F2EEE6", 0.6)}
      {m("glass", "#3E5568", 0.15, 0.3)}
      {m("shop", shop, 0.5)}
      {m("dark", "#2B2622", 0.7)}
      {m("chimney", "#8C5A44", 0.9)}
    </group>
  );
};
const London: React.FC<{ t: number; b: B; later?: boolean }> = ({ t, b, later }) => {
  const cobble = useMemo(
    () =>
      canvasTex(256, 256, (g) => {
        g.fillStyle = "#B9AE9C";
        g.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 16)
          for (let x = (y / 16) % 2 ? 8 : 0; x < 256; x += 16) {
            g.fillStyle = `hsl(36, 14%, ${60 + ((x * 7 + y * 3) % 11)}%)`;
            g.beginPath();
            g.roundRect(x + 1, y + 1, 14, 14, 4);
            g.fill();
          }
      }, [70, 70]),
    [],
  );
  const tex = useMemo(() => ashlarTex("#ffffff"), []);
  const up = later ? 0 : armsUpAt(t, b);
  const night = later ? 0 : 0;
  const lane = (k: number, speed: number, off: number) => (((t * speed + off) % 40) + 40) % 40 - 20;
  // hansoms (green/black with yellow or red wheels) mixed with four-wheelers (maroon/navy/olive); horses step out of sync
  const H = (x: number, z: number, dir: number, paint: string, wheels: string, d: number, ph: number, coat?: string): CabSpec => ({ x, z, dir, kind: "hansom", paint, wheels, d, ph, coat });
  const F4 = (x: number, z: number, dir: number, paint: string, wheels: string, d: number, ph: number, coat?: string): CabSpec => ({ x, z, dir, kind: "four", paint, wheels, d, ph, coat });
  const carriages: CabSpec[] = later
    ? [H(-lane(0, 1.2, 4), -0.6, -1, "#2A2A30", "#8C1F22", t * 1.2, 0.3), F4(-lane(0, 1.2, 17), -0.6, -1, "#1D2A44", "#1C1C1E", t * 1.2, 0.6, "#B98A6A")]
    : [
        H(lane(0, 1.1, 0), 1.9, 1, "#1F3B2D", "#C99A2E", t * 1.1, 0.0),
        F4(lane(0, 1.1, 7), 1.9, 1, "#4A1C22", "#1C1C1E", t * 1.1, 0.45, "#6A5048"),
        H(lane(0, 1.1, 14), 1.9, 1, "#2A2A30", "#8C1F22", t * 1.1, 0.2, "#C49A7A"),
        F4(-lane(0, 0.9, 2), -0.3, -1, "#1D2A44", "#1C1C1E", t * 0.9, 0.7),
        H(-lane(0, 0.9, 9.5), -0.3, -1, "#3B2A20", "#C99A2E", t * 0.9, 0.35, "#B98A6A"),
        F4(-lane(0, 0.9, 17), -0.3, -1, "#2F3A2A", "#1C1C1E", t * 0.9, 0.85, "#6A5048"),
      ];
  const motor = later ? -5.5 + 2.2 * (t - (b.car - 0.5)) : -99;
  return (
    <>
      <DaySky />
      <ambientLight intensity={0.32 - night * 0.2} />
      <hemisphereLight args={["#DCEBFF", "#B9AE9C", 0.3]} />
      <directionalLight
        position={[-10, 16, 8]}
        intensity={2.1}
        color="#FFF0DA"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial map={cobble} roughness={0.95} />
      </mesh>
      {/* pavements and buildings across the road */}
      <mesh position={[0, 0.1, -5]} receiveShadow castShadow>
        <boxGeometry args={[200, 0.2, 3]} />
        <meshStandardMaterial color="#D9D2C4" roughness={0.9} />
      </mesh>
      {[-24, -12, 0, 12, 24].map((x, i) => (
        <Building
          key={x}
          x={x}
          z={-10}
          w={11.6}
          h={[10, 11.2, 10.4, 11.6, 10][i]}
          base={["#E8D9BF", "#DCC7A6", "#EADFCB", "#D9C3A0", "#E6D5B8"][i]}
          trim={["#F4EDE0", "#EFE6D4", "#F6F0E4", "#F1E7D5", "#F4ECDD"][i]}
          shop={["#2F4F44", "#5A2328", "#1F3350", "#3E3A2A", "#2F4F44"][i]}
          tex={tex}
          seed={i}
        />
      ))}
      {/* clock tower in the distance (generic) */}
      <group position={[16, 0, -30]}>
        <mesh position={[0, 14, 0]}>
          <boxGeometry args={[4, 28, 4]} />
          <meshStandardMaterial color="#D8C59E" roughness={0.8} />
        </mesh>
        <mesh position={[0, 24, 2.02]}>
          <circleGeometry args={[1.4, 32]} />
          <meshStandardMaterial color="#F4F1EC" />
        </mesh>
        <mesh position={[0, 30.5, 0]}>
          <coneGeometry args={[3, 5, 4]} />
          <meshStandardMaterial color="#5E6E78" />
        </mesh>
      </group>
      {later ? (
        <mesh position={[POST.x, 0.12, POST.z]}>
          <cylinderGeometry args={[0.4, 0.45, 0.24, 8]} />
          <meshStandardMaterial color="#9C978C" />
        </mesh>
      ) : (
        <Semaphore up={up} lamp="off" t={t} />
      )}
      {!later ? (
        <BlenderPerson position={[POST.x + 0.75, 0, POST.z + 0.35]} rotation={[0, -0.7, 0]} outfit="police" clip={cranking(t, b) ? "Crank" : "Stand"} time={t} />
      ) : null}
      {/* people walking along the pavement */}
      <BlenderPerson position={[-6 + ((t * 1.25) % 16), 0.2, -4.3]} outfit="coachman" clip="Walk" time={t * 1.25 / 1.3 * (32 / 30)} coat="#5B3B2A" />
      <BlenderPerson position={[6 - ((t * 1.1 + 5) % 16), 0.2, -5.4]} rotation={[0, Math.PI, 0]} outfit="coachman" clip="Walk" time={0.4 + t * 1.1 / 1.3 * (32 / 30)} coat="#2E4A3E" />
      {carriages.map((c, i) => (
        <Cab key={i} c={c} t={t} />
      ))}
      {later ? (
        <BlenderMotorCar1886 position={[motor, 0, 2.0]} distance={motor + 6} time={t} driverCoat="#3A3A3A" />
      ) : null}
    </>
  );
};
const londonPose = (b: B, later = false) => {
  if (later) {
    const keys = movesToKeys({ pos: V(1.8, 3.2, 6.4), target: V(POST.x, 1.2, POST.z), fov: 40 }, [
      { from: b.gone, to: b.car - 0.2, pos: V(2.6, 4.2, 9.0), target: V(POST.x, 1.6, POST.z) },
      { from: b.car - 0.3, to: b.electric, pos: V(-1.6, 2.1, 8.0), target: V(-1.4, 0.9, 2.0) },
    ]);
    return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.08), fov: 40 });
  }
  const keys = movesToKeys({ pos: V(12, 9, 18), target: V(0, 3, -2), fov: 40 }, [
    { from: b.sting + 1.0, to: b.year + 3.0, pos: V(8, 5.5, 13), target: V(0, 3.2, -1.5), ease: Easing.out(Easing.cubic) },
    { from: b.year + 3.0, to: b.knight + 1.5, pos: V(3.2, 3.2, 8.5), target: V(0, 4.2, -1.2) },
    { from: b.knight + 1.5, to: b.arms + XF, pos: V(1.5, 4.4, 5.2), target: V(0, 5.4, -1.2) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.08), fov: 40 });
};

// ---------------- 2D in code: arms, lamps, and the gas leak ----------------
const Signal2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const stopW = word(tl, "arms", "stop", b.arms + 2.6);
  const goW = word(tl, "arms", "go", b.arms + 4.0);
  const redW = word(tl, "lamps", "red", b.lamps + 0.9);
  const greenW = word(tl, "lamps", "green", b.lamps + 1.5);
  const handW = word(tl, "lamps", "policeman", b.lamps + 2.6);
  const leakW = word(tl, "boom", "gas", b.boom + 1.0);
  const explodeW = word(tl, "boom", "explode", b.boom + 1.7);
  // arm angle: out (stop) between stopW and goW, down otherwise
  const out = prog(t, stopW - 0.3, stopW) * (1 - prog(t, goW - 0.3, goW));
  const ang = interpolate(out, [0, 1], [66, 0]);
  const nightK = prog(t, b.lamps - 0.2, b.lamps + 0.5) * (1 - prog(t, b.boom + 0.2, b.boom + 0.8));
  const lamp = t < b.lamps ? "off" : t < greenW ? (t >= redW ? "red" : "off") : t < b.boom ? "green" : "off";
  const leak = prog(t, leakW - 0.2, explodeW);
  const poof = prog(t, explodeW, explodeW + 0.35, Easing.out(Easing.cubic));
  const poofFade = 1 - prog(t, explodeW + 1.0, explodeW + 1.8);
  const crank = t > handW ? Math.sin((t - handW) * 4) * 25 : 0;
  const PX = 540, TOP = 640, BASE = 1300;
  const bg = nightK > 0 ? `rgb(${Math.round(11 - 6 * nightK)},${Math.round(26 - 14 * nightK)},${Math.round(58 - 24 * nightK)})` : HOLO.bg;
  const pill = (x: number, y: number, text: string, bgc: string, fg: string, op: number, size = 50) =>
    op > 0 ? (
      <div style={{ position: "absolute", left: Math.min(Math.max(SAFE.left, x), SAFE.right - 300), top: y, opacity: op, background: bgc, color: fg, fontFamily: FONT, fontWeight: 700, fontSize: size, padding: "12px 32px", borderRadius: 40, whiteSpace: "nowrap" }}>
        {text}
      </div>
    ) : null;
  const lampCol = lamp === "red" ? "#FF4A3A" : lamp === "green" ? "#3BD16F" : "#2A3B5C";
  return (
    <AbsoluteFill style={{ backgroundColor: bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="tgrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55 * (1 - nightK * 0.6)} />
          </pattern>
        </defs>
        <rect width={1080} height={1920} fill="url(#tgrid)" />
        {/* pavement and the gas pipe under it */}
        <rect x={0} y={BASE} width={1080} height={26} fill={HOLO.fill} fillOpacity={0.4} stroke={HOLO.line} strokeWidth={3} />
        <path d={`M 0 ${BASE + 110} H ${PX} V ${BASE + 20}`} fill="none" stroke={leak > 0 ? "#B9F2C8" : HOLO.line} strokeWidth={14} strokeDasharray={leak > 0 ? "0" : "22 12"} opacity={0.85} />
        {/* leak puffs rising into the pillar */}
        {leak > 0 && poof < 0.2
          ? [0, 1, 2, 3].map((i) => {
              const k = ((t * 0.9 + i * 0.25) % 1);
              return <circle key={i} cx={PX + Math.sin(i * 2 + t * 3) * 16} cy={BASE + 20 - k * 520 * leak} r={18 + k * 18} fill="#B9F2C8" opacity={0.5 * (1 - k)} />;
            })
          : null}
        {/* the pillar */}
        <rect x={PX - 22} y={TOP + 60} width={44} height={BASE - TOP - 60} rx={10} fill={HOLO.fill} fillOpacity={0.45} stroke={HOLO.line} strokeWidth={5} />
        <rect x={PX - 50} y={BASE - 60} width={100} height={60} rx={10} fill={HOLO.fill} fillOpacity={0.45} stroke={HOLO.line} strokeWidth={5} />
        {/* two red arms */}
        {[1, -1].map((s) => (
          <g key={s} transform={`translate(${PX + s * 20},${TOP + 150}) rotate(${s * ang})`}>
            <rect x={s > 0 ? 0 : -260} y={-18} width={260} height={36} rx={8} fill="#E2333B" stroke="#FFFFFF" strokeWidth={3} />
            <rect x={s > 0 ? 220 : -232} y={-8} width={12} height={16} fill="#FFFFFF" />
          </g>
        ))}
        {/* gas lamp on top */}
        <rect x={PX - 46} y={TOP - 30} width={92} height={90} rx={14} fill={lampCol} fillOpacity={lamp === "off" ? 0.5 : 1} stroke={HOLO.line} strokeWidth={5} />
        {lamp !== "off" ? <circle cx={PX} cy={TOP + 15} r={150} fill={lampCol} opacity={0.22} /> : null}
        <path d={`M ${PX - 60} ${TOP - 30} L ${PX} ${TOP - 90} L ${PX + 60} ${TOP - 30} Z`} fill={HOLO.fill} fillOpacity={0.6} stroke={HOLO.line} strokeWidth={4} />
        {/* the policeman's crank */}
        <g transform={`translate(${PX + 60},${BASE - 140}) rotate(${crank})`} opacity={prog(t, b.lamps + 0.5, handW)}>
          <rect x={0} y={-8} width={90} height={16} rx={8} fill={HOLO.line} />
          <circle cx={90} cy={0} r={14} fill={C.orange} />
        </g>
        {/* poof */}
        {poof > 0 ? (
          <g transform={`translate(${PX},${BASE - 120}) scale(${0.4 + poof})`} opacity={poofFade}>
            <path d="M 0 -210 L 50 -80 L 190 -120 L 90 -20 L 200 80 L 60 60 L 40 200 L -20 80 L -160 160 L -80 20 L -210 -40 L -70 -70 Z" fill="#FFB23E" stroke={C.orange} strokeWidth={8} />
            <text x={0} y={22} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={84} fill={C.midnight}>POOF!</text>
          </g>
        ) : null}
      </svg>
      {pill(PX - 380, TOP + 260, "arms up = stop", "#E2333B", "#FFFFFF", out > 0.6 ? 1 : 0)}
      {pill(PX + 40, TOP + 380, "arms down = go", "#2FA85A", "#FFFFFF", prog(t, goW, goW + 0.2) * (1 - prog(t, b.lamps - 0.2, b.lamps)))}
      {pill(PX - 330, TOP - 210, "gas lamp", C.offWhite, C.midnight, prog(t, b.lamps + 0.2, b.lamps + 0.5) * (1 - prog(t, b.boom - 0.2, b.boom)))}
      {pill(PX + 110, BASE - 230, "by hand", C.offWhite, C.midnight, prog(t, handW, handW + 0.3) * (1 - prog(t, b.boom - 0.2, b.boom)), 42)}
      {pill(PX - 420, BASE + 150, "gas leak", "#2FA85A", "#FFFFFF", prog(t, leakW, leakW + 0.3) * (1 - prog(t, explodeW + 0.8, explodeW + 1.2)), 44)}
    </AbsoluteFill>
  );
};

// ---------------- 2D in code: 1914, the first electric traffic light ----------------
const Electric2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const elW = word(tl, "electric", "electric", b.electric + 3.2);
  const yW = word(tl, "electric", "1914", b.electric + 5.4);
  const PX = 540, TOP = 560, BASE = 1300;
  const on = prog(t, elW - 0.2, elW + 0.1);
  // 1914: red, then green, switching by itself (no gas, no arms)
  const phase = t < elW ? "off" : ((t - elW) % 2.4) < 1.2 ? "red" : "green";
  // after "1914" the voice pauses (job gap 3 s): the head grows an amber lamp and becomes today's light,
  // then it runs today's order slowly enough to read: green -> amber -> red (red carries into the next shot)
  const today = prog(t, yW + 0.45, yW + 1.05, Easing.inOut(Easing.cubic));
  const cyc = yW + 1.15; // modern cycle start
  const modern: "off" | "green" | "amber" | "red" = today < 1 ? "off" : t < cyc + 0.75 ? "green" : t < cyc + 1.5 ? "amber" : "red";
  const lamp = (cy: number, col: string, lit: boolean) => (
    <>
      {lit ? <circle cx={PX} cy={cy} r={130} fill={col} opacity={0.22} /> : null}
      <circle cx={PX} cy={cy} r={56} fill={col} fillOpacity={lit ? 1 : 0.22} stroke={HOLO.line} strokeWidth={4} />
    </>
  );
  const headH = 330 + 150 * today; // same 34 px gap above the red lamp and below the green one
  const pill = (x: number, y: number, text: string, bgc: string, fg: string, op: number, size = 48) =>
    op > 0 ? (
      <div style={{ position: "absolute", left: Math.min(Math.max(SAFE.left, x), SAFE.right - 330), top: y, opacity: op, background: bgc, color: fg, fontFamily: FONT, fontWeight: 700, fontSize: size, padding: "12px 30px", borderRadius: 40, whiteSpace: "nowrap" }}>
        {text}
      </div>
    ) : null;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="egrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
        </defs>
        <rect width={1080} height={1920} fill="url(#egrid)" />
        <rect x={0} y={BASE} width={1080} height={26} fill={HOLO.fill} fillOpacity={0.4} stroke={HOLO.line} strokeWidth={3} />
        {/* electric wire with a spark running along it */}
        <path d={`M 0 ${TOP - 140} Q 270 ${TOP - 90} ${PX} ${TOP - 120}`} fill="none" stroke="#FFD34E" strokeWidth={6} opacity={0.5 + 0.5 * on} />
        <path d={`M ${PX} ${TOP - 120} V ${TOP - 20}`} fill="none" stroke="#FFD34E" strokeWidth={6} opacity={0.5 + 0.5 * on} />
        {on > 0 ? <circle cx={((t * 700) % 560)} cy={TOP - 140 + 0.18 * ((t * 700) % 560) * 0.2} r={12} fill="#FFF3B0" /> : null}
        {/* the post and the lamp head */}
        <rect x={PX - 20} y={TOP + headH - 40} width={40} height={BASE - TOP - headH + 40} rx={10} fill={HOLO.fill} fillOpacity={0.45} stroke={HOLO.line} strokeWidth={5} />
        <rect x={PX - 95} y={TOP - 20} width={190} height={headH} rx={28} fill="#16223F" stroke={HOLO.line} strokeWidth={6} />
        {lamp(TOP + 70, "#FF4A3A", today < 0.05 ? phase === "red" : modern === "red")}
        {today > 0.01 ? <g opacity={today}>{lamp(TOP + 70 + 150, "#FFB23E", modern === "amber")}</g> : null}
        {lamp(TOP + 70 + 150 + 150 * today, "#3BD16F", today < 0.05 ? phase === "green" : modern === "green")}
      </svg>
      {pill(PX - 400, TOP + 30, "electric!", "#FFD34E", C.midnight, on * (1 - today))}
      {pill(PX + 120, TOP + 40, "red = stop", "#E2333B", "#FFFFFF", (today < 0.05 && phase === "red") || modern === "red" ? 1 : 0)}
      {pill(PX + 120, TOP + 190, "green = go", "#2FA85A", "#FFFFFF", today < 0.05 && phase === "green" ? 1 : 0)}
      {pill(PX + 120, TOP + 340, "go", "#2FA85A", "#FFFFFF", modern === "green" ? 1 : 0)}
      {pill(PX + 120, TOP + 190, "amber = get ready", "#FFB23E", C.midnight, modern === "amber" ? 1 : 0)}
      {pill(PX - 400, TOP - 160, "today's light", C.offWhite, C.midnight, today)}
    </AbsoluteFill>
  );
};

// ---------------- 1868 counter over the cut ----------------
const YearRoll: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const a = b.sting + 1.25, z = b.year + 0.9;
  if (t < a || t > z) return null;
  const u = prog(t, a, a + 1.0, Easing.out(Easing.cubic));
  const year = Math.round(2026 - (2026 - 1868) * u);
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
  const segs = segments(b);
  const p1 = useMemo(() => todayPose(b), [b]);
  const p2 = useMemo(() => londonPose(b), [b]);
  const p3 = useMemo(() => londonPose(b, true), [b]);
  const p4 = useMemo(() => todayPose(b, true), [b]);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => {
    if (w === "today")
      return (
        <SceneCanvas pose={p1}>
          <Today t={t} b={b} />
        </SceneCanvas>
      );
    if (w === "london")
      return (
        <SceneCanvas pose={p2} shadows>
          <London t={t} b={b} />
        </SceneCanvas>
      );
    if (w === "london2")
      return (
        <SceneCanvas pose={p3} shadows>
          <London t={t} b={b} later />
        </SceneCanvas>
      );
    if (w === "today2")
      return (
        <SceneCanvas pose={p4}>
          <Today t={t} b={b} later />
        </SceneCanvas>
      );
    if (w === "electric") return <Electric2D t={t} b={b} tl={tl} />;
    return <Signal2D t={t} b={b} tl={tl} />;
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
        if (arriving && s.w !== "signal" && s.w !== "electric") bloom = Math.max(bloom, bell(kin));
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
        <div style={{ fontSize: 60, fontWeight: 700, color: C.midnight, lineHeight: 1.05 }}>{name}</div>
        <div style={{ fontSize: 38, fontWeight: 600, color: C.midnight, opacity: 0.85 }}>{role}</div>
        <div style={{ marginTop: 10, display: "inline-block", background: C.midnight, color: C.offWhite, fontSize: 34, fontWeight: 700, padding: "6px 18px", borderRadius: 20 }}>{chip}</div>
      </div>
    </div>
  );
};

export const TrafficLight: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const p1 = useMemo(() => todayPose(b), [b]);
  const p2 = useMemo(() => londonPose(b), [b]);
  const p3 = useMemo(() => londonPose(b, true), [b]);
  const p4 = useMemo(() => todayPose(b, true), [b]);
  const main = (t: number) => {
    const w = worldAt(t, b);
    return w === "today" ? p1(t) : w === "london" ? p2(t) : w === "london2" ? p3(t) : w === "today2" ? p4(t) : p1(t);
  };
  const labels: PinnedLabel[] = [
    { from: b.red + 0.8, to: b.tease + 0.2, text: "red light", at: () => V(LIGHT.x, 4.25, LIGHT.z), accent: true },
    { from: b.year + 2.4, to: cuts(b).toSignal - 0.1, text: "the first traffic light", at: () => V(POST.x + 0.3, 6.3, POST.z), accent: true },
    { from: b.gone + 0.5, to: b.car - 0.3, text: "taken down", at: () => V(POST.x, 0.3, POST.z) },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Are traffic lights", "older than [cars?]"]}
      question={["Longest red light", "you've ever had?"]}
      labels={labels}
      extras={(t) => (
        <>
          <FactCard t={t} from={b.year + 0.8} to={b.knight - 0.1} big="1868" small="London, outside Parliament" top={1190} />
          <Credit t={t} from={b.knight + 0.4} to={b.arms - 0.2} name="John Peake Knight" role="railway manager" chip="signal · 1868" />
          <FactCard t={t} from={b.gone + 1.6} to={b.car - 0.1} big="50+ years" small="before London tried again" top={1190} bigSize={150} />
          <FactCard t={t} from={b.car + 0.6} to={b.electric - 0.15} big="1886" small="the first car, almost 20 years later" top={1190} />
          <FactCard t={t} from={word(tl, "electric", "1914", b.electric + 5.4) - 0.3} to={b.outro - 0.1} big="1914" small="first electric traffic light" top={1190} />
        </>
      )}
    />
  );
};
