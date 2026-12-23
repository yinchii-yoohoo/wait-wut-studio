// Light inside a parked car: bright windows, dark trim. Gives metal something believable to reflect.
import { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
const CACHE = new WeakMap<object, THREE.Texture>();
export const CabinEnv: React.FC<{ level?: number; yaw?: number }> = ({ level = 1, yaw = 0 }) => {
  const { gl, scene } = useThree();
  const tex = useMemo(() => {
    const hit = CACHE.get(gl); if (hit) return hit;
    const s = new THREE.Scene(), box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, k: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    box(20, 10, 20, 0, 0, 0, "#4A4844", 0.55); box(19, 0.2, 19, 0, -4.8, 0, "#2A2826", 0.5); box(19, 0.2, 19, 0, 4.8, 0, "#B9B2A6", 0.7);
    box(0.1, 3.2, 6, 9.6, 2, 0.5, "#F2F7FF", 9); box(0.1, 2.6, 5, 9.6, 1.6, -7, "#DDE9FA", 5); // windscreen side
    box(7, 3, 0.1, 1, 1.8, 9.6, "#FFF6E6", 11); box(5, 3, 0.1, -6.5, 1.8, 9.6, "#EAF2FF", 5); // far window
    box(6, 2.6, 0.1, -1, 2.4, -9.6, "#E4EEFF", 5); box(0.1, 2.2, 5, -9.6, 2, 2, "#DCE6F5", 3.5);
    box(3, 0.1, 1.2, 2, 4.6, 5, "#FFF3DA", 12); // a hard strip for crisp highlights
    const g = new THREE.PMREMGenerator(gl), t = g.fromScene(s, 0.012).texture; g.dispose(); CACHE.set(gl, t); return t;
  }, [gl]);
  scene.environment = tex; const q = scene as unknown as { environmentIntensity: number; environmentRotation: THREE.Euler }; q.environmentIntensity = level; q.environmentRotation = new THREE.Euler(0, yaw, 0);
  return null;
};
