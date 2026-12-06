import React from "react";
import { AbsoluteFill } from "remotion";
import { Cover } from "../common/Cover";
import { SceneCanvas, V, projectToScreen } from "../common/three";
import { Timeline } from "../common/timeline";
import timelineJson from "./default-timeline.json";
import { Lab, RELAY_HERO, beats, mothSvg } from "./FirstBug";

// Cover for "the first computer bug": the 1947 Mark II room, and a zoom bubble on the relay
// with the moth jammed between its contacts.
export const FirstBugCover: React.FC = () => {
  const tl = timelineJson as Timeline;
  const b = beats(tl);
  const t = b.rewind + 0.5; // before the moth flies in
  const pose = { pos: V(1.6, 1.55, 1.9), target: V(-0.5, 1.15, -1.5), fov: 40 };
  const relay = projectToScreen(pose, RELAY_HERO);
  return (
    <Cover
      title={["Why are glitches", "called [bugs?]"]}
      scene={
        <AbsoluteFill>
          <SceneCanvas pose={() => pose}>
            <Lab t={t} b={b} tl={tl} />
          </SceneCanvas>
        </AbsoluteFill>
      }
      bubble={{
        x: 700,
        y: 1265,
        r: 215,
        from: { x: relay.x, y: relay.y },
        content: (
          <svg width={430} height={430} viewBox="-215 -215 430 430">
            <defs>
              <pattern id="cg" width="36" height="36" patternUnits="userSpaceOnUse">
                <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#7FD8FF" strokeOpacity={0.15} strokeWidth={2} />
              </pattern>
            </defs>
            <rect x={-215} y={-215} width={430} height={430} fill="#0B1A3A" />
            <rect x={-215} y={-215} width={430} height={430} fill="url(#cg)" />
            <g transform="translate(-70,0)">
            <line x1={-200} y1={-80} x2={90} y2={-60} stroke="#7FD8FF" strokeWidth={22} strokeLinecap="round" />
            <rect x={50} y={-52} width={70} height={24} rx={6} fill="#FFE2A8" />
            <rect x={40} y={60} width={90} height={28} rx={6} fill="#FFE2A8" />
            <rect x={70} y={88} width={30} height={140} fill="#2A7FD4" fillOpacity={0.4} stroke="#7FD8FF" strokeWidth={4} />
            <g transform="translate(86,18) scale(1.15)">{mothSvg(0.4)}</g>
            </g>
          </svg>
        ),
      }}
    />
  );
};
