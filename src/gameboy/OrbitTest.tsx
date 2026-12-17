import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { SceneCanvas, V } from "../common/three";
import { Earth, Stars } from "../common/orbit";
export const OrbitTest: React.FC = () => {
  const f = useCurrentFrame();
  const sun = V(-0.55, 0.35, -0.75).normalize();
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => ({ pos: V(0.00012, 0.00009, 0.00042), target: V(0, -0.00004, 0), fov: 46 })} env={0.2} near={0.000005} far={1e5} logDepth>
        <color attach="background" args={["#000000"]} />
        <Stars />
        <group position={[0, -400, 0]}>
          <Earth sun={sun} t={0} layers={f + 1} />
        </group>
      </SceneCanvas>
    </AbsoluteFill>
  );
};
