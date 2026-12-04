// Hero models built in Blender (MCP for Blender on the owner's Mac) and exported
// as glTF into public/models/. Source files: blender/Airplane.blend, blender/Cabin Window.blend (airliner.glb is the retired first model).
// Blender is Z-up in metres; glTF is Y-up, so Blender's right side (-Y) becomes
// +Z here, which matches the code-built airliner (nose +x, hero side +z).
import React, { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import meta from "../../public/models/airliner-meta.json";

/** metres per scene unit (keeps the Blender plane the same size as the code one) */
export const M_PER_UNIT = 2.6;

export const BLENDER_AIRLINER = {
  radius: 1.975 / M_PER_UNIT,
  windowY: meta.windowZ / M_PER_UNIT,
  windowXs: meta.windowXs.map((x) => x / M_PER_UNIT),
  heroX: meta.heroWindowX / M_PER_UNIT,
};

const DECALS: Record<string, number> = {
  Doors: 1,
  WindowFrames: 1,
  Cheatline: 1,
  Windows: 2,
  Window_Hero: 2,
  CockpitWindows: 2,
};

const useModel = (file: string) => {
  const gltf = useLoader(GLTFLoader, staticFile(`models/${file}`));
  return useMemo(() => {
    const s = gltf.scene.clone(true);
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        // own material per mesh, so per-video tweaks never leak between clones
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        m.material = mat;
        // painted-on details sit millimetres above the skin: push them forward in the
        // depth buffer so they never flicker through it at a distance
        const layer = DECALS[m.name.replace(/[._]\d+$/, "")];
        if (layer) {
          mat.polygonOffset = true;
          mat.polygonOffsetFactor = -layer;
          mat.polygonOffsetUnits = -layer * 4;
          mat.side = THREE.DoubleSide;
        }
        if (mat.name.startsWith("Glass")) {
          mat.envMapIntensity = 0.06;
          mat.roughness = 0.4;
          mat.metalness = 0;
          (mat as THREE.MeshPhysicalMaterial).clearcoat = 0;
        }
      }
    });
    return s;
  }, [gltf]);
};

const find = (root: THREE.Object3D, name: string) => {
  let hit: THREE.Mesh | null = null;
  root.traverse((o) => {
    if (!hit && o.name.startsWith(name) && (o as THREE.Mesh).isMesh) hit = o as THREE.Mesh;
  });
  return hit as THREE.Mesh | null;
};

/** The Blender airliner. `glow` lights the hero window orange (0..1). */
export const BlenderAirliner: React.FC<{ glow?: number }> = ({ glow = 0 }) => {
  const scene = useModel("airliner.glb");
  const hero = useMemo(() => find(scene, "Window_Hero"), [scene]);
  if (hero) {
    const mat = hero.material as THREE.MeshStandardMaterial;
    mat.emissive = new THREE.Color("#FF4F28");
    mat.emissiveIntensity = glow;
    mat.color = new THREE.Color(glow > 0.01 ? "#FF4F28" : "#1C2A4A");
  }
  return <primitive object={scene} scale={1 / M_PER_UNIT} />;
};

/**
 * The cabin window assembly (outer pane, middle pane with the breather hole,
 * inner scratch pane, seal, plastic surround, shade, sidewall). `explode` pulls
 * the panes apart towards the camera (cabin side is +Z here). `scale` is in
 * scene units per metre.
 */
export const BlenderCabinWindow: React.FC<{ explode?: number; marker?: number; shade?: number; scale?: number }> = ({
  explode = 0,
  marker = 0,
  shade = 1,
  scale = 1,
}) => {
  const scene = useModel("cabin-window.glb");
  const parts = useMemo(
    () => ({
      outer: find(scene, "Pane_Outer"),
      middle: find(scene, "Pane_Middle"),
      inner: find(scene, "Pane_Inner"),
      seal: find(scene, "Seal"),
      marker: find(scene, "BreatherHole_Marker"),
      shade: find(scene, "Shade"),
      bezel: find(scene, "Bezel"),
      wall: find(scene, "Cabin_Wall"),
      base: new Map<string, THREE.Vector3>(),
    }),
    [scene],
  );
  const base = (o: THREE.Object3D | null) => {
    if (!o) return null;
    if (!parts.base.has(o.uuid)) parts.base.set(o.uuid, o.position.clone());
    return parts.base.get(o.uuid)!;
  };
  // explode: panes slide out towards the cabin (+Z) and fan apart
  const move = (o: THREE.Object3D | null, dz: number) => {
    const b = base(o);
    if (o && b) o.position.set(b.x, b.y, b.z + dz * explode);
  };
  move(parts.outer, 0.55);
  move(parts.middle, 0.38);
  move(parts.marker, 0.38);
  move(parts.inner, 0.2);
  for (const o of [parts.bezel, parts.wall, parts.seal]) if (o) o.visible = explode < 0.5;
  if (parts.marker) parts.marker.visible = marker > 0.01;
  const sb = base(parts.shade);
  if (parts.shade && sb) {
    parts.shade.position.set(sb.x, sb.y + (1 - shade) * 0.12, sb.z);
    parts.shade.visible = explode < 0.5;
  }
  return <primitive object={scene} scale={scale} />;
};
