import React from "react";
import { AbsoluteFill } from "remotion";
import { Airliner } from "../common/airliner";
import { BlenderAirliner, BlenderCabinWindow } from "../common/models";
import { Clouds, DaySky } from "../common/env";
import { SceneCanvas, V } from "../common/three";

export const AirlinerTest: React.FC<{ view: number; blender?: boolean; explode?: number }> = ({ view, blender = false, explode = 0 }) => {
  const poses = [
    { pos: V(17, 3.5, 30), target: V(2.2, -0.6, 0), fov: 40 },
    { pos: V(-9, 2.5, 18), target: V(0.5, -0.2, 0), fov: 40 },
    { pos: V(3.2, 0.5, 4.2), target: V(0.6, 0.0, 0.6), fov: 40 },
    { pos: V(2.6, 0.7, 4.6), target: V(0, 0, 0.6), fov: 40 },
  ];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => poses[view]}>
        <DaySky />
        <Clouds center={V(0, -5, -8)} />
        {view === 3 ? (
          <group position={[0, 0, 0]} rotation={[0, 0.25, 0]}>
            <BlenderCabinWindow scale={2.6} marker={1} explode={explode} />
          </group>
        ) : (
          <group rotation={[0.04, 0.32, -0.05]}>{blender ? <BlenderAirliner glow={0.8} /> : <Airliner highlightWindow={12} glow={0.8} />}</group>
        )}
      </SceneCanvas>
    </AbsoluteFill>
  );
};
