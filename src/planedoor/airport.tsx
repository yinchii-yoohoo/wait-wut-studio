// A working airport around the plane door clip's ground shots (21 Dec 2026): textured apron and grass (Poly Haven,
// CC0), a glass terminal with jet bridges, a control tower, ground vehicles, fire trucks, other airliners, and
// farmland with roads under the approach. Metres, inside the scene's scale-S group; ground at y = 0.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import { rbox } from "./cabin";

const r01 = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** repeatable random numbers: the cloud render draws these textures again on every machine */
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};
const useTiled = (name: string, size: [number, number], tile: number) => {
  const [d, n] = useLoader(THREE.TextureLoader, [staticFile(`textures/${name}_diff_2k.jpg`), staticFile(`textures/${name}_nor_gl_2k.jpg`)]);
  return useMemo(() => {
    const dd = d.clone(), nn = n.clone();
    for (const t of [dd, nn]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(size[0] / tile, size[1] / tile);
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
    dd.colorSpace = THREE.SRGBColorSpace;
    return { map: dd, normalMap: nn };
  }, [d, n, size[0], size[1], tile]);
};

/** a concrete apron with slab joints every 5 m */
export const Apron: React.FC<{ center: [number, number]; size: [number, number] }> = ({ center, size }) => {
  const t = useTiled("concrete_floor_03", size, 3);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ ...t, color: "#C9CBCC", roughness: 0.95, normalScale: new THREE.Vector2(0.6, 0.6) }), [t]);
  const joints = useMemo(() => {
    const tex = canvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = "rgba(40,40,40,0.32)";
      g.fillRect(0, 0, 256, 2);
      g.fillRect(0, 0, 2, 256);
      // oil stains, here and there
      const rs = seeded(4177);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = `rgba(30,28,25,${0.06 + 0.06 * rs()})`;
        g.beginPath();
        g.ellipse(rs() * 256, rs() * 256, 20 + rs() * 40, 10 + rs() * 25, rs() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }, [size[0] / 5, size[1] / 5]);
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  }, [size[0], size[1]]);
  return (
    <group position={[center[0], 0.02, center[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh material={mat} receiveShadow>
        <planeGeometry args={size} />
      </mesh>
      <mesh material={joints} position={[0, 0, 0.005]}>
        <planeGeometry args={size} />
      </mesh>
    </group>
  );
};

/** mown airfield grass */
export const Grass: React.FC<{ center: [number, number]; size: [number, number] }> = ({ center, size }) => {
  const t = useTiled("grass_ground", size, 4);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ ...t, color: "#9FB37A", roughness: 1 }), [t]);
  return (
    <mesh material={mat} position={[center[0], 0.01, center[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={size} />
    </mesh>
  );
};

/** farmland under the approach: a patchwork of fields, hedges and roads (seen from about 700 ft) */
export const Farmland: React.FC<{ center: [number, number]; size?: number }> = ({ center, size = 6000 }) => {
  const mat = useMemo(() => {
    const W = 4096;
    const map = canvasTex(W, W, (g) => {
      g.fillStyle = "#6B7A4A";
      g.fillRect(0, 0, W, W);
      const cols = ["#5E6B43", "#77794C", "#4E5E38", "#7A6E50", "#868259", "#5A6A3F", "#8A7F5E", "#4A5734", "#6B6A4C"];
      // fields: a jittered grid of quads
      const n = 28, cell = W / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const s = i * 97 + j * 13;
          g.fillStyle = cols[Math.floor(r01(s) * cols.length)];
          const x = i * cell + (r01(s + 1) - 0.5) * 18, y = j * cell + (r01(s + 2) - 0.5) * 18;
          g.fillRect(x, y, cell * (0.9 + r01(s + 3) * 0.3), cell * (0.9 + r01(s + 4) * 0.3));
          // crop rows
          g.strokeStyle = "rgba(0,0,0,0.06)";
          g.lineWidth = 1;
          const vert = r01(s + 5) > 0.5;
          for (let k = 4; k < cell; k += 7) {
            g.beginPath();
            if (vert) { g.moveTo(x + k, y); g.lineTo(x + k, y + cell); } else { g.moveTo(x, y + k); g.lineTo(x + cell, y + k); }
            g.stroke();
          }
        }
      // hedges and tree lines: broken, wobbly, not every boundary
      g.strokeStyle = "rgba(34,46,26,0.8)";
      for (let i = 0; i <= n; i++)
        for (let j = 0; j < n; j++) {
          if (r01(i * 41 + j) < 0.45) continue;
          g.lineWidth = 3 + r01(i + j * 7) * 5;
          const x = i * cell + (r01(i * 3 + j) - 0.5) * 10;
          g.beginPath(); g.moveTo(x, j * cell); g.lineTo(x + (r01(j * 5 + i) - 0.5) * 14, (j + 1) * cell); g.stroke();
          if (r01(j * 43 + i) < 0.5) continue;
          const y = i * cell + (r01(j * 9 + i) - 0.5) * 10;
          g.beginPath(); g.moveTo(j * cell, y); g.lineTo((j + 1) * cell, y + (r01(i * 11 + j) - 0.5) * 14); g.stroke();
        }
      // tree clumps and soil noise
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = r01(i * 1.7) > 0.3 ? `rgba(36,48,28,${0.35 + 0.3 * r01(i * 2.3)})` : `rgba(120,105,80,0.18)`;
        g.beginPath();
        g.arc(r01(i * 3.1) * W, r01(i * 4.7) * W, 1.2 + r01(i * 5.9) * 3, 0, Math.PI * 2);
        g.fill();
      }
      const rs = seeded(913);
      const img = g.getImageData(0, 0, W, W);
      for (let i = 0; i < img.data.length; i += 4) {
        const n2 = (rs() - 0.5) * 18;
        img.data[i] += n2; img.data[i + 1] += n2; img.data[i + 2] += n2;
      }
      g.putImageData(img, 0, 0);
      // villages: clusters of roofs
      for (let v = 0; v < 9; v++) {
        const vx = r01(v * 31) * W, vy = r01(v * 17) * W;
        for (let h = 0; h < 40; h++) {
          g.fillStyle = r01(v * 7 + h) > 0.5 ? "#9C5A44" : "#B9B6AE";
          g.fillRect(vx + (r01(h * 3 + v) - 0.5) * 120, vy + (r01(h * 5 + v) - 0.5) * 120, 6, 5);
        }
      }
      // roads
      g.strokeStyle = "#8D8C87";
      g.lineWidth = 5;
      for (let r = 0; r < 6; r++) {
        g.beginPath();
        g.moveTo(0, r01(r * 11) * W);
        g.bezierCurveTo(W * 0.3, r01(r * 13) * W, W * 0.6, r01(r * 17) * W, W, r01(r * 19) * W);
        g.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 1 });
  }, []);
  return (
    <mesh material={mat} position={[center[0], 0.005, center[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
};

// ---------- buildings ----------
const glassTex = () =>
  canvasTex(1024, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#9DB8D2");
    gr.addColorStop(0.6, "#4E6A86");
    gr.addColorStop(1, "#2C3D50");
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 256);
    // reflected cloud streaks
    const rs = seeded(2207);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(255,255,255,${0.05 + rs() * 0.1})`;
      g.fillRect(rs() * 1024, rs() * 120, 60 + rs() * 160, 6 + rs() * 14);
    }
    g.fillStyle = "#3B4148";
    for (let x = 0; x < 1024; x += 32) g.fillRect(x, 0, 3, 256);
    g.fillRect(0, 126, 1024, 4);
  }, [8, 1]);

/** a long glass terminal with a roof overhang and jet bridges reaching toward the apron (-z from its front) */
export const Terminal: React.FC<{ position: [number, number, number]; length?: number; rotation?: number; bridges?: number[] }> = ({ position, length = 420, rotation = 0, bridges = [-150, -75, 0, 75, 150] }) => {
  const m = useMemo(() => {
    const glass = new THREE.MeshStandardMaterial({ map: glassTex(), roughness: 0.15, metalness: 0.6 });
    glass.map!.repeat.set(length / 40, 1);
    return {
      glass,
      concrete: new THREE.MeshStandardMaterial({ color: "#D9D6CF", roughness: 0.8 }),
      roof: new THREE.MeshStandardMaterial({ color: "#B8BEC5", roughness: 0.45, metalness: 0.6 }),
      bridge: new THREE.MeshStandardMaterial({ color: "#C9CCCF", roughness: 0.5, metalness: 0.3 }),
      dark: new THREE.MeshStandardMaterial({ color: "#3A3F46", roughness: 0.6 }),
    };
  }, [length]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh material={m.concrete} position={[0, 2.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 5, 40]} />
      </mesh>
      <mesh material={m.glass} position={[0, 12, -16]}>
        <boxGeometry args={[length, 14, 8]} />
      </mesh>
      <mesh material={m.concrete} position={[0, 12, 6]}>
        <boxGeometry args={[length, 14, 28]} />
      </mesh>
      <mesh material={m.roof} position={[0, 19.6, -2]} rotation={[0.04, 0, 0]} castShadow>
        <boxGeometry args={[length + 12, 1.2, 52]} />
      </mesh>
      {bridges.map((x) => (
        <group key={x} position={[x, 0, -20]}>
          {/* rotunda, tunnel and the cab end on a wheeled leg */}
          <mesh material={m.bridge} position={[0, 5.5, -4]}>
            <cylinderGeometry args={[3, 3, 4, 20]} />
          </mesh>
          <mesh material={m.bridge} position={[0, 5.2, -18]} castShadow>
            <boxGeometry args={[3.2, 3.2, 26]} />
          </mesh>
          <mesh material={m.dark} position={[0, 2, -26]}>
            <boxGeometry args={[0.5, 4, 0.5]} />
          </mesh>
          <mesh material={m.dark} position={[0, 0.5, -26]}>
            <boxGeometry args={[3, 1, 1.4]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** the control tower: a tapered shaft and a glass cab */
export const Tower: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const m = useMemo(
    () => ({
      shaft: new THREE.MeshStandardMaterial({ color: "#E2DFD8", roughness: 0.7 }),
      glass: new THREE.MeshStandardMaterial({ color: "#3E5B78", roughness: 0.1, metalness: 0.7 }),
      roof: new THREE.MeshStandardMaterial({ color: "#8F959C", roughness: 0.5, metalness: 0.5 }),
    }),
    [],
  );
  return (
    <group position={position}>
      <mesh material={m.shaft} position={[0, 24, 0]} castShadow>
        <cylinderGeometry args={[3.2, 4.5, 48, 24]} />
      </mesh>
      <mesh material={m.roof} position={[0, 49, 0]}>
        <cylinderGeometry args={[7.5, 5.5, 2.5, 8]} />
      </mesh>
      <mesh material={m.glass} position={[0, 52.5, 0]}>
        <cylinderGeometry args={[8, 7.2, 4.5, 8]} />
      </mesh>
      <mesh material={m.roof} position={[0, 55.5, 0]}>
        <cylinderGeometry args={[8.6, 8.6, 1.4, 8]} />
      </mesh>
      <mesh material={m.roof} position={[0, 58, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 4, 6]} />
      </mesh>
    </group>
  );
};

// ---------- vehicles ----------
const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 18);
wheelGeo.rotateX(Math.PI / 2);
const Wheels: React.FC<{ xs: number[]; z: number; r?: number; mat: THREE.Material }> = ({ xs, z, r = 0.45, mat }) => (
  <>
    {xs.map((x) => [-1, 1].map((s) => <mesh key={`${x}${s}`} geometry={wheelGeo} material={mat} position={[x, r, s * z]} scale={[r / 0.45, r / 0.45, 1]} castShadow />))}
  </>
);

/** an airport crash tender: long red body with roller-shutter lockers and a reflective stripe, a low forward cab with
 *  a wrap-round windscreen, a roof monitor (water cannon), flashing light bars, three axles */
export const FireTruck: React.FC<{ position: [number, number, number]; heading?: number; t: number }> = ({ position, heading = 0, t }) => {
  const m = useMemo(() => {
    const side = canvasTex(1024, 256, (g) => {
      g.fillStyle = "#C21F16";
      g.fillRect(0, 0, 1024, 256);
      // roller-shutter lockers
      for (let i = 0; i < 4; i++) {
        const x0 = 330 + i * 165;
        g.fillStyle = "#B9BEC4";
        g.fillRect(x0, 40, 150, 140);
        g.fillStyle = "rgba(0,0,0,0.18)";
        for (let y = 44; y < 180; y += 9) g.fillRect(x0, y, 150, 2);
      }
      // reflective chevron stripe
      g.fillStyle = "#F2F2EE";
      g.fillRect(0, 196, 1024, 26);
      g.fillStyle = "#E8C21A";
      for (let x = 0; x < 1024; x += 40) {
        g.beginPath(); g.moveTo(x, 222); g.lineTo(x + 20, 196); g.lineTo(x + 34, 196); g.lineTo(x + 14, 222); g.fill();
      }
    });
    return {
      side: new THREE.MeshStandardMaterial({ map: side, roughness: 0.35, metalness: 0.15 }),
      body: new THREE.MeshStandardMaterial({ color: "#C21F16", roughness: 0.35, metalness: 0.15 }),
      black: new THREE.MeshStandardMaterial({ color: "#1C1D20", roughness: 0.7 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#C9CDD2", roughness: 0.2, metalness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({ color: "#14202B", roughness: 0.05, metalness: 0.7 }),
      tyre: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.9 }),
      lamp: new THREE.MeshBasicMaterial({ color: "#FFF6E0", toneMapped: false }),
      blue: new THREE.MeshBasicMaterial({ color: "#3D7BFF", toneMapped: false }),
      red: new THREE.MeshBasicMaterial({ color: "#FF2A1A", toneMapped: false }),
      off: new THREE.MeshStandardMaterial({ color: "#3A1A1A", roughness: 0.4 }),
      box: rbox(8.0, 2.5, 2.9, 0.18),
      cab: rbox(3.0, 2.0, 2.9, 0.35),
    };
  }, []);
  const flash = Math.floor(t * 7) % 2 === 0;
  // the body: side faces carry the locker texture (box faces 4 and 5 = +z/-z)
  const bodyMats = [m.body, m.body, m.body, m.body, m.side, m.side];
  return (
    <group position={position} rotation={[0, heading, 0]}>
      <mesh material={m.black} position={[0.4, 0.95, 0]}>
        <boxGeometry args={[11.2, 0.5, 2.7]} />
      </mesh>
      <mesh material={bodyMats} position={[-1.3, 2.55, 0]} castShadow>
        <boxGeometry args={[8.0, 2.7, 2.9]} />
      </mesh>
      <mesh geometry={m.cab} material={m.body} position={[4.3, 2.3, 0]} castShadow />
      {/* wrap-round windscreen and side windows */}
      <mesh material={m.glass} position={[6.12, 2.75, 0]}>
        <boxGeometry args={[0.04, 1.0, 2.6]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={m.glass} position={[4.6, 2.75, s * 1.455]}>
          <boxGeometry args={[1.8, 0.9, 0.02]} />
        </mesh>
      ))}
      <mesh material={m.chrome} position={[6.16, 1.0, 0]}>
        <boxGeometry args={[0.12, 0.35, 2.8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`h${s}`} material={m.lamp} position={[6.13, 1.75, s * 1.05]}>
          <boxGeometry args={[0.04, 0.18, 0.4]} />
        </mesh>
      ))}
      {/* light bars: cab roof and the back corner */}
      {[-0.6, 0.6].map((z, i) => (
        <mesh key={`lb${z}`} material={(flash ? i === 0 : i === 1) ? (i === 0 ? m.blue : m.red) : m.off} position={[4.4, 3.68, z]}>
          <boxGeometry args={[0.35, 0.16, 1.0]} />
        </mesh>
      ))}
      <mesh material={flash ? m.off : m.blue} position={[-5.2, 4.0, 1.2]}>
        <sphereGeometry args={[0.16, 10, 8]} />
      </mesh>
      {/* roof monitor (water cannon) */}
      <mesh material={m.chrome} position={[3.2, 4.0, 0]}>
        <cylinderGeometry args={[0.18, 0.25, 0.3, 12]} />
      </mesh>
      <mesh material={m.chrome} position={[3.6, 4.15, 0]} rotation={[0, 0, -1.2]}>
        <cylinderGeometry args={[0.08, 0.11, 1.0, 10]} />
      </mesh>
      {/* three axles of big tyres with silver hubs */}
      {[-3.8, -2.2, 3.6].map((x) =>
        [-1, 1].map((s) => (
          <group key={`${x}${s}`} position={[x, 0.68, s * 1.3]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={m.tyre} castShadow>
              <cylinderGeometry args={[0.68, 0.68, 0.45, 24]} />
            </mesh>
            <mesh material={m.chrome} position={[0, s * 0.23, 0]}>
              <cylinderGeometry args={[0.34, 0.34, 0.02, 18]} />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
};

/** a baggage tug pulling three carts */
export const BaggageTrain: React.FC<{ position: [number, number, number]; heading?: number }> = ({ position, heading = 0 }) => {
  const m = useMemo(
    () => ({
      tug: new THREE.MeshStandardMaterial({ color: "#E1B21E", roughness: 0.5 }),
      cart: new THREE.MeshStandardMaterial({ color: "#5F6B78", roughness: 0.6, metalness: 0.3 }),
      bag: [new THREE.MeshStandardMaterial({ color: "#2E3440", roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: "#7A2E2E", roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: "#3E5C7A", roughness: 0.7 })],
      tyre: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.9 }),
      tugG: rbox(2.6, 1.0, 1.5, 0.15),
      bagG: rbox(0.7, 0.45, 0.3, 0.06),
    }),
    [],
  );
  return (
    <group position={position} rotation={[0, heading, 0]}>
      <mesh geometry={m.tugG} material={m.tug} position={[0, 0.85, 0]} castShadow />
      <mesh material={m.tug} position={[-0.6, 1.7, 0]}>
        <boxGeometry args={[0.08, 1.2, 1.4]} />
      </mesh>
      <Wheels xs={[-0.8, 0.8]} z={0.65} r={0.35} mat={m.tyre} />
      {[0, 1, 2].map((i) => (
        <group key={i} position={[-3.6 - i * 3.3, 0, 0]}>
          <mesh material={m.cart} position={[0, 0.65, 0]} castShadow>
            <boxGeometry args={[2.8, 0.12, 1.5]} />
          </mesh>
          {Array.from({ length: 6 }, (_, k) => (
            <mesh key={k} geometry={m.bagG} material={m.bag[(i + k) % 3]} position={[-0.9 + (k % 3) * 0.9, 0.95 + Math.floor(k / 3) * 0.47, (r01(i * 9 + k) - 0.5) * 0.6]} rotation={[0, r01(k + i) - 0.5, 0]} castShadow />
          ))}
          <Wheels xs={[-1, 1]} z={0.6} r={0.25} mat={m.tyre} />
        </group>
      ))}
    </group>
  );
};

/** approach lights: rows of white lamps on poles before the runway threshold (runway runs +x from x0) */
export const ApproachLightsBig: React.FC<{ x0: number; n?: number; on?: boolean }> = ({ x0, n = 30 }) => {
  const { bulb, pole, glow } = useMemo(
    () => ({
      bulb: new THREE.MeshBasicMaterial({ color: "#FFF4D0", toneMapped: false }),
      pole: new THREE.MeshStandardMaterial({ color: "#C9CDD2", roughness: 0.6 }),
      glow: new THREE.SpriteMaterial({
        map: canvasTex(64, 64, (g) => {
          const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
          gr.addColorStop(0, "rgba(255,245,210,1)");
          gr.addColorStop(1, "rgba(255,245,210,0)");
          g.fillStyle = gr;
          g.fillRect(0, 0, 64, 64);
        }),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    }),
    [],
  );
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const x = x0 - 30 - i * 30;
        const wide = i === 9 || i === 19;
        const lights = wide ? 15 : 5;
        const h = 2 + Math.max(0, i - 5) * 0.15;
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh material={pole} position={[0, h / 2, 0]}>
              <cylinderGeometry args={[0.08, 0.1, h, 8]} />
            </mesh>
            <mesh material={pole} position={[0, h, 0]}>
              <boxGeometry args={[0.15, 0.15, (lights - 1) * 1.1 + 0.4]} />
            </mesh>
            {Array.from({ length: lights }, (_, k) => (
              <group key={k} position={[0, h + 0.2, (k - (lights - 1) / 2) * 1.1]}>
                <mesh material={bulb}>
                  <sphereGeometry args={[0.22, 10, 8]} />
                </mesh>
                <sprite material={glow} scale={[4, 4, 1]} />
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
};
