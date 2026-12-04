import React from "react";
import { AbsoluteFill } from "remotion";
import { AirplaneControls, AirplaneLayers, BlenderAirplane } from "../common/airplane3d";
import { Clouds, DaySky } from "../common/env";
import { SceneCanvas, V } from "../common/three";

// Test views for the Blender airplane: 0 exterior, 1 landing config, 2 cutaway, 3 engine cutaway, 4 tail,
// 5 gear/doors, 6 photo-matched nose, 7 cockpit glazing, 8 wing root
export const AirplaneTest: React.FC<{ view: number }> = ({ view }) => {
  const poses = [
    { pos: V(9, 2.6, 15), target: V(0.4, -0.4, 0), fov: 40 },
    { pos: V(-1.5, 1.6, 9.5), target: V(0.6, -0.6, 2.4), fov: 40 },
    { pos: V(6, 7, 12), target: V(0.6, -0.5, 0), fov: 40 },
    { pos: V(4.3, -0.4, 5.6), target: V(1.9, -0.87, 3.2), fov: 40 },
    { pos: V(-1.5, 2.2, 6.5), target: V(-5.6, 0.9, 0.5), fov: 40 },
    { pos: V(4, -2.5, 9), target: V(1, -1.2, 0.5), fov: 40 },
    { pos: V(13.3, 0.4, -2.4), target: V(4.2, -0.35, 1.8), fov: 40 },
    { pos: V(8.7, 0.55, 0.35), target: V(6.15, 0.25, 2.1), fov: 40 },
    { pos: V(4.8, -0.5, -0.5), target: V(2.45, -0.35, 0.2), fov: 40 },
  ];
  const controls: AirplaneControls[] = [
    {},
    { flaps: 1, slats: 1, spoilers: 1, reversers: 1 },
    { flaps: 0.5, slats: 0.5 },
    { fanCowls: 0 },
    { rudder: 1, elevator: 1, aileron: 1 },
    { gear: 0, gearDoors: 1, doors: 1, fanCowls: 1 },
    {},
    {},
    {},
  ];
  const layers: AirplaneLayers[] = [
    {},
    {},
    { Exterior: false, Details: false, Doors: false, EngineCowls: false },
    { EngineCowls: false },
    {},
    {},
    {},
    {},
    {},
  ];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => poses[view]}>
        <DaySky />
        <Clouds center={V(0, -6, -10)} />
        <group rotation={[0, -0.4, 0]}>
          <BlenderAirplane layers={layers[view]} controls={controls[view]} />
        </group>
      </SceneCanvas>
    </AbsoluteFill>
  );
};
