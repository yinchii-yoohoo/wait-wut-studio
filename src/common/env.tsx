// Reusable environments: bright daylight sky with cartoon clouds, and the
// hologram "explain mode" (deep blue, glowing grid). Both are stylised (no
// photos or scans), per docs/STYLE.md.
import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { V } from "./three";

export const HOLO = { bg: "#0B1A3A", grid: "#1F4E8C", line: "#7FD8FF", fill: "#2A7FD4" };

const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const glowTexture = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
};

/** Bright sky dome: blue overhead fading to a pale horizon, a soft sun. */
export const DaySky: React.FC<{ opacity?: number; sunDir?: THREE.Vector3 }> = ({ opacity = 1, sunDir = V(0.45, 0.6, 0.65) }) => {
  const dome = useMemo(() => {
    const g = new THREE.SphereGeometry(90, 48, 32);
    const top = new THREE.Color("#2F8FE0");
    const mid = new THREE.Color("#7CC1F5");
    const hor = new THREE.Color("#DDF1FF");
    const below = new THREE.Color("#CFE6F7");
    const pos = g.attributes.position;
    const cols: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 90;
      const c = y > 0.12 ? mid.clone().lerp(top, Math.min(1, (y - 0.12) / 0.45)) : y > 0 ? hor.clone().lerp(mid, y / 0.12) : hor.clone().lerp(below, Math.min(1, -y * 2));
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    return g;
  }, []);
  const tex = useMemo(glowTexture, []);
  const sun = sunDir.clone().normalize().multiplyScalar(80);
  if (opacity <= 0) return null;
  return (
    <group>
      <mesh geometry={dome}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} transparent opacity={opacity} depthWrite={false} />
      </mesh>
      <sprite position={sun} scale={[40, 40, 1]}>
        <spriteMaterial map={tex} color="#FFF6D8" transparent opacity={0.9 * opacity} depthWrite={false} />
      </sprite>
      <hemisphereLight args={["#DDF0FF", "#7890AE", 0.5 * opacity]} />
      <directionalLight position={sunDir.clone().multiplyScalar(10)} intensity={2.3 * opacity} color="#FFF1DA" />
    </group>
  );
};

// soft cumulus puff, painted once on a canvas: fractal noise edge, lit from
// above (white top, cool blue-grey underside). Stylised, not a photo.
const hash2 = (x: number, y: number, s: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const vnoise = (x: number, y: number, s: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const puffTexture = (seed: number) => {
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const nx = x / N;
      const ny = y / N;
      let n = 0;
      let amp = 0.5;
      let f = 4;
      for (let o = 0; o < 5; o++) {
        n += amp * vnoise(nx * f, ny * f, seed + o * 13);
        amp *= 0.5;
        f *= 2;
      }
      const d = Math.hypot(nx - 0.5, (ny - 0.5) * 1.08) * 2;
      const body = 1 - smooth(0.3, 1.0, d);
      const a = smooth(0.32, 0.62, body + (n - 0.5) * 0.75);
      // lit from the top: shade grows towards the bottom and in noise hollows
      const shade = Math.min(1, smooth(0.35, 1.0, ny) * 0.8 + (0.55 - n) * 0.5);
      const k = Math.max(0, shade);
      const i = (y * N + x) * 4;
      img.data[i] = 255 - 58 * k;
      img.data[i + 1] = 255 - 40 * k;
      img.data[i + 2] = 255 - 20 * k;
      img.data[i + 3] = 255 * a;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Soft cumulus clouds (billboard puffs with a flat base) that drift along x. */
export const Clouds: React.FC<{
  count?: number;
  area?: [number, number, number]; // x, y, z spread
  center?: THREE.Vector3;
  speed?: number;
  scale?: number;
  opacity?: number;
  seed?: number;
  /** storm clouds: [top, underside] colours instead of white */
  tint?: [string, string];
}> = ({ count = 14, area = [60, 10, 40], center = V(0, -6, -10), speed = 0.03, scale = 1, opacity = 1, seed = 0, tint }) => {
  const frame = useCurrentFrame();
  const textures = useMemo(() => [1, 2, 3, 4].map(puffTexture), []);
  const clouds = useMemo(
    () =>
      new Array(count).fill(0).map((_, i) => {
        const n = 9 + Math.floor(rand(i + seed + 7) * 7);
        const width = 1.6 + rand(i + seed + 3) * 1.4;
        return {
          x: (rand(i + seed) - 0.5) * area[0],
          y: (rand(i + seed + 50) - 0.5) * area[1],
          z: (rand(i + seed + 90) - 0.5) * area[2],
          s: (1 + rand(i + seed + 20) * 1.6) * scale,
          puffs: new Array(n).fill(0).map((__, k) => {
            const px = (rand(i * 31 + k) - 0.5) * 2 * width;
            const centre = 1 - Math.abs(px) / width; // taller in the middle
            const py = rand(i * 17 + k + 5) * (0.35 + 0.85 * centre);
            return {
              x: px,
              y: py,
              z: (rand(i * 13 + k + 9) - 0.5) * 0.8,
              size: (1.0 + rand(i * 7 + k) * 0.9) * (0.7 + 0.5 * centre),
              tex: (i + k) % 4,
              tint: py < 0.25 ? (tint ? tint[1] : "#E3ECF6") : tint ? tint[0] : "#FFFFFF",
            };
          }),
        };
      }),
    [count, area, seed, scale, tint?.[0], tint?.[1]], // eslint-disable-line react-hooks/exhaustive-deps
  );
  if (opacity <= 0) return null;
  return (
    <group position={center}>
      {clouds.map((c, i) => {
        const x = ((c.x + frame * speed + area[0] / 2) % area[0] + area[0]) % area[0] - area[0] / 2;
        return (
          <group key={i} position={[x, c.y, c.z]} scale={c.s}>
            {c.puffs.map((p, k) => (
              <sprite key={k} position={[p.x, p.y, p.z]} scale={[p.size * 1.25, p.size, 1]}>
                <spriteMaterial map={textures[p.tex]} color={p.tint} transparent opacity={opacity} depthWrite={false} />
              </sprite>
            ))}
          </group>
        );
      })}
    </group>
  );
};

/** Hologram explain-mode backdrop: deep blue void, glowing grid floor, floating specks. */
export const HoloEnv: React.FC<{ amount: number; floorY?: number }> = ({ amount, floorY = -1.6 }) => {
  const frame = useCurrentFrame();
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(40, 80, HOLO.line, HOLO.grid);
    const m = g.material as THREE.Material;
    m.transparent = true;
    return g;
  }, []);
  (grid.material as THREE.Material).opacity = 0.55 * amount;
  const specks = useMemo(() => new Array(60).fill(0).map((_, i) => ({ x: (rand(i) - 0.5) * 16, y: rand(i + 3) * 8 - 2, z: (rand(i + 6) - 0.5) * 14 })), []);
  if (amount <= 0) return null;
  return (
    <group>
      <mesh>
        <sphereGeometry args={[80, 32, 16]} />
        <meshBasicMaterial color={HOLO.bg} side={THREE.BackSide} transparent opacity={amount} depthWrite={false} />
      </mesh>
      <primitive object={grid} position={[0, floorY, 0]} />
      {specks.map((s, i) => (
        <mesh key={i} position={[s.x, s.y + Math.sin(frame * 0.03 + i) * 0.1, s.z]}>
          <sphereGeometry args={[0.015, 6, 6]} />
          <meshBasicMaterial color={HOLO.line} transparent opacity={0.7 * amount} />
        </mesh>
      ))}
      <ambientLight intensity={0.6 * amount} />
    </group>
  );
};

/** A shape drawn as glowing hologram wireframe: faint fill, bright outline, soft glow. */
export const HoloShape: React.FC<{
  shape: THREE.Shape;
  amount: number;
  accent?: number; // 0..1 orange highlight
  position?: THREE.Vector3;
}> = ({ shape, amount, accent = 0, position }) => {
  const fill = useMemo(() => new THREE.ShapeGeometry(shape, 32), [shape]);
  const outline = useMemo(() => {
    const pts = shape.getPoints(96).map((p) => V(p.x, p.y, 0));
    pts.push(pts[0].clone());
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [shape]);
  const col = new THREE.Color(HOLO.line).lerp(new THREE.Color("#FF4F28"), accent);
  if (amount <= 0) return null;
  return (
    <group position={position}>
      <mesh geometry={fill}>
        <meshBasicMaterial color={new THREE.Color(HOLO.fill).lerp(new THREE.Color("#FF4F28"), accent)} transparent opacity={0.16 * amount} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* @ts-expect-error three line element */}
      <line geometry={outline}>
        <lineBasicMaterial color={col} transparent opacity={amount} />
      </line>
      <mesh geometry={fill} scale={1.045}>
        <meshBasicMaterial color={col} transparent opacity={0.1 * amount} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};
