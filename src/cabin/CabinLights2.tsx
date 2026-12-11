// Cabin lights v2: the retention format (docs/GUIDEBOOK.md sections 1, 7, 8, 14-15; 11 Dec analysis).
// Frame 1: inside the cabin, the lights already dimming, camera moving + the contradiction hook ->
// 2-4 s hint "It's all about your eyes" (push to a window) -> silent "Wait… Wut?!" stamp over the cut ->
// eye 2D (pupil opens slowly) -> second clue mid-clip: low along the aisle, the floor path glows to EXIT ->
// window shade slides up -> safe-side hologram -> payoff back in the cabin at the exit door ->
// spoken "Now you know. Follow…" while the camera returns to the frame-1 framing, so it loops.
// Reuses the v1 parts (src/cabin/CabinLights.tsx). Safe wording: what crews do, not a law. Units: metres.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../brand/brand";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { B as B1, Cabin, CabinMode, EXIT_DOOR, EXIT_SIGN, Eye2D, Layer, ROWS, SHADE_WIN, Safe2D, XF } from "./CabinLights";

type B = Record<"hook" | "hint" | "sting" | "eyes" | "path" | "shade" | "payoff" | "cta" | "end", number>;
const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  hint: beatOf(tl, "hint"),
  sting: beatOf(tl, "sting"),
  eyes: beatOf(tl, "eyes"),
  path: beatOf(tl, "path"),
  shade: beatOf(tl, "shade"),
  payoff: beatOf(tl, "payoff"),
  cta: beatOf(tl, "cta"),
  end: tl.seconds,
});
// the v1 parts read v1 beat names
const asV1 = (b: B): B1 => ({ hook: b.hook, night: b.hint, dim: b.hint, tease: b.hint, sting: b.sting, eyes: b.eyes, path: b.path, shade: b.shade, outro: b.cta, end: b.end });
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

type World = "open" | "eye" | "aisle" | "shade" | "safe" | "door" | "back";
const cuts = (b: B, tl: Timeline) => ({
  toEye: b.sting + 0.15, // the stamp sits over the cut
  toAisle: b.path - 0.1,
  toShade: b.shade - 0.1,
  toSafe: Math.min(word(tl, "shade", "crew", b.shade + 2.0) - 0.2, b.payoff - 2.6), // the safe-side reveal needs ~2.5 s on screen
  toDoor: b.payoff - 0.1,
  toBack: b.cta - 0.1,
});
const segments = (b: B, tl: Timeline): { w: World; a: number }[] => {
  const c = cuts(b, tl);
  return [
    { w: "open", a: -1 },
    { w: "eye", a: c.toEye },
    { w: "aisle", a: c.toAisle },
    { w: "shade", a: c.toShade },
    { w: "safe", a: c.toSafe },
    { w: "door", a: c.toDoor },
    { w: "back", a: c.toBack },
  ];
};
const worldAt = (t: number, b: B, tl: Timeline): World => {
  let w: World = "open";
  for (const x of segments(b, tl)) if (t >= x.a) w = x.w;
  return w;
};

// frame 1 and the last frame share this framing, so the loop joins
const OPEN_POS = V(0.08, 1.58, 1.9);
const OPEN_TGT = V(-0.3, 1.5, -4.5);
const litOpen = (t: number) => 0.6 * (1 - prog(t, 0, 2.2, Easing.inOut(Easing.sin))); // already dimming on frame 1

const poseFor = (w: World, b: B, tl: Timeline) => {
  const c = cuts(b, tl);
  let keys;
  if (w === "open")
    keys = movesToKeys({ pos: OPEN_POS, target: OPEN_TGT, fov: 40 }, [
      { from: 0, to: b.hint, pos: V(0.05, 1.5, 1.2), target: V(-0.2, 1.45, -4.5) },
      // hint: push to a window ("it's all about your eyes")
      { from: b.hint - 0.2, to: b.hint + 1.1, pos: V(1.45, 1.22, ROWS[2] + 0.55), target: V(1.95, 1.2, ROWS[2] + 0.1), ease: Easing.inOut(Easing.cubic) },
    ]);
  else if (w === "aisle")
    keys = movesToKeys({ pos: V(0.0, 0.42, 1.8), target: V(0, 0.3, -6), fov: 40 }, [
      { from: c.toAisle - XF, to: c.toAisle + 1.6, pos: V(0.0, 0.5, 0.4), target: V(0, 0.4, -6.5) },
      { from: c.toAisle + 1.6, to: c.toShade + XF, pos: V(0.05, 1.1, -3.6), target: EXIT_SIGN.clone().add(V(0, -0.3, 0)), ease: Easing.inOut(Easing.cubic) },
    ]);
  else if (w === "shade")
    keys = movesToKeys({ pos: V(1.0, 1.3, SHADE_WIN.z + 0.9), target: SHADE_WIN.clone(), fov: 40 }, [
      { from: c.toShade - XF, to: c.toSafe + XF, pos: V(1.5, 1.24, SHADE_WIN.z + 0.42), target: SHADE_WIN.clone() },
    ]);
  else if (w === "door")
    // payoff: standing height, the whole glowing path runs to the EXIT sign and the exit door
    keys = movesToKeys({ pos: V(0.32, 1.78, -0.6), target: V(-0.45, 1.0, -7.0), fov: 40 }, [
      { from: c.toDoor - XF, to: c.toBack, pos: V(0.12, 1.62, -2.7), target: V(-0.5, 1.05, -7.0) },
    ]);
  else
    // cta: pull back up the aisle into the frame-1 framing
    keys = movesToKeys({ pos: V(0.1, 1.4, -2.2), target: V(-0.2, 1.4, -6), fov: 40 }, [
      { from: c.toBack - XF, to: b.end, pos: OPEN_POS, target: OPEN_TGT, ease: Easing.inOut(Easing.cubic) },
    ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, 0.12), fov: 40 });
};

const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b, tl);
  const c = cuts(b, tl);
  const b1 = useMemo(() => asV1(b), [b]);
  const poses = useMemo(() => {
    const o: Partial<Record<World, (t: number) => Pose>> = {};
    for (const s of segs) o[s.w] = poseFor(s.w, b, tl);
    return o as Record<World, (t: number) => Pose>;
  }, [b, tl]); // eslint-disable-line react-hooks/exhaustive-deps
  const k = (at: number) => interpolate(t, [at - XF, at + XF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const bell = (x: number) => Math.sin(Math.PI * x);
  const cabin = (w: World, mode: CabinMode, extra: Partial<React.ComponentProps<typeof Cabin>> = {}) => (
    <SceneCanvas pose={poses[w]} env={w === "open" ? 0.05 + 0.3 * litOpen(t) : 0.06}>
      <Cabin t={t} b={b1} tl={tl} mode={mode} pillow={false} {...extra} />
    </SceneCanvas>
  );
  const render = (w: World) => {
    if (w === "open") return cabin(w, "cabin", { lit: litOpen(t) });
    if (w === "eye") return <Eye2D t={t} b={b1} tl={tl} />;
    if (w === "aisle") return cabin(w, "aisle", { chaseFrom: b.path, hazeAt: -1 });
    if (w === "shade") return cabin(w, "shade", { shadeAt: b.shade + 0.3 });
    if (w === "safe") return <Safe2D t={t} from={c.toSafe} quick />;
    if (w === "door") return cabin(w, "door", { chaseFrom: b.payoff - 1 });
    return cabin(w, "cabin", { lit: 0 });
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
      <AbsoluteFill style={{ backgroundColor: "#F4FAFF", opacity: 0.14 * bloom, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const CabinLights2: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const c = cuts(b, tl);
  const P = useMemo(() => {
    const o: Partial<Record<World, (t: number) => Pose>> = {};
    for (const s of segments(b, tl)) o[s.w] = poseFor(s.w, b, tl);
    return o as Record<World, (t: number) => Pose>;
  }, [b, tl]);
  const main = (t: number) => {
    const w = worldAt(t, b, tl);
    return w === "eye" || w === "safe" ? P.open(0) : P[w](t);
  };
  const glowW = word(tl, "path", "glowing", b.path + 1.6);
  const labels: PinnedLabel[] = [
    { from: 0.0, to: b.hint - 0.1, text: "cabin lights", at: () => V(-0.2, 2.2, -2.6) },
    { from: glowW - 0.2, to: c.toShade - 0.2, text: "floor path lights", at: () => V(0.27, 0.05, -2.2), accent: true },
    { from: b.shade + 0.2, to: c.toSafe - 0.2, text: "window shade", at: () => SHADE_WIN.clone().add(V(0, 0.2, 0)), accent: true },
    { from: b.payoff + 0.2, to: c.toBack - 0.1, text: "EXIT", at: () => EXIT_DOOR.clone().add(V(0.05, 1.0, 0.05)), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Why do planes turn", "the lights [down] to land?"]} // owner, 11 Dec: the original v1 question reads clearer
      question={["", ""]}
      labels={labels}
    />
  );
};
