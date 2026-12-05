import React from "react";
import { AbsoluteFill } from "remotion";
import { C } from "../brand/brand";
import { Cover } from "../common/Cover";
import { HATCHBACK } from "../common/hatchback3d";
import { SceneCanvas, V, projectToScreen } from "../common/three";
import { Timeline } from "../common/timeline";
import timelineJson from "./default-timeline.json";
import { PumpIcon, Station, beats } from "./FuelArrow2";

// Cover for "fuel gauge arrow": our hatchback at the sunny pump, fuel door glowing on the
// right, and a zoom bubble on the dashboard's pump icon with the orange arrow pointing right.
export const FuelArrowCover: React.FC = () => {
  const b = beats(timelineJson as Timeline);
  const t = b.check + 1.0; // car parked, fuel door ring glowing
  const pose = { pos: V(-4.2, 1.7, 6.4), target: V(-0.9, 0.95, -0.2), fov: 40 };
  const door = projectToScreen(pose, HATCHBACK.fuelDoor);
  return (
    <Cover
      title={["Which side is your", "[fuel door] on?"]}
      scene={
        <AbsoluteFill>
          <SceneCanvas pose={() => pose}>
            <Station t={t} b={b} />
          </SceneCanvas>
        </AbsoluteFill>
      }
      bubble={{
        x: 735,
        y: 1265,
        r: 215,
        from: { x: door.x, y: door.y },
        content: (
          <svg width={430} height={430} viewBox="-215 -215 430 430">
            <defs>
              <pattern id="g" width="36" height="36" patternUnits="userSpaceOnUse">
                <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#7FD8FF" strokeOpacity={0.15} strokeWidth={2} />
              </pattern>
            </defs>
            <rect x={-215} y={-215} width={430} height={430} fill="#0B1A3A" />
            <rect x={-215} y={-215} width={430} height={430} fill="url(#g)" />
            {/* a slice of the dial with E and the low zone */}
            <path d="M -200 120 A 300 300 0 0 1 -60 -150" fill="none" stroke="#7FD8FF" strokeOpacity={0.5} strokeWidth={8} />
            <path d="M -200 120 A 300 300 0 0 1 -175 40" fill="none" stroke="#FF5A5A" strokeWidth={12} />
            <text x={-150} y={150} fill="#7FD8FF" fontFamily="Fredoka" fontWeight={700} fontSize={56}>E</text>
            <g transform="translate(-30,10) scale(1.9)">
              <PumpIcon hoseSide={-1} stroke="#7FD8FF" />
            </g>
            {/* the arrow that answers it */}
            <path d="M 85 -30 L 150 10 L 85 50 Z" fill={C.orange} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
          </svg>
        ),
      }}
    />
  );
};
