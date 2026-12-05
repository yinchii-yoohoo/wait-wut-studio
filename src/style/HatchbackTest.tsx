import React from "react";
import { AbsoluteFill } from "remotion";
import { BlenderHatchback, HATCHBACK, HatchbackControls, HatchbackLayers } from "../common/hatchback3d";
import { Studio, V } from "../common/three";
import { SceneCanvas } from "../common/three";

// Test views for the Blender hatchback (metres, nose +x, right side +z):
// 0 front 3/4, 1 rear 3/4 with everything open, 2 fuel door open, 3 driver display (fuel arrow), 4 cutaway
export const HatchbackTest: React.FC<{ view: number }> = ({ view }) => {
  const a = HATCHBACK.fuelGaugeArrow;
  const f = HATCHBACK.fuelDoor;
  const poses = [
    { pos: V(5.4, 1.5, 4.6), target: V(0.1, 0.62, 0), fov: 40 },
    { pos: V(-5.6, 2.2, 4.8), target: V(-0.2, 0.75, 0), fov: 40 },
    { pos: V(f.x - 0.9, f.y + 0.35, f.z + 1.6), target: f, fov: 35 },
    { pos: V(a.x - 0.75, a.y + 0.12, a.z - 0.05), target: V(a.x, a.y - 0.02, a.z - 0.1), fov: 35 },
    { pos: V(3.6, 4.2, 5.2), target: V(-0.1, 0.5, 0), fov: 40 },
  ];
  const controls: HatchbackControls[] = [
    { steer: 0.3 },
    { doorFR: 0.85, doorRR: 0.85, tailgate: 1, bonnet: 1, fuelDoor: 1 },
    { fuelDoor: 1 },
    {},
    {},
  ];
  const layers: HatchbackLayers[] = [{}, {}, {}, {}, { Body: false, Doors: false, Glass: false, Lamps: false, Trim: false }];
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => poses[view]}>
        <Studio floorY={0} />
        <BlenderHatchback layers={layers[view]} controls={controls[view]} arrowGlow={view === 3 ? 1 : 0} />
      </SceneCanvas>
    </AbsoluteFill>
  );
};
