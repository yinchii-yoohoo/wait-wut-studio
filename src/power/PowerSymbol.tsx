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

const Room: React.FC<{ t: number; b: B; tl: Timeline; mode: "open" | "strip" | "end" }> = ({ t, b, tl, mode }) => {
  const floor = useMemo(
    () =>
      canvasTex(512, 512, (g) => {
        for (let i = 0; i < 8; i++) {
          g.fillStyle = `hsl(32, 38%, ${62 + (i % 3) * 4}%)`;
          g.fillRect(0, i * 64, 512, 64);
          g.fillStyle = "rgba(90,60,30,0.25)";
          g.fillRect(0, i * 64, 512, 2);
          g.fillRect(((i * 197) % 512), i * 64, 2, 64);
        }
      }, [4, 4]),
    [],
  );
  const button = useMemo(
    () =>
      canvasTex(128, 128, (g) => {
        g.fillStyle = "#E0382C";
        g.fillRect(0, 0, 128, 128);
        drawSymbol(g, 64, 70, 30, "#FFFFFF", 10);
      }),
    [],
  );
  const rocker = useMemo(
    () =>
      canvasTex(256, 160, (g) => {
        g.fillStyle = "#D7262E";
        g.fillRect(0, 0, 256, 160);
        g.fillStyle = "rgba(0,0,0,0.18)";
        g.fillRect(126, 0, 4, 160);
        g.fillStyle = "#FFFFFF";
        g.fillRect(56, 45, 16, 70); // I
        g.lineWidth = 14;
        g.strokeStyle = "#FFFFFF";
        g.beginPath();
        g.arc(192, 80, 34, 0, Math.PI * 2); // O
        g.stroke();
      }),
    [],
  );
  const screen = useMemo(
    () =>
      canvasTex(512, 288, (g) => {
        const gr = g.createLinearGradient(0, 0, 512, 288);
        gr.addColorStop(0, "#2A7FD4");
        gr.addColorStop(1, "#7FD8FF");
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 288);
        drawSymbol(g, 256, 150, 62, "#FFFFFF", 18);
      }),
    [],
  );
  const sofa = useMemo(() => roundedBoxGeometry(2.1, 0.45, 0.95, 0.12), []);
  const back = useMemo(() => roundedBoxGeometry(2.1, 0.55, 0.25, 0.1), []);
  const arm = useMemo(() => roundedBoxGeometry(0.28, 0.62, 0.95, 0.1), []);
  const remoteGeo = useMemo(() => roundedBoxGeometry(0.055, 0.2, 0.024, 0.01), []);
  const stripGeo = useMemo(() => roundedBoxGeometry(0.42, 0.075, 0.06, 0.02), []);
  const iAt = word(tl, "strip", "i", b.strip + 2.3);
  const switchOn = mode === "strip" ? prog(t, iAt, iAt + 0.15) : mode === "end" ? 1 : 0;
  const tvOn = mode === "end" ? prog(t, b.outro + 0.3, b.outro + 0.7) : 0;
  const press = mode === "open" ? Math.sin(Math.PI * prog(t, b.tv + 0.6, b.tv + 1.0)) : 0;
  return (
    <>
      <mesh>
        <sphereGeometry args={[40, 32, 16]} />
        <meshBasicMaterial color="#F3EADB" side={THREE.BackSide} />
      </mesh>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={["#FFF6E8", "#C9A27A", 0.35]} />
      <directionalLight position={[-3, 4, 2]} intensity={1.5} color="#FFF0DA" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={floor} roughness={0.7} />
      </mesh>
      {/* walls: cream back wall with a bright window, sky-blue side wall */}
      <mesh position={[0, 1.5, -2.5]} receiveShadow>
        <planeGeometry args={[12, 3]} />
        <meshStandardMaterial color="#F4EBDD" roughness={0.9} />
      </mesh>
      <mesh position={[-1.9, 1.65, -2.49]}>
        <planeGeometry args={[1.2, 1.4]} />
        <meshBasicMaterial color="#DDF1FF" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[-1.9 + s * 0.62, 1.65, -2.47]}>
          <boxGeometry args={[0.06, 1.5, 0.04]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
      ))}
      <mesh position={[-3.5, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[8, 3]} />
        <meshStandardMaterial color="#D5E8F3" roughness={0.9} />
      </mesh>
      {/* rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
        <circleGeometry args={[1.6, 48]} />
        <meshStandardMaterial color="#E7C9A2" roughness={0.95} />
      </mesh>
      {/* TV cabinet + TV */}
      <mesh position={[0, 0.27, -2.15]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 0.54, 0.45]} />
        <meshStandardMaterial color="#B98A5C" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.3, -1.92]}>
        <boxGeometry args={[1.9, 0.02, 0.01]} />
        <meshStandardMaterial color="#8A6440" />
      </mesh>
      <mesh position={[0, 0.6, -2.12]} castShadow>
        <boxGeometry args={[0.3, 0.06, 0.2]} />
        <meshStandardMaterial color="#2B2D31" />
      </mesh>
      <mesh position={[TV.x, TV.y, TV.z - 0.03]} castShadow>
        <boxGeometry args={[1.42, 0.82, 0.05]} />
        <meshStandardMaterial color="#1B1D22" roughness={0.4} />
      </mesh>
      <mesh position={[TV.x, TV.y, TV.z]}>
        <planeGeometry args={[1.36, 0.765]} />
        <meshStandardMaterial color={tvOn > 0 ? "#FFFFFF" : "#0D0F14"} map={tvOn > 0 ? screen : null} emissive={tvOn > 0 ? "#FFFFFF" : "#000000"} emissiveMap={tvOn > 0 ? screen : null} emissiveIntensity={tvOn * 0.9} roughness={0.15} />
      </mesh>
      {/* plant */}
      <group position={[1.6, 0, -2.0]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.12, 0.44, 16]} />
          <meshStandardMaterial color="#F4F1EC" />
        </mesh>
        {[[0, 0.75, 0, 0.3], [0.15, 0.62, 0.05, 0.22], [-0.14, 0.66, -0.05, 0.24]].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <sphereGeometry args={[r, 16, 12]} />
            <meshStandardMaterial color={i ? "#5DBB63" : "#4FA857"} roughness={0.85} />
          </mesh>
        ))}
      </group>
      {/* sofa facing the TV */}
      <group position={[0, 0, 1.5]}>
        <mesh geometry={sofa} position={[0, 0.3, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#5E7FA8" roughness={0.85} />
        </mesh>
        <mesh geometry={back} position={[0, 0.72, 0.38]} castShadow>
          <meshStandardMaterial color="#56769E" roughness={0.85} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={arm} position={[s * 0.95, 0.33, 0]} castShadow>
            <meshStandardMaterial color="#56769E" roughness={0.85} />
          </mesh>
        ))}
        {[-0.5, 0.5].map((x) => (
          <mesh key={x} position={[x, 0.56, -0.05]}>
            <boxGeometry args={[0.95, 0.08, 0.8]} />
            <meshStandardMaterial color="#6A8BB4" roughness={0.9} />
          </mesh>
        ))}
      </group>
      {/* the remote on the sofa arm, power button at the far end */}
      <group position={REMOTE.toArray()} rotation={[-Math.PI / 2, 0, 0.35]}>
        <mesh geometry={remoteGeo} castShadow>
          <meshStandardMaterial color="#2B2D31" roughness={0.45} />
        </mesh>
        {new Array(9).fill(0).map((_, i) => (
          <mesh key={i} position={[((i % 3) - 1) * 0.015, -0.02 - Math.floor(i / 3) * 0.02, 0.013]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.005, 0.005, 0.004, 10]} />
            <meshStandardMaterial color="#9AA0AA" />
          </mesh>
        ))}
        <mesh position={[0, 0.072, 0.0135 - press * 0.003]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 0.005, 24]} />
          <meshStandardMaterial color="#E0382C" />
        </mesh>
        <mesh position={[0, 0.072, 0.0163 - press * 0.003]}>
          <circleGeometry args={[0.0108, 24]} />
          <meshStandardMaterial map={button} emissive="#FF4F28" emissiveIntensity={0.15 + press * 0.6} />
        </mesh>
      </group>
      {/* power strip on the floor with its rocker switch, cable to the TV */}
      <group position={STRIP.toArray()} rotation={[0, -0.3, 0]}>
        <mesh geometry={stripGeo} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <meshStandardMaterial color="#F2F2EF" roughness={0.5} />
        </mesh>
        {[-0.12, -0.03, 0.06].map((x) => (
          <group key={x} position={[x, 0.032, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.026, 24]} />
              <meshStandardMaterial color="#DADAD5" />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.009, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.0035, 10]} />
                <meshStandardMaterial color="#2B2D31" />
              </mesh>
            ))}
          </group>
        ))}
        <group position={[0.165, 0.04, 0]} rotation={[0, 0, (switchOn - 0.5) * -0.3]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.056, 0.035]} />
            <meshStandardMaterial map={rocker} emissive="#FF4A3A" emissiveIntensity={switchOn * 0.5} />
          </mesh>
        </group>
        <mesh position={[0.11, 0.034, 0.022]}>
          <sphereGeometry args={[0.004, 8, 8]} />
          <meshStandardMaterial color="#3BD16F" emissive="#3BD16F" emissiveIntensity={switchOn * 2} />
        </mesh>
      </group>
      <mesh position={[0.55, 0.015, -1.75]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.006, 0.006, 1.0, 6]} />
        <meshStandardMaterial color="#2B2D31" />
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
  const ring = useMemo(() => new THREE.TorusGeometry(R, TUBE, 16, 96, Math.PI * 2 - q), [q]);
  const bar = useMemo(() => new THREE.CapsuleGeometry(TUBE, 1.05, 8, 16), []);
  const col = (a: number) => new THREE.Color(HOLO.line).lerp(new THREE.Color("#FF4F28"), a);
  return (
    <group>
      <mesh geometry={ring} position={[ringX, 0, 0]} rotation={[0, 0, Math.PI / 2 + q / 2]}>
        <meshStandardMaterial color={col(accentRing)} emissive={col(accentRing)} emissiveIntensity={0.9} transparent opacity={0.9} roughness={0.3} />
      </mesh>
      <mesh geometry={bar} position={[barX, barY, 0]}>
        <meshStandardMaterial color={col(accentBar)} emissive={col(accentBar)} emissiveIntensity={0.9} transparent opacity={0.92} roughness={0.3} />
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
    return { gap: GAP * (1 - u), barX: -1.9 * u, barY: 0.55 * (1 - u), ringX: 0.9 * u, accentBar: prog(t, onW - 0.2, onW + 0.1), accentRing: 0.0 * offW };
  }
  const ins = word(tl, "join", "inside", b.join + 1.0) - 0.3;
  const u = prog(t, ins, ins + 1.0, Easing.inOut(Easing.cubic));
  return { gap: GAP * u, barX: -1.9 * (1 - u), barY: 0.55 * u, ringX: 0.9 * (1 - u), accentBar: 0, accentRing: 0 };
};
const Holo: React.FC<{ t: number; b: B; tl: Timeline; second?: boolean }> = ({ t, b, tl, second }) => {
  const s = glyphState(t, b, tl, !!second);
  const spin = second ? Math.sin(t * 0.6) * 0.12 : Math.sin(t * 0.7) * 0.18;
  return (
    <>
      <HoloEnv amount={1} floorY={-1.7} />
      <pointLight position={[0, 2, 3]} intensity={6} color={HOLO.line} />
      <group rotation={[0, spin, 0]}>
        <PowerGlyph {...s} />
      </group>
    </>
  );
};
const holoPose = (b: B, second: boolean) => {
  const keys = second
    ? movesToKeys({ pos: V(1.6, 1.0, 11.0), target: V(-0.5, 0.1, 0), fov: 40 }, [
        { from: b.join, to: b.join + 2.6, pos: V(0.4, 0.5, 8.0), target: V(0, 0.25, 0) },
        { from: b.twist, to: b.outro, pos: V(-0.5, 0.4, 7.2), target: V(0, 0.25, 0) },
      ])
    : movesToKeys({ pos: V(0, 0.7, 5.2), target: V(0, 0.2, 0), fov: 40 }, [
        { from: b.sting + 1.3, to: b.split + 1.2, pos: V(0, 0.6, 7.6), target: V(0, 0.2, 0), ease: Easing.out(Easing.cubic) },
        { from: b.split + 1.2, to: b.binary + 1.5, pos: V(-0.3, 0.5, 11.0), target: V(-0.5, 0.15, 0) },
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
    { from: zero + 0.8, to: b.binary - 0.1, text: "1", at: () => V(-1.9, 0.75, 0) },
    { from: zero + 0.9, to: b.binary - 0.1, text: "0", at: () => V(0.9, 1.15, 0) },
    { from: b.binary + 0.3, to: c.toStrip - 0.3, text: "1 = on", at: () => V(-1.9, 0.75, 0), accent: true },
    { from: b.binary + 0.6, to: c.toStrip - 0.3, text: "0 = off", at: () => V(0.9, 1.15, 0) },
    { from: b.strip + 0.6, to: c.toHolo2 - 0.3, text: "I = on, O = off", at: () => STRIP.clone().add(V(0.158, 0.045, 0.049)), accent: true },
    { from: ins + 1.0, to: stb - 0.2, text: "1 inside 0", at: () => V(0, 1.35, 0) },
    { from: stb - 0.1, to: pw - 0.2, text: "officially: stand-by", at: () => V(0, 1.35, 0) },
    { from: pw - 0.1, to: c.toRoom2 - 0.3, text: "now: power", at: () => V(0, 1.35, 0), accent: true },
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
