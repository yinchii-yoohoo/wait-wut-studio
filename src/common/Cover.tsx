// Wait Wut?! cover (thumbnail) template — one look for every video (owner, 5 Dec).
// 1080x1920 still. Everything that matters sits inside the centre 3:4 crop
// (y 240-1680) that profile grids show, and inside the Reels/TikTok safe area.
// Layout, always the same:
//   - light 3D scene of the subject filling the frame (passed in)
//   - the question in big Fredoka at the top, the key words in orange
//   - an orange-ringed zoom bubble on the detail that answers it (optional)
//   - the "Wait Wut?!" badge at the bottom
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { C, FONT, fontsLoaded } from "../brand/brand";
import { stroke } from "./Captions";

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

export type Bubble = { x: number; y: number; r: number; from?: { x: number; y: number }; content: React.ReactNode };

export const Cover: React.FC<{ title: string[]; scene: React.ReactNode; bubble?: Bubble }> = ({ title, scene, bubble }) => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  return (
    <AbsoluteFill style={{ backgroundColor: C.offWhite }}>
      {scene}
      {bubble?.from ? (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <line x1={bubble.from.x} y1={bubble.from.y} x2={bubble.x} y2={bubble.y} stroke={C.orange} strokeWidth={10} strokeLinecap="round" />
          <circle cx={bubble.from.x} cy={bubble.from.y} r={22} fill="none" stroke={C.orange} strokeWidth={9} />
        </svg>
      ) : null}
      {bubble ? (
        <div
          style={{
            position: "absolute",
            left: bubble.x - bubble.r,
            top: bubble.y - bubble.r,
            width: bubble.r * 2,
            height: bubble.r * 2,
            borderRadius: "50%",
            overflow: "hidden",
            border: `16px solid ${C.orange}`,
            boxShadow: "0 24px 60px rgba(14,21,48,0.35)",
            background: C.offWhite,
            boxSizing: "border-box",
          }}
        >
          {bubble.content}
        </div>
      ) : null}
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 300 }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 112, lineHeight: 1.04, color: C.offWhite, textShadow: stroke(11), textAlign: "center", padding: "0 70px" }}>
          {title.map((l, i) => (
            <div key={i}>
              <Marked text={l} />
            </div>
          ))}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 300 }}>
        <div style={{ background: C.midnight, color: C.offWhite, fontFamily: FONT, fontWeight: 700, fontSize: 58, padding: "18px 44px", borderRadius: 60, boxShadow: "0 12px 30px rgba(14,21,48,0.25)" }}>
          Wait Wut<span style={{ color: C.orange }}>?!</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
