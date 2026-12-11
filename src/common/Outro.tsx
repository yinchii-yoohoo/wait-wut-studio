import React from "react";
import { AbsoluteFill, spring, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { prog } from "./timeline";

// End card (owner, 5 Dec v2): bright orange card with slowly turning sun rays, the
// Wait Wut?! lockup, the comment question, then a silent pulsing "+ Follow / Subscribe"
// button with ripple rings that beats until the end (no voice; the timeline adds
// END_HOLD = 4.0 s after the last line). Contrast: white lockup on orange is large text
// (3.3:1 passes at 200 px); navy text on orange is 5.9:1; white on navy 16:1.
const ORANGE_DEEP = "#E8401C";
const SUN = "#FF7A45";

export const Outro: React.FC<{ t: number; start: number; end?: number; question: [string, string] }> = ({ t, start, end, question }) => {
  const { fps } = useVideoConfig();
  // New jobs (from 12 Dec 2026) end on a `cta` line with no `outro`, so there is no end card.
  // beatOf() then gives Infinity, which Remotion's interpolate() rejects, so stop here.
  if (!Number.isFinite(start)) return null;
  const bg = prog(t, start + 1.1, start + 1.6);
  if (bg <= 0) return null;
  const sp = (at: number, damping = 12, stiffness = 170) =>
    spring({ frame: Math.round((t - at) * fps), fps, config: { damping, stiffness } });
  const s1 = sp(start + 1.3);
  const s2 = sp(start + 1.8);
  const fAt = Math.max((end ?? start + 3) + 0.25, start + 2.4);
  const s3 = sp(fAt, 11, 160);
  // heartbeat: a quick double pump every 1.1 s once the button has landed
  const k = Math.max(0, t - fAt - 0.5);
  const ph = (k % 1.1) / 1.1;
  const beat = k > 0 ? 0.11 * Math.exp(-((ph - 0.08) ** 2) / 0.0025) + 0.07 * Math.exp(-((ph - 0.28) ** 2) / 0.0025) : 0;
  const pulse = 1 + beat;
  const rings = [0, 0.55].map((off) => ((k + 1.1 - off) % 1.1) / 1.1);
  const rays = (t - start) * 6; // degrees
  return (
    <AbsoluteFill style={{ opacity: bg, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, ${C.orange} 0%, ${ORANGE_DEEP} 75%)` }} />
      <AbsoluteFill
        style={{
          background: `repeating-conic-gradient(from ${rays}deg at 540px 640px, ${SUN}80 0deg 8deg, transparent 8deg 20deg)`,
          maskImage: "radial-gradient(circle 900px at 540px 640px, black 0%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(circle 900px at 540px 640px, black 0%, transparent 100%)",
        }}
      />
      <div style={{ transform: `scale(${0.7 + 0.3 * s1}) rotate(-3deg)`, opacity: s1, textAlign: "center", fontFamily: FONT, fontWeight: 700 }}>
        <div style={{ fontSize: 196, lineHeight: 0.9, color: "#FFFFFF", textShadow: `0 10px 0 ${C.midnight}33` }}>
          Wait
          <br />
          Wut<span style={{ color: C.midnight }}>?!</span>
        </div>
      </div>
      <div
        style={{
          marginTop: 70,
          transform: `translateY(${(1 - s2) * 30}px)`,
          opacity: s2,
          background: C.midnight,
          color: "#FFFFFF",
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 64,
          lineHeight: 1.1,
          padding: "30px 52px",
          borderRadius: 48,
          textAlign: "center",
          position: "relative",
          boxShadow: "0 14px 30px rgba(14,21,48,0.25)",
        }}
      >
        {question[0]}
        <br />
        <span style={{ color: "#FFB199" }}>{question[1]}</span>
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
      <div style={{ position: "relative", marginTop: 50, opacity: s2, fontFamily: FONT, fontWeight: 600, fontSize: 44, color: C.midnight }}>
        Tell us in the comments
      </div>
      <div style={{ marginTop: 64, position: "relative", opacity: s3, transform: `translateY(${(1 - s3) * 40}px) scale(${0.6 + 0.4 * s3})` }}>
        {k > 0
          ? rings.map((r, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 70,
                  border: "6px solid #FFFFFF",
                  opacity: 0.7 * (1 - r),
                  scale: String(1 + 0.45 * r),
                }}
              />
            ))
          : null}
        <div
          style={{
            position: "relative",
            background: "#FFFFFF",
            color: C.midnight,
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: 60,
            padding: "24px 54px",
            borderRadius: 70,
            scale: String(pulse),
            boxShadow: `0 ${12 + 30 * beat}px ${30 + 80 * beat}px rgba(14,21,48,${0.25 + beat})`,
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ color: "#D63A14" }}>+</span> Follow / Subscribe
        </div>
      </div>
      <div style={{ position: "relative", marginTop: 34, opacity: s3, fontFamily: FONT, fontWeight: 700, fontSize: 50, color: "#FFFFFF", textShadow: `0 4px 0 ${C.midnight}40` }}>
        for more
      </div>
    </AbsoluteFill>
  );
};
