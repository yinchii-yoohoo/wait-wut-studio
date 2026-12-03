import React from "react";
import { AbsoluteFill } from "remotion";
import { Airliner } from "../common/airliner";
import { Clouds, DaySky } from "../common/env";
import { SceneCanvas, V } from "../common/three";

export const AirlinerTest: React.FC<{ view: number }> = ({ view }) => {
  const poses = [
    { pos: V(17, 3.5, 30), target: V(2.2, -0.6, 0), fov: 40 },
    { pos: V(-9, 2.5, 18), target: V(0.5, -0.2, 0), fov: 40 },
    { pos: V(3.2, 0.5, 4.2), target: V(0.6, 0.0, 0.6), fov: 40 },
  ];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => poses[view]}>
        <DaySky />
        <Clouds center={V(0, -5, -8)} />
        <group rotation={[0.04, 0.32, -0.05]}>
          <Airliner highlightWindow={12} glow={0.8} />
        </group>
      </SceneCanvas>
    </AbsoluteFill>
  );
};
