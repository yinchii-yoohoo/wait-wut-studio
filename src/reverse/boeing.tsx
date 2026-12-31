// Boeing 777-300ER (FlightGear 777, github.com/FGMEMBERS/777, Syd Adams, Karla and team, GPL-2.0; converted 31 Dec 2026 with scripts/ac2glb.py, blank paint kit).
// Its engine covers ("Reversers") are a part of their own and slide back 0.7 m, as in the simulator. METRES: nose +x, up +y, left wing -z, wheels on y 0. Mid and wide shots.
import React, { useMemo } from "react";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Vanes } from "./engine";
export const B777 = { eng: { x: 0.8, y: 2.78, z: 9.93, r: 1.84 }, travel: 0.7 };
export const Boeing777: React.FC<{ /** metres the covers have slid back */ s?: number }> = ({ s = 0 }) => {
  const { scene } = useLoader(GLTFLoader, staticFile("models/airliner-777.glb"));
  const { root, rev } = useMemo(() => { const root = scene.clone(true); let rev: THREE.Object3D | undefined; root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry = toCreasedNormals(m.geometry, 0.62); m.castShadow = m.receiveShadow = true; if (m.name === "Reversers") rev = m; }); return { root, rev }; }, [scene]);
  if (rev) rev.position.x = -s;
  return (<group><primitive object={root} />{s > 0.01 && [-1, 1].map((q) => <group key={q} position={[-7.07, B777.eng.y, q * B777.eng.z]} scale={1.52}><Vanes /></group>)}</group>);
};
