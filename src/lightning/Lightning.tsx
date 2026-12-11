// Lightning (guidebook format, 11-12 Dec): why everyone on a plane is fine when lightning hits it.
// Frame 1: a daytime storm, our airliner flying, a bolt already striking the nose -> hint "Watch where it goes"
// (the glow races along the crown to the tail) -> silent stamp -> 2D side view: in at the nose, along the skin,
// people inside untouched -> second clue mid-clip: 2D cut through the fuselage, current only on the outer ring ->
// back in the storm: the bolt leaves from the tail -> "about once a year" -> payoff: out of the cloud into the sun
// -> cta returns to the frame-1 storm framing so it loops.
// Calm tone, no crash imagery. Units: scene units (airplane scaled 1/2.6 m); nose +x, up +y, right +z.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { Explainer, ExplainerProps, FactCard, PinnedLabel } from "../common/Explainer";
import { BlenderAirplane } from "../common/airplane3d";
import { Clouds, DaySky, HOLO, glowTexture } from "../common/env";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

const XF = 0.32;
const BOLT = "#F3EEFF";
const BOLT_GLOW = "#B9A8FF";
const CURRENT = "#9FE8FF";

type B = Record<"hook" | "hint" | "sting" | "skin" | "outside" | "path" | "exit" | "tailW" | "because" | "fact" | "payoff" | "cta" | "end", number>;
const beats = (tl: Timeline): B => {
  const o = beats0(tl);
  o.tailW = word(tl, "exit", "tail", o.exit + 1.2);
  o.because = word(tl, "exit", "because", o.exit + 3.0);
  return o;
};
const beats0 = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  hint: beatOf(tl, "hint"),
  sting: beatOf(tl, "sting"),
  skin: beatOf(tl, "skin"),
  outside: beatOf(tl, "outside"),
  path: beatOf(tl, "path"),
  exit: beatOf(tl, "exit"),
  tailW: 0,
  because: 0,
  fact: beatOf(tl, "fact"),
  payoff: beatOf(tl, "payoff"),
  cta: beatOf(tl, "cta"),
  end: tl.seconds,
});
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

type World = "storm" | "side" | "ring" | "path" | "tail" | "tips" | "wide" | "sun" | "back";
const cuts = (b: B) => ({
  toSide: b.sting + 0.15, // the stamp sits over the cut
  toRing: b.outside - 0.1,
  toPath: b.path - 0.1,
  toTail: b.exit - 0.1,
  toTips: b.because - 0.15,
  toWide: b.fact - 0.1,
  toSun: b.payoff - 0.1,
  toBack: b.cta - 0.1,
});
const segments = (b: B): { w: World; a: number }[] => {
  const c = cuts(b);
  return [
    { w: "storm", a: -1 },
    { w: "side", a: c.toSide },
    { w: "ring", a: c.toRing },
    { w: "path", a: c.toPath },
    { w: "tail", a: c.toTail },
    { w: "tips", a: c.toTips },
    { w: "wide", a: c.toWide },
    { w: "sun", a: c.toSun },
    { w: "back", a: c.toBack },
  ];
};
const worldAt = (t: number, b: B): World => {
  let w: World = "storm";
  for (const x of segments(b)) if (t >= x.a) w = x.w;
  return w;
};

// key points on the airliner (scene units)
const NOSE = V(7.22, -0.02, 0);
const FIN_TIP = V(-6.55, 2.98, 0);
// the path the current takes in the storm shots: nose -> over the crown -> up the fin to its tip
const SKIN_PATH = new THREE.CatmullRomCurve3([NOSE, V(6.7, 0.42, 0), V(5.6, 0.7, 0), V(3, 0.76, 0), V(0, 0.76, 0), V(-3, 0.76, 0), V(-4.6, 0.82, 0), V(-5.4, 1.4, 0), V(-6.0, 2.2, 0), FIN_TIP]);

// frame 1 and the last frame share this framing
const OPEN_POS = V(17.5, 2.6, 7.5);
const OPEN_TGT = V(3.4, 1.4, 0);

const poseFor = (w: World, b: B) => {
  const c = cuts(b);
  let keys;
  if (w === "storm")
    keys = movesToKeys({ pos: OPEN_POS, target: OPEN_TGT, fov: 40 }, [
      { from: 0, to: b.hint, pos: V(16.5, 2.3, 7.8), target: V(3.0, 1.2, 0) },
      // hint: follow the glow back along the crown to the tail
      { from: b.hint - 0.1, to: c.toSide + XF, pos: V(-1.5, 3.6, 11), target: V(-4.8, 1.6, 0), ease: Easing.inOut(Easing.cubic) },
    ]);
  else if (w === "tail")
    keys = movesToKeys({ pos: V(-14, 4.2, 9), target: V(-6, 2.0, 0), fov: 40 }, [
      { from: c.toTail - XF, to: c.toTips + XF, pos: V(-13, 3.6, 10.5), target: V(-5.5, 1.6, 0) },
    ]);
  else if (w === "wide")
    // the fact: the whole plane flying on through the rain
    keys = movesToKeys({ pos: V(16, 3.8, 16), target: V(0, 0.7, 0), fov: 40 }, [
      { from: c.toWide - XF, to: c.toSun + XF, pos: V(14, 3.2, 17.5), target: V(0.5, 0.8, 0) },
    ]);
  else if (w === "sun")
    keys = movesToKeys({ pos: V(19, 1.4, 12), target: V(3, 0.9, 0), fov: 40 }, [
      { from: c.toSun - XF, to: c.toBack + XF, pos: V(16, 3.0, 15.5), target: V(2.6, 1.1, 0) },
    ]);
  else
    // cta: back in the storm, settling into the frame-1 framing
    keys = movesToKeys({ pos: V(15, 3.5, 17), target: V(0, 0.7, 0), fov: 40 }, [
      { from: c.toBack - XF, to: b.end, pos: OPEN_POS, target: OPEN_TGT, ease: Easing.inOut(Easing.cubic) },
    ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.15), fov: 40 });
};

// ---------------- 3D parts ----------------
const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Jagged bolt between two points, re-drawn every few frames so it flickers. */
const Bolt: React.FC<{ from: THREE.Vector3; to: THREE.Vector3; amount: number; seed: number; frame: number }> = ({ from, to, amount, seed, frame }) => {
  const s = seed + Math.floor(frame / 3);
  const geo = useMemo(() => {
    const n = 18;
    const dir = to.clone().sub(from);
    const len = dir.length();
    const side = new THREE.Vector3(0, 0, 1).cross(dir).normalize();
    const side2 = dir.clone().cross(side).normalize();
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = from.clone().add(dir.clone().multiplyScalar(u));
      if (i > 0 && i < n) {
        const j = len * 0.05 * (1 - Math.abs(u - 0.5));
        p.add(side.clone().multiplyScalar((rand(s * 13 + i) - 0.5) * 2 * j)).add(side2.clone().multiplyScalar((rand(s * 7 + i + 3) - 0.5) * 2 * j));
      }
      pts.push(p);
    }
    const main = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), 80, 0.04, 6, false);
    const glow = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), 80, 0.13, 6, false);
    // two short branches
    const br = [5, 10].map((k, bi) => {
      const a = pts[k];
      const bp = [a];
      for (let i = 1; i <= 4; i++) bp.push(a.clone().add(dir.clone().multiplyScalar(0.035 * i)).add(side.clone().multiplyScalar((bi ? -1 : 1) * 0.5 * i + (rand(s + i + bi * 9) - 0.5) * 0.4)));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 20, 0.025, 5, false);
    });
    return { main, glow, br };
  }, [from, to, s]);
  if (amount <= 0.01) return null;
  return (
    <group>
      <mesh geometry={geo.main}>
        <meshBasicMaterial color={BOLT} transparent opacity={amount} toneMapped={false} />
      </mesh>
      <mesh geometry={geo.glow}>
        <meshBasicMaterial color={BOLT_GLOW} transparent opacity={0.35 * amount} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {geo.br.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial color={BOLT} transparent opacity={0.7 * amount} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};

/** The current racing along the skin: glowing beads lit up to `head` (0..1 along SKIN_PATH), fading behind. */
const SkinCurrent: React.FC<{ head: number; fade: number; t: number }> = ({ head, fade, t }) => {
  const tex = useMemo(glowTexture, []);
  const pts = useMemo(() => SKIN_PATH.getSpacedPoints(110), []);
  if (head <= 0 || fade <= 0) return null;
  return (
    <group>
      {pts.map((p, i) => {
        const u = i / (pts.length - 1);
        if (u > head) return null;
        const behind = head - u;
        const o = fade * Math.max(0.25, 1 - behind * 1.6) * (0.75 + 0.25 * Math.sin(t * 40 + i));
        const big = behind < 0.04 ? 1.8 : 1;
        return (
          <sprite key={i} position={p} scale={[0.55 * big, 0.55 * big, 1]}>
            <spriteMaterial map={tex} color={CURRENT} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

/** Storm sky: slate dome, darker overhead, lit up by each flash. */
const StormSky: React.FC<{ flash: number }> = ({ flash }) => {
  const dome = useMemo(() => {
    const g = new THREE.SphereGeometry(90, 40, 24);
    const top = new THREE.Color("#3C4656");
    const hor = new THREE.Color("#8D97A6");
    const below = new THREE.Color("#5E6878");
    const pos = g.attributes.position;
    const cols: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 90;
      const c = y > 0 ? hor.clone().lerp(top, Math.min(1, y / 0.5)) : hor.clone().lerp(below, Math.min(1, -y * 2));
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={dome}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[89, 24, 16]} />
        <meshBasicMaterial color="#EDE8FF" side={THREE.BackSide} transparent opacity={0.45 * flash} depthWrite={false} />
      </mesh>
      <hemisphereLight args={["#C9D3E2", "#4A5262", 0.75 + 1.6 * flash]} />
      <directionalLight position={[4, 9, 6]} intensity={0.9 + 2.5 * flash} color="#E6ECFF" />
    </group>
  );
};

/** Rain streaks streaming past (deterministic from the frame). */
const Rain: React.FC<{ frame: number; amount: number }> = ({ frame, amount }) => {
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const N = 420;
  const arr = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) {
    const x0 = (rand(i) - 0.5) * 50, y0 = rand(i + 99) * 24 - 8, z0 = (rand(i + 7) - 0.5) * 30 + 4;
    const y = ((y0 - frame * 0.5) % 24 + 24) % 24 - 8;
    const x = ((x0 - frame * 0.9) % 50 + 50) % 50 - 25;
    arr.set([x, y, z0, x + 0.5, y + 0.35, z0], i * 6);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  if (amount <= 0) return null;
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#DCE6F2" transparent opacity={0.35 * amount} depthWrite={false} />
    </lineSegments>
  );
};

const Storm: React.FC<{ t: number; frame: number; b: B; tl: Timeline; mode: "open" | "tail" | "back" }> = ({ t, frame, b, tl, mode }) => {
  // strike 1 on frame 1 at the nose; the current runs to the tail through the hint; strike 2 leaves from the tail
  const hit1 = mode === "open" ? 1 - prog(t, 0.55, 0.95) : 0;
  const head = mode === "open" ? prog(t, 0.35, b.sting + 0.1, Easing.inOut(Easing.quad)) : 0;
  const jumpW = b.tailW;
  const hit2 = mode === "tail" ? prog(t, jumpW - 0.1, jumpW) * (1 - prog(t, jumpW + 0.55, jumpW + 0.95)) : 0;
  const flicker = (x: number) => x * (0.7 + 0.3 * Math.sin(frame * 2.7));
  const flash = Math.max(flicker(hit1), flicker(hit2));
  const bob = Math.sin(t * 1.3) * 0.12;
  return (
    <>
      <StormSky flash={flash} />
      <Clouds center={V(0, -9, -14)} area={[90, 6, 40]} speed={-0.3} scale={1.8} tint={["#AEB6C2", "#6F7886"]} count={16} />
      <Clouds center={V(0, 7, -18)} area={[90, 4, 30]} speed={-0.2} scale={2.4} seed={40} count={10} tint={["#8A93A1", "#5D6674"]} />
      <Clouds center={V(0, -12, 4)} area={[90, 4, 16]} speed={-0.45} scale={2.0} seed={80} count={8} tint={["#9AA3B0", "#68717F"]} />
      <Rain frame={frame} amount={1} />
      <group position={[0, bob, 0]} rotation={[0.03, 0, -0.02]}>
        <BlenderAirplane controls={{ gear: 1 }} fanSpin={t * 5} night={{ nav: 1, beacon: 0.8 }} />
        <SkinCurrent head={head} fade={mode === "open" ? 1 - prog(t, b.sting, b.sting + 0.4) : 0} t={t} />
        <Bolt from={V(11, 15, -3)} to={NOSE} amount={hit1} seed={3} frame={frame} />
        <Bolt from={FIN_TIP} to={V(-15, -14, -10)} amount={hit2} seed={11} frame={frame} />
        {/* a glow on the skin just after the exit strike */}
        <SkinGlowAt at={FIN_TIP} amount={hit2} />
      </group>
    </>
  );
};
const SkinGlowAt: React.FC<{ at: THREE.Vector3; amount: number }> = ({ at, amount }) => {
  const tex = useMemo(glowTexture, []);
  if (amount <= 0) return null;
  return (
    <sprite position={at} scale={[1.6, 1.6, 1]}>
      <spriteMaterial map={tex} color={CURRENT} transparent opacity={amount} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  );
};

const Sunny: React.FC<{ t: number }> = ({ t }) => (
  <>
    <DaySky sunDir={V(0.4, 0.5, 0.75)} />
    <Clouds center={V(0, -6, -10)} area={[90, 6, 40]} speed={-0.35} scale={1.8} count={16} />
    <Clouds center={V(0, -12, 2)} area={[90, 4, 16]} speed={-0.5} scale={2.2} seed={40} count={10} />
    <group position={[0, Math.sin(t * 1.1) * 0.1, 0]} rotation={[0.04, 0, 0]}>
      <BlenderAirplane controls={{ gear: 1 }} fanSpin={t * 5} />
    </group>
  </>
);

// ---------------- 2D helpers ----------------
const Pill: React.FC<{ x: number; y: number; text: string; color: string; o: number }> = ({ x, y, text, color, o }) =>
  o > 0 ? (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.85 + 0.15 * o})`, opacity: o, fontFamily: FONT, fontWeight: 700, fontSize: 44, color: "#fff", background: color, padding: "10px 28px", borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 10px 26px rgba(0,0,0,0.22)" }}>{text}</div>
  ) : null;
const Tag: React.FC<{ x: number; y: number; text: string; o: number; color?: string }> = ({ x, y, text, o, color = HOLO.line }) =>
  o > 0 ? <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%,-50%)", opacity: o, fontFamily: FONT, fontWeight: 700, fontSize: 40, color, whiteSpace: "nowrap" }}>{text}</div> : null;
const Grid: React.FC<{ id: string }> = ({ id }) => (
  <>
    <defs>
      <pattern id={id} width="60" height="60" patternUnits="userSpaceOnUse">
        <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
      </pattern>
    </defs>
    <rect width={1080} height={1920} fill={`url(#${id})`} />
  </>
);
const zig = (x0: number, y0: number, x1: number, y1: number, seed: number) => {
  let d = `M ${x0} ${y0}`;
  const n = 7;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const j = i < n ? (rand(seed + i) - 0.5) * 60 : 0;
    d += ` L ${x0 + (x1 - x0) * u + j} ${y0 + (y1 - y0) * u}`;
  }
  return d;
};

// ---------------- 2D: the airliner from above, to scale ----------------
// A320 numbers (length 37.57 m, span 35.8 m, body 3.95 m wide), nose up the screen. K px per metre.
const TK = 23.4, TX = 540, TY = 520;
const tp = (sM: number, wM: number) => `${(TX + wM * TK).toFixed(1)} ${(TY + sM * TK).toFixed(1)}`; // s = metres from the nose, w = metres right
const BODY: [number, number][] = [[0, 0], [0.6, 0.75], [1.5, 1.3], [2.8, 1.72], [4.5, 1.95], [6, 1.975], [27, 1.975], [30, 1.75], [33, 1.25], [35.5, 0.8], [37.57, 0.32]];
const bodySide = (side: 1 | -1) => "M " + BODY.map(([sM, w]) => tp(sM, side * w)).join(" L ");
const bodyFill = "M " + BODY.map(([sM, w]) => tp(sM, w)).join(" L ") + " L " + [...BODY].reverse().map(([sM, w]) => tp(sM, -w)).join(" L ") + " Z";
const wing = (d: 1 | -1) => `M ${tp(13.2, d * 1.9)} L ${tp(21.2, d * 17.9)} L ${tp(22.7, d * 17.9)} L ${tp(19.8, d * 6.3)} L ${tp(19.8, d * 1.9)} Z`;
const stab = (d: 1 | -1) => `M ${tp(31.2, d * 1.5)} L ${tp(34.6, d * 6.2)} L ${tp(35.8, d * 6.2)} L ${tp(34.4, d * 1.4)} Z`;
const nacelle = (d: 1 | -1) => `M ${tp(11.2, d * 4.8)} L ${tp(11.2, d * 6.7)} L ${tp(15.8, d * 6.55)} L ${tp(15.8, d * 4.95)} Z`; // hangs ahead of the wing on its pylon
const TIPS = { nose: [0, 0], tail: [37.3, 0], wingL: [21.9, -17.9], wingR: [21.9, 17.9], stabL: [35.2, -6.2], stabR: [35.2, 6.2] } as const;
const tipXY = (k: keyof typeof TIPS) => ({ x: TX + TIPS[k][1] * TK, y: TY + TIPS[k][0] * TK });

const TopPlane: React.FC<{ people?: string; skin?: string; skinWidth?: number }> = ({ people = "#C9DBF5", skin = HOLO.line, skinWidth = 5 }) => (
  <g>
    {[1, -1].map((d) => (
      <g key={d}>
        <path d={wing(d as 1 | -1)} fill={HOLO.fill} fillOpacity={0.2} stroke={HOLO.line} strokeWidth={4} strokeLinejoin="round" />
        <path d={stab(d as 1 | -1)} fill={HOLO.fill} fillOpacity={0.2} stroke={HOLO.line} strokeWidth={4} strokeLinejoin="round" />
        <path d={nacelle(d as 1 | -1)} fill="#1C3D6E" stroke={HOLO.line} strokeWidth={3} />
      </g>
    ))}
    <path d={bodyFill} fill={HOLO.fill} fillOpacity={0.25} />
    {/* fin seen from above */}
    <path d={`M ${tp(29.5, -0.12)} L ${tp(37.0, -0.12)} L ${tp(37.0, 0.12)} L ${tp(29.5, 0.12)} Z`} fill={HOLO.line} opacity={0.6} />
    {/* passengers, six across */}
    {new Array(27).fill(0).map((_, r) =>
      [-1.55, -1.05, -0.55, 0.55, 1.05, 1.55].map((w, k) => {
        const [x, y] = tp(7 + r * 0.78, w).split(" ").map(Number);
        return <circle key={`${r}-${k}`} cx={x} cy={y} r={6} fill={people} opacity={0.9} />;
      }),
    )}
    <path d={bodySide(1)} fill="none" stroke={skin} strokeWidth={skinWidth} strokeLinejoin="round" />
    <path d={bodySide(-1)} fill="none" stroke={skin} strokeWidth={skinWidth} strokeLinejoin="round" />
  </g>
);

// in at the nose, along the skin on both sides, the people inside untouched
const Side2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const sIn = prog(t, b.sting, b.sting + 0.5, Easing.out(Easing.cubic));
  const noseW = word(tl, "skin", "nose", b.skin + 0.6);
  const racesW = word(tl, "skin", "races", b.skin + 1.2);
  const boltIn = prog(t, noseW - 0.25, noseW) * (1 - prog(t, noseW + 0.6, noseW + 1.0));
  const run = prog(t, racesW - 0.2, racesW + 1.4, Easing.inOut(Easing.quad));
  const safe = prog(t, racesW + 1.0, racesW + 1.5);
  const len = 37.6 * TK + 60;
  const nose = tipXY("nose");
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <Grid id="lgrid" />
        <g opacity={sIn} transform={`translate(540,960) scale(${0.94 + 0.06 * sIn}) translate(-540,-960)`}>
          <TopPlane people={safe > 0.5 ? "#7BE3A2" : "#C9DBF5"} />
          {[bodySide(1), bodySide(-1)].map((d, i) => (
            <g key={i}>
              <path d={d} fill="none" stroke={CURRENT} strokeWidth={18} strokeLinecap="round" strokeDasharray={`${len * run} ${len * 2}`} opacity={0.35} />
              <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" strokeDasharray={`${len * run} ${len * 2}`} />
            </g>
          ))}
          {boltIn > 0 ? <path d={zig(800, 250, nose.x, nose.y, 4 + Math.floor(t * 10))} stroke={BOLT} strokeWidth={10} fill="none" strokeLinejoin="round" opacity={boltIn} /> : null}
          {boltIn > 0 ? <circle cx={nose.x} cy={nose.y} r={60} fill={BOLT_GLOW} opacity={0.5 * boltIn} /> : null}
        </g>
      </svg>
      <Tag x={720} y={640} text="metal skin" o={prog(t, racesW, racesW + 0.4)} />
      <Pill x={540} y={1450} text="around you, not through you" color="#2FB36B" o={safe} />
    </AbsoluteFill>
  );
};

// ---------------- 2D: side view, the plane is one stop on the bolt's path ----------------
const SK = 21.8, SX = 960, SY = 1000; // nose on the right
const sp = (sM: number, hM: number) => `${(SX - sM * SK).toFixed(1)} ${(SY - hM * SK).toFixed(1)}`; // h = metres above the body centre line
const SIDE_TOP: [number, number][] = [[0, -0.2], [0.8, 0.9], [2.0, 1.55], [3.6, 1.95], [5, 2.05], [28, 2.05], [33, 1.9], [37.57, 1.2]];
const SIDE_BOT: [number, number][] = [[0, -0.2], [0.8, -1.1], [2.5, -1.75], [5, -2.0], [26, -2.0], [30, -1.6], [34, -0.6], [37.57, 0.75]];
const sideOutline = "M " + SIDE_TOP.map(([a, h]) => sp(a, h)).join(" L ") + " L " + [...SIDE_BOT].reverse().map(([a, h]) => sp(a, h)).join(" L ") + " Z";
const sideFin = `M ${sp(27.5, 2.0)} L ${sp(33.6, 7.6)} L ${sp(36.4, 7.6)} L ${sp(37.0, 1.4)} Z`;
const FIN_TIP_2D = { x: SX - 35.6 * SK, y: SY - 7.6 * SK };
const skinPath2D = "M " + [sp(0, -0.2), sp(0.8, 0.9), sp(2.0, 1.55), sp(3.6, 1.95), sp(5, 2.05), sp(27.5, 2.05), sp(33.6, 7.6), sp(35.6, 7.6)].join(" L ");
const Cloud2D: React.FC<{ x: number; y: number; s: number; o: number }> = ({ x, y, s, o }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} opacity={o}>
    {[[-120, 10, 80], [-40, -30, 100], [60, -10, 90], [140, 20, 70], [0, 30, 110]].map(([cx, cy, r], i) => (
      <circle key={i} cx={cx} cy={cy} r={r} fill="#2A3B5E" stroke={HOLO.line} strokeWidth={4} />
    ))}
    <rect x={-190} y={30} width={400} height={90} fill="#2A3B5E" />
  </g>
);
const Path2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const pIn = prog(t, b.path - 0.2, b.path + 0.4, Easing.out(Easing.cubic));
  const stopW = word(tl, "path", "stop", b.path + 1.2);
  const cloudW = word(tl, "path", "cloud", b.path + 2.4);
  const s1 = prog(t, b.path + 0.1, b.path + 0.6); // cloud -> nose
  const run = prog(t, b.path + 0.5, stopW + 0.6, Easing.inOut(Easing.quad)); // along the skin
  const s2 = prog(t, stopW + 0.4, stopW + 1.0); // tail -> on down
  const bolt = (d: string, k: number) => (k > 0 ? <path d={d} stroke={BOLT} strokeWidth={9} fill="none" strokeLinejoin="round" strokeDasharray={`${2000 * k} 4000`} /> : null);
  const nose = { x: SX + 4, y: SY + 4 };
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <Grid id="pgrid" />
        <g opacity={pIn}>
          <Cloud2D x={830} y={610} s={0.95} o={1} />
          <Cloud2D x={300} y={1290} s={0.85} o={prog(t, cloudW - 0.2, cloudW + 0.3) * 0.9 + 0.1} />
          <path d={sideOutline} fill={HOLO.fill} fillOpacity={0.22} stroke={HOLO.line} strokeWidth={5} strokeLinejoin="round" />
          <path d={sideFin} fill={HOLO.fill} fillOpacity={0.22} stroke={HOLO.line} strokeWidth={5} strokeLinejoin="round" />
          {/* wing and engine, seen side-on */}
          <path d={`M ${sp(12.5, -1.3)} L ${sp(21.5, -0.6)} L ${sp(21.5, -0.9)} L ${sp(13, -1.7)} Z`} fill={HOLO.fill} fillOpacity={0.3} stroke={HOLO.line} strokeWidth={3} />
          <rect x={SX - 14.4 * SK} y={SY + 1.9 * SK} width={4.4 * SK} height={2.1 * SK} rx={20} fill="#1C3D6E" stroke={HOLO.line} strokeWidth={3} />
          {/* windows */}
          {new Array(26).fill(0).map((_, i) => (
            <rect key={i} x={SX - (6.5 + i * 0.8) * SK} y={SY - 0.75 * SK} width={8} height={11} rx={3} fill="#C9DBF5" opacity={0.85} />
          ))}
          {/* the path: cloud -> nose -> along the skin -> tail -> on down */}
          {bolt(zig(850, 700, nose.x, nose.y, 7), s1)}
          <path d={skinPath2D} fill="none" stroke={CURRENT} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${1100 * run} 3000`} opacity={0.4} />
          <path d={skinPath2D} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${1100 * run} 3000`} />
          {bolt(zig(FIN_TIP_2D.x, FIN_TIP_2D.y, 320, 1240, 15), s2)}
        </g>
      </svg>
      <Tag x={nose.x - 40} y={nose.y + 90} text="in" o={s1} color="#FFFFFF" />
      <Tag x={FIN_TIP_2D.x + 70} y={FIN_TIP_2D.y - 40} text="out" o={s2} color="#FFFFFF" />
      <Pill x={540} y={1445} text="the plane: just one stop on the way" color={C.orange} o={prog(t, stopW - 0.1, stopW + 0.3)} />
    </AbsoluteFill>
  );
};

// ---------------- 2D: why the tips (top view again, tips glowing) ----------------
const Tips2D: React.FC<{ t: number; from: number }> = ({ t, from }) => {
  const k = prog(t, from - 0.2, from + 0.4, Easing.out(Easing.cubic));
  const pulse = 0.6 + 0.4 * Math.sin(t * 8);
  const keys = Object.keys(TIPS) as (keyof typeof TIPS)[];
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <Grid id="tgrid" />
        <g opacity={k}>
          <TopPlane />
          {keys.map((key, i) => {
            const p = tipXY(key);
            const on = prog(t, from + 0.2 + i * 0.12, from + 0.5 + i * 0.12);
            return (
              <g key={key} opacity={on}>
                <circle cx={p.x} cy={p.y} r={46 * pulse} fill={CURRENT} opacity={0.35} />
                <circle cx={p.x} cy={p.y} r={14} fill="#FFFFFF" />
                {/* little sparks jumping off */}
                {[0, 1, 2].map((j) => {
                  const a = rand(i * 5 + j + Math.floor(t * 8)) * Math.PI * 2;
                  return <line key={j} x1={p.x} y1={p.y} x2={p.x + Math.cos(a) * 60} y2={p.y + Math.sin(a) * 60} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.8} />;
                })}
              </g>
            );
          })}
        </g>
      </svg>
      <Pill x={540} y={1450} text="sharp tips: easiest way on and off" color={C.orange} o={prog(t, from + 0.6, from + 1.0)} />
    </AbsoluteFill>
  );
};

// ---------------- 2D: cut through the fuselage, the current only on the outer ring ----------------
const Ring2D: React.FC<{ t: number; b: B; tl: Timeline }> = ({ t, b, tl }) => {
  const rIn = prog(t, b.outside - 0.2, b.outside + 0.4, Easing.out(Easing.cubic));
  const shellW = word(tl, "outside", "shell", b.outside + 0.8);
  const outW = word(tl, "outside", "outside", b.outside + 2.6);
  const shell = prog(t, shellW - 0.2, shellW + 0.3);
  const flow = prog(t, outW - 1.0, outW - 0.4);
  const ok = prog(t, outW + 0.1, outW + 0.5, Easing.out(Easing.back(1.6)));
  const cx = 540, cy = 930, R = 330;
  const dots = 26;
  return (
    <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <Grid id="rgrid" />
        <g opacity={rIn} transform={`translate(${cx},${cy}) scale(${0.9 + 0.1 * rIn})`}>
          {/* the shell */}
          <circle r={R} fill={HOLO.fill} fillOpacity={0.12} stroke={HOLO.line} strokeWidth={8 + 10 * shell} />
          {/* floor, cargo below */}
          <line x1={-300} y1={110} x2={300} y2={110} stroke={HOLO.line} strokeWidth={6} />
          <rect x={-150} y={150} width={130} height={110} rx={10} fill="none" stroke={HOLO.grid} strokeWidth={5} />
          <rect x={20} y={150} width={130} height={110} rx={10} fill="none" stroke={HOLO.grid} strokeWidth={5} />
          {/* seats with people */}
          {[-215, -140, 140, 215].map((x, i) => (
            <g key={i} transform={`translate(${x},0)`}>
              <rect x={-30} y={20} width={60} height={90} rx={12} fill="#2B4E86" stroke={HOLO.line} strokeWidth={3} />
              <circle cy={-30} r={26} fill={ok > 0.5 ? "#7BE3A2" : "#C9DBF5"} />
              <rect x={-26} y={-2} width={52} height={60} rx={20} fill={ok > 0.5 ? "#7BE3A2" : "#C9DBF5"} />
            </g>
          ))}
          {/* overhead bins */}
          <path d="M -250 -170 Q -200 -230 -120 -230 L -120 -150 L -250 -150 Z M 250 -170 Q 200 -230 120 -230 L 120 -150 L 250 -150 Z" fill="none" stroke={HOLO.grid} strokeWidth={5} />
          {/* current beads circling on the outer skin only */}
          {new Array(dots).fill(0).map((_, i) => {
            const a = (i / dots) * Math.PI * 2 + t * 2.4;
            return <circle key={i} cx={Math.cos(a) * (R + 4)} cy={Math.sin(a) * (R + 4)} r={13} fill="#FFFFFF" opacity={flow} />;
          })}
          <circle r={R + 4} fill="none" stroke={CURRENT} strokeWidth={30} opacity={0.3 * flow} />
          {/* inside: nothing */}
          {ok > 0 ? (
            <g transform={`translate(0,-95) scale(${ok})`}>
              <circle r={50} fill="#2FB36B" stroke="#fff" strokeWidth={7} />
              <path d="M -21 2 L -5 18 L 23 -14" stroke="#fff" strokeWidth={11} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : null}
        </g>
      </svg>
      <Tag x={540} y={530} text="metal shell" o={shell} />
      <Pill x={540} y={1400} text="current stays on the outside" color={C.orange} o={flow} />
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
  const render = (w: World) => {
    if (w === "side") return <Side2D t={t} b={b} tl={tl} />;
    if (w === "ring") return <Ring2D t={t} b={b} tl={tl} />;
    if (w === "path") return <Path2D t={t} b={b} tl={tl} />;
    if (w === "tips") return <Tips2D t={t} from={cuts(b).toTips} />;
    if (w === "sun")
      return (
        <SceneCanvas pose={poses[w]} env={0.35}>
          <Sunny t={t} />
        </SceneCanvas>
      );
    return (
      <SceneCanvas pose={poses[w]} env={0.25}>
        <Storm t={t} frame={frame} b={b} tl={tl} mode={w === "storm" ? "open" : w === "tail" ? "tail" : "back"} />
      </SceneCanvas>
    );
  };
  // screen flash on frame 1's strike and the exit strike
  const jumpW = b.tailW;
  const flash = Math.max(1 - prog(t, 0.05, 0.5), prog(t, jumpW - 0.1, jumpW) * (1 - prog(t, jumpW + 0.1, jumpW + 0.5)));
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
      <AbsoluteFill style={{ backgroundColor: "#F4F2FF", opacity: Math.max(0.14 * bloom, 0.35 * flash), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const Lightning: React.FC<ExplainerProps> = (props) => {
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
    return w === "side" || w === "ring" || w === "path" || w === "tips" ? P.storm(0) : P[w](t);
  };
  const onceW = word(tl, "fact", "once", b.fact + 1.2);
  const labels: PinnedLabel[] = [
    { from: 0.9, to: b.hint - 0.1, text: "lightning", at: () => V(9.5, 8, -3), accent: true },
    { from: b.hint + 0.3, to: c.toSide - 0.1, text: "along the skin", at: () => V(-3, 1.0, 0) },
    { from: b.tailW + 0.1, to: c.toTips - 0.1, text: "out at the tail", at: () => FIN_TIP.clone(), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Lightning just hit this [plane].", "So why is everyone fine?"]}
      question={["", ""]}
      labels={labels}
      extras={(t) => <FactCard t={t} from={onceW - 0.3} to={c.toSun - 0.1} big="≈ 1× a year" small="per airliner, on average" top={1080} bigSize={150} />}
    />
  );
};
