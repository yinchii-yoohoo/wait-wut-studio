// "Your power button is a secret code" in the plane-window-v3 pattern (docs/GUIDEBOOK.md):
// a bright living room, the TV remote's power button -> "Wait… Wut?!" -> hologram: the symbol pulls apart
// into a 1 and a 0 (1 = on, 0 = off) -> back in the room, the power strip's rocker switch says I / O ->
// hologram: the 1 slides into the 0, 1973 world standard; officially "stand-by", plain "power" since 2004 ->
// the TV switches on -> end card. Units: METRES. New opening (living room), not the desk of the bug video.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C } from "../brand/brand";
import { HOLO, HoloEnv } from "../common/env";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "tv" | "tease" | "sting" | "split" | "binary" | "strip" | "join" | "twist" | "outro" | "end", number>;
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  tv: beatOf(tl, "tv"),
  tease: beatOf(tl, "tease"),
  sting: beatOf(tl, "sting"),
  split: beatOf(tl, "split"),
  binary: beatOf(tl, "binary"),
  strip: beatOf(tl, "strip"),
  join: beatOf(tl, "join"),
  twist: beatOf(tl, "twist"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

const XF = 0.32;
type World = "room" | "holo" | "strip" | "holo2" | "room2";
export const cuts = (b: B) => ({ toHolo: b.sting + 1.3, toStrip: b.strip - 0.15, toHolo2: b.join - 0.15, toRoom2: b.outro - 0.2 });
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "room", a: -1 },
    { w: "holo", a: c.toHolo },
    { w: "strip", a: c.toStrip },
    { w: "holo2", a: c.toHolo2 },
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
const BUTTON = V(0.95 - 0.072 * Math.sin(0.35), 0.675, 1.15 - 0.072 * Math.cos(0.35));
const STRIP = V(1.15, 0.035, -1.55); // power strip on the floor by the TV cabinet
const TV = V(0, 1.12, -2.05);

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

const Room: React.FC<{ t: number; b: B; tl: Timeline; mode: "open" | "strip" | "end" }> = ({ t, b, tl, mode }) => {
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
      rocker: canvasTex(256, 160, (g) => {
        g.fillStyle = "#D7262E";
        g.fillRect(0, 0, 256, 160);
        const gr = g.createLinearGradient(0, 0, 256, 0);
        gr.addColorStop(0, "rgba(255,255,255,0.18)");
        gr.addColorStop(0.5, "rgba(0,0,0,0)");
        gr.addColorStop(1, "rgba(0,0,0,0.2)");
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 160);
        g.fillStyle = "#FFFFFF";
        g.fillRect(56, 45, 16, 70);
        g.lineWidth = 14;
        g.strokeStyle = "#FFFFFF";
        g.beginPath();
        g.arc(192, 80, 34, 0, Math.PI * 2);
        g.stroke();
      }),
      screen: canvasTex(512, 288, (g) => {
        const gr = g.createLinearGradient(0, 0, 512, 288);
        gr.addColorStop(0, "#2A7FD4");
        gr.addColorStop(1, "#7FD8FF");
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 288);
        drawSymbol(g, 256, 150, 62, "#FFFFFF", 18);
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
      remote: roundedBoxGeometry(0.052, 0.2, 0.022, 0.009, 5),
      strip: roundedBoxGeometry(0.42, 0.07, 0.065, 0.022, 5),
      rocker: roundedBoxGeometry(0.058, 0.04, 0.02, 0.008, 4),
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
        new THREE.CatmullRomCurve3([V(0.98, 0.03, -1.6), V(0.7, 0.012, -1.72), V(0.35, 0.012, -1.86), V(0.15, 0.05, -1.95), V(0.1, 0.45, -2.18)]),
        64,
        0.0065,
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
          <meshStandardMaterial color="#FFFFFF" map={tvOn > 0 ? tex.screen : tex.screenOff} emissive="#FFFFFF" emissiveMap={tex.screen} emissiveIntensity={tvOn * 0.9} roughness={0.08} metalness={0.1} />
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
      {/* the remote on the sofa arm: rounded body, domed buttons, IR window, red power button */}
      <group position={REMOTE.toArray()} rotation={[-Math.PI / 2, 0, 0.35]}>
        <mesh geometry={G.remote} castShadow>
          <meshStandardMaterial color="#26282D" roughness={0.35} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.098, 0.004]}>
          <boxGeometry args={[0.03, 0.006, 0.01]} />
          <meshStandardMaterial color="#3A0E10" roughness={0.1} />
        </mesh>
        {new Array(12).fill(0).map((_, i) => (
          <mesh key={i} position={[((i % 3) - 1) * 0.015, -0.005 - Math.floor(i / 3) * 0.019, 0.0115]} scale={[1, 1, 0.45]}>
            <sphereGeometry args={[0.0058, 12, 8]} />
            <meshStandardMaterial color="#A3A9B3" roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 0.045, 0.0118]} scale={[1, 1, 0.4]}>
          <sphereGeometry args={[0.012, 16, 10]} />
          <meshStandardMaterial color="#C9CDD4" roughness={0.3} metalness={0.4} />
        </mesh>
        <group position={[0, 0.074, 0.0112 - press * 0.0025]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0112, 0.0118, 0.004, 32]} />
            <meshStandardMaterial color="#C42A22" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.0021]}>
            <circleGeometry args={[0.0112, 32]} />
            <meshStandardMaterial map={tex.button} emissive="#FF4F28" emissiveIntensity={0.12 + press * 0.6} roughness={0.25} />
          </mesh>
        </group>
      </group>
      {/* power strip: rounded body, recessed sockets, a real rocker switch that tips, LED, cable */}
      <group position={STRIP.toArray()} rotation={[0, -0.3, 0]}>
        <mesh geometry={G.strip} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#F2F2EF" roughness={0.35} />
        </mesh>
        {[-0.13, -0.04, 0.05].map((x) => (
          <group key={x} position={[x, 0.033, 0]}>
            <mesh>
              <cylinderGeometry args={[0.028, 0.026, 0.004, 32]} />
              <meshStandardMaterial color="#E4E4DF" roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.002, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.006, 32]} />
              <meshStandardMaterial color="#D3D3CD" roughness={0.6} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.009, 0.0015, 0]}>
                <cylinderGeometry args={[0.0035, 0.0035, 0.002, 12]} />
                <meshStandardMaterial color="#15161A" roughness={0.8} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0.165, 0.031, 0]}>
          <boxGeometry args={[0.066, 0.006, 0.048]} />
          <meshStandardMaterial color="#2B2D31" roughness={0.6} />
        </mesh>
        <group position={[0.165, 0.042, 0]} rotation={[0, 0, (switchOn - 0.5) * -0.3]}>
          <mesh geometry={G.rocker} rotation={[-Math.PI / 2, 0, 0]} castShadow>
            <meshStandardMaterial color="#C81F28" roughness={0.3} emissive="#FF4A3A" emissiveIntensity={switchOn * 0.35} />
          </mesh>
          <mesh position={[0, 0.0105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.05, 0.034]} />
            <meshStandardMaterial map={tex.rocker} roughness={0.3} emissive="#FF4A3A" emissiveIntensity={switchOn * 0.35} transparent />
          </mesh>
        </group>
        <mesh position={[0.112, 0.034, 0.022]}>
          <sphereGeometry args={[0.0042, 12, 8]} />
          <meshStandardMaterial color="#3BD16F" emissive="#3BD16F" emissiveIntensity={0.1 + switchOn * 2.5} />
        </mesh>
      </group>
      <mesh geometry={G.cable} castShadow>
        <meshStandardMaterial color="#2B2D31" roughness={0.5} />
      </mesh>
    </>
  );
};

const roomPose = (b: B) => {
  const keys = movesToKeys({ pos: V(2.9, 1.7, 3.9), target: V(-0.2, 0.9, -1.8), fov: 40 }, [
    { from: 0, to: b.tv + 0.2, pos: V(2.3, 1.45, 3.0), target: V(0.2, 0.85, -1.2) },
    { from: b.tv + 0.2, to: b.tease, pos: V(1.55, 1.0, 1.75), target: REMOTE.clone().add(V(0, 0, 0)) },
    { from: b.tease - 0.4, to: b.tease + 2.0, pos: BUTTON.clone().add(V(0.05, 0.2, 0.11)), target: BUTTON.clone().add(V(0, 0, 0.01)), ease: Easing.inOut(Easing.cubic) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.02), fov: 40 });
};
const stripPose = (b: B) => {
  const keys = movesToKeys({ pos: STRIP.clone().add(V(-0.9, 0.9, 1.4)), target: STRIP.clone().add(V(0, 0.05, 0)), fov: 40 }, [
    { from: b.strip - 0.2, to: b.strip + 1.6, pos: STRIP.clone().add(V(0.25, 0.3, 0.42)), target: STRIP.clone().add(V(0.12, 0.03, 0)), ease: Easing.out(Easing.cubic) },
  ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.01), fov: 40 });
};
const room2Pose = (b: B) => {
  const keys = movesToKeys({ pos: V(1.2, 1.2, 1.9), target: V(0, 1.05, -2.0), fov: 40 }, [{ from: b.outro - 0.2, to: b.end, pos: V(1.9, 1.5, 3.4), target: V(0, 1.0, -2.0) }]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.02), fov: 40 });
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
const glyphState = (t: number, b: B, tl: Timeline, second: boolean) => {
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
const holoPose = (b: B, second: boolean) => {
  const keys = second
    ? movesToKeys({ pos: V(1.0, 0.9, 12.0), target: V(0.1, 0.1, 0), fov: 40 }, [
        { from: b.join, to: b.join + 2.6, pos: V(0.4, 0.5, 8.0), target: V(0, 0.25, 0) },
        // lift the symbol into the top half so the fact cards below never cover it
        { from: b.join + 3.2, to: b.twist + 0.5, pos: V(0.2, 0.05, 9.6), target: V(0, -0.38, 0) },
        { from: b.twist + 0.5, to: b.outro, pos: V(-0.5, 0.05, 9.2), target: V(0, -0.38, 0) },
      ])
    : movesToKeys({ pos: V(0, 0.7, 6.4), target: V(0, 0.2, 0), fov: 40 }, [
        { from: b.sting + 1.3, to: b.split + 0.6, pos: V(0.1, 0.6, 9.2), target: V(0.1, 0.2, 0), ease: Easing.out(Easing.cubic) },
        { from: b.split + 0.6, to: b.binary + 1.5, pos: V(0.1, 0.5, 12.2), target: V(0.1, 0.15, 0) },
      ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.04), fov: 40 });
};

// ---------------- compositing ----------------
const Layer: React.FC<{ opacity: number; scale: number; blur: number; children: React.ReactNode }> = ({ opacity, scale, blur, children }) => (
  <AbsoluteFill style={{ opacity, scale: String(scale), filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined }}>{children}</AbsoluteFill>
);
const usePoses = (b: B) => ({
  room: useMemo(() => roomPose(b), [b]),
  holo: useMemo(() => holoPose(b, false), [b]),
  strip: useMemo(() => stripPose(b), [b]),
  holo2: useMemo(() => holoPose(b, true), [b]),
  room2: useMemo(() => room2Pose(b), [b]),
});
const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const P = usePoses(b);
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const render = (w: World) => {
    if (w === "room" || w === "strip" || w === "room2")
      return (
        <SceneCanvas pose={P[w]} shadows>
          <Room t={t} b={b} tl={tl} mode={w === "room" ? "open" : w === "strip" ? "strip" : "end"} />
        </SceneCanvas>
      );
    return (
      <SceneCanvas pose={P[w]}>
        <Holo t={t} b={b} tl={tl} second={w === "holo2"} />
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

export const PowerSymbol: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = usePoses(b);
  const main = (t: number) => P[worldAt(t, b)](t);
  const c = cuts(b);
  const zero = word(tl, "split", "one", b.split + 1.4);
  const ins = word(tl, "join", "inside", b.join + 1.0);
  const stb = word(tl, "twist", "standby", b.twist + 1.8);
  const pw = word(tl, "twist", "power", b.twist + 3.6);
  const labels: PinnedLabel[] = [
    { from: b.tv + 0.4, to: c.toHolo - 0.4, text: "the power button", at: () => BUTTON.clone(), accent: true },
    { from: zero + 0.8, to: b.binary - 0.1, text: "1", at: () => V(-1.55, 0.75, 0) },
    { from: zero + 0.9, to: b.binary - 0.1, text: "0", at: () => V(0.75, 1.15, 0) },
    { from: b.binary + 0.3, to: c.toStrip - 0.3, text: "1 = on", at: () => V(-1.55, 0.75, 0), accent: true },
    { from: b.binary + 0.6, to: c.toStrip - 0.3, text: "0 = off", at: () => V(0.75, 1.15, 0) },
    { from: b.strip + 0.6, to: c.toHolo2 - 0.3, text: "I = on, O = off", at: () => STRIP.clone().add(V(0.158, 0.045, 0.049)), accent: true },
    { from: ins + 1.0, to: stb - 0.2, text: "1 inside 0", at: () => V(0, 1.35, 0) },
    { from: stb - 0.1, to: pw - 0.2, text: "officially: stand-by", at: () => V(0.85, 0.85, 0) },
    { from: pw - 0.1, to: c.toRoom2 - 0.3, text: "now: power", at: () => V(0.85, 0.85, 0), accent: true },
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
          <FactCard t={t} from={word(tl, "join", "1973", b.join + 4.5) - 0.3} to={stb - 0.3} big="1973" small="a world standard (IEC)" top={1190} />
          <FactCard t={t} from={pw - 0.2} to={c.toRoom2} big="2004" small="IEEE: it means power" top={1190} />
        </>
      )}
    />
  );
};
