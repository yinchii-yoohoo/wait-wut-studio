// "5 things you didn't know about BMW" (5-facts series #1) in the plane-window-v3 pattern:
// a bright Munich street at street level, our unbadged hatchback (pearl white) passes a four-cylinder tower ->
// 1 the badge: a hologram propeller spins ("Wait… Wut?!"), stops, and Bavaria's blue-and-white lozenge flag waves
// (never the roundel) -> 2 a 1910s biplane climbs to 9,760 m -> 3 a tiny licence-built 1920s car ->
// 4 a bubble car's front door swings open with the steering wheel -> 5 back on the street, the camera rises up
// the four-cylinder tower -> end card. Units: METRES (city drawn at 1/4 scale so it fits the sky dome).
// Brand rule: no BMW logo, badge, grille or lamp graphics anywhere.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT } from "../brand/brand";
import { SAFE } from "../common/Captions";
import { DaySky, HOLO, HoloEnv } from "../common/env";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { BlenderHatchback } from "../common/hatchback3d";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "f1a" | "sting" | "f1b" | "f2" | "f3" | "f4" | "f5" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  f1a: beatOf(tl, "f1a"),
  sting: beatOf(tl, "sting"),
  f1b: beatOf(tl, "f1b"),
  f2: beatOf(tl, "f2"),
  f3: beatOf(tl, "f3"),
  f4: beatOf(tl, "f4"),
  f5: beatOf(tl, "f5"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

const XF = 0.32;
type World = "city" | "badge" | "plane" | "car" | "bubble" | "city2";
export const cuts = (b: B) => ({ toBadge: b.f1a + 0.9, toPlane: b.f2 - 0.15, toCar: b.f3 - 0.15, toBubble: b.f4 - 0.15, toCity2: b.f5 - 0.15 });
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "city", a: -1 },
    { w: "badge", a: c.toBadge },
    { w: "plane", a: c.toPlane },
    { w: "car", a: c.toCar },
    { w: "bubble", a: c.toBubble },
    { w: "city2", a: c.toCity2 },
  ];
};
const worldAt = (t: number, b: B): World => {
  let w: World = "city";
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

// ---------------- the city (real world) ----------------
const S = 0.25; // city scale
const TOWER = V(0, 0, -70); // metres, before scaling
const CAR_PAINT = "#ECEEF1"; // pearl white: not the blue (fuel) or red (traffic) car

/** Four-cylinder tower: four aluminium cylinders round a core, hung above a narrow podium (99.5 m). */
const Tower: React.FC = () => {
  const skin = useMemo(
    () =>
      canvasTex(256, 1024, (g) => {
        g.fillStyle = "#D9DEE4";
        g.fillRect(0, 0, 256, 1024);
        const floors = 22;
        for (let i = 0; i < floors; i++) {
          const y = (i / floors) * 1024;
          g.fillStyle = "#3D5267";
          g.fillRect(0, y + 14, 256, 22);
          g.fillStyle = "rgba(255,255,255,0.35)";
          g.fillRect(0, y + 14, 256, 3);
        }
        g.fillStyle = "#AEB6BF";
        g.fillRect(0, 500, 256, 30); // mid technical floor
      }, [3, 1]),
    [],
  );
  const H = 99.5;
  return (
    <group position={TOWER.toArray()}>
      <mesh position={[0, 7, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[8, 9, 14, 32]} />
        <meshStandardMaterial color="#C7CDD4" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, H / 2, 0]}>
        <cylinderGeometry args={[7, 7, H, 32]} />
        <meshStandardMaterial color="#BFC6CE" roughness={0.4} metalness={0.4} />
      </mesh>
      {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz], i) => (
        <group key={i} position={[sx * 10.5, 0, sz * 10.5]}>
          <mesh position={[0, 15 + (H - 18) / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[11, 11, H - 18, 48]} />
            <meshStandardMaterial map={skin} roughness={0.25} metalness={0.55} />
          </mesh>
          <mesh position={[0, H - 2.2, 0]}>
            <cylinderGeometry args={[11.4, 11.4, 2.2, 48]} />
            <meshStandardMaterial color="#B7BEC7" roughness={0.35} metalness={0.5} />
          </mesh>
        </group>
      ))}
      {/* roof "head" that the floors hang from */}
      <mesh position={[0, H + 0.8, 0]}>
        <cylinderGeometry args={[18, 18, 1.6, 48]} />
        <meshStandardMaterial color="#A9B1BA" roughness={0.4} metalness={0.5} />
      </mesh>
    </group>
  );
};

const City: React.FC<{ t: number; b: B; later?: boolean }> = ({ t, b, later }) => {
  const road = useMemo(
    () =>
      canvasTex(256, 256, (g) => {
        g.fillStyle = "#8E929A";
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 500; i++) {
          g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
          g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
      }, [30, 30]),
    [],
  );
  // the car glides along the street in front of the tower
  const drive = later ? -24 + (t - b.f5) * 6 : -14 + t * 7;
  return (
    <>
      <DaySky />
      <ambientLight intensity={0.45} />
      <directionalLight position={[-12, 18, 10]} intensity={1.4} color="#FFF0DA" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} />
      <group scale={S}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[600, 600]} />
          <meshStandardMaterial map={road} roughness={0.9} />
        </mesh>
        {/* pavement / plaza in front of the tower */}
        <mesh position={[0, 0.08, -40]} receiveShadow>
          <boxGeometry args={[400, 0.16, 40]} />
          <meshStandardMaterial color="#D6D1C6" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.08, 12]} receiveShadow>
          <boxGeometry args={[400, 0.16, 8]} />
          <meshStandardMaterial color="#D6D1C6" roughness={0.9} />
        </mesh>
        {[-60, -40, -20, 0, 20, 40, 60].map((x) => (
          <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, 0]}>
            <planeGeometry args={[6, 0.3]} />
            <meshStandardMaterial color="#F4F1EC" />
          </mesh>
        ))}
        {/* trees along the plaza */}
        {[-44, -30, -16, 16, 30, 44].map((x, i) => (
          <group key={x} position={[x, 0, -24]}>
            <mesh position={[0, 3, 0]} castShadow>
              <cylinderGeometry args={[0.35, 0.45, 6, 10]} />
              <meshStandardMaterial color="#8A6A4A" />
            </mesh>
            <mesh position={[0, 8, 0]} castShadow scale={[1, 1.15, 1]}>
              <sphereGeometry args={[4 + (i % 2), 18, 14]} />
              <meshStandardMaterial color={i % 2 ? "#7CC37F" : "#5DBB63"} roughness={0.85} />
            </mesh>
          </group>
        ))}
        {/* low generic blocks either side */}
        {[-95, -70, 70, 95].map((x, i) => (
          <mesh key={x} position={[x, 9 + (i % 2) * 3, -75]} castShadow receiveShadow>
            <boxGeometry args={[22, 18 + (i % 2) * 6, 26]} />
            <meshStandardMaterial color={["#E7DCCB", "#D9E3EC", "#EADFCF", "#DCE5EE"][i]} roughness={0.85} />
          </mesh>
        ))}
        <Tower />
        <group position={[drive, 0, 3.2]}>
          <BlenderHatchback controls={{ distance: drive }} paint={CAR_PAINT} />
        </group>
      </group>
    </>
  );
};
const cityPose = (b: B) => {
  // street level, low and looking up: the car crosses the frame with the tower behind
  const keys = movesToKeys({ pos: V(-3.2, 0.32, 5.2), target: V(-0.6, 2.4, -14), fov: 40 }, [
    { from: 0, to: b.f1a + 1.2, pos: V(-1.6, 0.4, 4.4), target: V(0.3, 3.2, -16) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.03), fov: 40 });
};
const city2Pose = (b: B) => {
  const top = TOWER.clone().multiplyScalar(S);
  const keys = movesToKeys({ pos: V(5.5, 0.6, 6.5), target: V(top.x, 4, top.z) }, [
    { from: b.f5, to: b.f5 + 3.4, pos: V(7.5, 9.5, 2.5), target: V(top.x, 22, top.z), ease: Easing.inOut(Easing.cubic) },
    { from: b.f5 + 3.4, to: b.end, pos: V(9.5, 15, 6.5), target: V(top.x, 18, top.z) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.04), fov: 40 });
};

// ---------------- hologram helpers ----------------
const HoloMesh: React.FC<{ geometry: THREE.BufferGeometry; accent?: number; fill?: number } & Partial<Pick<THREE.Object3D, "position" | "rotation" | "scale">>> = ({ geometry, accent = 0, fill = 0.14, ...g }) => {
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, 25), [geometry]);
  const col = new THREE.Color(HOLO.line).lerp(new THREE.Color("#FF4F28"), accent);
  return (
    <group position={g.position} rotation={g.rotation} scale={g.scale}>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={new THREE.Color(HOLO.fill).lerp(new THREE.Color("#FF4F28"), accent)} transparent opacity={fill} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={col} transparent opacity={0.95} />
      </lineSegments>
    </group>
  );
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1: number, r2: number, h: number, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n);

// 1 · the badge: a propeller spins, then Bavaria's lozenge flag
const Propeller: React.FC<{ spin: number; amount: number }> = ({ spin, amount }) => {
  const blade = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.08, 0);
    s.bezierCurveTo(-0.2, 0.6, -0.16, 1.4, -0.04, 1.8);
    s.lineTo(0.06, 1.8);
    s.bezierCurveTo(0.16, 1.3, 0.16, 0.6, 0.08, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
  }, []);
  const hub = useMemo(() => cyl(0.22, 0.22, 0.3, 24), []);
  if (amount <= 0) return null;
  return (
    <group rotation={[0, 0, spin]} scale={amount}>
      {[0, 1].map((i) => (
        <HoloMesh key={i} geometry={blade} rotation={new THREE.Euler(0, 0, i * Math.PI)} />
      ))}
      <HoloMesh geometry={hub} rotation={new THREE.Euler(Math.PI / 2, 0, 0)} accent={0.2} />
    </group>
  );
};
const Lozenge: React.FC<{ t: number; amount: number }> = ({ t, amount }) => {
  const tex = useMemo(
    () =>
      canvasTex(1024, 640, (g) => {
        g.fillStyle = "#FFFFFF";
        g.fillRect(0, 0, 1024, 640);
        // Bavaria's state flag: blue and white lozenges (diamonds) on the slant
        const dw = 128, dh = 80;
        g.save();
        g.translate(512, 320);
        g.rotate(-0.42);
        for (let r = -12; r < 12; r++)
          for (let c = -12; c < 12; c++) {
            if ((r + c) % 2 === 0) continue;
            const x = c * dw / 2, y = r * dh;
            g.fillStyle = "#1E8BD6";
            g.beginPath();
            g.moveTo(x, y - dh / 2 + (c % 2 ? dh / 2 : 0));
            g.lineTo(x + dw / 2, y + (c % 2 ? dh / 2 : 0));
            g.lineTo(x, y + dh / 2 + (c % 2 ? dh / 2 : 0));
            g.lineTo(x - dw / 2, y + (c % 2 ? dh / 2 : 0));
            g.fill();
          }
        g.restore();
      }),
    [],
  );
  const geo = useMemo(() => new THREE.PlaneGeometry(3.2, 2.0, 32, 8), []);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const base = useMemo(() => Float32Array.from(p.array as Float32Array), [p]);
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3];
    const k = (x + 1.6) / 3.2;
    p.setZ(i, Math.sin(x * 2.2 - t * 4) * 0.12 * k);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  if (amount <= 0) return null;
  return (
    <group scale={0.6 + 0.4 * amount}>
      <mesh geometry={geo} position={[0.25, 0.2, 0]}>
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} transparent opacity={amount} roughness={0.7} emissive="#FFFFFF" emissiveIntensity={0.25} emissiveMap={tex} />
      </mesh>
      <mesh position={[-1.4, -0.6, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 3.6, 10]} />
        <meshBasicMaterial color={HOLO.line} transparent opacity={amount} />
      </mesh>
    </group>
  );
};
const BadgeHolo: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const stop = b.f1b + 0.2;
  const rate = t < stop ? 18 : 18 * Math.max(0, 1 - (t - stop) / 1.2);
  const spin = t < stop ? (t - b.f1a) * 18 : (stop - b.f1a) * 18 + (rate === 0 ? 0.6 * 18 : ((18 + rate) / 2) * (t - stop));
  const flagAt = word(tl, "f1b", "blue", b.f1b + 3.2) - 0.3;
  const prop = 1 - prog(t, flagAt - 0.3, flagAt + 0.2);
  const flag = prog(t, flagAt, flagAt + 0.6, Easing.out(Easing.cubic));
  return (
    <>
      <HoloEnv amount={1} />
      <Propeller spin={spin} amount={prop} />
      <Lozenge t={t} amount={flag} />
    </>
  );
};

// 2 · the biplane climbing to 9,760 m
const Biplane: React.FC<{ t: number }> = ({ t }) => {
  const g = useMemo(
    () => ({
      body: (() => {
        const geo = cyl(0.22, 0.08, 2.6, 12);
        geo.rotateZ(Math.PI / 2);
        return geo;
      })(),
      engine: box(0.5, 0.45, 0.45),
      wing: box(1.0, 0.05, 4.6),
      tail: box(0.5, 0.04, 1.4),
      fin: box(0.45, 0.5, 0.04),
      strut: cyl(0.02, 0.02, 0.62, 6),
      wheel: (() => {
        const geo = new THREE.TorusGeometry(0.16, 0.04, 6, 16);
        return geo;
      })(),
      blade: box(0.06, 1.3, 0.04),
    }),
    [],
  );
  return (
    <group>
      <HoloMesh geometry={g.body} position={V(-0.2, 0, 0)} />
      <HoloMesh geometry={g.engine} position={V(1.15, 0, 0)} accent={1} fill={0.3} />
      <HoloMesh geometry={g.wing} position={V(0.45, 0.35, 0)} />
      <HoloMesh geometry={g.wing} position={V(0.5, -0.3, 0)} />
      {[-1.5, -0.6, 0.6, 1.5].map((z) => (
        <HoloMesh key={z} geometry={g.strut} position={V(0.45, 0.03, z)} />
      ))}
      <HoloMesh geometry={g.tail} position={V(-1.4, 0.05, 0)} />
      <HoloMesh geometry={g.fin} position={V(-1.45, 0.3, 0)} />
      {[-0.35, 0.35].map((z) => (
        <HoloMesh key={z} geometry={g.wheel} position={V(0.6, -0.68, z)} />
      ))}
      <group position={[1.42, 0, 0]} rotation={[t * 30, 0, 0]}>
        <HoloMesh geometry={g.blade} accent={0.3} />
      </group>
    </group>
  );
};
const PlaneHolo: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const climb = prog(t, b.f2 + 3.2, b.f2 + 8.0, Easing.inOut(Easing.sin));
  return (
    <>
      <HoloEnv amount={1} floorY={-2.2} />
      {/* altitude ladder */}
      {new Array(11).fill(0).map((_, i) => (
        <mesh key={i} position={[-2.6, -2 + i * 0.55 - climb * 2.2, -1]}>
          <boxGeometry args={[i % 5 === 0 ? 0.5 : 0.25, 0.02, 0.02]} />
          <meshBasicMaterial color={HOLO.line} transparent opacity={0.7} />
        </mesh>
      ))}
      <group position={[-0.2 + climb * 0.4, -0.6 + climb * 1.8, 0]} rotation={[0.08, -0.5, 0.18 + climb * 0.12]}>
        <Biplane t={t} />
      </group>
    </>
  );
};
const Altimeter: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const a = b.f2 + 3.2, z = b.f3 - 0.2;
  if (t < a - 0.2 || t > z) return null;
  const u = prog(t, a, b.f2 + 8.0, Easing.inOut(Easing.sin));
  const m = Math.round((9760 * u) / 10) * 10;
  return (
    <div style={{ position: "absolute", right: 1080 - SAFE.right + 20, top: 640, fontFamily: FONT, textAlign: "right", opacity: prog(t, a - 0.2, a + 0.1) * (1 - prog(t, z - 0.3, z)) }}>
      <div style={{ fontSize: 36, fontWeight: 600, color: HOLO.line, letterSpacing: 2 }}>ALTITUDE</div>
      <div style={{ fontSize: 120, fontWeight: 700, color: "#FFFFFF", lineHeight: 1 }}>{m.toLocaleString("en-US")}</div>
      <div style={{ fontSize: 44, fontWeight: 700, color: C.orange }}>metres</div>
    </div>
  );
};

// 3 · a tiny 1920s licence-built car
const TinyCar: React.FC<{ t: number }> = ({ t }) => {
  const g = useMemo(
    () => ({
      body: box(2.0, 0.42, 0.95),
      bonnet: box(0.7, 0.36, 0.7),
      rad: box(0.06, 0.42, 0.55),
      screen: box(0.04, 0.4, 0.85),
      seat: box(0.4, 0.3, 0.8),
      hood: (() => {
        const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.9, 16, 1, true, 0, Math.PI);
        geo.rotateX(Math.PI / 2);
        geo.rotateZ(Math.PI / 2);
        return geo;
      })(),
      wheel: (() => {
        const geo = new THREE.TorusGeometry(0.3, 0.05, 6, 20);
        return geo;
      })(),
      spoke: box(0.02, 0.56, 0.02),
      lamp: cyl(0.08, 0.08, 0.1, 12),
      wing: box(0.6, 0.04, 0.22),
    }),
    [],
  );
  const roll = t * 4;
  return (
    <group>
      <HoloMesh geometry={g.body} position={V(-0.2, 0.62, 0)} />
      <HoloMesh geometry={g.bonnet} position={V(0.95, 0.66, 0)} />
      <HoloMesh geometry={g.rad} position={V(1.32, 0.68, 0)} accent={1} fill={0.25} />
      <HoloMesh geometry={g.screen} position={V(0.5, 1.03, 0)} />
      <HoloMesh geometry={g.seat} position={V(-0.25, 1.0, 0)} />
      <HoloMesh geometry={g.hood} position={V(-0.85, 0.85, 0)} />
      {[[0.95, 0.5], [0.95, -0.5], [-0.75, 0.5], [-0.75, -0.5]].map(([x, z], i) => (
        <group key={i} position={[x, 0.32, z]} rotation={[0, 0, -roll]}>
          <HoloMesh geometry={g.wheel} />
          <HoloMesh geometry={g.spoke} />
          <HoloMesh geometry={g.spoke} rotation={new THREE.Euler(0, 0, Math.PI / 2)} />
        </group>
      ))}
      {[0.3, -0.3].map((z) => (
        <HoloMesh key={z} geometry={g.lamp} position={V(1.36, 0.95, z)} rotation={new THREE.Euler(0, 0, Math.PI / 2)} accent={0.4} />
      ))}
      {[0.5, -0.5].map((z) => (
        <HoloMesh key={z} geometry={g.wing} position={V(0.95, 0.66, z)} />
      ))}
    </group>
  );
};
const CarHolo: React.FC<{ t: number }> = ({ t }) => (
  <>
    <HoloEnv amount={1} floorY={0} />
    <group rotation={[0, 0.6 + Math.sin(t * 0.4) * 0.15, 0]}>
      <TinyCar t={t} />
    </group>
  </>
);

// 4 · the bubble car and its front door with the steering wheel on it
const BubbleCar: React.FC<{ open: number }> = ({ open }) => {
  const g = useMemo(
    () => ({
      shell: (() => {
        const geo = new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62);
        geo.scale(1.15, 0.78, 0.7);
        return geo;
      })(),
      floor: box(2.1, 0.12, 1.25),
      door: (() => {
        const geo = new THREE.SphereGeometry(1, 20, 12, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.12, Math.PI * 0.42);
        geo.scale(1.17, 0.8, 0.72);
        return geo;
      })(),
      wheel: new THREE.TorusGeometry(0.2, 0.06, 6, 18),
      steer: new THREE.TorusGeometry(0.17, 0.02, 6, 20),
      column: cyl(0.02, 0.02, 0.36, 6),
      seat: box(0.4, 0.35, 0.95),
    }),
    [],
  );
  const ang = -open * 1.25; // the door hinges on the car's right-hand side of the nose
  const hinge = V(0.95, 0.55, -0.42);
  return (
    <group>
      <HoloMesh geometry={g.shell} position={V(0, 0.42, 0)} />
      <HoloMesh geometry={g.floor} position={V(0, 0.36, 0)} />
      <HoloMesh geometry={g.seat} position={V(-0.35, 0.62, 0)} />
      {[[0.75, 0.55], [0.75, -0.55], [-0.75, 0.22], [-0.75, -0.22]].map(([x, z], i) => (
        <HoloMesh key={i} geometry={g.wheel} position={V(x, 0.2, z)} />
      ))}
      {/* the front door swings out round its hinge, taking the steering wheel with it */}
      <group position={hinge.toArray()} rotation={[0, ang, 0]}>
        <group position={[-hinge.x, -hinge.y, -hinge.z]}>
          <HoloMesh geometry={g.door} position={V(0, 0.42, 0)} accent={0.15} fill={0.2} />
          <HoloMesh geometry={g.column} position={V(0.72, 0.78, 0)} rotation={new THREE.Euler(0, 0, 1.0)} accent={1} />
          <HoloMesh geometry={g.steer} position={V(0.6, 0.86, 0)} rotation={new THREE.Euler(0, Math.PI / 2, 0.55)} accent={1} fill={0.3} />
        </group>
      </group>
    </group>
  );
};
const BubbleHolo: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const doorW = word(tl, "f4", "door", b.f4 + 2.6);
  const steerW = word(tl, "f4", "steering", b.f4 + 5.2);
  const open = prog(t, doorW, doorW + 1.0, Easing.out(Easing.cubic)) * (1 - 0.15 * prog(t, steerW, steerW + 0.5)) + 0.15 * prog(t, steerW + 0.5, steerW + 1.0);
  return (
    <>
      <HoloEnv amount={1} floorY={0} />
      <group rotation={[0, -0.75 + Math.sin(t * 0.4) * 0.08, 0]}>
        <BubbleCar open={open} />
      </group>
    </>
  );
};

const holoPose = (pos: THREE.Vector3, target: THREE.Vector3, to?: THREE.Vector3, from = 0, dur = 6) => {
  const keys = movesToKeys({ pos, target, fov: 40 }, to ? [{ from, to: from + dur, pos: to, target }] : []);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.04), fov: 40 });
};

// ---------------- compositing ----------------
const Layer: React.FC<{ opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>{children}</AbsoluteFill>
);
const usePoses = (b: B) => ({
  city: useMemo(() => cityPose(b), [b]),
  badge: useMemo(() => holoPose(V(0, 0.3, 7.2), V(0, 0.2, 0), V(0.6, 0.4, 6.4), b.f1b, 6), [b]),
  plane: useMemo(() => holoPose(V(3.2, 0.6, 7.6), V(0, 0.3, 0), V(2.4, 1.6, 8.4), b.f2, 8), [b]),
  car: useMemo(() => holoPose(V(3.8, 1.6, 4.8), V(0, 0.6, 0), V(3.0, 1.3, 4.4), b.f3, 6), [b]),
  bubble: useMemo(() => holoPose(V(3.6, 1.7, 3.8), V(0.2, 0.55, 0), V(3.0, 1.5, 3.4), b.f4, 7), [b]),
  city2: useMemo(() => city2Pose(b), [b]),
});
const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const P = usePoses(b);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => (
    <SceneCanvas pose={P[w]} shadows={w === "city" || w === "city2"}>
      {w === "city" ? <City t={t} b={b} /> : w === "city2" ? <City t={t} b={b} later /> : w === "badge" ? <BadgeHolo t={t} b={b} tl={tl} /> : w === "plane" ? <PlaneHolo t={t} b={b} /> : w === "car" ? <CarHolo t={t} /> : <BubbleHolo t={t} b={b} tl={tl} />}
    </SceneCanvas>
  );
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
      <Altimeter t={t} b={b} />
    </AbsoluteFill>
  );
};

export const BmwFacts: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = usePoses(b);
  const main = (t: number) => P[worldAt(t, b)](t);
  const c = cuts(b);
  const flagAt = word(tl, "f1b", "blue", b.f1b + 3.2);
  const recW = word(tl, "f2", "record", b.f2 + 4.4);
  const top = TOWER.clone().multiplyScalar(S);
  const labels: PinnedLabel[] = [
    { from: b.f1a + 1.6, to: flagAt - 0.4, text: "a propeller?", at: () => V(0.9, 1.6, 0) },
    { from: flagAt + 0.3, to: c.toPlane - 0.3, text: "Bavaria's flag", at: () => V(1.2, 1.1, 0.1), accent: true },
    { from: b.f2 + 1.2, to: recW, text: "aero engine", at: () => V(1.1, 0.0, 0), accent: true },
    { from: b.f3 + 2.6, to: c.toBubble - 0.3, text: "Austin Seven", at: () => V(0.6, 1.25, 0), accent: true },
    { from: word(tl, "f4", "steering", b.f4 + 5.2), to: c.toCity2 - 0.3, text: "steering wheel", at: () => V(1.0, 1.0, 0.6), accent: true },
    { from: b.f5 + 2.2, to: b.outro + 0.2, text: "4 cylinders", at: () => V(top.x + 3.4, 20, top.z + 2), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["5 things you", "didn't know about [BMW]"]}
      question={["Which one", "surprised you most?"]}
      labels={labels}
      extras={(t) => (
        <>
          <FactCard t={t} from={b.f1a + 0.1} to={b.sting - 0.1} big="1" small="the badge" top={1190} />
          <FactCard t={t} from={word(tl, "f1b", "1929", b.f1b + 1.8) - 0.2} to={flagAt - 0.3} big="1929" small="an advert started the propeller story" top={1190} />
          <FactCard t={t} from={b.f2 + 0.1} to={b.f2 + 2.6} big="2" small="aero engines, from 1916" top={1190} />
          <FactCard t={t} from={recW - 0.2} to={b.f3 - 0.2} big="1919" small="world altitude record" top={1190} />
          <FactCard t={t} from={b.f3 + 0.1} to={b.f3 + 2.4} big="3" small="the first car, 1929" top={1190} />
          <FactCard t={t} from={b.f4 + 0.1} to={b.f4 + 2.4} big="4" small="the Isetta bubble car" top={1190} />
          <FactCard t={t} from={b.f5 + 0.1} to={b.f5 + 2.0} big="5" small="the headquarters" top={1190} />
          <FactCard t={t} from={b.f5 + 2.1} to={b.outro + 0.1} big="99.5 m" small="Munich, opened 1973" top={1190} bigSize={150} />
        </>
      )}
    />
  );
};
