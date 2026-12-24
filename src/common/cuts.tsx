// Shared cut kit (14 Dec 2026, from the first-digital-camera v3 build the owner approved): keyframed camera
// paths, and real transitions between shots instead of soft cross-fades: whips with directional motion blur,
// push-throughs, punch-ins, hard cuts and a glitch cut. Use with <CutScene> (one Layer per shot).
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing } from "remotion";
import { Pose, float } from "./three";
import { prog } from "./timeline";

export type Tr = "none" | "cut" | "punch" | "whipL" | "whipR" | "whipU" | "whipD" | "push" | "glitch";
export const TR_HALF: Record<Tr, number> = { none: 0, cut: 0, punch: 0, whipL: 0.13, whipR: 0.13, whipU: 0.13, whipD: 0.13, push: 0.24, glitch: 0.12 };
/** one shot: its id, when it starts (s) and the transition INTO it */
export type Seg<W extends string> = { w: W; a: number; tr: Tr };
export const shotAt = <W extends string>(t: number, segs: Seg<W>[]): W => {
  let w = segs[0].w;
  for (const x of segs) if (t >= x.a) w = x.w;
  return w;
};

export type K = { t: number; pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; ease?: (n: number) => number };
/** keyframed camera: eases between keys (each key's `ease` shapes the move INTO it), plus a little handheld float */
export const path = (ks: K[], fl = 0.05) => (t: number): Pose => {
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
export const lin = (n: number) => n;
// ---------------- transitions ----------------
const BLUR_LEVELS = [8, 18, 34, 56, 84];
/** directional (motion) blur filters for the whips: horizontal bx0..4, vertical by0..4 */
export const WhipFilters: React.FC = () => (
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
export type LayerStyle = { opacity: number; dx: number; dy: number; scale: number; filter?: string; visible: boolean };
const blurId = (axis: "x" | "y", amt: number) => {
  if (amt < 0.08) return undefined;
  const i = Math.min(BLUR_LEVELS.length - 1, Math.floor(amt * BLUR_LEVELS.length));
  return `url(#b${axis}${i})`;
};
const eOut = Easing.out(Easing.cubic);
/** how a shot looks while the cut INTO it (side "in") or OUT of it (side "out") is happening */
export const trStyle = (tr: Tr, side: "in" | "out", t: number, a: number): LayerStyle | null => {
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
    // the two shots travel as one strip (no gap): the empty backdrop used to show between them for a few
    // frames, a cream flash the owner saw (20 Dec)
    const e = Easing.inOut(Easing.cubic)(Math.min(1, Math.max(0, u)));
    const blur = Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
    const off = side === "out" ? e : e - 1;
    return { opacity: 1, dx: dir[0] * off * span, dy: dir[1] * off * span, scale: 1, filter: blurId(axis, blur), visible: true };
  }
  if (tr === "push") {
    // fly through: the old shot rushes past us, the new one settles in from slightly too close (24 Dec: from further back its edges showed as pale lines)
    if (side === "out") {
      const k = prog(u, 0, 0.7, Easing.in(Easing.quad));
      return { opacity: 1, dx: 0, dy: 0, scale: 1 + 2.6 * k, /* stays solid under the new shot: when both faded, the grey page showed through (25 Dec) */ filter: k > 0.05 ? `blur(${(18 * k).toFixed(1)}px)` : undefined, visible: true };
    }
    const k = eOut(prog(u, 0.4, 1, lin));
    return { opacity: prog(u, 0.4, 0.75, lin), dx: 0, dy: 0, scale: 1.14 - 0.14 * k, filter: k < 0.9 ? `blur(${(8 * (1 - k)).toFixed(1)}px)` : undefined, visible: true };
  }
  // glitch: a hard swap at the middle with a sideways jitter and a colour kick on both sides
  const jit = Math.sin(Math.floor(t * 60) * 12.9898) * 46 * Math.sin(Math.PI * u);
  const f = `saturate(${1 + 0.6 * Math.sin(Math.PI * u)}) contrast(${1 + 0.3 * Math.sin(Math.PI * u)}) brightness(${1 + 0.25 * Math.sin(Math.PI * u)})`;
  const vis = side === "in" ? u >= 0.5 : u < 0.5;
  return { opacity: vis ? 1 : 0, dx: jit, dy: 0, scale: 1 + 0.04 * Math.sin(Math.PI * u), filter: f, visible: vis };
};

export const Layer: React.FC<{ s: LayerStyle; children: React.ReactNode }> = ({ s, children }) => (
  <AbsoluteFill style={{ opacity: s.opacity, translate: `${s.dx.toFixed(1)}px ${s.dy.toFixed(1)}px`, scale: String(s.scale), filter: s.filter }}>{children}</AbsoluteFill>
);


/** the shots, each in its own layer, swapped by the transitions; `flash` (0..1) whitens the frame (shutter, impacts) */
export const CutScene = <W extends string>({ t, segs, render, flash = 0, bg = "#EFE3CC" }: { t: number; segs: Seg<W>[]; render: (w: W) => React.ReactNode; flash?: number; bg?: string }) => {
  const pushFlash = segs.filter((s) => s.tr === "push").reduce((m, s) => Math.max(m, Math.max(0, 1 - Math.abs(t - s.a) / 0.12)), 0);
  const glitch = segs.filter((s) => s.tr === "glitch").reduce((m, s) => Math.max(m, Math.abs(t - s.a) < TR_HALF.glitch ? Math.sin(Math.PI * ((t - s.a + TR_HALF.glitch) / (2 * TR_HALF.glitch))) : 0), 0);
  return (
    <AbsoluteFill style={{ backgroundColor: bg, overflow: "hidden" }}>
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
      <AbsoluteFill style={{ backgroundColor: "#FFFBF2", opacity: Math.min(0.85, 0.85 * flash + 0.10 * pushFlash), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};
