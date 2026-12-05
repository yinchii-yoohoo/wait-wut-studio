import React from "react";
import { AbsoluteFill } from "remotion";
import { C } from "../brand/brand";
import { Cover } from "../common/Cover";
import { BRICK, studPositions, tubePositions } from "../common/brick3d";
import { SceneCanvas, V, projectToScreen } from "../common/three";
import { Timeline } from "../common/timeline";
import timelineJson from "./default-timeline.json";
import { Room, beats } from "./Lego2";

// Cover for "1958 LEGO brick": the faded 1958 brick clicked onto today's yellow one in the playroom,
// and a zoom bubble on the underside: three tubes squeezing between the studs.
export const Lego2Cover: React.FC = () => {
  const b = beats(timelineJson as Timeline);
  const t = b.same + 0.5; // old on new
  const pose = { pos: V(5.2, 5.6, 12.5), target: V(-0.4, 0.4, -0.6), fov: 40 };
  const seam = projectToScreen(pose, V(1.4, BRICK.h, 0.8));
  const k = 11; // px per mm in the bubble
  const studs = studPositions(4, 2);
  const tubes = tubePositions(4, 2);
  return (
    <Cover
      title={["Will a [1958] brick", "still fit [today]?"]}
      scene={
        <AbsoluteFill>
          <SceneCanvas pose={() => pose}>
            <Room t={t} b={b} />
          </SceneCanvas>
        </AbsoluteFill>
      }
      bubble={{
        x: 735,
        y: 1265,
        r: 215,
        from: { x: seam.x, y: seam.y },
        content: (
          <svg width={430} height={430} viewBox="-215 -215 430 430">
            <defs>
              <pattern id="lg" width="36" height="36" patternUnits="userSpaceOnUse">
                <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#7FD8FF" strokeOpacity={0.15} strokeWidth={2} />
              </pattern>
            </defs>
            <rect x={-215} y={-215} width={430} height={430} fill="#0B1A3A" />
            <rect x={-215} y={-215} width={430} height={430} fill="url(#lg)" />
            <g transform="rotate(-8)">
              <path
                d={`M ${-15.9 * k} ${-7.9 * k} h ${31.8 * k} v ${15.8 * k} h ${-31.8 * k} Z M ${-14.4 * k} ${-6.4 * k} v ${12.8 * k} h ${28.8 * k} v ${-12.8 * k} Z`}
                fill="#7FD8FF"
                fillOpacity={0.25}
                fillRule="evenodd"
                stroke="#7FD8FF"
                strokeWidth={3}
              />
              {studs.map(([x, z], i) => (
                <circle key={i} cx={x * 10 * k} cy={z * 10 * k} r={2.4 * k} fill="#2A7FD4" fillOpacity={0.5} stroke="#7FD8FF" strokeWidth={3} />
              ))}
              {tubes.map(([x, z], i) => (
                <g key={i}>
                  <circle cx={x * 10 * k} cy={z * 10 * k} r={(3.255 + 2.4) / 2 * k} fill="none" stroke={C.orange} strokeOpacity={0.6} strokeWidth={(3.255 - 2.4) * k} />
                  <circle cx={x * 10 * k} cy={z * 10 * k} r={3.255 * k} fill="none" stroke={C.orange} strokeWidth={4} />
                </g>
              ))}
            </g>
          </svg>
        ),
      }}
    />
  );
};
