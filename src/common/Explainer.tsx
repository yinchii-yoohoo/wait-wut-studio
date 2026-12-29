// The shared frame of every Wait Wut?! explainer: 3D scene + hook title +
// "Wait… Wut?!" sting + word captions + pinned labels + end card + audio.
import { Audio } from "@remotion/media";
import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  continueRender,
  delayRender,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  getInputProps,
} from "remotion";
import * as THREE from "three";
import { C, FONT, fontsLoaded } from "../brand/brand";
import { Captions, SAFE, stroke } from "./Captions";
import { FOLLOW_LEAD, FollowOverlay } from "./FollowOverlay";
import { LookProvider, finish, outline, titleSize, titleStyle, useLook } from "./look";
import { Outro } from "./Outro";
import { Pose, projectToScreen } from "./three";
import { Timeline, beatOf, prog } from "./timeline";

export type ExplainerProps = {
  timeline: Timeline;
  music: string | null;
  musicVolume?: number;
  sfx: string | null;
  voice: string | null;
  /** "v2" turns on the v2 look (thin outlines, minimal labels); missing = v1. Set by run_job from the job. */
  style?: string;
};

export const metadataFromTimeline: CalculateMetadataFunction<ExplainerProps> = ({ props }) => ({
  durationInFrames: Math.ceil(props.timeline.seconds * 30),
});

export const SHADOW = stroke(8);

/** Music level (0..1 of musicVolume): ducked under every voice line, full in the gaps and
 *  on the silent end card. Owner, 5 Dec: subtle background music, always present. */
export const duckAt = (tl: Timeline, t: number) => {
  let d = 0;
  for (const l of tl.lines) {
    if (l.silent) continue; // a silent stamp has no voice, so the music stays up
    const a = Math.min(1, Math.max(0, (t - (l.start - 0.15)) / 0.15));
    const b = Math.min(1, Math.max(0, ((l.end + 0.2) - t) / 0.25));
    d = Math.max(d, Math.min(a, b));
  }
  return 1 - 0.45 * d;
};

/** Hook lines; wrap words in [brackets] to colour them orange. */
const Marked: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(\[[^\]]+\])/).map((part, i) =>
      part.startsWith("[") ? (
        <span key={i} style={{ color: C.orange }}>
          {part.slice(1, -1)}
        </span>
      ) : (
        <span key={i}>{part}</span>
      ),
    )}
  </>
);

export const HookTitle: React.FC<{ t: number; until: number; lines: string[]; top?: number; size?: number; lineAt?: number[] }> = ({ t, until, lines, top = SAFE.top, size: sizeIn, lineAt }) => {
  const { fps } = useVideoConfig();
  const look = useLook();
  // readable on frame 1 (guidebook section 14): the pop is already most of the way in at frame 0
  const s = spring({ frame: Math.round(t * fps) + 7, fps, config: { damping: 12, stiffness: 180 } });
  // keep each hook line on one line: shrink long lines (about 1700 px / characters), never below 64
  const longest = Math.max(...lines.map((l) => l.replace(/[[\]]/g, "").length));
  const v3 = look.name === "v3";
  const size = sizeIn ?? (v3 ? titleSize(lines) : Math.max(64, Math.min(86, Math.floor(1700 / Math.max(longest, 1)))));
  const out = 1 - prog(t, until - 0.2, until + 0.05);
  if (t < 0 || t > until + 0.05) return null;
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: top }}>
      <div
        style={{
          transform: v3 ? `translateY(${(1 - s) * 18}px)` : `scale(${0.6 + 0.4 * s}) translateY(${(1 - s) * 40}px)`,
          opacity: Math.min(s, out),
          fontFamily: look.titleFont,
          fontWeight: 700,
          fontSize: size,
          lineHeight: v3 ? 1.04 : 1.08,
          letterSpacing: v3 ? -2 : undefined,
          color: v3 ? "#FFFFFF" : C.offWhite,
          textShadow: look.name === "v1" ? SHADOW : look.shadow ? "0 4px 24px rgba(0,0,0,0.55), 0 1px 3px rgba(0,0,0,0.6)" : outline(look.hookStroke),
          textAlign: "center",
          padding: "0 60px",
          ...(v3 ? titleStyle(look, size) : null),
        }}
      >
        {lines.map((l, i) => (
          <div key={i} style={lineAt ? { opacity: prog(t, lineAt[i] - 0.05, lineAt[i] + 0.12) } : undefined}>
            <Marked text={l} />
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** The "Wait… Wut?!" stamp. Older jobs: 1.25 s after a voiced `sting` line, with an orange flash.
 *  New jobs (`silent`, from 11 Dec 2026): a quick pop over the action, `dur` seconds long (about 0.5 s),
 *  with only a faint flash so the picture keeps playing underneath. */
export const Sting: React.FC<{ t: number; at: number; silent?: boolean; dur?: number }> = ({ t, at, silent = false, dur = 0.5 }) => {
  const { fps } = useVideoConfig();
  const local = t - at;
  const len = silent ? dur : 1.25;
  if (!Number.isFinite(at) || local < 0 || local > len) return null;
  const s = spring({
    frame: Math.round(local * fps),
    fps,
    config: silent ? { damping: 14, stiffness: 420 } : { damping: 10, stiffness: 200 },
  });
  const out = silent ? 1 - prog(local, len * 0.7, len) : 1 - prog(local, 1.0, 1.25);
  const flash = silent ? Math.max(0, 0.18 - local * 1.2) : Math.max(0, 0.55 - local * 2.2);
  return (
    <>
      <AbsoluteFill style={{ backgroundColor: C.orange, opacity: flash }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            transform: `rotate(-4deg) scale(${0.5 + 0.5 * s})`,
            opacity: out,
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: 230,
            lineHeight: 0.92,
            color: C.offWhite,
            textShadow: SHADOW,
            textAlign: "center",
          }}
        >
          Wait…
          <br />
          Wut<span style={{ color: C.orange }}>?!</span>
        </div>
      </AbsoluteFill>
    </>
  );
};

export type PinnedLabel = {
  from: number;
  to: number;
  text: string;
  at: (t: number) => THREE.Vector3; // world position of the thing being labelled
  accent?: boolean;
  size?: number; // text size in px (v2 default 42); go bigger for close-ups meant to read on a phone
  dark?: boolean; // navy text and leader with a white edge, for light backgrounds
  side?: "left" | "right"; // force the side (when the auto side would cross another part)
};

const LabelView: React.FC<{ t: number; pose: Pose; l: PinnedLabel }> = (props) => {
  const look = useLook();
  return look.labels === "line" ? <LineLabel {...props} /> : <PillLabel {...props} />;
};

/** v2 label: small ringed dot, a 2 px leader that draws out, then bare text with a thin outline. */
const LineLabel: React.FC<{ t: number; pose: Pose; l: PinnedLabel }> = ({ t, pose, l }) => {
  const look = useLook();
  const draw = prog(t, l.from, l.from + 0.3);
  const textIn = prog(t, l.from + 0.15, l.from + 0.45);
  const out = 1 - prog(t, l.to - 0.25, l.to);
  if (draw <= 0 || out <= 0) return null;
  const pt = projectToScreen(pose, l.at(t));
  if (pt.behind || pt.x < 30 || pt.x > 1050 || pt.y < 380 || pt.y > 1700) return null;
  const size = l.size ?? 42;
  const w = l.text.length * size * 0.5 + 10;
  const run0 = Math.round((70 * size) / 42); // horizontal leg of the leader
  const rise = Math.round((46 * size) / 42); // diagonal rise before the horizontal leg
  // the side with room; if neither side has room for the full leader, shorten it so the text stays on screen
  const roomR = SAFE.right - pt.x, roomL = pt.x - 40;
  const right = l.side ? l.side === "right" : pt.x + rise + run0 + w < SAFE.right || (pt.x - rise - run0 - w < 40 && roomR >= roomL);
  const sx = right ? 1 : -1;
  const run = Math.max(16, Math.min(run0, (right ? roomR : roomL) - rise - w - 12));
  // lead up and out; lead down instead when going up would run into the captions at the top
  const sy = pt.y - rise - size < SAFE.top + 150 ? -1 : 1;
  const ex = pt.x + sx * (rise + run * draw);
  const ey = pt.y - sy * rise;
  const col = l.accent ? (l.dark ? "#D63A14" : C.orange) : l.dark ? C.midnight : C.offWhite;
  const edge = l.dark ? "rgba(255,255,255,0.95)" : "rgba(14,21,48,0.9)";
  return (
    <div style={{ position: "absolute", inset: 0, opacity: out }}>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <polyline
          points={`${pt.x},${pt.y} ${pt.x + sx * rise * Math.min(1, draw * 2)},${pt.y - sy * rise * Math.min(1, draw * 2)} ${draw > 0.5 ? `${ex},${ey}` : ""}`}
          fill="none"
          stroke={col}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: `drop-shadow(0 0 2px ${edge})` }}
        />
        <circle cx={pt.x} cy={pt.y} r={7} fill={col} stroke={l.dark ? "#FFFFFF" : C.midnight} strokeWidth={2.5} />
      </svg>
      <div
        style={{
          position: "absolute",
          top: ey - size * 0.62,
          left: right ? ex + 12 : undefined,
          right: right ? undefined : 1080 - ex + 12,
          opacity: textIn,
          transform: `translateX(${(1 - textIn) * 14 * sx}px)`,
          fontFamily: look.name === "v3" ? look.titleFont : look.textFont,
          fontWeight: look.name === "v3" ? 700 : 600,
          fontSize: look.name === "v3" ? size * 0.8 : size,
          color: look.accentLabelText ? col : l.dark ? C.midnight : "#FFFFFF",
          textShadow: l.dark ? "0 0 4px #fff, 0 0 4px #fff, 0 0 2px #fff" : finish(look, 3),
          whiteSpace: "nowrap",
          letterSpacing: 0.3,
        }}
      >
        {l.text}
      </div>
    </div>
  );
};

const PillLabel: React.FC<{ t: number; pose: Pose; l: PinnedLabel }> = ({ t, pose, l }) => {
  const o = Math.min(prog(t, l.from, l.from + 0.35), 1 - prog(t, l.to - 0.3, l.to));
  if (o <= 0) return null;
  const pt = projectToScreen(pose, l.at(t));
  if (pt.behind || pt.x < 30 || pt.x > 1050 || pt.y < 380 || pt.y > 1700) return null;
  const lineLen = 60;
  const w = l.text.length * 22 + 50;
  const mode = pt.x + lineLen + w < SAFE.right ? "right" : pt.x - lineLen - w > SAFE.left ? "left" : "below";
  const col = l.accent ? C.orange : C.offWhite;
  const pill: React.CSSProperties = {
    position: "absolute",
    opacity: o,
    fontFamily: FONT,
    fontWeight: 600,
    fontSize: 44,
    color: l.accent ? C.midnight : C.offWhite,
    background: l.accent ? C.orange : "rgba(14,21,48,0.8)",
    padding: "8px 22px",
    borderRadius: 999,
    whiteSpace: "nowrap",
  };
  return (
    <>
      <div style={{ position: "absolute", left: pt.x - 9, top: pt.y - 9, width: 18, height: 18, borderRadius: 9, background: col, opacity: o }} />
      {mode === "below" ? (
        <>
          <div style={{ position: "absolute", left: pt.x - 2, top: pt.y, width: 4, height: lineLen * o, background: col, opacity: o }} />
          <div style={{ ...pill, left: Math.min(Math.max(SAFE.left, pt.x - w / 2), SAFE.right - w), top: pt.y + lineLen }}>{l.text}</div>
        </>
      ) : (
        <>
          <div style={{ position: "absolute", left: mode === "left" ? pt.x - lineLen * o : pt.x, top: pt.y - 2, width: lineLen * o, height: 4, background: col, opacity: o }} />
          <div style={{ ...pill, left: mode === "left" ? pt.x - lineLen - w : pt.x + lineLen, top: pt.y - 34 }}>{l.text}</div>
        </>
      )}
    </>
  );
};

/** A big 2D fact card (for years, names, numbers). */
export const FactCard: React.FC<{ t: number; from: number; to: number; big: string; small: string; top?: number; bigSize?: number }> = ({ t, from, to, big, small, top = 1120, bigSize = 190 }) => {
  const { fps } = useVideoConfig();
  const look = useLook();
  const sh = look.name === "v1" ? SHADOW : finish(look, look.factStroke);
  if (t < from || t > to) return null;
  const s = spring({ frame: Math.round((t - from) * fps), fps, config: { damping: 12, stiffness: 170 } });
  const out = 1 - prog(t, to - 0.3, to);
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: top }}>
      <div style={{ opacity: Math.min(s, out), transform: `scale(${0.7 + 0.3 * s})`, textAlign: "center", fontFamily: look.textFont }}>
        <div style={{ fontWeight: 700, fontSize: bigSize, lineHeight: 1, color: C.orange, textShadow: sh }}>{big}</div>
        <div style={{ fontWeight: 600, fontSize: 54, lineHeight: 1.15, color: C.offWhite, textShadow: sh, marginTop: 10, maxWidth: 880, marginLeft: "auto", marginRight: "auto" }}>{small}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Explainer: React.FC<
  ExplainerProps & {
    scene: React.ReactNode;
    pose: (t: number) => Pose;
    hook: string[];
    /** hook title in parts that follow the voice (owner, 23 Dec: the text on frame 1 must be what is being said); `lineAt` = when each line shows */
    titles?: { from: number; to: number; lines: string[]; lineAt?: number[] }[];
    /** centre of the follow button, px from the top (default 1250) */
    followY?: number;
    /** when the follow button is gone (default: the end) */
    followEnd?: number;
    question: [string, string];
    labels?: PinnedLabel[];
    brightLines?: string[];
    extras?: (t: number) => React.ReactNode;
  }
> = (props) => (
  <LookProvider name={props.style}>
    <ExplainerBody {...props} />
  </LookProvider>
);

const ExplainerBody: React.FC<
  ExplainerProps & {
    scene: React.ReactNode;
    pose: (t: number) => Pose;
    hook: string[];
    /** hook title in parts that follow the voice (owner, 23 Dec: the text on frame 1 must be what is being said); `lineAt` = when each line shows */
    titles?: { from: number; to: number; lines: string[]; lineAt?: number[] }[];
    /** centre of the follow button, px from the top (default 1250) */
    followY?: number;
    /** when the follow button is gone (default: the end) */
    followEnd?: number;
    question: [string, string];
    labels?: PinnedLabel[];
    /** ids of lines spoken over near-white pictures (shiny metal): denser dark halo round the captions */
    brightLines?: string[];
    extras?: (t: number) => React.ReactNode;
  }
> = ({ timeline, music, musicVolume = 0.35, sfx, voice, scene, pose, hook, titles, question, labels = [], brightLines, extras, followY, followEnd }) => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const second = timeline.lines.find((l, i) => i > 0 && !l.silent)?.start ?? Infinity;
  const stingLine = timeline.lines.find((l) => l.id === "sting");
  const ctaLine = timeline.lines.find((l) => l.id === "cta"); // new format: small follow button over the call to action
  // Ending test (owner, 17 Dec, GUIDEBOOK section 20): no spoken cta; the follow button shows during the `payoff` line.
  const payLine = ctaLine ? undefined : timeline.lines.find((l) => l.id === "payoff");
  const p = pose(t);
  // `bare` (input prop): picture only, no text layers. `textOnly`: the text and sound on a transparent background.
  // run_job renders v3 videos as these two layers, so a text change never needs the 3D again (22 Dec 2026).
  const layer = getInputProps() as { bare?: boolean; textOnly?: boolean };
  if (layer.bare) return <AbsoluteFill>{scene}</AbsoluteFill>;
  return (
    <AbsoluteFill>
      {layer.textOnly ? null : scene}
      {labels.map((l, i) => (
        <LabelView key={i} t={t} pose={p} l={l} />
      ))}
      {extras ? extras(t) : null}
      {titles ? titles.map((x, i) => <HookTitle key={i} t={t - x.from} until={x.to - x.from} lines={x.lines} lineAt={x.lineAt?.map((q) => q - x.from)} />) : <HookTitle t={t} until={second} lines={hook} />}
      <Sting
        t={t}
        at={beatOf(timeline, "sting")}
        silent={stingLine?.silent}
        dur={stingLine ? stingLine.end - stingLine.start : undefined}
      />
      <Captions timeline={timeline} size={titleSize(hook)} bright={brightLines} />
      {ctaLine ? (
        <FollowOverlay
          t={t}
          from={ctaLine.start - FOLLOW_LEAD}
          tapAt={ctaLine.words?.find((w) => w.text.toLowerCase().startsWith("follow"))?.start ?? ctaLine.start + 1.2}
          end={timeline.seconds}
        />
      ) : payLine ? (
        <FollowOverlay t={t} from={payLine.start + 0.4} tapAt={payLine.start + 1.8} end={followEnd ?? timeline.seconds} y={followY} />
      ) : null}
      <Outro t={t} start={beatOf(timeline, "outro")} end={timeline.lines.find((l) => l.id === "outro")?.end ?? timeline.seconds} question={question} />
      {music ? <Audio src={staticFile(music)} volume={(f) => musicVolume * duckAt(timeline, f / fps)} /> : null}
      {sfx ? <Audio src={staticFile(sfx)} volume={0.9} /> : null}
      {voice ? <Audio src={staticFile(voice)} volume={1} /> : null}
    </AbsoluteFill>
  );
};
