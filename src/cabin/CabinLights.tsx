// "Why do planes turn the lights down to land?" in the plane-window-v3 pattern (docs/GUIDEBOOK.md):
// dusk approach over city lights, our airliner with warm windows and landing lights -> zoom into a window ->
// a bright cabin at seat height, the lights go dim (not for a nap: neck-pillow gag) -> "Wait… Wut?!" ->
// 2D: an eye whose pupil slowly opens in the dark -> back in the dim cabin: low along the aisle, the floor
// path lights lead to the EXIT sign through a light haze -> a window shade slides up: the wing outside ->
// hologram top view: the crew picks the safe side -> touchdown on a lit runway at dusk -> end card.
// Safe wording: dimming is what crews do for safety (not called an FAA/EASA rule). Calm: no crash imagery.
// Units: exterior in plane scene units (M_PER_UNIT), cabin in METRES.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { AIRPLANE, BlenderAirplane, M_PER_UNIT } from "../common/airplane3d";
import { HOLO } from "../common/env";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, logZoom, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "night" | "dim" | "tease" | "sting" | "eyes" | "path" | "shade" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  night: beatOf(tl, "night"),
  dim: beatOf(tl, "dim"),
  tease: beatOf(tl, "tease"),
  sting: beatOf(tl, "sting"),
  eyes: beatOf(tl, "eyes"),
  path: beatOf(tl, "path"),
  shade: beatOf(tl, "shade"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

// ---------------- worlds and cuts ----------------
export const XF = 0.32;
type World = "ext" | "cabin" | "eye" | "aisle" | "shade" | "safe" | "ext2";
export const cuts = (b: B, tl: Timeline) => ({
  toCabin: b.dim - 0.45,
  toEye: b.sting + 0.45,
  toAisle: b.path - 0.15,
  toShade: b.shade - 0.15,
  toSafe: word(tl, "shade", "crew", b.shade + 4.2) - 0.35,
  toExt2: b.outro - 0.35,
});
const segments = (b: B, tl: Timeline): { w: World; a: number }[] => {
  const c = cuts(b, tl);
  return [
    { w: "ext", a: -1 },
    { w: "cabin", a: c.toCabin },
    { w: "eye", a: c.toEye },
    { w: "aisle", a: c.toAisle },
    { w: "shade", a: c.toShade },
    { w: "safe", a: c.toSafe },
    { w: "ext2", a: c.toExt2 },
  ];
};
const worldAt = (t: number, b: B, tl: Timeline): World => {
  let w: World = "ext";
  for (const x of segments(b, tl)) if (t >= x.a) w = x.w;
  return w;
};

const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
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

// ---------------- dusk sky + city lights ----------------
const DuskSky: React.FC = () => {
  const dome = useMemo(() => {
    const g = new THREE.SphereGeometry(150, 48, 32);
    const top = new THREE.Color("#1D2F6E"), mid = new THREE.Color("#4D63B0"), hor = new THREE.Color("#F6A983"), below = new THREE.Color("#2A2F55");
    const pos = g.attributes.position;
    const cols: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 150;
      const c = y > 0.1 ? mid.clone().lerp(top, Math.min(1, (y - 0.1) / 0.5)) : y > -0.02 ? hor.clone().lerp(mid, (y + 0.02) / 0.12) : hor.clone().lerp(below, Math.min(1, (-y - 0.02) * 6));
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    return g;
  }, []);
  const stars = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = rand(i) * Math.PI * 2, e = 0.25 + rand(i + 9) * 1.2;
      p.push(Math.cos(a) * Math.cos(e) * 140, Math.sin(e) * 140, Math.sin(a) * Math.cos(e) * 140);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    return g;
  }, []);
  return (
    <>
      <mesh geometry={dome}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color="#FFFFFF" size={0.6} sizeAttenuation transparent opacity={0.7} depthWrite={false} />
      </points>
      <hemisphereLight args={["#9DB0E8", "#3A3550", 0.75]} />
      <directionalLight position={[-30, 6, 18]} intensity={1.5} color="#FFC199" />
      <directionalLight position={[20, 25, -10]} intensity={0.45} color="#AFC4FF" />
    </>
  );
};
const CityLights: React.FC<{ y: number; shift: number; spread?: number; count?: number }> = ({ y, shift, spread = 420, count = 5200 }) => {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p: number[] = [], col: number[] = [];
    const warm = new THREE.Color("#FFC56E"), white = new THREE.Color("#FFF3DA"), blue = new THREE.Color("#9FD3FF");
    for (let i = 0; i < count; i++) {
      // streets: points snap to a loose grid so the city reads as roads and blocks
      const gx = Math.round((rand(i) - 0.5) * spread / 6) * 6 + (rand(i + 3) - 0.5) * (rand(i + 5) > 0.5 ? 6 : 0.6);
      const gz = Math.round((rand(i + 1) - 0.5) * spread / 6) * 6 + (rand(i + 4) - 0.5) * (rand(i + 5) > 0.5 ? 0.6 : 6);
      p.push(gx, 0, gz);
      const c = rand(i + 7) < 0.6 ? warm : rand(i + 7) < 0.9 ? white : blue;
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, [spread, count]);
  return (
    <group position={[-(shift % 60), y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <planeGeometry args={[spread * 1.4, spread * 1.4]} />
        <meshBasicMaterial color="#232845" />
      </mesh>
      <points geometry={geo}>
        <pointsMaterial vertexColors size={0.55} sizeAttenuation transparent opacity={0.95} depthWrite={false} />
      </points>
    </group>
  );
};

// ---------------- exterior: dusk approach, zoom into a window ----------------
const WIN_R = 1.894 / M_PER_UNIT;
const WIN_X = AIRPLANE.windowXs[16];
export const WIN = V(WIN_X, AIRPLANE.windowY, WIN_R);
const WIN_N = V(0, 0.15, 1).normalize();
const PITCH = 0.05; // nose slightly up on the approach
const planeWorld = (v: THREE.Vector3) => v.clone().applyEuler(new THREE.Euler(0, 0, PITCH));

export const Exterior: React.FC<{ t: number; b: B }> = ({ t }) => (
  <>
    <DuskSky />
    <CityLights y={-40} shift={t * 9} />
    <group rotation={[0, 0, PITCH]} position={[0, Math.sin(t * 0.7) * 0.05, 0]}>
      <BlenderAirplane controls={{ gear: 0, flaps: 0.8, slats: 1 }} fanSpin={t * 5} night={{ windows: 1, landing: 1, nav: 1, beacon: Math.sin(t * 6) > 0.6 ? 1 : 0.05 }} />
    </group>
  </>
);
const extPose = (b: B, tl: Timeline) => {
  const c = cuts(b, tl);
  const w = planeWorld(WIN);
  const n = planeWorld(WIN_N);
  const keys = movesToKeys({ pos: V(13, -2.2, 16), target: V(0.5, -0.4, 0), fov: 40 }, [
    { from: 0, to: b.night, pos: V(9, -1.2, 13), target: V(0.8, -0.2, 0) },
    { from: b.night, to: b.night + 1.0, pos: w.clone().add(V(-2.6, 1.0, 6.2)), target: w.clone().add(V(0.6, 0, 0)), ease: Easing.inOut(Easing.cubic) },
  ]);
  const zs = b.night + 1.0, ze = c.toCabin + XF;
  return (t: number): Pose => {
    if (t <= zs) return { ...float(keysPose(t, keys), t), fov: 40 };
    const base = float(keysPose(zs, keys), zs);
    const u = prog(t, zs, ze, Easing.bezier(0.42, 0, 0.7, 0.75));
    const pos = logZoom(w, base.pos, 0.09, n, u);
    const target = base.target.clone().lerp(w, Easing.bezier(0.3, 0, 0.3, 1)(Math.min(1, u * 1.5)));
    return { pos, target, fov: 40 };
  };
};

// ---------------- exterior 2: touchdown on a lit runway ----------------
const GROUND = -AIRPLANE.groundY; // lifts the plane so its wheels sit on y = 0
const Runway: React.FC = () => {
  const lights = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p: number[] = [], col: number[] = [];
    const white = new THREE.Color("#FFF4D6"), green = new THREE.Color("#5CFF8A"), amber = new THREE.Color("#FFC44D");
    for (let x = -160; x <= 160; x += 6) for (const z of [-4.2, 4.2]) {
      p.push(x, 0.08, z);
      const c = x > 120 ? amber : white;
      col.push(c.r, c.g, c.b);
    }
    for (let z = -4.2; z <= 4.2; z += 1.2) {
      p.push(-162, 0.08, z);
      col.push(green.r, green.g, green.b);
    }
    // approach light bars before the threshold
    for (let x = -230; x < -165; x += 6) for (let z = -1.2; z <= 1.2; z += 0.6) {
      p.push(x, 0.2, z);
      col.push(white.r, white.g, white.b);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, []);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[900, 900]} />
        <meshBasicMaterial color="#1F2740" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[340, 9]} />
        <meshBasicMaterial color="#3A4152" />
      </mesh>
      {new Array(40).fill(0).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-160 + i * 8.4, 0.01, 0]}>
          <planeGeometry args={[4, 0.18]} />
          <meshBasicMaterial color="#E9ECF1" />
        </mesh>
      ))}
      <points geometry={lights}>
        <pointsMaterial vertexColors size={0.45} sizeAttenuation depthWrite={false} />
      </points>
    </>
  );
};
export const Exterior2: React.FC<{ t: number; b: B; from: number }> = ({ t, b, from }) => {
  // descend and touch down about 1.6 s in, then roll on
  const k = prog(t, from - 0.4, from + 1.6, Easing.out(Easing.quad));
  const alt = 3.2 * (1 - k);
  const x = -16 + (t - from) * 9 - 3 * prog(t, from + 1.6, b.end + 2);
  return (
    <>
      <DuskSky />
      <CityLights y={-0.3} shift={0} spread={600} count={2600} />
      <group position={[0, 0, -60]}>
        <Runway />
      </group>
      <group position={[0, 0, 0]}>
        <Runway />
      </group>
      <group position={[x, GROUND + alt, 0]} rotation={[0, 0, 0.06 * (1 - k * 0.7)]}>
        <BlenderAirplane controls={{ gear: 0, flaps: 1, slats: 1, spoilers: prog(t, from + 1.6, from + 2.0) }} fanSpin={t * 4} night={{ windows: 0.5, landing: 1, nav: 1, beacon: Math.sin(t * 6) > 0.6 ? 1 : 0.05 }} />
      </group>
    </>
  );
};
const ext2Pose = (b: B, tl: Timeline) => {
  const from = cuts(b, tl).toExt2;
  return (t: number): Pose => {
    const u = prog(t, from - XF, from + 3.5, Easing.out(Easing.cubic));
    const pos = V(1 + 3 * u, 3.4 - 0.8 * u, 46 - 6 * u);
    const target = V(-4 + 5 * u, 2.6 - 0.6 * u, 0);
    return { ...float({ pos, target }, t, 0.03), fov: 40 };
  };
};

// ---------------- the cabin at night (metres) ----------------
// looking forward (-z). Seats 3+3, rows 0.81 m. Front bulkhead with the EXIT sign, exit door on the left.
export const ROWS = new Array(9).fill(0).map((_, i) => 0.6 - i * 0.81);
export const FRONT_Z = -7.0;
export const EXIT_SIGN = V(0, 2.02, FRONT_Z + 0.03);
export const EXIT_DOOR = V(-1.72, 1.05, FRONT_Z + 0.55);
export const PILLOW = V(0.45, 0.6, ROWS[0] - 0.02);
export const SHADE_WIN = V(1.94, 1.2, ROWS[3] + 0.1);
export const seatGeoms = () => ({
  cushion: roundedBoxGeometry(0.44, 0.12, 0.46, 0.04),
  back: roundedBoxGeometry(0.44, 0.74, 0.12, 0.05),
  head: roundedBoxGeometry(0.4, 0.18, 0.02, 0.01),
  arm: roundedBoxGeometry(0.05, 0.06, 0.42, 0.02),
  pillow: new THREE.TorusGeometry(0.1, 0.045, 14, 32, Math.PI * 1.55),
});
export const Seat: React.FC<{ g: ReturnType<typeof seatGeoms>; x: number; z: number }> = ({ g, x, z }) => (
  <group position={[x, 0, z]}>
    <mesh geometry={g.cushion} position={[0, 0.45, 0.02]}>
      <meshStandardMaterial color="#33508F" roughness={0.85} />
    </mesh>
    <mesh geometry={g.back} position={[0, 0.86, 0.25]} rotation={[-0.12, 0, 0]}>
      <meshStandardMaterial color="#33508F" roughness={0.85} />
    </mesh>
    <mesh geometry={g.head} position={[0, 1.12, 0.2]} rotation={[-0.12, 0, 0]}>
      <meshStandardMaterial color="#F4F1EC" roughness={0.9} />
    </mesh>
    <mesh geometry={g.arm} position={[0.245, 0.62, 0.05]}>
      <meshStandardMaterial color="#C9CDD4" roughness={0.5} />
    </mesh>
  </group>
);
// outside views painted into the windows: night city (cabin) and the wing at dusk (shade shot)
export const nightWindowTex = () =>
  canvasTex(256, 360, (g) => {
    const sky = g.createLinearGradient(0, 40, 0, 320);
    sky.addColorStop(0, "#22336F");
    sky.addColorStop(0.6, "#5465AD");
    sky.addColorStop(1, "#E89C7E");
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 360);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = rand(i) > 0.4 ? "#FFD27A" : "#FFFFFF";
      g.fillRect(40 + rand(i + 1) * 176, 250 + rand(i + 2) * 70, 2.5, 2.5);
    }
  });
export const wingViewTex = () =>
  canvasTex(512, 720, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 720);
    sky.addColorStop(0, "#2A3D80");
    sky.addColorStop(0.55, "#6A74B8");
    sky.addColorStop(0.8, "#F2A383");
    sky.addColorStop(1, "#3A3A62");
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 720);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = rand(i) > 0.4 ? "#FFD27A" : "#FFFFFF";
      g.fillRect(rand(i + 1) * 512, 600 + rand(i + 2) * 110, 3, 3);
    }
    // wing seen from a window behind it, with the engine below and the green nav light at the tip
    g.fillStyle = "#C9CFD9";
    g.beginPath();
    g.moveTo(0, 470);
    g.lineTo(512, 400);
    g.lineTo(512, 438);
    g.lineTo(0, 545);
    g.closePath();
    g.fill();
    g.fillStyle = "#A8B0BE";
    g.beginPath();
    g.moveTo(0, 530);
    g.lineTo(512, 432);
    g.lineTo(512, 440);
    g.lineTo(0, 545);
    g.fill();
    g.fillStyle = "#B9C0CC";
    g.beginPath();
    g.roundRect(70, 520, 170, 92, 40);
    g.fill();
    g.fillStyle = "#2B3140";
    g.beginPath();
    g.ellipse(232, 566, 14, 40, 0, 0, Math.PI * 2);
    g.fill();
    const glow = g.createRadialGradient(470, 410, 0, 470, 410, 40);
    glow.addColorStop(0, "rgba(90,255,140,1)");
    glow.addColorStop(1, "rgba(90,255,140,0)");
    g.fillStyle = glow;
    g.fillRect(420, 360, 100, 100);
  });
export const exitSignTex = () =>
  canvasTex(512, 200, (g) => {
    g.fillStyle = "#0E2A1C";
    g.beginPath();
    g.roundRect(0, 0, 512, 200, 24);
    g.fill();
    g.fillStyle = "#43F08A";
    g.font = "700 120px Fredoka";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("EXIT", 300, 106);
    // running figure
    g.lineWidth = 14;
    g.strokeStyle = "#43F08A";
    g.lineCap = "round";
    g.beginPath();
    g.arc(92, 46, 16, 0, Math.PI * 2);
    g.fillStyle = "#43F08A";
    g.fill();
    g.beginPath();
    g.moveTo(88, 70);
    g.lineTo(76, 120);
    g.lineTo(104, 158);
    g.moveTo(76, 120);
    g.lineTo(50, 160);
    g.moveTo(86, 84);
    g.lineTo(118, 100);
    g.moveTo(86, 84);
    g.lineTo(58, 96);
    g.stroke();
  });

export type CabinMode = "cabin" | "aisle" | "shade" | "door";
// 1 = bright cabin, 0 = dimmed for landing
export const litAt = (t: number, b: B, tl: Timeline) => {
  const d = word(tl, "dim", "dim", b.dim + 1.2);
  return 1 - prog(t, d - 0.3, d + 0.5, Easing.inOut(Easing.sin));
};
export const Cabin: React.FC<{ t: number; b: B; tl: Timeline; mode: CabinMode; lit?: number; pillow?: boolean; chaseFrom?: number; hazeAt?: number; shadeAt?: number }> = ({ t, b, tl, mode, lit: litIn, pillow = true, chaseFrom, hazeAt, shadeAt }) => {
  const g = useMemo(seatGeoms, []);
  const tex = useMemo(() => ({ win: nightWindowTex(), wing: wingViewTex(), exit: exitSignTex() }), []);
  const doorG = useMemo(() => roundedBoxGeometry(0.9, 1.75, 0.06, 0.06), []);
  // 1 = bright cabin, 0 = dimmed for landing
  const lit = litIn ?? (mode === "cabin" ? litAt(t, b, tl) : 0);
  const path = mode === "aisle" || mode === "door" ? 1 : mode === "shade" ? 0.6 : 0.55 * (1 - lit);
  const chase = mode === "aisle" || mode === "door" ? (t - (chaseFrom ?? b.path)) * 1.6 : -10;
  const hz = hazeAt ?? word(tl, "path", "smoke", b.path + 3.0);
  const haze = mode === "aisle" && hazeAt !== -1 ? prog(t, hz - 0.4, hz + 0.6) : 0;
  const sa = shadeAt ?? b.shade + 0.6;
  const shadeUp = mode === "shade" ? prog(t, sa, sa + 0.9, Easing.inOut(Easing.cubic)) : 0;
  const ceil = 0.12 + 1.9 * lit;
  return (
    <>
      {haze > 0 ? <fogExp2 attach="fog" args={["#3B4560", 0.09 * haze]} /> : null}
      <ambientLight intensity={0.1 + 0.18 * lit} color={lit > 0.5 ? "#FFFFFF" : "#8FA4E0"} />
      <hemisphereLight args={[lit > 0.5 ? "#FFF6E6" : "#7F95D8", "#2C3350", 0.2 + 0.3 * lit]} />
      {[-0.4, -3.6, -6.4].map((z) => (
        <pointLight key={z} position={[0, 2.1, z]} intensity={ceil} distance={7} color={lit > 0.3 ? "#FFF2DD" : "#9FB4FF"} />
      ))}
      {/* low glow from the floor path lights */}
      <pointLight position={[0, 0.15, -1.5]} intensity={0.35 * path} distance={4} color="#FFD9A0" />
      <pointLight position={[0, 0.15, -5]} intensity={0.35 * path} distance={4} color="#FFD9A0" />
      <pointLight position={EXIT_SIGN.clone().add(V(0, -0.2, 0.4)).toArray()} intensity={0.5} distance={3} color="#43F08A" />
      {/* shell, floor, ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.05, -3]}>
        <cylinderGeometry args={[1.98, 1.98, 14, 48, 1, true]} />
        <meshStandardMaterial color="#E2DACD" roughness={0.9} side={THREE.BackSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -3]}>
        <planeGeometry args={[4, 14]} />
        <meshStandardMaterial color="#4E5B7C" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -3]}>
        <planeGeometry args={[0.5, 14]} />
        <meshStandardMaterial color="#64708F" roughness={1} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.28, -3]}>
        <planeGeometry args={[1.6, 14]} />
        <meshStandardMaterial color="#F7F4EE" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* ceiling light strip: warm white when lit, a soft blue night glow when dimmed */}
      <mesh position={[0, 2.26, -3]}>
        <boxGeometry args={[0.14, 0.02, 13]} />
        <meshStandardMaterial color="#DDE8F5" emissive={lit > 0.3 ? "#FFF1D6" : "#6F8CFF"} emissiveIntensity={0.25 + 1.4 * lit} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 1.25, 1.98, -3.2]}>
            <boxGeometry args={[0.72, 0.44, 8.6]} />
            <meshStandardMaterial color="#F2EFE9" roughness={0.6} />
          </mesh>
          {/* reading-light strip under the bins */}
          <mesh position={[s * 0.92, 1.76, -3.2]}>
            <boxGeometry args={[0.04, 0.02, 8.6]} />
            <meshStandardMaterial color="#DDE8F5" emissive="#9FB4FF" emissiveIntensity={0.4 + 0.6 * lit} />
          </mesh>
        </group>
      ))}
      {/* windows with shades */}
      {ROWS.map((z, i) =>
        [-1, 1].map((s) => {
          const hero = mode === "shade" && s === 1 && i === 3;
          const down = hero ? 1 - shadeUp : 0;
          return (
            <group key={`w${i}${s}`} position={[s * 1.945, 1.2, z + 0.1]} rotation={[0, -s * Math.PI / 2, 0]}>
              <mesh>
                <planeGeometry args={[0.27, 0.38]} />
                <meshStandardMaterial map={hero ? tex.wing : tex.win} emissive="#FFFFFF" emissiveMap={hero ? tex.wing : tex.win} emissiveIntensity={0.55} roughness={0.4} />
              </mesh>
              {/* window surround */}
              <mesh position={[0, 0, 0.004]}>
                <ringGeometry args={[0.2, 0.26, 40]} />
                <meshStandardMaterial color="#EDE7DC" roughness={0.8} />
              </mesh>
              {/* the shade, sliding down from the top */}
              {down > 0.01 ? (
                <mesh position={[0, 0.19 - 0.19 * down, 0.006]} scale={[1, down, 1]}>
                  <planeGeometry args={[0.29, 0.38]} />
                  <meshStandardMaterial color="#E9E3D7" roughness={0.85} />
                </mesh>
              ) : null}
            </group>
          );
        }),
      )}
      {/* seats, 3 + 3 */}
      {ROWS.map((z, i) => [-1.45, -0.95, -0.45, 0.45, 0.95, 1.45].map((x) => <Seat key={`${i}${x}`} g={g} x={x} z={z} />))}
      {/* a neck pillow on the seat in front (the "nap" gag) */}
      <mesh visible={pillow} geometry={g.pillow} position={PILLOW.toArray()} rotation={[-Math.PI / 2 + 0.35, 0, Math.PI * 0.72]}>
        <meshStandardMaterial color="#9C8CE0" roughness={0.95} />
      </mesh>
      {/* floor path lights along both sides of the aisle, a soft chase towards the exit */}
      {[-0.27, 0.27].map((x) =>
        new Array(46).fill(0).map((_, i) => {
          const z = 1.5 - i * 0.18;
          const wave = chase > -5 ? 0.5 + 0.5 * Math.max(0, Math.cos((i * 0.18 - chase * 1.2) * 1.4)) : 0.6;
          return (
            <mesh key={`${x}${i}`} position={[x, 0.012, z]}>
              <boxGeometry args={[0.03, 0.012, 0.09]} />
              <meshStandardMaterial color="#FFE7B8" emissive="#FFC873" emissiveIntensity={path * (0.6 + 1.6 * wave)} />
            </mesh>
          );
        }),
      )}
      {/* front bulkhead with the EXIT sign, and the exit door on the left */}
      <mesh position={[0, 1.2, FRONT_Z]}>
        <planeGeometry args={[4, 2.6]} />
        <meshStandardMaterial color="#D9D2C5" roughness={0.9} />
      </mesh>
      <mesh position={EXIT_SIGN.toArray()}>
        <planeGeometry args={[0.46, 0.18]} />
        <meshStandardMaterial map={tex.exit} emissive="#FFFFFF" emissiveMap={tex.exit} emissiveIntensity={1.1} />
      </mesh>
      <group position={EXIT_DOOR.toArray()} rotation={[0, Math.PI / 2 - 0.12, 0]}>
        <mesh geometry={doorG}>
          <meshStandardMaterial color="#CDD2DB" roughness={0.55} />
        </mesh>
        <mesh position={[0.18, 0.05, 0.04]}>
          <boxGeometry args={[0.22, 0.05, 0.04]} />
          <meshStandardMaterial color="#C42A22" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.98, 0.02]}>
          <planeGeometry args={[0.4, 0.15]} />
          <meshStandardMaterial map={tex.exit} emissive="#FFFFFF" emissiveMap={tex.exit} emissiveIntensity={1.1} />
        </mesh>
      </group>
    </>
  );
};
const cabinPose = (b: B, tl: Timeline, mode: CabinMode) => {
  const c = cuts(b, tl);
  // in from the window, then seat height looking across the cabin and up at the ceiling lights
  const keys = movesToKeys({ pos: V(1.55, 1.2, ROWS[2] + 0.25), target: V(1.95, 1.2, ROWS[2] + 0.1), fov: 40 }, [
    { from: c.toCabin - XF, to: c.toCabin + 1.2, pos: V(0.1, 1.62, 2.2), target: V(-0.35, 1.45, -4.5), ease: Easing.out(Easing.cubic) },
    { from: c.toCabin + 1.2, to: b.tease, pos: V(0.05, 1.6, 1.7), target: V(-0.3, 1.5, -4.5) },
    // down onto the neck pillow on the aisle seat: not for a nap
    { from: b.tease, to: b.tease + 1.2, pos: V(-0.02, 1.32, ROWS[0] - 0.55), target: PILLOW.clone(), ease: Easing.inOut(Easing.cubic) },
  ]);
  const aisle = movesToKeys({ pos: V(0.0, 0.42, 1.8), target: V(0, 0.3, -6), fov: 40 }, [
    { from: c.toAisle - XF, to: b.path + 2.2, pos: V(0.0, 0.5, 0.6), target: V(0, 0.4, -6.5) },
    { from: b.path + 2.2, to: c.toShade + XF, pos: V(0.05, 1.1, -3.6), target: EXIT_SIGN.clone().add(V(0, -0.3, 0)), ease: Easing.inOut(Easing.cubic) },
  ]);
  const shade = movesToKeys({ pos: V(1.0, 1.3, SHADE_WIN.z + 0.9), target: SHADE_WIN.clone(), fov: 40 }, [
    { from: c.toShade - XF, to: c.toSafe + XF, pos: V(1.5, 1.24, SHADE_WIN.z + 0.42), target: SHADE_WIN.clone() },
  ]);
  return (t: number): Pose => {
    const k = mode === "shade" ? shade : mode === "aisle" ? aisle : keys;
    const p = float(keysPose(t, k), t, 0.12);
    const sh = interpolate(t, [b.sting, b.sting + 0.1, b.sting + 0.7], [0, 0.025, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    p.pos.x += Math.sin(t * 61) * sh;
    p.pos.y += Math.cos(t * 83) * sh;
    return { pos: p.pos, target: p.target, fov: 40 };
  };
};

// ---------------- 2D: the eye in the dark ----------------
export const Eye2D: React.FC<{ t: number; b: B; tl: Timeline; darkAt?: number }> = ({ t, b, tl, darkAt }) => {
  const dark = darkAt ?? word(tl, "eyes", "need", b.eyes + 1.2) - 0.1;
  const dk = prog(t, dark - 0.2, dark + 0.3);
  const open = prog(t, dark + 0.2, dark + 2.6, Easing.inOut(Easing.sin)); // slow: that's the point
  const pupil = 34 + 62 * open;
  const bg = `rgb(${Math.round(244 - 230 * dk)},${Math.round(241 - 215 * dk)},${Math.round(236 - 180 * dk)})`;
  const eyeIn = prog(t, b.eyes - 0.5, b.eyes - 0.1, Easing.out(Easing.back(1.4)));
  const ring = open;
  const pill = (x: number, y: number, text: string, color: string, o: number) =>
    o > 0 ? (
      <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%,-50%)", opacity: o, fontFamily: FONT, fontWeight: 700, fontSize: 46, color: "#fff", background: color, padding: "10px 28px", borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 10px 26px rgba(0,0,0,0.25)" }}>{text}</div>
    ) : null;
  return (
    <AbsoluteFill style={{ backgroundColor: bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <g transform={`translate(540,930) scale(${0.6 + 0.4 * eyeIn})`} opacity={eyeIn}>
          {/* adjusting ring */}
          <circle r={330} fill="none" stroke={dk > 0.5 ? "#2B3D6B" : "#E3DDD2"} strokeWidth={18} />
          <circle r={330} fill="none" stroke={C.orange} strokeWidth={18} strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 330 * ring} 9999`} transform="rotate(-90)" opacity={dk} />
          {/* eye */}
          <path d="M -280 0 C -160 -175 160 -175 280 0 C 160 175 -160 175 -280 0 Z" fill="#FFFFFF" stroke={C.midnight} strokeWidth={12} />
          <circle r={120} fill="#3C7DD9" />
          <circle r={120} fill="none" stroke="#235BAE" strokeWidth={14} />
          {new Array(24).fill(0).map((_, i) => (
            <line key={i} x1={Math.cos((i / 24) * Math.PI * 2) * (pupil + 8)} y1={Math.sin((i / 24) * Math.PI * 2) * (pupil + 8)} x2={Math.cos((i / 24) * Math.PI * 2) * 112} y2={Math.sin((i / 24) * Math.PI * 2) * 112} stroke="#6FA4EC" strokeWidth={5} />
          ))}
          <circle r={pupil} fill="#0B1020" />
          <circle cx={-40} cy={-46} r={22} fill="#FFFFFF" opacity={0.9} />
          {/* eyelashes */}
          {[-170, -95, -20, 55, 130].map((x, i) => (
            <line key={i} x1={x * 1.05} y1={-118 + Math.abs(x) * 0.18} x2={x * 1.18} y2={-170 + Math.abs(x) * 0.12} stroke={C.midnight} strokeWidth={10} strokeLinecap="round" />
          ))}
        </g>
        {/* the light switch: bright cabin -> dark */}
        <g transform="translate(540,1330)" opacity={eyeIn}>
          <rect x={-70} y={-46} width={140} height={92} rx={46} fill={dk > 0.5 ? "#1C2847" : "#E6E0D5"} stroke={dk > 0.5 ? "#4C5F92" : "#CFC7B8"} strokeWidth={6} />
          <circle cx={-24 + 48 * dk} cy={0} r={34} fill={dk > 0.5 ? "#6F8CFF" : "#FFC56E"} />
        </g>
      </svg>
      {pill(540, 470, dk > 0.5 ? "eyes adjusting…" : "bright cabin", dk > 0.5 ? "#2B3D6B" : "#C08A2E", eyeIn)}
      {pill(540, 1460, "takes time", C.orange, prog(t, dark + 1.4, dark + 1.8))}
    </AbsoluteFill>
  );
};

// ---------------- 2D hologram: the crew picks the safe side ----------------
export const Safe2D: React.FC<{ t: number; from: number; quick?: boolean }> = ({ t, from, quick = false }) => {
  const q = quick ? 0.5 : 0; // v2: show the trouble and the safe side sooner
  const sIn = prog(t, from - 0.2, from + 0.4, Easing.out(Easing.cubic));
  const hz = prog(t, from + 0.4 - q * 0.4, from + 0.9 - q * 0.6);
  const ok = prog(t, from + 1.0 - q, from + 1.4 - q, Easing.out(Easing.back(1.6)));
  const pulse = 0.6 + 0.4 * Math.sin(t * 6);
  const doors = [-330, -40, 330]; // y positions along the fuselage (nose up)
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="sgrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
          </pattern>
          <radialGradient id="svig" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#163266" />
            <stop offset="100%" stopColor={HOLO.bg} />
          </radialGradient>
          <radialGradient id="haz" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={C.orange} stopOpacity={0.75} />
            <stop offset="100%" stopColor={C.orange} stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#svig)" />
        <rect width={1080} height={1920} fill="url(#sgrid)" />
        <g transform={`translate(540,980) scale(${0.85 + 0.15 * sIn})`} opacity={sIn}>
          {/* top view: fuselage, wings, tail (nose up) */}
          <path d="M 0 -560 C 60 -540 70 -470 70 -400 L 70 430 C 70 480 40 540 0 560 C -40 540 -70 480 -70 430 L -70 -400 C -70 -470 -60 -540 0 -560 Z" fill={HOLO.fill} fillOpacity={0.35} stroke={HOLO.line} strokeWidth={6} />
          <path d="M 70 -80 L 430 90 L 430 140 L 70 70 Z M -70 -80 L -430 90 L -430 140 L -70 70 Z" fill={HOLO.fill} fillOpacity={0.3} stroke={HOLO.line} strokeWidth={5} strokeLinejoin="round" />
          <path d="M 60 400 L 190 480 L 190 510 L 60 480 Z M -60 400 L -190 480 L -190 510 L -60 480 Z" fill={HOLO.fill} fillOpacity={0.3} stroke={HOLO.line} strokeWidth={4} />
          <rect x={200} y={0} width={60} height={120} rx={26} fill={HOLO.fill} fillOpacity={0.4} stroke={HOLO.line} strokeWidth={4} />
          <rect x={-260} y={0} width={60} height={120} rx={26} fill={HOLO.fill} fillOpacity={0.4} stroke={HOLO.line} strokeWidth={4} />
          {/* trouble outside the right side: a soft orange glow by the engine */}
          <circle cx={300} cy={70} r={170 * hz} fill="url(#haz)" opacity={pulse} />
          {/* doors */}
          {doors.map((y) =>
            [-1, 1].map((s) => {
              const safe = s < 0;
              const col = !ok ? HOLO.line : safe ? "#4BE38A" : "#FF6B5C";
              return (
                <g key={`${y}${s}`}>
                  <rect x={s * 70 - 14} y={y - 34} width={28} height={68} rx={8} fill={col} opacity={0.95} />
                  {safe && ok > 0 ? (
                    <g opacity={ok}>
                      <path d={`M ${-100} ${y} L ${-190 - 40 * Math.sin(t * 5 + y)} ${y}`} stroke="#4BE38A" strokeWidth={14} strokeLinecap="round" />
                      <path d={`M ${-190 - 40 * Math.sin(t * 5 + y)} ${y} l 30 -24 M ${-190 - 40 * Math.sin(t * 5 + y)} ${y} l 30 24`} stroke="#4BE38A" strokeWidth={14} strokeLinecap="round" />
                    </g>
                  ) : null}
                  {!safe && ok > 0 ? <path d={`M ${100} ${y - 22} l 44 44 M ${144} ${y - 22} l -44 44`} stroke="#FF6B5C" strokeWidth={12} strokeLinecap="round" opacity={ok} /> : null}
                </g>
              );
            }),
          )}
        </g>
      </svg>
      {ok > 0 ? (
        <div style={{ position: "absolute", left: 200, top: 1640, transform: `translate(-50%,-50%) scale(${0.7 + 0.3 * ok})`, opacity: ok, fontFamily: FONT, fontWeight: 700, fontSize: 48, color: C.midnight, background: "#4BE38A", padding: "10px 30px", borderRadius: 999, whiteSpace: "nowrap" }}>safe side</div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------------- compositing ----------------
export const Layer: React.FC<{ opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>{children}</AbsoluteFill>
);
const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b, tl);
  const c = cuts(b, tl);
  const ePose = useMemo(() => extPose(b, tl), [b, tl]);
  const cPoses = useMemo(() => ({ cabin: cabinPose(b, tl, "cabin"), aisle: cabinPose(b, tl, "aisle"), shade: cabinPose(b, tl, "shade") }), [b, tl]);
  const e2Pose = useMemo(() => ext2Pose(b, tl), [b, tl]);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => {
    if (w === "ext")
      return (
        <SceneCanvas pose={ePose} env={0.12}>
          <Exterior t={t} b={b} />
        </SceneCanvas>
      );
    if (w === "ext2")
      return (
        <SceneCanvas pose={e2Pose} env={0.12}>
          <Exterior2 t={t} b={b} from={c.toExt2} />
        </SceneCanvas>
      );
    if (w === "cabin" || w === "aisle" || w === "shade")
      return (
        <SceneCanvas pose={cPoses[w]} env={w === "cabin" ? 0.05 + 0.3 * litAt(t, b, tl) : 0.06}>
          <Cabin t={t} b={b} tl={tl} mode={w} />
        </SceneCanvas>
      );
    if (w === "eye") return <Eye2D t={t} b={b} tl={tl} />;
    return <Safe2D t={t} from={c.toSafe} />;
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
        const back = s.w === "ext2" || segs[i + 1]?.w === "ext2";
        const scale = leaving ? (back ? 1 - 0.2 * kout : 1 + 0.3 * kout) : arriving ? (back ? 1.25 - 0.25 * kin : 0.92 + 0.08 * kin) : 1;
        const blur = leaving ? 9 * bell(kout) : arriving ? 7 * bell(kin) : 0;
        return (
          <Layer key={s.w} opacity={kin} scale={scale} blur={blur}>
            {render(s.w)}
          </Layer>
        );
      })}
      <AbsoluteFill style={{ backgroundColor: "#F4FAFF", opacity: 0.16 * bloom, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const NapPill: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const o = prog(t, from, from + 0.3) * (1 - prog(t, to - 0.3, to));
  const x = prog(t, from + 0.7, from + 1.0, Easing.out(Easing.back(1.8)));
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 540, top: 1250, transform: "translate(-50%,-50%)", opacity: o }}>
      <div style={{ position: "relative", fontFamily: FONT, fontWeight: 700, fontSize: 64, color: C.midnight, background: "#FFFFFF", padding: "12px 40px", borderRadius: 999, boxShadow: "0 12px 30px rgba(0,0,0,0.3)" }}>
        nap time? 😴
        <svg width={360} height={120} style={{ position: "absolute", left: "50%", top: "50%", transform: `translate(-50%,-50%) scale(${x})` }} viewBox="0 0 360 120">
          <path d="M 20 100 L 340 20" stroke="#E23B45" strokeWidth={16} strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
};

export const CabinLights: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const c = cuts(b, tl);
  const ePose = useMemo(() => extPose(b, tl), [b, tl]);
  const cPoses = useMemo(() => ({ cabin: cabinPose(b, tl, "cabin"), aisle: cabinPose(b, tl, "aisle"), shade: cabinPose(b, tl, "shade") }), [b, tl]);
  const e2Pose = useMemo(() => ext2Pose(b, tl), [b, tl]);
  const main = (t: number) => {
    const w = worldAt(t, b, tl);
    return w === "ext" ? ePose(t) : w === "ext2" ? e2Pose(t) : w === "cabin" || w === "aisle" || w === "shade" ? cPoses[w](t) : cPoses.cabin(t);
  };
  const dimW = word(tl, "dim", "dim", b.dim + 1.2);
  const glowW = word(tl, "path", "glowing", b.path + 4.2);
  const labels: PinnedLabel[] = [
    { from: b.dim + 0.1, to: dimW + 1.0, text: "cabin lights", at: () => V(-0.2, 2.2, -2.6) },
    { from: glowW - 0.2, to: c.toShade - 0.2, text: "floor path lights", at: () => V(0.27, 0.05, -2.2), accent: true },
    { from: glowW + 0.6, to: c.toShade - 0.2, text: "EXIT", at: () => EXIT_SIGN.clone().add(V(0.25, 0.1, 0)) },
    { from: b.shade + 0.3, to: c.toSafe - 0.2, text: "window shade", at: () => SHADE_WIN.clone().add(V(0, 0.2, 0)), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Why do planes turn", "the lights [down] to land?"]}
      question={["Will you notice it", "on your next flight?"]}
      labels={labels}
      extras={(t) => <NapPill t={t} from={b.tease + 0.5} to={c.toEye - 0.3} />}
    />
  );
};
