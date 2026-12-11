// Small follow button overlay for the spoken call to action (owner, 11 Dec; guidebook section 8).
// YouTube-Shorts look, used on every platform: round channel avatar + @handle + a red "+ Follow" pill,
// tapped on the word "follow" -> it presses, and turns into a grey "✓ Following" pill. Bottom-left
// inside SAFE, small and subtle; it fades out just before the loop so frame 1 stays clean.
// Shown automatically by Explainer when the job ends on a `cta` line.
import React from "react";
import { Easing, interpolate, spring, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { SAFE } from "./Captions";
import { prog } from "./timeline";

const YT_RED = "#FF0033";
const H = 62; // pill height

export const FollowOverlay: React.FC<{ t: number; from: number; tapAt: number; end: number; handle?: string }> = ({ t, from, tapAt, end, handle = "@WaitWut" }) => {
  const { fps } = useVideoConfig();
  if (t < from - 0.05 || t > end) return null;
  const inK = spring({ frame: Math.round((t - from) * fps), fps, config: { damping: 16, stiffness: 190 } });
  const out = 1 - prog(t, end - 0.25, end - 0.05);
  const o = Math.min(1, inK * 1.2) * out;
  // tap: press down, release, then the state flips
  const press = interpolate(t, [tapAt - 0.08, tapAt, tapAt + 0.12], [1, 0.9, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = prog(t, tapAt + 0.04, tapAt + 0.22, Easing.inOut(Easing.cubic));
  const ripple = prog(t, tapAt, tapAt + 0.45);
  const check = prog(t, tapAt + 0.1, tapAt + 0.35, Easing.out(Easing.cubic)); // check mark draws on
  const pillW = 190 + 46 * done; // "Following" is a little wider
  const bg = done < 0.5 ? YT_RED : "rgba(40,44,52,0.72)";
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.left,
        top: SAFE.bottom - 150,
        display: "flex",
        alignItems: "center",
        gap: 16,
        opacity: o,
        transform: `translateY(${(1 - inK) * 24}px)`,
        fontFamily: FONT,
        filter: "drop-shadow(0 3px 8px rgba(0,0,0,0.35))",
      }}
    >
      {/* channel avatar */}
      <div style={{ width: 66, height: 66, borderRadius: 33, background: C.orange, border: "3px solid #FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", fontWeight: 700, fontSize: 26, letterSpacing: -1 }}>
        W<span style={{ color: C.midnight }}>?!</span>
      </div>
      <div style={{ color: "#FFFFFF", fontWeight: 600, fontSize: 34, textShadow: "0 2px 6px rgba(0,0,0,0.55)" }}>{handle}</div>
      {/* the button */}
      <div style={{ position: "relative", width: pillW, height: H, transform: `scale(${press})` }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: H / 2, background: bg, border: done >= 0.5 ? "2px solid rgba(255,255,255,0.35)" : "none", overflow: "hidden" }}>
          {/* tap ripple */}
          {ripple > 0 && ripple < 1 ? (
            <div style={{ position: "absolute", left: 40 - 120 * ripple, top: H / 2 - 120 * ripple, width: 240 * ripple, height: 240 * ripple, borderRadius: "50%", background: `rgba(255,255,255,${0.35 * (1 - ripple)})` }} />
          ) : null}
        </div>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, color: "#FFFFFF", fontWeight: 600, fontSize: 32 }}>
          <svg width={30} height={30} viewBox="-15 -15 30 30">
            {/* + turns and fades as the check draws on */}
            <g opacity={1 - done} transform={`rotate(${90 * done}) scale(${1 - 0.4 * done})`}>
              <line x1={-9} y1={0} x2={9} y2={0} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
              <line x1={0} y1={-9} x2={0} y2={9} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            </g>
            <path d="M -9 1 L -3 7 L 10 -7" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={30} strokeDashoffset={30 * (1 - check)} />
          </svg>
          <span>{done < 0.5 ? "Follow" : "Following"}</span>
        </div>
      </div>
    </div>
  );
};
