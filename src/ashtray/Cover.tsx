import React from "react";
import { AbsoluteFill } from "remotion";
import { C } from "../brand/brand";
import { Cover } from "../common/Cover";
import { SceneCanvas, V, projectToScreen } from "../common/three";
import { Timeline } from "../common/timeline";
import timelineJson from "./default-timeline.json";
import { Exterior, WIN, beats } from "./Ashtray";

// Cover for "plane ashtrays": the bird's-eye airliner over sea and clouds, and a zoom bubble on the
// toilet door: no-smoking sign and the little ashtray ringed in orange.
export const AshtrayCover: React.FC = () => {
  const b = beats(timelineJson as Timeline);
  const t = 1.0;
  const pose = { pos: V(-7.5, 38, 0.01), target: V(1.6, 0, 0), fov: 40 };
  const tail = projectToScreen(pose, WIN);
  return (
    <Cover
      title={["Why do planes", "have [ashtrays?]"]}
      scene={
        <AbsoluteFill>
          <SceneCanvas pose={() => pose}>
            <Exterior t={t} b={b} />
          </SceneCanvas>
        </AbsoluteFill>
      }
      bubble={{
        x: 735,
        y: 1265,
        r: 215,
        from: { x: tail.x, y: tail.y },
        content: (
          <svg width={430} height={430} viewBox="-215 -215 430 430">
            <rect x={-215} y={-215} width={430} height={430} fill="#D6CFC2" />
            <g transform="translate(-60,-10)">
            <rect x={-150} y={-260} width={300} height={560} rx={14} fill="#C9CED8" stroke="#AEB4BF" strokeWidth={4} />
            <rect x={-4} y={-250} width={8} height={540} fill="#B8BCC5" />
            {/* no-smoking sign */}
            <rect x={-70} y={-175} width={110} height={135} rx={12} fill="#FFFFFF" />
            <rect x={-48} y={-118} width={56} height={14} fill="#F4F1EC" stroke={C.midnight} strokeWidth={3} />
            <rect x={8} y={-118} width={14} height={14} fill="#E8A35C" stroke={C.midnight} strokeWidth={3} />
            <circle cx={-15} cy={-111} r={42} fill="none" stroke="#D7262E" strokeWidth={9} />
            <line x1={-45} y1={-141} x2={15} y2={-81} stroke="#D7262E" strokeWidth={9} />
            {/* the ashtray */}
            <rect x={20} y={20} width={110} height={68} rx={12} fill="#D7DBE2" stroke="#9AA0AA" strokeWidth={4} />
            <rect x={34} y={48} width={82} height={28} rx={6} fill="#3A3F48" />
            <circle cx={75} cy={54} r={84} fill="none" stroke={C.orange} strokeWidth={9} />
            <rect x={-120} y={50} width={70} height={16} rx={6} fill="#9AA0AA" />
            </g>
          </svg>
        ),
      }}
    />
  );
};
