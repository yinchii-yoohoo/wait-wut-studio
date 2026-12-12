// Exploded view (v2, 13 Dec 2026): the action slows down, the camera swings round in slow motion,
// the object comes apart with thin labels, snaps back together, and the action carries on.
// Guidebook section 18. Demo: `ExplodeDemo` (src/test/ExplodeDemo.tsx).
//
//   const ex = { at: beatOf(tl, "explode"), back: beatOf(tl, "assemble") };   // two line beats
//   <ExplodedView t={t} timing={ex} parts={PARTS} />                          // inside the 3D scene
//   labels: explodeLabels(PARTS, ex, origin)                                  // pass to <Explainer labels>
//   pose:   orbitBlend(mainPose(t), t, ex, focus, {...})                      // camera swing round
//   action: const at = slowmo(t, ex.at - 0.3, ex.back + CLOSE + 0.2)        // scene time for the action
//
// Sound (job file), lined up with the same beats:
//   {"beat": "explode", "kind": "explode"}                       whoosh peaking just before it opens
//   {"beat": "explode", "offset": 0.25, "kind": "part*0.6"} ...   a light click per part as it lands
//   {"beat": "assemble", "offset": 0.42, "kind": "assemble"}      the snap when it closes (CLOSE - 0.03)
import React from "react";
import { Easing, interpolate } from "remotion";
import * as THREE from "three";
import type { PinnedLabel } from "./Explainer";
import { Pose } from "./three";

export type ExplodePart = {
  id: string;
  /** the part, modelled in its assembled place (local to the object) */
  node: React.ReactNode;
  /** where it goes when fully apart (local offset, object units) */
  offset: THREE.Vector3;
  /** optional spin while apart, radians about local Y at full explode */
  spin?: number;
  /** label text; leave out for parts that should not be named */
  label?: string;
  /** label point on the part, local, in assembled position (default: the part's origin) */
  anchor?: THREE.Vector3;
  accent?: boolean;
};

export type ExplodeTiming = {
  at: number; // starts coming apart
  back: number; // starts snapping back together
  open?: number; // seconds to come apart (default OPEN)
  close?: number; // seconds to snap back (default CLOSE)
  stagger?: number; // delay between parts (default 0.07 s)
};

export const OPEN = 0.75;
export const CLOSE = 0.45;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
// apart: fast start, soft landing with a small overshoot; together: accelerates into a snap
const outBack = Easing.out(Easing.back(1.25));
const inSnap = Easing.in(Easing.cubic);

/** 0 (assembled) .. 1 (fully apart) for part `i` */
export const explodeAmount = (t: number, x: ExplodeTiming, i = 0) => {
  const open = x.open ?? OPEN;
  const close = x.close ?? CLOSE;
  const st = (x.stagger ?? 0.07) * i;
  if (t < x.at + st) return 0;
  const a = interpolate(t, [x.at + st, x.at + st + open], [0, 1], { ...clamp, easing: outBack });
  // together all at once, so it reads as one "click"
  const b = interpolate(t, [x.back, x.back + close], [1, 0], { ...clamp, easing: inSnap });
  return t < x.back ? a : Math.min(a, b);
};

/** the parts, each moved along its offset; put it where the assembled object would be */
export const ExplodedView: React.FC<{
  t: number;
  timing: ExplodeTiming;
  parts: ExplodePart[];
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}> = ({ t, timing, parts, position, rotation, scale }) => (
  <group position={position} rotation={rotation} scale={scale}>
    {parts.map((p, i) => {
      const k = explodeAmount(t, timing, i);
      const o = p.offset.clone().multiplyScalar(k);
      return (
        <group key={p.id} position={[o.x, o.y, o.z]} rotation={[0, (p.spin ?? 0) * k, 0]}>
          {p.node}
        </group>
      );
    })}
  </group>
);

/** labels that follow the parts: they appear one by one once the part has landed, and go before the snap */
export const explodeLabels = (
  parts: ExplodePart[],
  x: ExplodeTiming,
  toWorld: (local: THREE.Vector3, t: number) => THREE.Vector3,
  gap = 0.28,
): PinnedLabel[] => {
  const open = x.open ?? OPEN;
  const named = parts.map((p, i) => ({ p, i })).filter(({ p }) => p.label);
  return named.map(({ p, i }, n) => ({
    from: x.at + open * 0.7 + n * gap,
    to: x.back,
    text: p.label!,
    accent: p.accent,
    at: (t: number) => toWorld((p.anchor ?? new THREE.Vector3()).clone().add(p.offset.clone().multiplyScalar(explodeAmount(t, x, i))), t),
  }));
};

/** Scene time that slows to `factor` between a and b (eased in and out over `ease` s), for the action
 *  around an exploded view. Before a it is t; after b it runs at full speed again, just later. */
export const slowmo = (t: number, a: number, b: number, factor = 0.2, ease = 0.35) => {
  // speed(t): 1 -> factor over [a, a+ease], factor until b-ease, back to 1 at b; integrate it
  const seg = (u0: number, u1: number, s0: number, s1: number) => {
    // integral of a linear speed ramp from u0 to min(t, u1)
    if (t <= u0) return 0;
    const u = Math.min(t, u1);
    const f = (u - u0) / (u1 - u0);
    return (u - u0) * (s0 + (s1 - s0) * f * 0.5);
  };
  if (t <= a) return t;
  return a + seg(a, a + ease, 1, factor) + seg(a + ease, b - ease, factor, factor) + seg(b - ease, b, factor, 1) + Math.max(0, t - b);
};

/** Camera swing round `focus` during the exploded view, blended in and out of the main camera.
 *  sweep: radians round the vertical axis; lift: metres up over the swing. */
export const orbitBlend = (
  main: Pose,
  t: number,
  x: ExplodeTiming,
  focus: THREE.Vector3,
  o: { radius: number; startAngle: number; sweep?: number; height?: number; lift?: number; blend?: number },
): Pose => {
  const blend = o.blend ?? 0.45;
  const end = x.back + (x.close ?? CLOSE);
  const w = Math.min(
    interpolate(t, [x.at - 0.15, x.at - 0.15 + blend], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }),
    interpolate(t, [end - 0.1, end - 0.1 + blend], [1, 0], { ...clamp, easing: Easing.inOut(Easing.cubic) }),
  );
  if (w <= 0) return main;
  // constant slow speed through the whole swing (slow motion feel), no stop
  const u = interpolate(t, [x.at - 0.15, end + blend], [0, 1], clamp);
  const ang = o.startAngle + (o.sweep ?? 1.1) * u;
  const y = (o.height ?? 0) + (o.lift ?? 0) * u;
  const pos = new THREE.Vector3(focus.x + Math.sin(ang) * o.radius, focus.y + y, focus.z + Math.cos(ang) * o.radius);
  return {
    pos: main.pos.clone().lerp(pos, w),
    target: main.target.clone().lerp(focus, w),
    fov: main.fov,
  };
};
