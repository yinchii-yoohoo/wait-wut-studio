// Cabin lights v3 (owner, 11 Dec night: v2 felt too short; bring back "no, it's not so you can take a nap"
// and the new follow button). Retention format (docs/GUIDEBOOK.md): frame 1 inside the cabin, lights already
// dimming + the v1 hook -> the nap gag (camera drops onto the neck pillow, "nap time? 😴" crossed out) ->
// silent stamp -> 2D eye: bright -> dark, the pupil opens slowly -> real world: our airliner on a dusk approach
// over city lights ("take-off and landing, especially at night") -> low along the aisle, the floor path glows to
// EXIT -> window shade slides up -> safe-side hologram -> payoff: standing view of the glowing exit path with
// the nap callback, then the plane on short final with its landing lights on -> cta returns to the frame-1 cabin framing so it loops.
// Reuses the v1 parts (src/cabin/CabinLights.tsx). Safe wording: what crews do, not a law. Calm: no crash imagery.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../brand/brand";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Pose, SceneCanvas, V, float, keysPose, movesToKeys } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { B as B1, Cabin, CabinMode, EXIT_DOOR, EXIT_SIGN, Exterior, Eye2D, Layer, NapPill, PILLOW, ROWS, SHADE_WIN, Safe2D, XF } from "./CabinLights";

type B = Record<"hook" | "nap" | "sting" | "eyes" | "adapt" | "when" | "path" | "shade" | "payoff" | "cta" | "end", number>;
const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  nap: beatOf(tl, "nap"),
  sting: beatOf(tl, "sting"),
  eyes: beatOf(tl, "eyes"),
  adapt: beatOf(tl, "adapt"),
  when: beatOf(tl, "when"),
  path: beatOf(tl, "path"),
  shade: beatOf(tl, "shade"),
  payoff: beatOf(tl, "payoff"),
  cta: beatOf(tl, "cta"),
  end: tl.seconds,
});
// the v1 parts read v1 beat names
const asV1 = (b: B): B1 => ({ hook: b.hook, night: b.nap, dim: b.nap, tease: b.nap, sting: b.sting, eyes: b.eyes, path: b.path, shade: b.shade, outro: b.cta, end: b.end });
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

type World = "open" | "eye" | "approach" | "aisle" | "shade" | "safe" | "door" | "land" | "back";
const cuts = (b: B, tl: Timeline) => ({
  toEye: b.sting + 0.15, // the stamp sits over the cut
  toApproach: b.when - 0.1,
  toAisle: b.path - 0.1,
  toShade: b.shade - 0.1,
  toSafe: Math.min(word(tl, "shade", "crew", b.shade + 3.0) - 0.4, b.payoff - 2.6), // the safe-side reveal needs ~2.5 s on screen
  toDoor: b.payoff - 0.1,
  toLand: Math.min(word(tl, "payoff", "time", b.payoff + 1.2) + 0.45, b.cta - 2.0), // second sentence of the payoff
  toBack: b.cta - 0.1,
});
const segments = (b: B, tl: Timeline): { w: World; a: number }[] => {
  const c = cuts(b, tl);
  return [
    { w: "open", a: -1 },
    { w: "eye", a: c.toEye },
    { w: "approach", a: c.toApproach },
    { w: "aisle", a: c.toAisle },
    { w: "shade", a: c.toShade },
    { w: "safe", a: c.toSafe },
    { w: "door", a: c.toDoor },
    { w: "land", a: c.toLand },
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
const litOpen = (t: number) => 0.18 + 0.42 * (1 - prog(t, 0, 2.2, Easing.inOut(Easing.sin))); // already dimming on frame 1, not pitch dark (the nap gag needs to read)

const poseFor = (w: World, b: B, tl: Timeline) => {
  const c = cuts(b, tl);
  let keys;
  if (w === "open")
    keys = movesToKeys({ pos: OPEN_POS, target: OPEN_TGT, fov: 40 }, [
      { from: 0, to: b.nap, pos: V(0.05, 1.5, 1.2), target: V(-0.2, 1.45, -4.5) },
      // the nap gag: down onto the neck pillow on the aisle seat
      { from: b.nap - 0.1, to: b.nap + 1.3, pos: V(-0.02, 1.3, ROWS[0] - 0.55), target: PILLOW.clone(), ease: Easing.inOut(Easing.cubic) },
    ]);
  else if (w === "approach")
    // real world: the airliner on a dusk approach over the city, landing lights on (scene units)
    keys = movesToKeys({ pos: V(15, -1.6, 15), target: V(0.5, -0.3, 0), fov: 40 }, [
      { from: c.toApproach - XF, to: c.toAisle + XF, pos: V(10.5, -0.9, 12.5), target: V(1.2, -0.1, 0) },
    ]);
  else if (w === "aisle")
    keys = movesToKeys({ pos: V(0.0, 0.42, 1.8), target: V(0, 0.3, -6), fov: 40 }, [
      { from: c.toAisle - XF, to: c.toAisle + 2.0, pos: V(0.0, 0.5, 0.4), target: V(0, 0.4, -6.5) },
      { from: c.toAisle + 2.0, to: c.toShade + XF, pos: V(0.05, 1.1, -3.6), target: EXIT_SIGN.clone().add(V(0, -0.3, 0)), ease: Easing.inOut(Easing.cubic) },
    ]);
  else if (w === "shade")
    keys = movesToKeys({ pos: V(1.0, 1.3, SHADE_WIN.z + 0.9), target: SHADE_WIN.clone(), fov: 40 }, [
      { from: c.toShade - XF, to: c.toSafe + XF, pos: V(1.5, 1.24, SHADE_WIN.z + 0.42), target: SHADE_WIN.clone() },
    ]);
  else if (w === "door")
    // payoff: standing height, the whole glowing path runs to the EXIT sign and the exit door
    keys = movesToKeys({ pos: V(0.32, 1.78, -0.6), target: V(-0.45, 1.0, -7.0), fov: 40 }, [
      { from: c.toDoor - XF, to: c.toLand + XF, pos: V(0.12, 1.62, -2.4), target: V(-0.5, 1.05, -7.0) },
    ]);
  else if (w === "land")
    // the plane on short final, landing lights on: calm, everyone ready
    // (a different angle from the "when" shot: high on the far side, looking down along the lit windows)
    keys = movesToKeys({ pos: V(-6, 4.2, 13), target: V(0.5, -0.3, 0), fov: 40 }, [
      { from: c.toLand - XF, to: c.toBack + XF, pos: V(-2.5, 3.2, 14.5), target: V(1.5, -0.2, 0) },
    ]);
  else
    // cta: pull back up the aisle into the frame-1 framing
    keys = movesToKeys({ pos: V(0.1, 1.4, -2.2), target: V(-0.2, 1.4, -6), fov: 40 }, [
      { from: c.toBack - XF, to: b.end, pos: OPEN_POS, target: OPEN_TGT, ease: Easing.inOut(Easing.cubic) },
    ]);
  return (t: number): Pose => ({ ...float(keysPose(t, keys), t, w === "approach" || w === "land" ? 0.05 : 0.12), fov: 40 });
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
  const darkAt = word(tl, "adapt", "dark", b.adapt + 1.6) - 0.1;
  const render = (w: World) => {
    if (w === "open") return cabin(w, "cabin", { lit: litOpen(t), pillow: true });
    if (w === "eye") return <Eye2D t={t} b={b1} tl={tl} darkAt={darkAt} />;
    if (w === "approach")
      return (
        <SceneCanvas pose={poses[w]} env={0.12}>
          <Exterior t={t} b={b1} />
        </SceneCanvas>
      );
    if (w === "aisle") return cabin(w, "aisle", { chaseFrom: b.path + 1.0, hazeAt: -1 });
    if (w === "shade") return cabin(w, "shade", { shadeAt: b.shade + 0.4 });
    if (w === "safe") return <Safe2D t={t} from={c.toSafe} quick />;
    if (w === "door") return cabin(w, "door", { chaseFrom: b.payoff - 1 });
    if (w === "land")
      return (
        <SceneCanvas pose={poses[w]} env={0.12}>
          <Exterior t={t} b={b1} />
        </SceneCanvas>
      );
    return cabin(w, "cabin", { lit: 0, pillow: true });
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

export const CabinLights3: React.FC<ExplainerProps> = (props) => {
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
  const glowW = word(tl, "path", "glowing", b.path + 3.0);
  const napW = word(tl, "nap", "nap", b.nap + 1.8);
  const napW2 = word(tl, "payoff", "nap", b.payoff + 0.5);
  const labels: PinnedLabel[] = [
    { from: 0.0, to: b.nap - 0.1, text: "cabin lights", at: () => V(-0.2, 2.2, -2.6) },
    { from: b.when + 0.3, to: c.toAisle - 0.2, text: "take-off & landing", at: () => V(1.2, 0.6, 0), accent: true },
    { from: glowW - 0.2, to: c.toShade - 0.2, text: "floor path lights", at: () => V(0.27, 0.05, -2.2), accent: true },
    { from: b.shade + 0.3, to: c.toSafe - 0.2, text: "window shade", at: () => SHADE_WIN.clone().add(V(0, 0.2, 0)), accent: true },
    { from: b.payoff + 0.2, to: c.toLand - 0.1, text: "EXIT", at: () => EXIT_DOOR.clone().add(V(0.05, 1.0, 0.05)), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={main}
      hook={["Why do planes turn", "the lights [down] to land?"]}
      question={["", ""]}
      labels={labels}
      extras={(t) => (
        <>
          <NapPill t={t} from={napW - 0.5} to={c.toEye - 0.2} />
          <NapPill t={t} from={napW2 - 0.5} to={c.toLand - 0.1} />
        </>
      )}
    />
  );
};
