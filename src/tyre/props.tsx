// Props for "tyre birthday" (19 Dec 2026), all in METRES (wrap in a group scaled 1/U inside a world.tsx scene).
import React, { useMemo } from "react";
import * as THREE from "three";
import { BlenderSedan, SEDAN } from "../common/sedan3d";
import { Tyre3D, TyreProps } from "../common/tyre3d";
import { roundedBoxGeometry } from "../common/three";
import { Tree } from "../gameboy/props";

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number], srgb = true) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  return t;
};
let seed = 19;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const speckle = (g: CanvasRenderingContext2D, w: number, h: number, base: string, n: number, cols: string[], size: [number, number]) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    const s = size[0] + rnd() * (size[1] - size[0]);
    g.globalAlpha = 0.5 + rnd() * 0.5;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
  g.globalAlpha = 1;
};
const asphaltDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  speckle(g, w, h, "#55575B", 60000, ["#47494D", "#63656A", "#3D3F42", "#6E7075", "#4C4E52"], [1, 3]);
  // tyre polish in the wheel tracks and faint patches
  for (let i = 0; i < 30; i++) {
    g.fillStyle = `rgba(30,31,34,${0.04 + rnd() * 0.05})`;
    g.fillRect(rnd() * w, rnd() * h, 40 + rnd() * 160, 20 + rnd() * 120);
  }
};

// ---------- the motorway ----------
/** A road ribbon along a curve (metres, y = 0): two lanes with a dashed centre line, edge lines, hard shoulders. */
export const Road: React.FC<{ curve: THREE.Curve<THREE.Vector3>; length: number; width?: number; barrier?: boolean; streak?: number }> = ({ curve, length, width = 11, barrier: withBarrier = true, streak = 0 }) => {
  const { geo, mat, barrier } = useMemo(() => {
    const N = Math.max(40, Math.round(length / 2));
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const frames: { p: THREE.Vector3; side: THREE.Vector3 }[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const p = curve.getPointAt(s);
      const tg = curve.getTangentAt(s);
      const side = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
      frames.push({ p, side });
      for (const k of [-1, 1]) {
        const q = p.clone().addScaledVector(side, (k * width) / 2);
        pos.push(q.x, 0.01, q.z);
        uv.push((k + 1) / 2, (s * length) / 12);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // asphalt + markings: u across the road (0..1 = width), v along (one tile = 12 m)
    const map = canvasTex(
      1024,
      1024,
      (c) => {
        asphaltDraw(c, 1024, 1024);
        const px = (m: number) => (m / width) * 1024;
        c.fillStyle = "#E9E7E0";
        // edge lines 1 m in from each side, dashed centre line (3 m dash, 9 m gap: one per tile)
        c.fillRect(px(1.0), 0, px(0.15), 1024);
        c.fillRect(px(width - 1.15), 0, px(0.15), 1024);
        c.fillRect(px(width / 2 - 0.075), 0, px(0.15), (3 / 12) * 1024);
        // wear in the wheel paths
        for (const m of [2.4, 4.1, 6.9, 8.6]) {
          const gr = c.createLinearGradient(px(m - 0.5), 0, px(m + 0.5), 0);
          gr.addColorStop(0, "rgba(20,20,22,0)");
          gr.addColorStop(0.5, "rgba(20,20,22,0.18)");
          gr.addColorStop(1, "rgba(20,20,22,0)");
          c.fillStyle = gr;
          c.fillRect(px(m - 0.5), 0, px(1), 1024);
        }
        // seen from a car doing 100 km/h the surface smears along the road: stack shifted copies
        if (streak > 0) {
          const copy = document.createElement("canvas");
          copy.width = 1024;
          copy.height = 1024;
          copy.getContext("2d")!.drawImage(c.canvas, 0, 0);
          const n = 24, span = streak * 90;
          c.globalAlpha = 1 / n * 1.6;
          for (let k = 0; k < n; k++) {
            const dy = (k / (n - 1) - 0.5) * span;
            c.drawImage(copy, 0, dy);
            c.drawImage(copy, 0, dy - 1024);
            c.drawImage(copy, 0, dy + 1024);
          }
          c.globalAlpha = 1;
        }
      },
      undefined,
    );
    map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide });
    // crash barrier along both sides: posts every 2 m, a W-beam rail
    const posts: THREE.Matrix4[] = [];
    const rails: THREE.Matrix4[] = [];
    for (let i = 0; i < N; i++) {
      for (const k of [-1, 1]) {
        const f = frames[i], f2 = frames[i + 1];
        const a = f.p.clone().addScaledVector(f.side, k * (width / 2 + 0.8));
        const b = f2.p.clone().addScaledVector(f2.side, k * (width / 2 + 0.8));
        const mid = a.clone().lerp(b, 0.5);
        const len = a.distanceTo(b);
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        posts.push(new THREE.Matrix4().compose(new THREE.Vector3(a.x, 0.38, a.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
        rails.push(new THREE.Matrix4().compose(new THREE.Vector3(mid.x, 0.62, mid.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, len)));
      }
    }
    return { geo: g, mat: m, barrier: { posts, rails } };
  }, [curve, length, width, streak]);
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#A8ADB3", metalness: 0.85, roughness: 0.35 }), []);
  const postRef = React.useRef<THREE.InstancedMesh>(null);
  const railRef = React.useRef<THREE.InstancedMesh>(null);
  React.useLayoutEffect(() => {
    barrier.posts.forEach((m, i) => postRef.current?.setMatrixAt(i, m));
    barrier.rails.forEach((m, i) => railRef.current?.setMatrixAt(i, m));
    if (postRef.current) postRef.current.instanceMatrix.needsUpdate = true;
    if (railRef.current) railRef.current.instanceMatrix.needsUpdate = true;
  }, [barrier]);
  return (
    <group>
      <mesh geometry={geo} material={mat} receiveShadow />
      {withBarrier && (
        <>
          <instancedMesh ref={postRef} args={[undefined, undefined, barrier.posts.length]} material={steel} castShadow>
            <boxGeometry args={[0.1, 0.76, 0.1]} />
          </instancedMesh>
          <instancedMesh ref={railRef} args={[undefined, undefined, barrier.rails.length]} material={steel} castShadow>
            <boxGeometry args={[0.06, 0.32, 1.02]} />
          </instancedMesh>
        </>
      )}
    </group>
  );
};

/** grass verge with mown stripes and a few darker clumps */
export const Verge: React.FC<{ size?: number; position?: [number, number, number] }> = ({ size = 800, position = [0, 0, 0] }) => {
  const mat = useMemo(() => {
    const map = canvasTex(1024, 1024, (g) => speckle(g, 1024, 1024, "#5B7A34", 160000, ["#4A6A2A", "#6B8C3E", "#7A9A48", "#41602A", "#869E52"], [1, 3]), [size / 3, size / 3]);
    return new THREE.MeshStandardMaterial({ map, roughness: 1 });
  }, [size]);
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
};

/** trees and reflector posts along a straight stretch of road (x from x0 to x1), either side */
export const Roadside: React.FC<{ x0: number; x1: number; off?: number; n?: number }> = ({ x0, x1, off = 18, n = 26 }) => {
  const trees = useMemo(() => {
    const out: { p: [number, number, number]; h: number }[] = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0);
      const side = rnd() > 0.5 ? 1 : -1;
      out.push({ p: [x, 0, side * (off + rnd() * 30)], h: 7 + rnd() * 7 });
    }
    return out;
  }, [x0, x1, off, n]);
  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={t.p}>
          <Tree h={t.h} seedOff={i} />
        </group>
      ))}
    </group>
  );
};

// ---------- the car on four hero tyres ----------
// The realistic sedan from the model library (MMCWorks, CC BY 4.0), its own wheels replaced by Tyre3D scaled to its
// 0.35 m wheel radius.
export const WHEELS = {
  front: SEDAN.front,
  rear: SEDAN.rear,
  halfTrack: SEDAN.halfTrack,
  R: SEDAN.wheelR,
  /** Tyre3D is built at 0.3353 m: scale to the sedan's wheel */
  k: SEDAN.wheelR / 0.3353,
};
export const Car: React.FC<{
  distance: number;
  paint?: string;
  rr?: TyreProps;
  all?: TyreProps;
  /** the rear-right corner drops as the tread tears (metres) */
  sag?: number;
  /** which wheel gets the `rr` props: rear-right (default) or front-right */
  hero?: "rr" | "fr";
  /** 0..1 shudder from the failing tyre; needs t */
  shake?: number;
  t?: number;
  /** 0..1 spoke blur (1 at about 100 km/h) */
  blur?: number;
  /** extra turn of the hero wheel (radians, about its own axle, + = anticlockwise seen from its outer side) */
  heroSpin?: number;
}> = ({ distance, paint, rr = {}, all = {}, sag = 0, hero = "rr", shake = 0, t = 0, blur = 0, heroSpin = 0 }) => {
  const roll = -distance / WHEELS.R;
  const W = (x: number, side: 1 | -1, isHero: boolean) => (
    <group position={[x, WHEELS.R - (isHero ? sag : 0), side * WHEELS.halfTrack]} rotation={[0, side === 1 ? 0 : Math.PI, 0]} scale={WHEELS.k}>
      <Tyre3D blur={blur} {...all} {...(isHero ? rr : {})} spin={(side === 1 ? roll : -roll) + (isHero ? heroSpin : 0)} />
    </group>
  );
  return (
    <group>
      <group
        position={[0, shake * 0.006 * Math.sin(t * 53), 0]}
        rotation={[sag * 0.5 + shake * 0.008 * Math.sin(t * 47), 0, shake * 0.006 * Math.sin(t * 31 + 1)]}
      >
        <BlenderSedan paint={paint} />
      </group>
      {W(WHEELS.front, 1, hero === "fr")}
      {W(WHEELS.rear, 1, hero === "rr")}
      {W(WHEELS.front, -1, false)}
      {W(WHEELS.rear, -1, false)}
    </group>
  );
};
export { SEDAN };

/** rubber chunks flung from the torn tread, bouncing on the road behind the car (world positions, metres) */
export const Chunks: React.FC<{ t: number; t0: number; from: THREE.Vector3; v: number }> = ({ t, t0, from, v }) => {
  const parts = useMemo(() => new Array(26).fill(0).map((_, i) => ({ dx: rnd() * 2 - 1, vz: (rnd() - 0.2) * 3, vy: 1.2 + rnd() * 3.2, s: 0.025 + rnd() * 0.09, delay: rnd() * 2.6, spin: rnd() * 14 })), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1E1F22", roughness: 0.9 }), []);
  return (
    <group>
      {parts.map((p, i) => {
        const dt = t - t0 - p.delay;
        if (dt < 0) return null;
        // thrown backwards relative to the car: the car moves on at v, the chunk keeps only some of it
        let y = p.vy * dt - 4.9 * dt * dt;
        let bounce = dt;
        if (y < 0) {
          const tl = (2 * p.vy) / 9.8;
          bounce = dt - tl;
          y = Math.max(0, 0.35 * p.vy * bounce - 4.9 * bounce * bounce);
        }
        const x = from.x + v * 0.55 * dt + p.dx * 0.3;
        return (
          <mesh key={i} material={mat} position={[x, y + p.s / 2, from.z + p.vz * dt]} rotation={[p.spin * dt, p.spin * dt * 0.7, 0]} castShadow>
            <boxGeometry args={[p.s * 1.6, p.s * 0.5, p.s]} />
          </mesh>
        );
      })}
    </group>
  );
};

/** dust kicked up as the car slides onto the grass: soft billboards that grow and fade */
const dustTex = (rgb = "196,176,140") =>
  canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, `rgba(${rgb},0.85)`);
    gr.addColorStop(0.5, `rgba(${rgb},0.35)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
export const Dust: React.FC<{ t: number; t0: number; at: (s: number) => THREE.Vector3; amount?: number; rgb?: string; size?: number }> = ({ t, t0, at, amount = 1, rgb, size = 1 }) => {
  const tex = useMemo(() => dustTex(rgb), [rgb]);
  const puffs = useMemo(() => new Array(30).fill(0).map(() => ({ born: rnd() * 2.2, dx: (rnd() - 0.5) * 1.2, dz: (rnd() - 0.5) * 1.2, rise: 0.4 + rnd() * 0.8, size: 1 + rnd() * 1.5 })), []);
  return (
    <group>
      {puffs.map((p, i) => {
        const age = t - t0 - p.born;
        if (age < 0 || age > 2.5) return null;
        const o = at(p.born);
        const k = age / 2.5;
        return (
          <sprite key={i} position={[o.x + p.dx * size * (1 + k * 2), 0.3 * size + p.rise * size * age, o.z + p.dz * size * (1 + k * 2)]} scale={[p.size * size * (1 + k * 2.5), p.size * size * (1 + k * 2.5), 1]}>
            <spriteMaterial map={tex} transparent opacity={(1 - k) * 0.8 * amount} depthWrite={false} />
          </sprite>
        );
      })}
    </group>
  );
};

// ---------- the workshop ----------
const concrete = () =>
  canvasTex(1024, 1024, (g) => {
    speckle(g, 1024, 1024, "#9A9892", 70000, ["#8C8A84", "#A8A6A0", "#7E7C77", "#B2B0AA"], [1, 3]);
    for (let i = 0; i < 25; i++) {
      g.fillStyle = `rgba(60,55,50,${0.04 + rnd() * 0.06})`;
      g.beginPath();
      g.ellipse(rnd() * 1024, rnd() * 1024, 30 + rnd() * 120, 20 + rnd() * 70, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(60,58,54,0.5)";
    g.lineWidth = 2;
    g.strokeRect(0, 0, 1024, 1024);
  }, [12, 12]);
export const Workshop: React.FC = () => {
  const m = useMemo(
    () => ({
      floor: new THREE.MeshStandardMaterial({ map: concrete(), roughness: 0.7 }),
      wall: new THREE.MeshStandardMaterial({ color: "#C9C5BC", roughness: 0.9 }),
      stripe: new THREE.MeshStandardMaterial({ color: "#D63A14", roughness: 0.6 }),
      metal: new THREE.MeshStandardMaterial({ color: "#5E6670", metalness: 0.6, roughness: 0.45 }),
      board: new THREE.MeshStandardMaterial({ color: "#3C4C5E", roughness: 0.8 }),
      tool: new THREE.MeshStandardMaterial({ color: "#B9BEC6", metalness: 0.9, roughness: 0.3 }),
      yellow: new THREE.MeshStandardMaterial({ color: "#E8B51F", roughness: 0.5 }),
    }),
    [],
  );
  const stack = (x: number, z: number, n: number, key: string) => (
    <group key={key} position={[x, 0, z]}>
      {new Array(n).fill(0).map((_, i) => (
        <group key={i} position={[(rnd() - 0.5) * 0.04, 0.12 + i * 0.236, 0]} rotation={[Math.PI / 2, 0, rnd() * 6]}>
          <Tyre3D simple noRim dust={0.5} />
        </group>
      ))}
    </group>
  );
  return (
    <group>
      <mesh material={m.floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
      </mesh>
      {/* back wall with a stripe, side wall, roller door frame */}
      <mesh material={m.wall} position={[0, 2.5, -5]} receiveShadow>
        <boxGeometry args={[24, 5, 0.2]} />
      </mesh>
      <mesh material={m.stripe} position={[0, 1.2, -4.89]}>
        <boxGeometry args={[24, 0.12, 0.02]} />
      </mesh>
      <mesh material={m.wall} position={[-7, 2.5, 0]} receiveShadow>
        <boxGeometry args={[0.2, 5, 24]} />
      </mesh>
      {/* tool board with spanners */}
      <mesh material={m.board} position={[-2.5, 1.9, -4.88]}>
        <boxGeometry args={[3, 1.2, 0.03]} />
      </mesh>
      {new Array(14).fill(0).map((_, i) => (
        <mesh key={i} material={m.tool} position={[-3.8 + i * 0.19, 1.95 + (i % 3) * 0.12, -4.84]} rotation={[0, 0, 0.15 * ((i % 4) - 1.5)]}>
          <boxGeometry args={[0.03, 0.35 - (i % 3) * 0.06, 0.012]} />
        </mesh>
      ))}
      {/* a lift post and arm, a tool trolley */}
      <mesh material={m.metal} position={[2.8, 1.6, -1.6]} castShadow>
        <boxGeometry args={[0.3, 3.2, 0.3]} />
      </mesh>
      {stack(-5.6, -3.8, 6, "a")}
      {stack(-4.8, -3.9, 5, "b")}
      {stack(-5.5, -2.9, 4, "c")}
      {/* strip lights */}
      {[-3, 0, 3].map((x) => (
        <mesh key={x} position={[x, 4.4, -1]}>
          <boxGeometry args={[0.12, 0.04, 2.4]} />
          <meshBasicMaterial color="#FFF6E6" toneMapped={false} />
        </mesh>
      ))}
      <pointLight position={[0, 4, 0]} intensity={6} distance={14} decay={2} color="#FFF1DA" />
      <pointLight position={[-4, 3.5, -3]} intensity={3} distance={9} decay={2} color="#FFF1DA" />
    </group>
  );
};
/** a tread-depth gauge: barrel, scale, a probe that drops into the groove */
export const DepthGauge: React.FC<{ probe: number }> = ({ probe }) => (
  <group>
    <mesh position={[0, 0.07, 0]} castShadow>
      <cylinderGeometry args={[0.009, 0.009, 0.12, 20]} />
      <meshStandardMaterial color="#C9CDD3" metalness={0.9} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0.005, 0]}>
      <boxGeometry args={[0.05, 0.008, 0.012]} />
      <meshStandardMaterial color="#2B2E33" metalness={0.6} roughness={0.4} />
    </mesh>
    <mesh position={[0, -0.004 - probe * 0.0075, 0]}>
      <cylinderGeometry args={[0.0012, 0.0012, 0.012, 8]} />
      <meshStandardMaterial color="#E0E3E8" metalness={1} roughness={0.2} />
    </mesh>
    <mesh position={[0, 0.16, 0]}>
      <cylinderGeometry args={[0.004, 0.004, 0.06, 10]} />
      <meshStandardMaterial color="#D63A14" roughness={0.5} />
    </mesh>
  </group>
);

// ---------- the car park ----------
export const CarPark: React.FC = () => {
  const mat = useMemo(() => {
    const map = canvasTex(1024, 1024, (g) => {
      asphaltDraw(g, 1024, 1024);
      g.fillStyle = "#ECEAE2";
      // bays 2.5 m wide x 5 m deep: the tile is 10 x 10 m; lines every 2.5 m along x, one across
      for (let i = 0; i < 4; i++) g.fillRect((i * 1024) / 4, 0, 10, 512);
      g.fillRect(0, 506, 1024, 10);
    }, [12, 12]);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  }, []);
  return (
    <group>
      <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
      </mesh>
      {/* light poles */}
      {[-14, 6, 26].map((x) => (
        <group key={x} position={[x, 0, -9]}>
          <mesh position={[0, 3.5, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 7, 12]} />
            <meshStandardMaterial color="#8E949B" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[0.5, 7, 0]}>
            <boxGeometry args={[1.1, 0.12, 0.35]} />
            <meshStandardMaterial color="#5C6168" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
      ))}
      {/* a low shop building behind */}
      <mesh position={[0, 3, -30]} receiveShadow castShadow>
        <boxGeometry args={[70, 6, 10]} />
        <meshStandardMaterial color="#E6E0D4" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.2, -24.9]}>
        <boxGeometry args={[60, 2.6, 0.1]} />
        <meshStandardMaterial color="#9DB7C9" metalness={0.3} roughness={0.15} />
      </mesh>
      <mesh position={[0, 5.4, -24.88]}>
        <boxGeometry args={[70, 0.8, 0.12]} />
        <meshStandardMaterial color="#D63A14" roughness={0.6} />
      </mesh>
    </group>
  );
};

// ---------- the tyre shop rack ----------
export const TyreRack: React.FC<{ cols?: number; rows?: number; dust?: number }> = ({ cols = 7, rows = 4, dust = 0.25 }) => {
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2F5E9E", metalness: 0.5, roughness: 0.45 }), []);
  const beam = useMemo(() => new THREE.MeshStandardMaterial({ color: "#E8762B", metalness: 0.4, roughness: 0.5 }), []);
  const W = cols * 0.26;
  return (
    <group>
      {[0, W].map((x) => (
        <mesh key={x} position={[x - 0.03, 1.4, 0]} material={steel} castShadow>
          <boxGeometry args={[0.06, 2.8, 0.7]} />
        </mesh>
      ))}
      {new Array(rows).fill(0).map((_, r) => (
        <group key={r} position={[0, 0.15 + r * 0.7, 0]}>
          <mesh position={[W / 2, 0, 0.32]} material={beam}>
            <boxGeometry args={[W, 0.08, 0.05]} />
          </mesh>
          <mesh position={[W / 2, 0, -0.32]} material={beam}>
            <boxGeometry args={[W, 0.08, 0.05]} />
          </mesh>
          {new Array(cols).fill(0).map((_, c) => (
            <group key={c} position={[0.13 + c * 0.26, 0.34, 0]} rotation={[0, Math.PI / 2, 0]}>
              <Tyre3D simple noRim dust={dust} />
            </group>
          ))}
        </group>
      ))}
    </group>
  );
};

// ---------- the rubber band (comparison cutaway) ----------
/** a beige rubber band, `stretch` 0..1 pulls it long, `snap` 0..1 it breaks and the ends curl back */
export const RubberBand: React.FC<{ stretch: number; snap: number }> = ({ stretch, snap }) => {
  const geo = useMemo(() => {
    const L = 0.035 + stretch * 0.05;
    const pts: THREE.Vector3[] = [];
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      let x = Math.cos(a) * (L / 2 + 0.008), z = Math.sin(a) * 0.012 * (1 - stretch * 0.5);
      // after the snap: the loop opens at a = 0 and each half curls back
      if (snap > 0) {
        const off = a < Math.PI ? a : a - Math.PI * 2; // -pi..pi around the break
        const curl = snap * (1 - Math.abs(off) / Math.PI);
        x += -Math.sign(x) * curl * 0.015;
        z += Math.sign(off) * curl * 0.02;
      }
      pts.push(new THREE.Vector3(x, 0, z));
    }
    const path = new THREE.CatmullRomCurve3(pts, snap <= 0);
    return new THREE.TubeGeometry(path, 200, 0.0016 * (1 - stretch * 0.3), 8, snap <= 0);
  }, [stretch, snap]);
  return (
    <mesh geometry={geo} castShadow>
      <meshStandardMaterial color="#C9A46A" roughness={0.6} />
    </mesh>
  );
};
export { roundedBoxGeometry };
