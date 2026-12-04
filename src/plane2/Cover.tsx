import React from "react";
import { AbsoluteFill } from "remotion";
import { Cover } from "../common/Cover";
import { SceneCanvas, V, projectToScreen } from "../common/three";
import { Timeline } from "../common/timeline";
import timelineJson from "./default-timeline.json";
import { Exterior, Interior, beats, intPose, winAt } from "./PlaneWindow2";

// Cover for "plane window hole": the plane in the sky, a zoom bubble on the window's breather hole.
export const PlaneWindowCover: React.FC = () => {
  const b = beats(timelineJson as Timeline);
  const tExt = b.look + 0.9; // hero window glowing
  const extPoseC = { pos: V(8.6, 1.5, 26), target: V(0.9, 0.2, 0), fov: 40 };
  const w = projectToScreen(extPoseC, winAt(tExt, b));
  const tInt = b.notMistake + 1.7; // close on the hole, ring visible
  const ip = intPose(b)(tInt);
  const inset = { pos: ip.pos.clone().lerp(ip.target, 0.42), target: ip.target, fov: 40 };
  return (
    <Cover
      title={["Why do plane", "windows have a", "[tiny hole]?"]}
      scene={
        <AbsoluteFill>
          <SceneCanvas pose={() => extPoseC}>
            <Exterior t={tExt} b={b} />
          </SceneCanvas>
        </AbsoluteFill>
      }
      bubble={{
        x: 700,
        y: 1285,
        r: 215,
        from: { x: w.x, y: w.y },
        content: (
          <SceneCanvas pose={() => inset} size={[398, 398]}>
            <Interior t={tInt} b={b} />
          </SceneCanvas>
        ),
      }}
    />
  );
};
