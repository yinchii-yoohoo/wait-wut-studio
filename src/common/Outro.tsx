import React from "react";
import { AbsoluteFill, spring, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { prog } from "./timeline";

// End card: the Wait Wut?! lockup, a question that invites comments, then a silent
// "Follow for more" that holds to the end (owner's pick, 5 Dec: no voice on the follow,
// the card just holds; the timeline adds END_HOLD seconds after the last line).
// (Lockup is set in Fredoka. Swap in the real logo PNG from Canva when available.)
export const Outro: React.FC<{ t: number; start: number; end?: number; question: [string, string] }> = ({ t, start, end, question }) => {
  const { fps } = useVideoConfig();
  const bg = prog(t, start + 1.1, start + 1.6);
  if (bg <= 0) return null;
  const s1 = spring({ frame: Math.round((t - start - 1.3) * fps), fps, config: { damping: 12, stiffness: 170 } });
  const s2 = spring({ frame: Math.round((t - start - 1.8) * fps), fps, config: { damping: 12, stiffness: 170 } });
  const fAt = Math.max((end ?? start + 3) + 0.25, start + 2.4);
  const s3 = spring({ frame: Math.round((t - fAt) * fps), fps, config: { damping: 11, stiffness: 160 } });
  const tap = spring({ frame: Math.round((t - fAt - 0.9) * fps), fps, config: { damping: 9, stiffness: 220 } });
  const press = 1 - 0.08 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - fAt - 0.8) / 0.35)));
  const done = tap > 0.5;
  return (
    <AbsoluteFill style={{ backgroundColor: `rgba(244,241,236,${0.96 * bg})`, alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `scale(${0.7 + 0.3 * s1})`, opacity: s1, textAlign: "center", fontFamily: FONT, fontWeight: 700 }}>
        <div style={{ fontSize: 200, lineHeight: 0.9, color: C.midnight }}>
          Wait
          <br />
          Wut<span style={{ color: C.orange }}>?!</span>
        </div>
      </div>
      <div
        style={{
          marginTop: 90,
          transform: `translateY(${(1 - s2) * 30}px)`,
          opacity: s2,
          background: C.midnight,
          color: C.offWhite,
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 66,
          lineHeight: 1.1,
          padding: "34px 54px",
          borderRadius: 48,
          textAlign: "center",
          position: "relative",
        }}
      >
        {question[0]}
        <br />
        <span style={{ color: C.orange }}>{question[1]}</span>
        <div
          style={{
            position: "absolute",
            bottom: -26,
            left: 90,
            width: 0,
            height: 0,
            borderLeft: "26px solid transparent",
            borderRight: "26px solid transparent",
            borderTop: `30px solid ${C.midnight}`,
          }}
        />
      </div>
      <div style={{ marginTop: 60, opacity: s2, fontFamily: FONT, fontWeight: 600, fontSize: 44, color: C.midnight }}>
        Tell us in the comments
      </div>
      <div style={{ marginTop: 70, display: "flex", alignItems: "center", gap: 26, opacity: s3, transform: `translateY(${(1 - s3) * 40}px)`, fontFamily: FONT, fontWeight: 700 }}>
        <div
          style={{
            background: done ? C.midnight : C.orange,
            color: C.offWhite,
            fontSize: 54,
            padding: "22px 46px",
            borderRadius: 60,
            scale: String(press),
            boxShadow: "0 10px 30px rgba(14,21,48,0.18)",
          }}
        >
          {done ? "Following ✓" : "+ Follow"}
        </div>
        <div style={{ fontSize: 54, color: C.midnight }}>for more</div>
      </div>
    </AbsoluteFill>
  );
};
