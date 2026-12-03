import React from "react";
import { AbsoluteFill } from "remotion";
import { Airliner } from "../common/airliner";
import { Clouds, DaySky } from "../common/env";
import { SceneCanvas, V } from "../common/three";

export const AirlinerTest: React.FC<{ view: number }> = ({ view }) => {
  const poses = [
    { pos: V(9, 2.5, 14), target: V(0, -0.5, 0), fov: 40 },
    { pos: V(-4, 1.2, 9), target: V(0.5, 0, 0), fov: 40 },
    { pos: V(1.5, 0.6, 3.2), target: V(0.6, 0.15, 0.7), fov: 40 },
  ];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => poses[view]}>
        <DaySky />
        <Clouds center={V(0, -5, -8)} />
        <group rotation={[0.05, 0.35, -0.06]}>
          <Airliner highlightWindow={12} glow={0.8} />
        </group>
      </SceneCanvas>
    </AbsoluteFill>
  );
};
