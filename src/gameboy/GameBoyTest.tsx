import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { SceneCanvas, V } from "../common/three";
import { GameBoy3D } from "../common/gameboy3d";
import { ATMO_DEFAULT, PhotoSky } from "../common/world";

const VIEWS = [
  { pos: V(0.12, 0.05, 0.3), tgt: V(0, 0.0, 0), p: {} },
  { pos: V(-0.1, 0.12, 0.26), tgt: V(0, 0.02, 0), p: { scorched: 1 } },
  { pos: V(0.16, -0.05, -0.22), tgt: V(0, -0.02, 0), p: { ghost: 1 } },
  { pos: V(0.0, 0.0, 0.33), tgt: V(0, 0.0, 0), p: { screen: 1, t: 3 } },
];
const Sky: React.FC = () => {
  return <PhotoSky atmo={{ ...ATMO_DEFAULT, seaY: -10 }} name="cumulus" yaw={0} />;
};
export const GameBoyTest: React.FC = () => {
  const f = useCurrentFrame();
  const v = VIEWS[f % VIEWS.length];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => ({ pos: v.pos, target: v.tgt, fov: 40 })} env={0.4} near={0.005} far={4e5} logDepth>
        <Sky />
        <directionalLight position={[2, 3, 4]} intensity={2} />
        <GameBoy3D t={2} {...v.p} />
      </SceneCanvas>
    </AbsoluteFill>
  );
};
