// "5 things you didn't know about BMW" (5-facts series #1). Photo + animation mix (owner, 8 Dec: the 5-facts
// series only may use free-licence real photos; credits in public/photos/bmw-5-facts/CREDITS.md).
// Rules: no photo twice, each photo on screen about 2-2.5 s and always moving (push / pan / card slide),
// broken up with animated 2D inserts. The real BMW roundel appears only for fact 1 (identifying use, plain).
// Shot list: badge photo (hook) -> roundel + spinning propeller ("myth") -> 1929 advert idea (redrawn) ->
// Bavaria's lozenge flag -> aero engine photo -> Fokker D.VII F photo -> altitude climb to 9,760 m ->
// BMW 3/15 photo -> Austin Seven photo -> licence map Birmingham -> Eisenach -> Isetta photo -> door diagram ->
// Isetta door-open photo -> headquarters photo -> 4 cylinders -> night aerial -> end card.
import React from "react";
import { AbsoluteFill, Easing, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { SAFE, STROKE } from "../common/Captions";
import { Explainer, ExplainerProps, FactCard } from "../common/Explainer";
import { V } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";

export type B = Record<"hook" | "f1a" | "sting" | "f1b" | "f2" | "f3" | "f4" | "f5" | "outro" | "end", number> & { loop: boolean };
export const beats = (tl: Timeline): B => ({
  hook: beatOf(tl, "hook"),
  f1a: beatOf(tl, "f1a"),
  sting: beatOf(tl, "sting"),
  f1b: beatOf(tl, "f1b"),
  f2: beatOf(tl, "f2"),
  f3: beatOf(tl, "f3"),
  f4: beatOf(tl, "f4"),
  f5: beatOf(tl, "f5"),
  // new format (11 Dec): the last line is `cta` and the clip loops; older jobs end on `outro`
  outro: tl.lines.some((l) => l.id === "cta") ? beatOf(tl, "cta") : beatOf(tl, "outro"),
  loop: tl.lines.some((l) => l.id === "cta"),
  end: tl.seconds,
});
const lineEnd = (tl: Timeline, id: string, fallback: number) => tl.lines.find((x) => x.id === id)?.end ?? fallback;
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};

const ORANGE_TEXT = "#D63A14"; // orange text on cream (4.2:1)
const CREAM = "#F7F3EC";
const SKY = "#DCEEFF";
const DIR = "photos/bmw-5-facts/";
const MAX_PHOTO = 2.5; // seconds a photo may stay on screen
const FADE = 0.22;

// ---------------- photos ----------------
type Photo = { file: string; w: number; h: number; credit: string };
const P = {
  logo: { file: "bmw-logo-wien-25-july-2020-jm.jpg", w: 1920, h: 1280, credit: "Johannes Maximilian · CC BY-SA 4.0" },
  engine: { file: "bmw-iiia-mlp-02.jpg", w: 1920, h: 1440, credit: "Zala · CC BY-SA 4.0" },
  fokker: { file: "fokker-d.vii-f-6796-18-53378564914-.jpg", w: 1920, h: 1280, credit: "Alan Wilson · CC BY-SA 2.0" },
  dixi: { file: "mhv-bmw-3-15ps-dixi-da2-1929-01.jpg", w: 1920, h: 1440, credit: "MartinHansV · CC BY 3.0" },
  austin: { file: "1928-austin-seven-tourer-46141386214-.jpg", w: 1920, h: 1280, credit: "Sicnag · CC BY 2.0" },
  isetta: { file: "bmw-isetta-250-savanna-yellow-1-.jpg", w: 1920, h: 1440, credit: "Damian B Oh · CC BY-SA 4.0" },
  door: { file: "1957-bmw-isetta-300-door-open-lane-motor-museum-.jpg", w: 1600, h: 1200, credit: "Philip Kromer · CC BY-SA 3.0" },
  hq: { file: "bmw-vierzylinder-tower-munich-2014-01.jpg", w: 1920, h: 2168, credit: "Julian Herzog · CC BY 4.0" },
  night: { file: "20220507-bmw-tower-01.jpg", w: 1920, h: 1282, credit: "Flocci Nivis · CC BY 4.0" },
} satisfies Record<string, Photo>;

type Label = { text: string; x: number; y: number; dot?: [number, number]; accent?: boolean; delay?: number };
type PhotoShot = {
  kind: "photo";
  p: Photo;
  from: number;
  to: number;
  mode: "full" | "card";
  focus: [number, number]; // image point (0..1) that stays near the frame centre
  zoom: [number, number];
  pan: [number, number]; // px drift over the shot
  crop?: [number, number, number, number]; // card only: x0 y0 x1 y1 of the image shown
  tilt?: number; // card only, degrees
  labels?: Label[];
};
type InsertShot = { kind: "insert"; from: number; to: number; id: "roundel" | "advert" | "flag" | "climb" | "map" | "licence" | "doorPlan" | "cylinders" | "loopRoundel" | "badge" };
type Shot = PhotoShot | InsertShot;

const shots = (b: B, tl: Timeline): Shot[] => {
  const advert = word(tl, "f1b", "advert", b.f1b + 1.2) - 0.25;
  const blue = word(tl, "f1b", "blue", b.f1b + 3.0) - 0.3;
  const carried = word(tl, "f2", "carried", b.f2 + 4.0) - 0.15;
  // v3 line: "...in 1929, wasn't even its own design. It was the British Austin Seven, built under licence."
  const wasnt = word(tl, "f3", "wasnt", 1e9);
  const small = (wasnt < 1e9 ? wasnt : Math.min(word(tl, "f3", "small", 1e9), word(tl, "f3", "british", 1e9), b.f3 + 2.6)) - 0.15;
  const itWas = (() => {
    const l = tl.lines.find((x) => x.id === "f3");
    const i = l?.words?.findIndex((w, k) => k > 3 && w.text.toLowerCase().replace(/[^a-z]/g, "") === "it") ?? -1;
    return i >= 0 && l?.words ? l.words[i].start : 1e9;
  })();
  const licence = (wasnt < 1e9 ? Math.min(itWas, b.f4 - 3.0) : Math.min(word(tl, "f3", "built", b.f3 + 4.9), b.f4 - 2.3)) - 0.15;
  const door = word(tl, "f4", "door", b.f4 + 2.6) - 0.25;
  const steer = word(tl, "f4", "steering", b.f4 + 5.2) - 0.25;
  const shaped = word(tl, "f5", "shaped", b.f5 + 2.1) - 0.15;
  const cap = (a: number, z: number) => Math.min(z, a + MAX_PHOTO);
  const steerFrom = Math.max(steer, b.f5 - 0.1 - MAX_PHOTO);
  return [
    b.loop
      ? // frame 1: the badge, sharp and centred (vector roundel on metallic paint, slow push + glint)
        { kind: "insert", id: "badge", from: -1, to: Math.min(b.f1a - 0.2, 3.2) }
      : { kind: "photo", p: P.logo, from: -1, to: Math.min(b.f1a - 0.2, 2.6), mode: "full", focus: [0.52, 0.36], zoom: [1.04, 1.2], pan: [0, 30] },
    { kind: "insert", id: "roundel", from: Math.min(b.f1a - 0.2, b.loop ? 3.2 : 2.6), to: advert },
    { kind: "insert", id: "advert", from: advert, to: blue },
    { kind: "insert", id: "flag", from: blue, to: b.f2 - 0.1 },
    {
      kind: "photo", p: P.engine, from: b.f2 - 0.1, to: b.f2 + 1.7, mode: "full", focus: [0.46, 0.45], zoom: [1.12, 1.0], pan: [-60, 0],
      labels: [{ text: "BMW aero engine, 1918", x: 540, y: 1150, accent: true, delay: 0.3 }],
    },
    {
      kind: "photo", p: P.fokker, from: b.f2 + 1.7, to: cap(b.f2 + 1.7, Math.max(carried, b.f2 + 3.6)), mode: "card", focus: [0.5, 0.5], zoom: [1.0, 1.08], pan: [0, 0], tilt: -2.5,
      crop: [0.08, 0.1, 0.98, 0.95],
      labels: [{ text: "a BMW-engined fighter", x: 540, y: 1215, accent: true, delay: 0.35 }],
    },
    { kind: "insert", id: "climb", from: cap(b.f2 + 1.7, Math.max(carried, b.f2 + 3.6)), to: b.f3 - 0.1 },
    {
      kind: "photo", p: P.dixi, from: b.f3 - 0.1, to: cap(b.f3 - 0.1, small), mode: "full", focus: [0.5, 0.5], zoom: [1.0, 1.1], pan: [40, 0],
      labels: [{ text: "BMW 3/15, 1929", x: 540, y: 1150, accent: true, delay: 0.3 }],
    },
    {
      kind: "photo", p: P.austin, from: cap(b.f3 - 0.1, small), to: cap(cap(b.f3 - 0.1, small), licence), mode: "card", focus: [0.5, 0.5], zoom: [1.06, 1.0], pan: [0, 0], tilt: 2.5,
      crop: [0.18, 0.18, 0.86, 0.92],
      labels: [{ text: "Austin Seven, Britain", x: 540, y: 1215, accent: true, delay: 0.3 }],
    },
    { kind: "insert", id: b.loop ? "licence" : "map", from: cap(cap(b.f3 - 0.1, small), licence), to: b.f4 - 0.1 },
    {
      kind: "photo", p: P.isetta, from: b.f4 - 0.1, to: cap(b.f4 - 0.1, door), mode: "card", focus: [0.5, 0.5], zoom: [1.0, 1.07], pan: [0, 0], tilt: -2,
      crop: [0.06, 0.06, 0.92, 0.96],
      labels: [{ text: "BMW Isetta, 1955", x: 540, y: 1215, accent: true, delay: 0.3 }],
    },
    { kind: "insert", id: "doorPlan", from: cap(b.f4 - 0.1, door), to: steerFrom },
    {
      kind: "photo", p: P.door, from: steerFrom, to: b.f5 - 0.1, mode: "full", focus: [0.5, 0.48], zoom: [1.0, 1.12], pan: [0, -20],
      labels: [{ text: "steering wheel", x: 330, y: 760, dot: [0.55, 0.425], accent: true, delay: 0.25 }],
    },
    {
      kind: "photo", p: P.hq, from: b.f5 - 0.1, to: cap(b.f5 - 0.1, shaped), mode: "full", focus: [0.36, 0.42], zoom: [1.0, 1.1], pan: [0, 70],
      labels: [{ text: "BMW headquarters, Munich", x: 540, y: 1150, accent: true, delay: 0.3 }],
    },
    { kind: "insert", id: "cylinders", from: cap(b.f5 - 0.1, shaped), to: b.outro - 0.1 },
    b.loop
      ? // loop: end on the plain roundel, framed like the badge on frame 1, then the clip starts again
        { kind: "insert", id: "badge", from: b.outro - 0.1, to: b.end + 1 }
      : { kind: "photo", p: P.night, from: b.outro - 0.1, to: b.end + 1, mode: "full", focus: [0.5, 0.55], zoom: [1.0, 1.08], pan: [0, 0] },
  ];
};

const coverRect = (p: Photo, focus: [number, number], zoom: number, pan: [number, number]) => {
  const s = Math.max(1080 / p.w, 1920 / p.h) * zoom;
  const w = p.w * s, h = p.h * s;
  let x = 540 - focus[0] * w + pan[0];
  let y = 960 - focus[1] * h + pan[1];
  x = Math.min(0, Math.max(1080 - w, x));
  y = Math.min(0, Math.max(1920 - h, y));
  return { x, y, w, h };
};

const Pill: React.FC<{ l: Label; o: number; ax?: number; ay?: number }> = ({ l, o, ax, ay }) => {
  const w = l.text.length * 23 + 56;
  const left = Math.min(Math.max(SAFE.left, l.x - w / 2), SAFE.right - w);
  return (
    <>
      {ax !== undefined && ay !== undefined ? (
        <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, opacity: o }}>
          <line x1={ax} y1={ay} x2={l.x} y2={l.y} stroke={C.orange} strokeWidth={5} />
          <circle cx={ax} cy={ay} r={13} fill={C.orange} stroke="#fff" strokeWidth={4} />
        </svg>
      ) : null}
      <div
        style={{
          position: "absolute",
          left,
          top: l.y - 36,
          opacity: o,
          transform: `translateY(${(1 - o) * 14}px)`,
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: 44,
          color: l.accent ? C.midnight : C.offWhite,
          background: l.accent ? C.orange : "rgba(14,21,48,0.85)",
          padding: "8px 26px",
          borderRadius: 999,
          whiteSpace: "nowrap",
          boxShadow: "0 8px 24px rgba(14,21,48,0.35)",
        }}
      >
        {l.text}
      </div>
    </>
  );
};

const Credit: React.FC<{ text: string; o: number; dark?: boolean }> = ({ text, o, dark }) => (
  <div style={{ position: "absolute", left: SAFE.left, top: 1492, opacity: 0.85 * o, fontFamily: FONT, fontWeight: 600, fontSize: 22, color: dark ? C.navy : "#FFFFFF", textShadow: dark ? undefined : "0 1px 4px rgba(0,0,0,0.8)" }}>
    Photo: {text}
  </div>
);

const PhotoView: React.FC<{ s: PhotoShot; t: number; idx: number }> = ({ s, t, idx }) => {
  const dur = s.to - Math.max(s.from, 0);
  const u = Math.min(1, Math.max(0, (t - Math.max(s.from, 0)) / Math.max(dur, 0.1)));
  const zoom = s.zoom[0] + (s.zoom[1] - s.zoom[0]) * u;
  const pan: [number, number] = [s.pan[0] * u, s.pan[1] * u];
  const fin = s.from < 0 ? 1 : prog(t, s.from - FADE, s.from + FADE);
  const fout = 1 - prog(t, s.to - FADE, s.to + FADE);
  const o = Math.min(fin, fout);
  const src = staticFile(DIR + s.p.file);
  const labels = (s.labels ?? []).map((l, i) => {
    const lo = Math.min(prog(t, s.from + (l.delay ?? 0.3), s.from + (l.delay ?? 0.3) + 0.3), fout);
    return { l, lo, i };
  });
  if (s.mode === "full") {
    const r = coverRect(s.p, s.focus, zoom, pan);
    return (
      <AbsoluteFill style={{ opacity: o, backgroundColor: C.midnight }}>
        <Img src={src} style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h }} />
        <Credit text={s.p.credit} o={1} />
        {labels.map(({ l, lo, i }) => (
          <Pill key={i} l={l} o={lo} ax={l.dot ? r.x + l.dot[0] * r.w : undefined} ay={l.dot ? r.y + l.dot[1] * r.h : undefined} />
        ))}
      </AbsoluteFill>
    );
  }
  // card: a framed print that slides in on a light backdrop; the photo inside drifts the other way (parallax)
  const crop = s.crop ?? [0, 0, 1, 1];
  const cw = (crop[2] - crop[0]) * s.p.w, ch = (crop[3] - crop[1]) * s.p.h;
  const W = 900;
  const H = Math.min(620, (W * ch) / cw);
  const side = idx % 2 ? 1 : -1;
  const slideIn = 1 - prog(t, s.from - FADE, s.from + 0.45, Easing.out(Easing.cubic));
  const slideOut = prog(t, s.to - FADE, s.to + FADE, Easing.in(Easing.cubic));
  const dx = side * 260 * slideIn - side * 200 * slideOut;
  const cx = 540 + dx, cy = 900;
  const sc = Math.max(W / cw, H / ch) * zoom;
  const iw = s.p.w * sc, ih = s.p.h * sc;
  const ix = W / 2 - ((crop[0] + crop[2]) / 2) * iw - side * 24 * (u - 0.5);
  const iy = H / 2 - ((crop[1] + crop[3]) / 2) * ih;
  return (
    <AbsoluteFill style={{ opacity: Math.min(o, 1) }}>
      <Backdrop t={t} />
      <div
        style={{
          position: "absolute",
          left: cx - W / 2 - 16,
          top: cy - H / 2 - 16,
          width: W + 32,
          height: H + 32,
          background: "#FFFFFF",
          borderRadius: 28,
          boxShadow: "0 30px 60px rgba(14,21,48,0.28), 0 6px 14px rgba(14,21,48,0.18)",
          transform: `rotate(${(s.tilt ?? 0) + side * 4 * slideIn}deg)`,
        }}
      >
        <div style={{ position: "absolute", left: 16, top: 16, width: W, height: H, overflow: "hidden", borderRadius: 18 }}>
          <Img src={src} style={{ position: "absolute", left: ix, top: iy, width: iw, height: ih }} />
        </div>
      </div>
      <Credit text={s.p.credit} o={1} dark />
      {labels.map(({ l, lo, i }) => (
        <Pill key={i} l={l} o={lo} />
      ))}
    </AbsoluteFill>
  );
};

// ---------------- backdrop for cards and inserts ----------------
const Backdrop: React.FC<{ t: number; tone?: string }> = ({ t, tone = SKY }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, ${tone} 0%, ${CREAM} 62%)`, overflow: "hidden" }}>
    {[
      [160, 520, 220, "#FFFFFF"],
      [930, 760, 300, "#FFE1D9"],
      [120, 1500, 260, "#FFFFFF"],
      [880, 1380, 180, "#E3F1FF"],
    ].map(([x, y, r, c], i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          left: (x as number) - (r as number) + Math.sin(t * 0.35 + i) * 30,
          top: (y as number) - (r as number) + Math.cos(t * 0.3 + i * 2) * 26,
          width: (r as number) * 2,
          height: (r as number) * 2,
          borderRadius: "50%",
          background: c as string,
          opacity: 0.55,
        }}
      />
    ))}
  </AbsoluteFill>
);

const pop = (t: number, at: number, fps: number, damping = 12) => (t < at ? 0 : spring({ frame: Math.round((t - at) * fps), fps, config: { damping, stiffness: 170 } }));

// ---------------- inserts ----------------
// fact 1: the real roundel (identifying use), a propeller spins over it, then "myth!"
const Blade: React.FC<{ a: number; o: number; size: number }> = ({ a, o, size }) => (
  <svg width={size} height={size} viewBox="-100 -100 200 200" style={{ position: "absolute", left: 540 - size / 2, top: 880 - size / 2, opacity: o, transform: `rotate(${a}deg)` }}>
    {[0, 180].map((r) => (
      <g key={r} transform={`rotate(${r})`}>
        <path d="M -7 -10 C -16 -40 -14 -78 -5 -96 L 6 -96 C 15 -76 14 -40 7 -10 Z" fill={C.navy} />
        <path d="M -2 -14 C -6 -44 -5 -76 -1 -92 L 2 -92 C 1 -76 1 -44 2 -14 Z" fill="#3B5378" />
      </g>
    ))}
    <circle r={13} fill={C.navy} />
    <circle r={5} fill="#8CA3C2" />
  </svg>
);
const RoundelInsert: React.FC<{ t: number; b: B; tl: Timeline; from: number; to: number }> = ({ t, b, tl, from, to }) => {
  const { fps } = useVideoConfig();
  const sIn = pop(t, from + 0.1, fps, 14);
  const spinAt = word(tl, "f1a", "spinning", b.f1a + 2.6) - 0.2;
  const stampAt = lineEnd(tl, "f1a", b.sting - 0.4) - 0.15;
  const spinUp = prog(t, spinAt, spinAt + 0.6);
  const propO = spinUp * (1 - prog(t, b.sting + 0.6, b.sting + 1.0));
  // angle = integral of a rising rate; slows to a stop when "myth" lands
  const rate = 900 * spinUp * (1 - 0.85 * prog(t, stampAt, stampAt + 0.5));
  const a = (t - spinAt) * rate;
  const st = pop(t, stampAt, fps, 9) * (1 - prog(t, b.sting + 0.6, b.sting + 1.0));
  const roundelScale = 0.6 + 0.4 * sIn - 0.12 * prog(t, b.sting + 0.6, to);
  return (
    <AbsoluteFill>
      <Backdrop t={t} />
      <Img src={staticFile(DIR + "bmw.svg")} style={{ position: "absolute", left: 540 - 300, top: 880 - 300, width: 600, height: 600, transform: `scale(${roundelScale})`, opacity: sIn, filter: "drop-shadow(0 24px 40px rgba(14,21,48,0.35))" }} />
      {propO > 0
        ? [0, 1, 2, 3, 4].map((g) => <Blade key={g} a={a - g * Math.min(14, rate / 60)} o={propO * (g === 0 ? 0.95 : 0.35 / g)} size={820} />)
        : null}
      {st > 0 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1210, display: "flex", justifyContent: "center", opacity: Math.min(1, st * 1.4) }}>
          <div style={{ transform: `scale(${0.6 + 0.4 * st}) rotate(-6deg)`, fontFamily: FONT, fontWeight: 700, fontSize: 104, color: "#FFFFFF", background: ORANGE_TEXT, padding: "6px 46px", borderRadius: 28, boxShadow: "0 14px 30px rgba(14,21,48,0.3)" }}>
            myth!
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// fact 1b: the 1929 advert idea, redrawn by us: the badge's colours on a spinning propeller disc
const AdvertInsert: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const { fps } = useVideoConfig();
  const sIn = pop(t, from, fps, 13);
  const spin = (t - from) * 1300;
  return (
    <AbsoluteFill>
      <Backdrop t={t} tone="#F3E4C8" />
      <div style={{ position: "absolute", left: 120, top: 560, width: 840, height: 640, borderRadius: 24, background: "#EFE0BF", boxShadow: "0 26px 50px rgba(60,40,10,0.3)", transform: `scale(${0.85 + 0.15 * sIn}) rotate(${-2 + 2 * sIn}deg)`, opacity: sIn, overflow: "hidden", border: "10px solid #FFF8EA" }}>
        {/* old-paper grain */}
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.35), transparent 60%), radial-gradient(circle at 80% 90%, rgba(120,80,20,0.18), transparent 55%)" }} />
        {/* biplane nose: wings, cowl, and a spinning blue-and-white propeller disc */}
        <div style={{ position: "absolute", left: 40, right: 40, top: 300, height: 26, borderRadius: 13, background: "#6B5A3E" }} />
        <div style={{ position: "absolute", left: 90, right: 90, top: 470, height: 22, borderRadius: 11, background: "#6B5A3E" }} />
        {[230, 590].map((x) => (
          <div key={x} style={{ position: "absolute", left: x, top: 320, width: 10, height: 160, background: "#6B5A3E" }} />
        ))}
        <div
          style={{
            position: "absolute",
            left: 410 - 220,
            top: 300 - 220 + 90,
            width: 440,
            height: 440,
            borderRadius: "50%",
            background: `conic-gradient(from ${spin}deg, #1C69D4 0deg 90deg, #FFFFFF 90deg 180deg, #1C69D4 180deg 270deg, #FFFFFF 270deg 360deg)`,
            filter: "blur(5px)",
            opacity: 0.92,
            boxShadow: "0 0 0 14px rgba(40,30,20,0.85)",
          }}
        />
        <div style={{ position: "absolute", left: 410 - 26, top: 390 - 26, width: 52, height: 52, borderRadius: 26, background: "#3A2E1E" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 26, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 64, color: "#4A3A22", letterSpacing: 4 }}>1929</div>
      </div>
      <Pill l={{ text: "the advert idea, redrawn", x: 540, y: 1270, accent: true }} o={prog(t, from + 0.5, from + 0.8) * (1 - prog(t, to - 0.3, to))} />
    </AbsoluteFill>
  );
};

// Bavaria's state flag: blue-and-white lozenges, waving
const FLAG_SVG = (() => {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='840' height='520'><defs><pattern id='p' width='96' height='60' patternUnits='userSpaceOnUse' patternTransform='rotate(-32)'><rect width='96' height='60' fill='#FFFFFF'/><path d='M0 30 L48 0 L96 30 L48 60 Z' fill='#1E95DC'/></pattern></defs><rect width='840' height='520' fill='url(#p)'/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(s)}")`;
})();
const FlagInsert: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const { fps } = useVideoConfig();
  const sIn = pop(t, from, fps, 14);
  const N = 42, FW = 840, FH = 520, sw = FW / N;
  const left = 150, top = 560;
  const roundel = pop(t, from + 1.3, fps, 12);
  return (
    <AbsoluteFill>
      <Backdrop t={t} />
      <div style={{ position: "absolute", left: left - 22, top: top - 30, width: 18, height: 900, borderRadius: 9, background: "linear-gradient(90deg,#8C96A3,#E6EAEF,#8C96A3)" }} />
      <div style={{ position: "absolute", left: left - 30, top: top - 52, width: 34, height: 34, borderRadius: 17, background: "#D9A93A" }} />
      <div style={{ opacity: sIn }}>
        {new Array(N).fill(0).map((_, i) => {
          const k = i / (N - 1);
          const ph = i * 0.32 - t * 5.2;
          const dy = Math.sin(ph) * 26 * k;
          const shade = Math.cos(ph) * 0.18 * k;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: left + i * sw,
                top: top + dy,
                width: sw + 1,
                height: FH * (1 - 0.04 * k),
                backgroundImage: FLAG_SVG,
                backgroundPosition: `${-i * sw}px 0px`,
                backgroundSize: `${FW}px ${FH}px`,
                transform: `scaleX(${sIn})`,
                transformOrigin: `${-i * sw}px 0`,
              }}
            >
              <div style={{ position: "absolute", inset: 0, background: shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(14,21,48,${-shade})` }} />
            </div>
          );
        })}
      </div>
      <Img src={staticFile(DIR + "bmw.svg")} style={{ position: "absolute", left: 690, top: 1020, width: 260, height: 260, transform: `scale(${roundel})`, filter: "drop-shadow(0 16px 26px rgba(14,21,48,0.35))" }} />
      <Pill l={{ text: "Bavaria's flag", x: 420, y: 1160, accent: true }} o={prog(t, from + 0.6, from + 0.9) * (1 - prog(t, to - 0.3, to))} />
    </AbsoluteFill>
  );
};

// fact 2: climb to 9,760 m (1919). Everest (8,849 m) slides past for scale.
const BiplaneSvg: React.FC<{ t: number }> = ({ t }) => (
  <svg width={560} height={300} viewBox="-280 -150 560 300">
    <rect x={-210} y={-60} width={420} height={18} rx={9} fill={C.navy} />
    <rect x={-190} y={20} width={380} height={16} rx={8} fill={C.navy} />
    <path d="M -150 -6 C -60 -26 90 -24 150 -8 L 150 22 C 90 30 -60 26 -150 10 Z" fill="#2B3F63" />
    <path d="M -150 -6 L -230 -30 L -236 -4 L -150 10 Z" fill="#2B3F63" />
    <path d="M -214 -24 L -250 -70 L -226 -70 L -200 -22 Z" fill={C.navy} />
    {[-110, 110].map((x) => (
      <line key={x} x1={x} y1={-44} x2={x} y2={22} stroke={C.navy} strokeWidth={6} />
    ))}
    <rect x={146} y={-16} width={22} height={44} rx={6} fill={C.orange} />
    <ellipse cx={176} cy={6} rx={8} ry={70 * Math.abs(Math.cos(t * 40))} fill={C.navy} opacity={0.5} />
    <ellipse cx={176} cy={6} rx={5} ry={72} fill={C.navy} opacity={0.18} />
    <circle cx={60} cy={52} r={20} fill={C.navy} />
    <line x1={60} y1={32} x2={40} y2={10} stroke={C.navy} strokeWidth={6} />
  </svg>
);
const ClimbInsert: React.FC<{ t: number; tl: Timeline; b: B; from: number; to: number }> = ({ t, tl, b, from, to }) => {
  const rec = word(tl, "f2", "unofficial", b.f2 + 7.0);
  const u = prog(t, from + 0.2, Math.max(from + 2.2, rec - 0.1), Easing.inOut(Easing.sin));
  const alt = Math.round((9760 * u) / 10) * 10;
  const pxPerM = 0.16; // ladder scale
  const top = `hsl(214, ${70 - 10 * u}%, ${86 - 50 * u}%)`;
  const bottom = `hsl(205, 80%, ${94 - 30 * u}%)`;
  const ladderY = (m: number) => 1000 - (m - alt) * pxPerM;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${top}, ${bottom})`, overflow: "hidden" }}>
      {/* clouds fall away as the plane climbs */}
      {[
        [180, 0, 1.0],
        [760, 900, 1.3],
        [420, 2200, 0.9],
        [880, 3600, 1.1],
        [220, 5200, 1.2],
      ].map(([x, m, s], i) => (
        <div key={i} style={{ position: "absolute", left: (x as number) - 160 * (s as number), top: ladderY(m as number) - 50, width: 320 * (s as number), height: 100 * (s as number), borderRadius: 999, background: "rgba(255,255,255,0.85)", filter: "blur(2px)" }} />
      ))}
      {/* altitude ladder */}
      {new Array(11).fill(0).map((_, i) => {
        const m = i * 1000;
        const y = ladderY(m);
        if (y < 300 || y > 1700) return null;
        return (
          <div key={i} style={{ position: "absolute", left: SAFE.left, top: y - 2, display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: i % 2 ? 30 : 54, height: 4, background: "rgba(255,255,255,0.9)" }} />
            {i % 2 ? null : <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 30, color: "#FFFFFF", textShadow: "0 2px 6px rgba(14,21,48,0.5)" }}>{(m / 1000).toFixed(0)} km</div>}
          </div>
        );
      })}
      {/* Everest marker for scale */}
      <div style={{ position: "absolute", right: 1080 - SAFE.right, top: ladderY(8849) - 24, fontFamily: FONT, fontWeight: 600, fontSize: 34, color: "#FFFFFF", textShadow: "0 2px 8px rgba(14,21,48,0.6)", display: "flex", alignItems: "center", gap: 12 }}>
        <svg width={70} height={46} viewBox="0 0 70 46">
          <path d="M0 46 L26 6 L36 18 L44 10 L70 46 Z" fill="#FFFFFF" opacity={0.9} />
        </svg>
        Everest 8,849 m
      </div>
      <div style={{ position: "absolute", left: 270, top: 1000 - 150 + Math.sin(t * 2.2) * 10, transform: `rotate(${-12 + Math.sin(t * 1.3) * 2}deg)` }}>
        <BiplaneSvg t={t} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", fontFamily: FONT }}>
        <div style={{ fontWeight: 700, fontSize: 150, color: "#FFFFFF", lineHeight: 1, textShadow: STROKE }}>{alt.toLocaleString("en-US")} m</div>
      </div>
      <Pill l={{ text: "unofficial world record", x: 540, y: 1330, accent: true }} o={prog(t, rec, rec + 0.3) * (1 - prog(t, to - 0.3, to))} />
    </AbsoluteFill>
  );
};

// frame 1 (and the last shot, so the loop joins): the roundel as a car badge, sharp at any size.
// Metallic paint, a chrome bezel, a light glint sweeping across, slow push-in. The real logo, plain.
const BadgeInsert: React.FC<{ t: number; from: number; to: number; end: number }> = ({ t, from, to, end }) => {
  const first = from < 0;
  // frame 1 pushes in from 1.0; the last shot settles back onto exactly the frame-1 size
  const u = first ? prog(t, 0, to, Easing.out(Easing.quad)) : 1 - prog(t, from, end, Easing.inOut(Easing.cubic));
  const sc = 1.0 + 0.1 * u;
  const glint = first ? prog(t, 0.3, 1.6) : prog(t, from + 0.4, from + 1.7);
  const D = 640;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 900px 1100px at 45% 40%, #5E7A9E 0%, #2E4566 45%, #172742 100%)", overflow: "hidden" }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: 0.35, mixBlendMode: "overlay" }}>
        <filter id="flake">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={1080} height={1920} filter="url(#flake)" />
      </svg>
      {/* soft reflection band across the paint */}
      <div style={{ position: "absolute", left: -400, top: 300 + 60 * u, width: 1900, height: 260, background: "linear-gradient(180deg, transparent, rgba(255,255,255,0.14), transparent)", transform: "rotate(-14deg)" }} />
      <div style={{ position: "absolute", left: 540 - D / 2, top: 900 - D / 2, width: D, height: D, transform: `scale(${sc})` }}>
        {/* chrome bezel */}
        <div style={{ position: "absolute", inset: -34, borderRadius: "50%", background: "conic-gradient(from 200deg, #F4F6F8, #8E98A3, #FFFFFF, #6E7884, #E9EDF1, #9AA4AE, #F4F6F8)", boxShadow: "0 30px 60px rgba(5,12,28,0.55), inset 0 0 12px rgba(0,0,0,0.35)" }} />
        <div style={{ position: "absolute", inset: -8, borderRadius: "50%", background: "#0E1116" }} />
        <Img src={staticFile(DIR + "bmw.svg")} style={{ position: "absolute", inset: 0, width: D, height: D }} />
        {/* glint sweep, clipped to the badge */}
        <div style={{ position: "absolute", inset: -34, borderRadius: "50%", overflow: "hidden", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: -200, left: -600 + 1500 * glint, width: 160, height: D + 468, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)", transform: "rotate(22deg)" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// fact 3, explained in three steps: the Austin Seven was designed in Britain -> BMW paid for a licence
// (permission to build it) -> the same design came out of BMW's factory in Germany as its first car.
const OldCar: React.FC<{ x: number; y: number; w: number; body: string; trim: string; o: number }> = ({ x, y, w, body, trim, o }) => (
  <svg width={w} height={w * 0.5} viewBox="0 0 400 200" style={{ position: "absolute", left: x - w / 2, top: y - w * 0.25, opacity: o }}>
    {/* small 1920s tourer, side view, nose right */}
    <ellipse cx={92} cy={70} rx={46} ry={15} fill="#3A3F4A" stroke="#13203F" strokeWidth={4} />
    <path d="M 40 130 L 36 102 Q 38 76 78 74 L 150 74 L 170 40 L 205 38 L 210 74 L 300 78 Q 340 82 352 104 L 360 130 Z" fill={body} stroke="#13203F" strokeWidth={6} strokeLinejoin="round" />
    <path d="M 176 46 L 200 44 L 203 74 L 160 76 Z" fill="#CFE6FF" stroke="#13203F" strokeWidth={4} />
    <rect x={300} y={84} width={44} height={30} rx={6} fill={trim} stroke="#13203F" strokeWidth={4} />
    <line x1={40} y1={118} x2={360} y2={118} stroke={trim} strokeWidth={6} />
    {[95, 300].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy={140} r={36} fill="#13203F" />
        <circle cx={cx} cy={140} r={18} fill="#D9DEE6" />
        <circle cx={cx} cy={140} r={6} fill="#13203F" />
      </g>
    ))}
  </svg>
);
const LicenceInsert: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const { fps } = useVideoConfig();
  const out = 1 - prog(t, to - 0.3, to);
  const a = pop(t, from + 0.05, fps, 13);
  const docK = prog(t, from + 0.6, from + 1.3, Easing.inOut(Easing.cubic));
  const bIn = pop(t, from + 1.25, fps, 13);
  const same = prog(t, from + 1.9, from + 2.2);
  const step = (n: number, y: number, title: string, sub: string, o: number) => (
    <div style={{ position: "absolute", left: SAFE.left, top: y, opacity: o, display: "flex", alignItems: "center", gap: 18, fontFamily: FONT }}>
      <div style={{ width: 56, height: 56, borderRadius: 28, background: C.orange, color: "#fff", fontWeight: 700, fontSize: 34, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</div>
      <div>
        <div style={{ fontWeight: 700, fontSize: 54, color: C.navy, lineHeight: 1.05 }}>{title}</div>
        <div style={{ fontWeight: 600, fontSize: 36, color: ORANGE_TEXT }}>{sub}</div>
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Backdrop t={t} />
      {/* 1: the British design */}
      {step(1, 560, "Austin Seven", "designed in Britain, 1922", a)}
      <OldCar x={470} y={775} w={500 * (0.8 + 0.2 * a)} body="#2E6FB7" trim="#E9EDF3" o={a} />
      {/* 2: the licence: paid permission to build it */}
      <div style={{ position: "absolute", left: 800, top: 760 + 230 * docK, width: 120, height: 150, background: "#FFFFFF", borderRadius: 12, boxShadow: "0 12px 26px rgba(14,21,48,0.3)", opacity: Math.min(1, docK * 3) * (1 - prog(t, from + 1.4, from + 1.7) * 0.0), transform: `rotate(${-8 + 8 * docK}deg)` }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 14, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 22, color: C.navy }}>LICENCE</div>
        {[50, 70, 90].map((yy) => (
          <div key={yy} style={{ position: "absolute", left: 16, right: 16, top: yy, height: 6, borderRadius: 3, background: "#B9C3D3" }} />
        ))}
        <div style={{ position: "absolute", right: 12, bottom: 12, width: 34, height: 34, borderRadius: 17, border: `5px solid ${C.orange}` }} />
      </div>
      {step(2, 900, "a licence", "= paid permission to build it", docK > 0.05 ? Math.min(1, docK * 2) : 0)}
      {/* 3: the same design, built by BMW in Germany */}
      {step(3, 1060, "BMW 3/15, 1929", "same design, built in Germany", bIn)}
      <OldCar x={470} y={1305} w={500 * (0.8 + 0.2 * bIn)} body="#F2F4F7" trim="#1C69D4" o={bIn} />
      <Pill l={{ text: "BMW's first car", x: 760, y: 1210, accent: true }} o={same} />
    </AbsoluteFill>
  );
};

// fact 3 (old v2 cut): the licence travels Birmingham (Austin) -> Eisenach (Dixi works, BMW's from 1928)
const MapInsert: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const { fps } = useVideoConfig();
  const A = { x: 270, y: 720 }, Bp = { x: 790, y: 1040 };
  const ctrl = { x: 600, y: 560 };
  const k = prog(t, from + 0.25, from + 1.05, Easing.inOut(Easing.cubic));
  const q = (u: number) => ({
    x: (1 - u) ** 2 * A.x + 2 * (1 - u) * u * ctrl.x + u * u * Bp.x,
    y: (1 - u) ** 2 * A.y + 2 * (1 - u) * u * ctrl.y + u * u * Bp.y,
  });
  const pts = new Array(41).fill(0).map((_, i) => q((i / 40) * k));
  const doc = q(k);
  const pinA = pop(t, from + 0.05, fps, 11), pinB = pop(t, from + 0.95, fps, 11);
  const pin = (p: { x: number; y: number }, s: number, title: string, sub: string, below: boolean) => (
    <>
      <svg width={80} height={100} viewBox="0 0 80 100" style={{ position: "absolute", left: p.x - 40, top: p.y - 96, transform: `scale(${s})`, transformOrigin: "40px 96px" }}>
        <path d="M40 98 C40 98 8 58 8 38 A32 32 0 0 1 72 38 C72 58 40 98 40 98 Z" fill={C.orange} stroke="#fff" strokeWidth={5} />
        <circle cx={40} cy={38} r={12} fill="#fff" />
      </svg>
      <div style={{ position: "absolute", left: Math.min(Math.max(SAFE.left, p.x - 220), SAFE.right - 440), width: 440, top: below ? p.y + 20 : p.y - 200, textAlign: "center", opacity: s, fontFamily: FONT }}>
        <div style={{ fontWeight: 700, fontSize: 52, color: C.navy }}>{title}</div>
        <div style={{ fontWeight: 600, fontSize: 36, color: ORANGE_TEXT }}>{sub}</div>
      </div>
    </>
  );
  return (
    <AbsoluteFill>
      <Backdrop t={t} />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={C.navy} strokeWidth={8} strokeDasharray="22 18" strokeLinecap="round" />
      </svg>
      {pin(A, pinA, "Birmingham, UK", "Austin Seven", false)}
      {pin(Bp, pinB, "Eisenach, Germany", "BMW's car works", true)}
      {k > 0.02 && k < 0.99 ? (
        <div style={{ position: "absolute", left: doc.x - 34, top: doc.y - 44, width: 68, height: 88, background: "#FFFFFF", borderRadius: 8, boxShadow: "0 8px 18px rgba(14,21,48,0.3)", transform: `rotate(${-10 + 20 * k}deg)` }}>
          {[18, 32, 46, 60].map((y) => (
            <div key={y} style={{ position: "absolute", left: 12, right: 12, top: y, height: 5, borderRadius: 3, background: "#B9C3D3" }} />
          ))}
        </div>
      ) : null}
      <Pill l={{ text: "built under licence", x: 540, y: 1320, accent: true }} o={prog(t, from + 1.1, from + 1.4) * (1 - prog(t, to - 0.3, to))} />
    </AbsoluteFill>
  );
};

// fact 4: top view of the bubble car: the whole front is the door, and the steering wheel goes with it.
// Hinge on the car's left side, as on the Isetta in the photo that follows.
const DoorPlanInsert: React.FC<{ t: number; from: number; to: number; tl: Timeline; b: B }> = ({ t, from, to }) => {
  const { fps } = useVideoConfig();
  const sIn = pop(t, from, fps, 14);
  const open = prog(t, from + 0.3, from + 1.2, Easing.out(Easing.back(1.3)));
  const ang = -80 * open;
  const cx = 540, cut = 820; // the door's joint line
  const hinge = { x: cx - 190, y: cut };
  const cap = `M ${cx - 190} ${cut} C ${cx - 182} ${cut - 200} ${cx + 182} ${cut - 200} ${cx + 190} ${cut} Z`;
  const body = `M ${cx - 190} ${cut} C ${cx - 208} ${cut + 240} ${cx - 150} ${cut + 470} ${cx} ${cut + 480} C ${cx + 150} ${cut + 470} ${cx + 208} ${cut + 240} ${cx + 190} ${cut} Z`;
  return (
    <AbsoluteFill>
      <Backdrop t={t} />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, opacity: sIn }}>
        <defs>
          <linearGradient id="bodyG" x1="0" x2="1">
            <stop offset="0" stopColor="#E6D6B4" />
            <stop offset="0.45" stopColor="#FBF3E2" />
            <stop offset="1" stopColor="#D9C7A2" />
          </linearGradient>
          <linearGradient id="doorG" x1="0" x2="1">
            <stop offset="0" stopColor="#F0A10C" />
            <stop offset="0.5" stopColor="#FFC94A" />
            <stop offset="1" stopColor="#E79507" />
          </linearGradient>
          <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
        </defs>
        <g transform={`translate(${cx} 960) scale(${0.9 + 0.1 * sIn}) translate(${-cx} -960)`}>
          <ellipse cx={cx + 20} cy={cut + 260} rx={230} ry={300} fill="rgba(14,21,48,0.22)" filter="url(#soft)" />
          {/* wheels: wide front track, narrow rear track */}
          {[[-215, 30], [185, 30], [-62, 380], [32, 380]].map(([x, y], i) => (
            <rect key={i} x={cx + x} y={cut + y} width={30} height={86} rx={10} fill={C.navy} />
          ))}
          <path d={body} fill="url(#bodyG)" stroke={C.navy} strokeWidth={7} />
          {/* roof and rear window seen from above */}
          <path d={`M ${cx - 140} ${cut + 70} C ${cx - 150} ${cut + 250} ${cx - 110} ${cut + 360} ${cx} ${cut + 368} C ${cx + 110} ${cut + 360} ${cx + 150} ${cut + 250} ${cx + 140} ${cut + 70} Z`} fill="#FFFFFF" opacity={0.45} />
          {/* bench seat, seen through the open front */}
          <rect x={cx - 135} y={cut + 40} width={270} height={92} rx={28} fill="#B5492F" />
          <rect x={cx - 135} y={cut + 40} width={270} height={26} rx={13} fill="#D0664A" />
          {/* where the door closes */}
          <path d={cap} fill="none" stroke={C.navy} strokeWidth={4} strokeDasharray="14 12" opacity={0.45 * open} />
          {/* the door: the whole front of the car, swinging out on its left-hand hinge, wheel and column with it */}
          <g transform={`rotate(${ang} ${hinge.x} ${hinge.y})`}>
            <path d={cap} fill="url(#doorG)" stroke={C.navy} strokeWidth={7} />
            <path d={`M ${cx - 150} ${cut - 40} C ${cx - 130} ${cut - 140} ${cx + 130} ${cut - 140} ${cx + 150} ${cut - 40}`} fill="none" stroke="#BFE3FF" strokeWidth={22} strokeLinecap="round" />
            <line x1={cx} y1={cut - 70} x2={cx} y2={cut + 6} stroke={C.navy} strokeWidth={10} strokeLinecap="round" />
            <ellipse cx={cx} cy={cut + 14} rx={66} ry={17} fill="none" stroke={C.orange} strokeWidth={12} />
          </g>
          <circle cx={hinge.x} cy={hinge.y} r={12} fill="#FFFFFF" stroke={C.navy} strokeWidth={6} />
        </g>
      </svg>
      <Pill l={{ text: "the only door", x: 780, y: 600 }} o={prog(t, from + 0.5, from + 0.8) * (1 - prog(t, to - 0.3, to))} />
      <Pill l={{ text: "steering wheel", x: 330, y: 1400, accent: true }} o={prog(t, from + 1.1, from + 1.4) * (1 - prog(t, to - 0.3, to))} />
    </AbsoluteFill>
  );
};

// fact 5: an engine's four cylinders, then they rise into the tower's four towers
const CylindersInsert: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const { fps } = useVideoConfig();
  const sIn = pop(t, from, fps, 14);
  const m = prog(t, from + 0.55, from + 1.35, Easing.inOut(Easing.cubic)); // 0 engine row -> 1 tower cluster
  const order = [0, 0.5, 0.75, 0.25]; // firing order 1-3-4-2 as phase offsets
  const cyl = [0, 1, 2, 3].map((i) => {
    const rowX = 540 + (i - 1.5) * 170, rowY = 1100;
    // tower: two front, two back, overlapping like the real building seen from the side
    const tx = [380, 700, 455, 625][i], ty = [1190, 1190, 1120, 1120][i];
    const x = rowX + (tx - rowX) * m, yb = rowY + (ty - rowY) * m;
    const h = 260 + 330 * m, w = 140 + 50 * m;
    return { x, yb, h, w, i, back: m > 0.5 && i > 1 };
  });
  const piston = (i: number) => (1 - m) * (0.5 + 0.5 * Math.sin((t - from) * 9 + order[i] * Math.PI * 2));
  return (
    <AbsoluteFill>
      <Backdrop t={t} />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, opacity: sIn }}>
        {/* engine block fades out as the towers rise */}
        <rect x={540 - 380} y={1100} width={760} height={120} rx={22} fill="#AEB8C6" opacity={1 - m} />
        {[...cyl].sort((a, c) => Number(c.back) - Number(a.back)).reverse().map((c) => (
          <g key={c.i}>
            <rect x={c.x - c.w / 2} y={c.yb - c.h} width={c.w} height={c.h} rx={c.w / 2 * Math.min(1, 0.2 + m)} fill={c.back ? "#C9D2DC" : "#E3E8EE"} stroke={C.navy} strokeWidth={6} />
            {/* floor bands appear as it becomes the tower */}
            {m > 0.3
              ? new Array(14).fill(0).map((_, k) => (
                  <rect key={k} x={c.x - c.w / 2 + 6} y={c.yb - c.h + 30 + k * ((c.h - 50) / 14)} width={c.w - 12} height={10} rx={5} fill="#3D5267" opacity={(m - 0.3) / 0.7} />
                ))
              : null}
            {/* piston */}
            {m < 0.6 ? <rect x={c.x - c.w / 2 + 12} y={c.yb - c.h + 30 + piston(c.i) * 120} width={c.w - 24} height={70} rx={14} fill={C.orange} opacity={1 - m / 0.6} /> : null}
          </g>
        ))}
      </svg>
      <Pill l={{ text: "an engine's 4 cylinders", x: 540, y: 680, accent: true }} o={prog(t, from + 0.1, from + 0.3) * (1 - prog(t, from + 0.5, from + 0.7))} />
    </AbsoluteFill>
  );
};

// last shot of the new format: the roundel grows to the frame-1 badge size, so the loop joins
const LoopRoundel: React.FC<{ t: number; from: number; to: number }> = ({ t, from }) => {
  const u = prog(t, from, from + 2.2, Easing.inOut(Easing.cubic));
  return (
    <AbsoluteFill>
      <Backdrop t={t} />
      <Img src={staticFile(DIR + "bmw.svg")} style={{ position: "absolute", left: 540 - 300, top: 880 - 300, width: 600, height: 600, transform: `scale(${0.75 + 0.55 * u}) rotate(${-8 + 8 * u}deg)`, filter: "drop-shadow(0 24px 40px rgba(14,21,48,0.35))" }} />
    </AbsoluteFill>
  );
};

// ---------------- scene ----------------
const Scene: React.FC<{ b: B; tl: Timeline }> = ({ b, tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const list = shots(b, tl);
  return (
    <AbsoluteFill style={{ backgroundColor: CREAM }}>
      {list.map((s, i) => {
        if (t < s.from - FADE || t > s.to + FADE) return null;
        if (s.kind === "photo") return <PhotoView key={i} s={s} t={t} idx={i} />;
        const o = Math.min(prog(t, s.from - FADE, s.from + FADE), 1 - prog(t, s.to - FADE, s.to + FADE));
        const props = { t, from: s.from, to: s.to };
        return (
          <AbsoluteFill key={i} style={{ opacity: i === 0 ? 1 : o }}>
            {s.id === "roundel" ? <RoundelInsert {...props} b={b} tl={tl} /> : null}
            {s.id === "advert" ? <AdvertInsert {...props} /> : null}
            {s.id === "flag" ? <FlagInsert {...props} /> : null}
            {s.id === "climb" ? <ClimbInsert {...props} b={b} tl={tl} /> : null}
            {s.id === "map" ? <MapInsert {...props} /> : null}
            {s.id === "licence" ? <LicenceInsert {...props} /> : null}
            {s.id === "badge" ? <BadgeInsert {...props} end={b.end} /> : null}
            {s.id === "doorPlan" ? <DoorPlanInsert {...props} b={b} tl={tl} /> : null}
            {s.id === "cylinders" ? <CylindersInsert {...props} /> : null}
            {s.id === "loopRoundel" ? <LoopRoundel {...props} /> : null}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};

const STILL_POSE = { pos: V(0, 0, 5), target: V(0, 0, 0), fov: 40 };

export const BmwFacts: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = beats(tl);
  const y1919 = Math.max(word(tl, "f2", "1919", b.f2 + 3.6), word(tl, "f2", "carried", b.f2 + 4.0) - 0.1); // only over the climb
  const shaped = word(tl, "f5", "shaped", b.f5 + 2.1);
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} tl={tl} />}
      pose={() => STILL_POSE}
      hook={b.loop ? ["You see this badge every day.", "Yet few know [these] 5 facts."] : ["5 things you", "didn't know about [BMW]"]}
      question={["Which one", "surprised you most?"]}
      extras={(t) => (
        <>
          <FactCard t={t} from={b.f1a + 0.1} to={word(tl, "f1a", "spinning", b.f1a + 2.6) - 0.1} big="1" small="the badge" top={1190} />
          <FactCard t={t} from={b.f2 + 0.1} to={b.f2 + 2.0} big="2" small="aero engines, from 1916" top={1310} bigSize={130} />
          <FactCard t={t} from={y1919} to={b.f3 - 0.2} big="1919" small="" top={735} bigSize={110} />
          <FactCard t={t} from={b.f3 + 0.1} to={b.f3 + 1.8} big="3" small="the first car" top={1310} bigSize={130} />
          <FactCard t={t} from={b.f4 + 0.1} to={b.f4 + 1.9} big="4" small="the bubble car" top={1310} bigSize={130} />
          <FactCard t={t} from={b.f5 + 0.1} to={shaped - 0.2} big="5" small="the headquarters" top={1310} bigSize={130} />
          <FactCard t={t} from={shaped + 0.9} to={b.outro + 0.1} big="99.5 m" small="tall · Munich · 1973" top={1250} bigSize={130} />
          {/* hook: soft darkening behind the title so it reads on the photo */}
          <AbsoluteFill style={{ pointerEvents: "none", opacity: 1 - prog(t, b.f1a - 0.4, b.f1a), background: "radial-gradient(ellipse 900px 520px at 540px 470px, rgba(14,21,48,0.35), transparent 70%)" }} />
        </>
      )}
    />
  );
};
