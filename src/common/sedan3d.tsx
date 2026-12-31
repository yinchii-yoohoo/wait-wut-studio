// The realistic sedan from the model library: "Generic Sedan Car" by MMCWorks (CC BY 4.0, Fab), exported 19 Dec 2026
// from `Sedan Car.blend` without its own wheels, tyres, brake discs or calipers (the hero Tyre3D goes in their place).
// Credit line for the post: "Car: Generic Sedan Car by MMCWorks, CC BY 4.0".
// In METRES. Axes like the hatchback: nose +x, roof +y, the car's right side +z. Mirrored to right-hand drive.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";

export const SEDAN = {
  length: 4.95,
  front: 1.57, // front axle x
  rear: -1.33, // rear axle x
  halfTrack: 0.813,
  wheelR: 0.35,
  /** the driver's seat (right-hand drive): hip point on the cushion, and the steering wheel centre */
  seat: new THREE.Vector3(0.3, 0.5, 0.41),
  wheel: new THREE.Vector3(0.58, 0.96, 0.38),
  /** top of the bonnet just in front of the windscreen */
  bonnet: new THREE.Vector3(1.45, 1.033, 0.0),
};

export const BlenderSedan: React.FC<{ paint?: string; hide?: (name: string) => boolean; solid?: boolean }> = ({ paint, hide, solid }) => {
  const gltf = useLoader(GLTFLoader, staticFile("models/sedan-car.glb"));
  const scene = useMemo(() => {
    const s = gltf.scene.clone(true);
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (hide?.(m.name)) m.visible = false;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => {
        let c = (x as THREE.MeshStandardMaterial).clone();
        if (/paint/i.test(c.name)) {
          // the paint's metal/rough map came through the WebP pass blocky (square patches in the reflections):
          // use even values and a clear coat instead, like real car paint
          const p = new THREE.MeshPhysicalMaterial({ name: c.name, map: c.map, color: paint ? new THREE.Color(paint) : c.color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 });
          if (solid) { p.metalness = 0.05; p.color.multiplyScalar(2.1); }
          c = p as unknown as THREE.MeshStandardMaterial;
        }
        if (/glass|window|windshield|lens|cover/i.test(m.name) || c.transparent) {
          c.transparent = true;
          c.depthWrite = false;
        }
        c.envMapIntensity = 1;
        return c;
      });
      m.material = Array.isArray(m.material) ? mats : mats[0];
    });
    return s;
  }, [gltf, paint, hide, solid]);
  // glTF: nose +Z, left side +X (left-hand drive). Turn the nose to +X, then mirror across the long axis for RHD.
  return (
    <group scale={[1, 1, -1]}>
      <group rotation={[0, Math.PI / 2, 0]}>
        <primitive object={scene} />
      </group>
    </group>
  );
};
