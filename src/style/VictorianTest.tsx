import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { BlenderHorse, BlenderPerson, FourWheelerCab, HansomCab, HORSE } from "../common/victorian3d";
import { DaySky } from "../common/env";
import { SceneCanvas, V } from "../common/three";

// Model preview views for Horse / Carriage / Person (metres, facing +x):
// 0 hansom cab front 3/4 (walking), 1 horse side (walk), 2 coachman + policeman, 3 cab rear 3/4 with the driver, 4 horse head close-up
export const VictorianTest: React.FC<{ view: number }> = ({ view }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const d = t * HORSE.speed;
  const poses = [
    { pos: V(9.2, 2.6, 7.4), target: V(1.6, 1.15, 0), fov: 34 },
    { pos: V(0.2, 1.1, 6.4), target: V(0.2, 0.95, 0), fov: 34 },
    { pos: V(4.6, 1.45, 0.4), target: V(0, 0.95, 0), fov: 34 },
    { pos: V(-6.5, 3.4, 5.2), target: V(0.4, 1.5, 0), fov: 36 },
    { pos: V(2.6, 1.7, 1.5), target: V(1.2, 1.4, 0), fov: 30 },
    { pos: V(2.2, 1.62, 0.3), target: V(0, 1.55, 0), fov: 22 },
    { pos: V(9.8, 2.8, 7.6), target: V(2.0, 1.15, 0), fov: 34 },
  ];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => poses[view]}>
        <DaySky />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[60, 60]} />
          <meshStandardMaterial color="#cfc6b4" roughness={0.95} />
        </mesh>
        {view === 0 || view === 3 ? <HansomCab distance={d} time={t} /> : null}
        {view === 6 ? <FourWheelerCab distance={d} time={t} /> : null}
        {view === 1 || view === 4 ? <BlenderHorse distance={d} /> : null}
        {view === 2 || view === 5 ? (
          <>
            <BlenderPerson position={[0, 0, -0.55]} outfit="coachman" clip="Stand" />
            <BlenderPerson position={[0, 0, 0.55]} outfit="police" clip="Crank" time={t} />
          </>
        ) : null}
      </SceneCanvas>
    </AbsoluteFill>
  );
};
