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
} from "remotion";
import * as THREE from "three";
import { C, FONT, fontsLoaded } from "../brand/brand";
import { Captions } from "../common/Captions";
import { Outro } from "../common/Outro";
import { Timeline, beatOf, prog } from "../common/timeline";
import { Beats, PlaneScene, camPose, explodeAt, paneLayout } from "./scene";

export type PlaneWindowProps = {
  timeline: Timeline;
  music: string | null;
  musicVolume?: number;
  sfx: string | null;
  voice: string | null;
};

const beatsOf = (tl: Timeline): Beats => ({
  hook: beatOf(tl, "hook"),
  notOne: beatOf(tl, "notOne"),
  sting: beatOf(tl, "sting"),
  three: beatOf(tl, "three"),
  scratch: beatOf(tl, "scratch"),
  outer: beatOf(tl, "outer"),
  hole: beatOf(tl, "hole"),
  moisture: beatOf(tl, "moisture"),
  acrylic: beatOf(tl, "acrylic"),
  outro: beatOf(tl, "outro"),
  end: tl.seconds,
});

const SHADOW = "0 6px 30px rgba(14,21,48,0.6), 0 2px 6px rgba(14,21,48,0.7)";

// ---------- big hook title ----------
const HookTitle: React.FC<{ t: number; b: Beats }> = ({ t, b }) => {
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.round(t * fps) - 2, fps, config: { damping: 12, stiffness: 180 } });
  const out = 1 - prog(t, b.notOne - 0.2, b.notOne + 0.05);
  if (t > b.notOne + 0.05) return null;
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 240 }}>
      <div
        style={{
          transform: `scale(${0.6 + 0.4 * s}) translateY(${(1 - s) * 40}px)`,
          opacity: Math.min(s, out),
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 86,
          lineHeight: 1.08,
          color: C.offWhite,
          textShadow: SHADOW,
          textAlign: "center",
          padding: "0 60px",
        }}
      >
        Why do plane windows
        <br />
        have a <span style={{ color: C.orange }}>tiny hole?</span>
      </div>
    </AbsoluteFill>
  );
};

// ---------- "Wait… Wut?!" sting ----------
const Sting: React.FC<{ t: number; b: Beats }> = ({ t, b }) => {
  const { fps } = useVideoConfig();
  const local = t - b.sting;
  if (local < 0 || local > 1.25) return null;
  const s = spring({ frame: Math.round(local * fps), fps, config: { damping: 10, stiffness: 200 } });
  const out = 1 - prog(local, 1.0, 1.25);
  const flash = Math.max(0, 0.55 - local * 2.2);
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

// ---------- pane labels, pinned to the 3D panes ----------
const project = (t: number, b: Beats, which: "outer" | "middle" | "inner", local: THREE.Vector3) => {
  const { pos, target } = camPose(t, b);
  const cam = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 100);
  cam.position.copy(pos);
  cam.lookAt(target);
  cam.updateMatrixWorld();
  const L = paneLayout(explodeAt(t, b));
  const world = L[which].clone().add(local).applyAxisAngle(new THREE.Vector3(0, 1, 0), L.rotY);
  const v = world.project(cam);
  return { x: (v.x * 0.5 + 0.5) * 1080, y: (-v.y * 0.5 + 0.5) * 1920, behind: v.z > 1 };
};

const Label: React.FC<{
  t: number;
  b: Beats;
  from: number;
  to: number;
  text: string;
  which: "outer" | "middle" | "inner";
  anchor: [number, number];
  accent?: boolean;
}> = ({ t, b, from, to, text, which, anchor, accent }) => {
  const o = Math.min(prog(t, from, from + 0.35), 1 - prog(t, to - 0.3, to));
  if (o <= 0) return null;
  const pt = project(t, b, which, new THREE.Vector3(anchor[0], anchor[1], 0));
  if (pt.behind || pt.x < 30 || pt.x > 1050 || pt.y < 380 || pt.y > 1700) return null;
  const lineLen = 60;
  const w = text.length * 22 + 50;
  const mode = pt.x + lineLen + w < 1040 ? "right" : pt.x - lineLen - w > 40 ? "left" : "below";
  const col = accent ? C.orange : C.offWhite;
  const pill: React.CSSProperties = {
    position: "absolute",
    opacity: o,
    fontFamily: FONT,
    fontWeight: 600,
    fontSize: 44,
    color: accent ? C.midnight : C.offWhite,
    background: accent ? C.orange : "rgba(14,21,48,0.8)",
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
          <div style={{ ...pill, left: Math.min(Math.max(40, pt.x - w / 2), 1040 - w), top: pt.y + lineLen }}>{text}</div>
        </>
      ) : (
        <>
          <div
            style={{
              position: "absolute",
              left: mode === "left" ? pt.x - lineLen * o : pt.x,
              top: pt.y - 2,
              width: lineLen * o,
              height: 4,
              background: col,
              opacity: o,
            }}
          />
          <div style={{ ...pill, left: mode === "left" ? pt.x - lineLen - w : pt.x + lineLen, top: pt.y - 34 }}>{text}</div>
        </>
      )}
    </>
  );
};

export const PlaneWindow: React.FC<PlaneWindowProps> = ({ timeline, music, musicVolume = 0.3, sfx, voice }) => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const b = beatsOf(timeline);
  const W_HALF = 1.45 / 2;
  const labelsEnd = b.acrylic + 0.2;

  return (
    <AbsoluteFill>
      <PlaneScene b={b} />
      {/* soft shade at the top and bottom so text always reads */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(14,21,48,0.7) 0%, rgba(14,21,48,0.25) 20%, rgba(14,21,48,0) 32%, rgba(14,21,48,0) 72%, rgba(14,21,48,0.45) 100%)",
        }}
      />
      <Label t={t} b={b} from={b.scratch + 0.2} to={b.hole + 0.2} text="inner pane" which="inner" anchor={[0.25, -0.98]} />
      <Label t={t} b={b} from={b.outer + 0.2} to={b.hole + 0.2} text="outer pane" which="outer" anchor={[W_HALF, 0.35]} accent={t < b.hole} />
      <Label t={t} b={b} from={b.hole + 0.3} to={labelsEnd} text="the hole · middle pane" which="middle" anchor={[0, -0.74]} accent />
      <HookTitle t={t} b={b} />
      <Sting t={t} b={b} />
      <Captions timeline={timeline} />
      <Outro t={t} start={b.outro} question={["Did you know", "it was there?"]} />
      {music ? <Audio src={staticFile(music)} volume={musicVolume} /> : null}
      {sfx ? <Audio src={staticFile(sfx)} volume={0.9} /> : null}
      {voice ? <Audio src={staticFile(voice)} volume={1} /> : null}
    </AbsoluteFill>
  );
};

export const planeWindowMetadata: CalculateMetadataFunction<PlaneWindowProps> = ({ props }) => ({
  durationInFrames: Math.ceil(props.timeline.seconds * 30),
});
