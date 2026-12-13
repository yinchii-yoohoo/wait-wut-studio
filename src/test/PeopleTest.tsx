// Test view for the Mixamo people (src/common/people.tsx): all five, each doing something different.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Person, Who, Clip } from "../common/people";
import { SceneCanvas, V } from "../common/three";

const ROW: [Who, Clip][] = [
  ["remy", "Walking"],
  ["pete", "Pointing"],
  ["megan", "Surprised"],
  ["kate", "Thinking"],
  ["louise", "Talking"],
];

export const PeopleTest: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pose = () => ({ pos: V(0, 1.4, 6.2), target: V(0, 0.95, 0), fov: 40 });
  return (
    <AbsoluteFill>
      <SceneCanvas pose={pose} shadows env={0.6}>
        <color attach="background" args={["#DCEBF6"]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[60, 60]} />
          <meshStandardMaterial color="#E2D3BC" roughness={0.9} />
        </mesh>
        <hemisphereLight args={["#FFFFFF", "#D9CDBB", 0.8]} />
        <directionalLight position={[2.5, 5, 4]} intensity={1.8} castShadow shadow-mapSize={[2048, 2048]} />
        {ROW.map(([who, clip], i) => (
          <Person key={who} who={who} t={t} acts={[{ clip, from: 0 }]} position={[(i - 2) * 0.55, 0, i % 2 ? -1.0 : 0]} height={1.75} />
        ))}
      </SceneCanvas>
    </AbsoluteFill>
  );
};
