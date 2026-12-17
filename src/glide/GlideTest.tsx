import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { SceneCanvas, V } from "../common/three";
import { DaySky } from "../common/env";
import { A320neo } from "../common/a320neo";

const VIEWS = [
  { pos: V(-4, -12, -10), tgt: V(2, 2, 0), fov: 50 }, // underside
  { pos: V(8.5, -0.5, -7.5), tgt: V(2.72, 1.7, -1.75), fov: 40 }, // RAT from front-left below
  { pos: V(14, 2.6, -10.5), tgt: V(6.4, 2.06, -5.63), fov: 40 }, // left engine front 3/4
  { pos: V(0.1, 60, 0), tgt: V(0, 0, 0), fov: 45 }, // top
];
export const GlideTest: React.FC = () => {
  const f = useCurrentFrame();
  const v = VIEWS[f % VIEWS.length];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => ({ pos: v.pos, target: v.tgt, fov: v.fov })} env={0.4}>
        <DaySky />
        <A320neo rat={1} fanBlur={0} gear={false} />
      </SceneCanvas>
    </AbsoluteFill>
  );
};
