import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, FONT } from "../brand/brand";
import * as THREE from "three";
import { T, getCam, getExplode, paneLayout } from "./WindowScene";

const W_HALF = 1.45 / 2;

// project a point on a pane (local coords) to screen pixels
const project = (frame: number, which: "outer" | "middle" | "inner", local: THREE.Vector3) => {
  const { pos, target, fov } = getCam(frame);
  const cam = new THREE.PerspectiveCamera(fov, 1080 / 1920, 0.1, 100);
  cam.position.copy(pos);
  cam.lookAt(target);
  cam.updateMatrixWorld();
  const L = paneLayout(getExplode(frame));
  const world = L[which].clone().add(local).applyAxisAngle(new THREE.Vector3(0, 1, 0), L.rotY);
  const v = world.project(cam);
  return { x: (v.x * 0.5 + 0.5) * 1080, y: (-v.y * 0.5 + 0.5) * 1920 };
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const shadow = "0 6px 30px rgba(14,21,48,0.55), 0 2px 6px rgba(14,21,48,0.6)";

const Pop: React.FC<{
  start: number;
  end: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ start, end, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - start, fps, config: { damping: 12, stiffness: 180 } });
  const out = interpolate(frame, [end - 6, end], [1, 0], clamp);
  if (frame < start || frame > end) return null;
  return (
    <div
      style={{
        transform: `scale(${0.6 + 0.4 * s}) translateY(${(1 - s) * 40}px)`,
        opacity: Math.min(s, out),
        ...style,
      }}
    >
      {children}
    </div>
  );
};

const Label: React.FC<{
  start: number;
  text: string;
  which: "outer" | "middle" | "inner";
  anchor: [number, number];
  accent?: boolean;
}> = ({ start, text, which, anchor, accent }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [start, start + 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  if (o <= 0) return null;
  const pt = project(frame, which, new THREE.Vector3(anchor[0], anchor[1], 0));
  const lineLen = 70;
  const estWidth = text.length * 24 + 50;
  const flip = pt.x + lineLen + estWidth > 1080 - 40;
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: pt.x - 9,
          top: pt.y - 9,
          width: 18,
          height: 18,
          borderRadius: 9,
          background: accent ? C.orange : C.offWhite,
          opacity: o,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: flip ? pt.x - lineLen * o : pt.x,
          top: pt.y - 2,
          width: lineLen * o,
          height: 4,
          background: accent ? C.orange : C.offWhite,
          opacity: o,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: flip ? pt.x - lineLen - estWidth : pt.x + lineLen,
          top: pt.y - 34,
          opacity: o,
          transform: `translateX(${(1 - o) * 30}px)`,
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: 44,
          color: accent ? C.midnight : C.offWhite,
          background: accent ? C.orange : "rgba(14,21,48,0.78)",
          padding: "8px 22px",
          borderRadius: 999,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </>
  );
};

export const Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const flash = interpolate(frame, [T.stingStart, T.stingStart + 3, T.stingStart + 10], [0, 0.55, 0], clamp);

  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {/* soft top shade so headlines stay readable over the 3D */}
      <AbsoluteFill
        style={{
          background: "linear-gradient(180deg, rgba(14,21,48,0.75) 0%, rgba(14,21,48,0.35) 22%, rgba(14,21,48,0) 34%)",
        }}
      />
      {/* HOOK */}
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 230 }}>
        <Pop start={2} end={T.stingStart - 2} style={{ textAlign: "center" }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: 86,
              lineHeight: 1.08,
              color: C.offWhite,
              textShadow: shadow,
              padding: "0 60px",
            }}
          >
            Why do plane windows
            <br />
            have a <span style={{ color: C.orange }}>tiny hole?</span>
          </div>
        </Pop>
      </AbsoluteFill>

      {/* STING */}
      <AbsoluteFill style={{ backgroundColor: C.orange, opacity: flash }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <Pop start={T.stingStart} end={T.explodeStart + 4} style={{ textAlign: "center", transform: "rotate(-4deg)" }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: 230,
              lineHeight: 0.92,
              color: C.offWhite,
              textShadow: shadow,
              transform: "rotate(-4deg)",
            }}
          >
            Wait…
            <br />
            Wut<span style={{ color: C.orange }}>?!</span>
          </div>
        </Pop>
      </AbsoluteFill>

      {/* EXPLODED VIEW */}
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 230 }}>
        <Pop start={T.explodeStart + 6} end={T.end + 10} style={{ textAlign: "center" }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: 86,
              lineHeight: 1.05,
              color: C.offWhite,
              textShadow: shadow,
              padding: "0 80px",
            }}
          >
            It's not one window.
            <br />
            It's <span style={{ color: C.orange }}>three.</span>
          </div>
        </Pop>
      </AbsoluteFill>
      <Label start={T.explodeEnd - 8} text="inner pane" which="inner" anchor={[0.25, -0.98]} />
      <Label start={T.explodeEnd} text="middle pane · the hole" which="middle" anchor={[0, -0.74]} accent />
      <Label start={T.explodeEnd + 8} text="outer pane" which="outer" anchor={[W_HALF, 0.35]} />
    </AbsoluteFill>
  );
};

