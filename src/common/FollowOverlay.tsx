// Follow button overlay for the spoken call to action (owner, 11 Dec; resized and re-timed 11 Dec evening;
// guidebook section 8). Rule: every video ends with it. YouTube-Shorts look, used on every platform:
// the round channel avatar (our W?! logo, public/brand/avatar.png) + @handle + a red "+ Follow" pill.
// Centred, bigger, pops up just before the call to action, gets tapped on the word "follow" (never sooner
// than 1.2 s after it appears, so it can be read), presses, and turns into a grey "✓ Following" pill.
// Fades out just before the loop so frame 1 stays clean. Shown by Explainer when the job ends on a `cta` line.
import React from "react";
import { Easing, Img, interpolate, spring, staticFile, useVideoConfig } from "remotion";
import { useLook } from "./look";
import { prog } from "./timeline";

const YT_RED = "#FF0033";
const H = 92; // pill height
const AV = 112; // avatar size
export const FOLLOW_LEAD = 0.5; // seconds the button shows before the call to action starts
export const FOLLOW_Y = 1250; // centre line of the button (inside SAFE: above 1480)

export const FollowOverlay: React.FC<{ t: number; from: number; tapAt: number; end: number; handle?: string; /** centre of the button, px from the top */ y?: number }> = ({ t, from, tapAt: tapWord, end, handle = "@WaitWut", y = FOLLOW_Y }) => {
  const look = useLook();
  const { fps } = useVideoConfig();
  if (t < from - 0.05 || t > end) return null;
  const tapAt = Math.min(Math.max(tapWord, from + 1.2), end - 1.0);
  const inK = spring({ frame: Math.round((t - from) * fps), fps, config: { damping: 13, stiffness: 150 } });
  const out = 1 - prog(t, end - 0.3, end - 0.05);
  const o = Math.min(1, inK * 1.3) * out;
  // tap: a slow, readable press, release, then the state flips
  const press = interpolate(t, [tapAt - 0.15, tapAt, tapAt + 0.22], [1, 0.88, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = prog(t, tapAt + 0.08, tapAt + 0.42, Easing.inOut(Easing.cubic));
  const ripple = prog(t, tapAt, tapAt + 0.7);
  const check = prog(t, tapAt + 0.2, tapAt + 0.6, Easing.out(Easing.cubic)); // check mark draws on
  const pillW = 270 + 70 * done; // "Following" is a little wider
  const bg = done < 0.5 ? YT_RED : "rgba(40,44,52,0.78)";
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y - AV / 2,
        display: "flex",
        justifyContent: "center",
        opacity: o,
        transform: `translateY(${(1 - inK) * 40}px) scale(${0.85 + 0.15 * inK})`,
        fontFamily: look.textFont,
        filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.4))",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "14px 18px 14px 14px", borderRadius: 80, background: "rgba(14,21,48,0.45)" }}>
        {/* channel avatar: our logo */}
        <div style={{ width: AV, height: AV, borderRadius: AV / 2, overflow: "hidden", border: "4px solid #FFFFFF", flex: "none" }}>
          <Img src={staticFile("brand/avatar.png")} style={{ width: "100%", height: "100%", display: "block" }} />
        </div>
        <div style={{ color: "#FFFFFF", fontWeight: 600, fontSize: 48, textShadow: "0 2px 6px rgba(0,0,0,0.55)" }}>{handle}</div>
        {/* the button */}
        <div style={{ position: "relative", width: pillW, height: H, transform: `scale(${press})`, flex: "none" }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: H / 2, background: bg, border: done >= 0.5 ? "3px solid rgba(255,255,255,0.4)" : "none", overflow: "hidden" }}>
            {ripple > 0 && ripple < 1 ? (
              <div style={{ position: "absolute", left: 60 - 180 * ripple, top: H / 2 - 180 * ripple, width: 360 * ripple, height: 360 * ripple, borderRadius: "50%", background: `rgba(255,255,255,${0.4 * (1 - ripple)})` }} />
            ) : null}
          </div>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 12, color: "#FFFFFF", fontWeight: 600, fontSize: 46 }}>
            <svg width={42} height={42} viewBox="-15 -15 30 30">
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
    </div>
  );
};
