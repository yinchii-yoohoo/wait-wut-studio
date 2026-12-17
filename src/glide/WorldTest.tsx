// Test views for the semi-realistic world (src/common/world.tsx) around the A320neo. Frame n = view n.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { SceneCanvas, V } from "../common/three";
import { A320neo } from "../common/a320neo";
import { ATMO_DEFAULT, Atmo, CloudField, CloudSpec, Ocean, RUNWAY, Runway, Sky, Terrain, WorldLights, m2u } from "../common/world";

const S = 1 / 2.6;
export const CRUISE_DECK: CloudSpec = { seed: 3, count: 900, center: [m2u(20000), 0], size: [m2u(160000), m2u(160000)], base: 1100, tops: [600, 1900], width: [1400, 4800] };
export const MASSIF_CLOUDS: CloudSpec = { seed: 8, count: 300, center: [0, 0], size: [m2u(90000), m2u(90000)], base: 5600, tops: [400, 1200], width: [1500, 4000] };
export const ISLAND_CLOUDS: CloudSpec = { seed: 5, count: 260, center: [0, 0], size: [m2u(120000), m2u(120000)], base: 900, tops: [300, 1100], width: [600, 2000], avoid: [{ x: 0, z: 0, r: m2u(9000) }] };

type View = { alt: number; pos: [number, number, number]; tgt: [number, number, number]; fov: number; world: "cruise" | "massif" | "island" | "mid" };
const VIEWS: View[] = [
  { alt: 11000, pos: [9.5, 1.2, -12.5], tgt: [0.4, 1.4, -1.2], fov: 40, world: "cruise" },
  { alt: 11000, pos: [7.5, 2.0, -24], tgt: [6.6, 1.0, 0], fov: 44, world: "cruise" },
  { alt: 11000, pos: [-26, 3.5, -22], tgt: [m2u(62000), m2u(-3600), m2u(6000)], fov: 50, world: "massif" },
  { alt: 3500, pos: [-20, 6, -16], tgt: [m2u(22000), m2u(-3500), m2u(500)], fov: 50, world: "island" },
  { alt: 2800, pos: [-6, 2.0, -16], tgt: [6, -0.5, 0], fov: 46, world: "mid" },
];

export const WorldTest: React.FC = () => {
  const f = useCurrentFrame();
  const v = VIEWS[f % VIEWS.length];
  const seaY = -m2u(v.alt);
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY, zenith: v.alt > 6000 ? "#1E5DC2" : "#3C8DE0", sun: v.world === "massif" ? V(0.1, 0.4, 0.91).normalize() : ATMO_DEFAULT.sun };
  return (
    <AbsoluteFill>
      <SceneCanvas pose={() => ({ pos: V(...v.pos), target: V(...v.tgt), fov: v.fov })} env={0.35} far={4e5} logDepth>
        <Sky atmo={atmo} />
        <WorldLights atmo={atmo} />
        {v.world !== "massif" && <Ocean atmo={atmo} time={f / 30} shoals={v.world === "island" ? [{ x: m2u(30000), z: 0, rx: m2u(14500 * 0.89), rz: m2u(8800 * 0.89) }] : []} shift={[0, 0]} />}
        <group position={[0, seaY, 0]}>
          {v.world === "cruise" && <CloudField atmo={atmo} spec={CRUISE_DECK} />}
          {v.world === "mid" && <CloudField atmo={atmo} spec={{ ...CRUISE_DECK, base: 1900, tops: [400, 1200], avoid: [{ x: 0, z: 0, r: 30 }] }} />}
          {v.world === "massif" && (
            <>
              <Terrain atmo={atmo} spec={{ kind: "massif", size: [150000, 150000], res: [700, 700], seed: 2 }} position={[m2u(62000), 0, m2u(6000)]} />
              <group position={[m2u(62000), 0, m2u(6000)]}>
                <CloudField atmo={atmo} spec={MASSIF_CLOUDS} />
                <CloudField atmo={atmo} spec={{ ...MASSIF_CLOUDS, seed: 12, count: 700, size: [m2u(160000), m2u(160000)], base: 5200, tops: [300, 900], width: [3000, 7000] }} />
              </group>
            </>
          )}
          {v.world === "island" && (
            <group position={[m2u(30000), 0, 0]}>
              <Terrain atmo={atmo} spec={{ kind: "island", size: [36000, 24000], res: [360, 240], seed: 4 }} position={[0, 0, 0]} />
              <Runway atmo={atmo} position={[m2u(RUNWAY.x), m2u(55) + 0.05, m2u(RUNWAY.z)]} />
              <CloudField atmo={atmo} spec={ISLAND_CLOUDS} />
            </group>
          )}
        </group>
        <group scale={S}>
          <A320neo fanBlur={0} rat={0} />
        </group>
      </SceneCanvas>
    </AbsoluteFill>
  );
};
