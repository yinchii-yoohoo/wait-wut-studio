// Props for the Game Boy 5 facts (all in METRES; wrap in a group scaled 1/U to sit in a world.tsx scene).
import React, { useMemo } from "react";
import * as THREE from "three";
import { GameBoy3D, GB, roundRect } from "../common/gameboy3d";
import { roundedBoxGeometry } from "../common/three";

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
  t.anisotropy = 8;
  return t;
};
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const speckle = (g: CanvasRenderingContext2D, w: number, h: number, base: string, n: number, cols: string[], size: [number, number]) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    const s = size[0] + rnd() * (size[1] - size[0]);
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
};

/** sand around the scene: grain texture near, ripples further out */
export const Sand: React.FC<{ size?: number; color?: string; slope?: number }> = ({ size = 80, color = "#C8AE84", slope = 0 }) => {
  const mat = useMemo(() => {
    const map = canvasTex(512, 512, (g) => speckle(g, 512, 512, color, 60000, ["#B79B70", "#D8C29C", "#A88D63", "#E2D0AE"], [1, 1.6]), [size / 0.35, size / 0.35]);
    const bump = canvasTex(512, 512, (g) => {
      speckle(g, 512, 512, "#808080", 20000, ["#6A6A6A", "#959595"], [1, 3]);
      for (let y = 0; y < 512; y += 9) {
        g.fillStyle = "rgba(0,0,0,0.12)";
        g.fillRect(0, y + Math.sin(y) * 3, 512, 3);
      }
    }, [size / 1.5, size / 1.5], false);
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.002, roughness: 0.95 });
  }, [size, color]);
  return (
    <mesh material={mat} rotation={[-Math.PI / 2 + slope, 0, 0]} receiveShadow>
      <planeGeometry args={[size, size, 1, 1]} />
    </mesh>
  );
};

/** army camp cot: aluminium frame, olive canvas with a gentle sag */
export const Cot: React.FC = () => {
  const { fabric, metal } = useMemo(() => {
    const fabric = new THREE.MeshStandardMaterial({
      map: canvasTex(256, 256, (g) => {
        speckle(g, 256, 256, "#5B5A3A", 9000, ["#4E4D31", "#66654A", "#555434"], [1, 2]);
        for (let i = 0; i < 256; i += 3) {
          g.fillStyle = "rgba(0,0,0,0.07)";
          g.fillRect(0, i, 256, 1);
          g.fillRect(i, 0, 1, 256);
        }
      }, [3, 8]),
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const metal = new THREE.MeshStandardMaterial({ color: "#9A9C98", metalness: 0.7, roughness: 0.4 });
    return { fabric, metal };
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.75, 1.9, 20, 40);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.375, y = p.getY(i) / 0.95;
      p.setZ(i, -0.035 * (1 - x * x) * (1 - 0.3 * y * y));
    }
    g.computeVertexNormals();
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geo} material={fabric} castShadow receiveShadow />
      {[-0.375, 0.375].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={metal}>
          <cylinderGeometry args={[0.014, 0.014, 1.95, 12]} />
        </mesh>
      ))}
      {[-0.8, 0, 0.8].map((z) => (
        <group key={z} position={[0, -0.21, z]}>
          {[1, -1].map((s) => (
            <mesh key={s} rotation={[0, 0, s * 0.62]} material={metal}>
              <cylinderGeometry args={[0.011, 0.011, 0.55, 8]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};

/** a ridge tent in olive canvas */
export const Tent: React.FC<{ w?: number; l?: number; h?: number }> = ({ w = 4.2, l = 6, h = 2.6 }) => {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: canvasTex(256, 256, (g) => {
          speckle(g, 256, 256, "#6A6545", 8000, ["#5E593B", "#77724F", "#615C3F"], [1, 3]);
          for (let i = 0; i < 256; i += 32) {
            g.fillStyle = "rgba(0,0,0,0.12)";
            g.fillRect(i, 0, 2, 256);
          }
        }, [4, 2]),
        roughness: 0.95,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(-w / 2, h * 0.45);
    s.lineTo(0, h);
    s.lineTo(w / 2, h * 0.45);
    s.lineTo(w / 2, 0);
    s.lineTo(-w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false });
    g.translate(0, 0, -l / 2);
    return g;
  }, [w, l, h]);
  return (
    <group>
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
      {/* guy ropes */}
      {[-1, 1].map((sx) =>
        [-0.4, 0.4].map((fz) => (
          <mesh key={`${sx}${fz}`} position={[sx * (w / 2 + 0.45), h * 0.25, fz * l]} rotation={[0, 0, sx * -1.0]}>
            <cylinderGeometry args={[0.006, 0.006, 1.5, 4]} />
            <meshStandardMaterial color="#C9BC97" />
          </mesh>
        )),
      )}
    </group>
  );
};

/** striped beach towel */
export const Towel: React.FC = () => {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: canvasTex(512, 1024, (g) => {
          const cols = ["#F4F1EC", "#2E7FC2", "#F4F1EC", "#FF6A3D", "#F4F1EC", "#2E7FC2"];
          for (let i = 0; i < 24; i++) {
            g.fillStyle = cols[i % cols.length];
            g.fillRect(0, i * 43, 512, 43);
          }
          for (let i = 0; i < 40000; i++) {
            g.fillStyle = `rgba(0,0,0,${0.04 + rnd() * 0.05})`;
            g.fillRect(rnd() * 512, rnd() * 1024, 2, 2);
          }
        }),
        roughness: 1,
      }),
    [],
  );
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.9, 1.7, 30, 60);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9 + p.getY(i) * 4) * 0.004 + Math.sin(p.getY(i) * 13) * 0.003);
    g.computeVertexNormals();
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  return <mesh geometry={geo} material={mat} receiveShadow position={[0, 0.004, 0]} />;
};

/** grass field with blade-scale texture */
export const Grass: React.FC<{ size?: number }> = ({ size = 120 }) => {
  const mat = useMemo(() => {
    const map = canvasTex(512, 512, (g) => {
      speckle(g, 512, 512, "#4E6B2C", 90000, ["#3F5A22", "#5D7D35", "#6C8A3D", "#36501F"], [1, 2]);
    }, [size / 0.5, size / 0.5]);
    return new THREE.MeshStandardMaterial({ map, roughness: 1 });
  }, [size]);
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
};

/** a park bench: wooden slats on cast-iron ends */
export const Bench: React.FC = () => {
  const { wood, iron } = useMemo(() => {
    const wood = new THREE.MeshStandardMaterial({
      map: canvasTex(512, 64, (g) => {
        g.fillStyle = "#8A5A35";
        g.fillRect(0, 0, 512, 64);
        for (let i = 0; i < 260; i++) {
          g.strokeStyle = `rgba(${50 + rnd() * 30},${28 + rnd() * 20},14,${0.15 + rnd() * 0.3})`;
          g.lineWidth = 0.5 + rnd() * 1.2;
          g.beginPath();
          const y = rnd() * 64;
          g.moveTo(0, y);
          g.bezierCurveTo(170, y + rnd() * 6 - 3, 340, y + rnd() * 6 - 3, 512, y + rnd() * 4 - 2);
          g.stroke();
        }
      }),
      roughness: 0.75,
    });
    // weathered: lighter, greyer wood on top where the sun hits
    (wood.map as THREE.Texture).wrapS = THREE.RepeatWrapping;
    (wood.map as THREE.Texture).repeat.set(2, 1);
    const iron = new THREE.MeshStandardMaterial({ color: "#1F2421", metalness: 0.6, roughness: 0.5 });
    return { wood, iron };
  }, []);
  const slat = useMemo(() => roundedBoxGeometry(1.8, 0.035, 0.09, 0.008), []);
  const back = useMemo(() => roundedBoxGeometry(1.8, 0.09, 0.03, 0.008), []);
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={`s${i}`} position={[0, 0.45, -0.18 + i * 0.12]} material={wood} geometry={slat} castShadow receiveShadow />
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`b${i}`} position={[0, 0.6 + i * 0.13, -0.26 - i * 0.03]} rotation={[-0.2, 0, 0]} material={wood} geometry={back} castShadow />
      ))}
      {[-0.78, 0.78].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.22, -0.15]} material={iron}>
            <boxGeometry args={[0.05, 0.45, 0.05]} />
          </mesh>
          <mesh position={[0, 0.22, 0.2]} material={iron}>
            <boxGeometry args={[0.05, 0.45, 0.05]} />
          </mesh>
          <mesh position={[0, 0.43, 0.02]} material={iron}>
            <boxGeometry args={[0.05, 0.04, 0.5]} />
          </mesh>
          <mesh position={[0, 0.66, -0.3]} rotation={[-0.2, 0, 0]} material={iron}>
            <boxGeometry args={[0.05, 0.5, 0.04]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** store display: pedestal, glass box, small placard, warm spot (Nintendo NY showed the real unit like this) */
export const DisplayCase: React.FC<{ placard: string[] }> = ({ placard }) => {
  const tex = useMemo(
    () =>
      canvasTex(512, 256, (g) => {
        g.fillStyle = "#F2EFE8";
        g.fillRect(0, 0, 512, 256);
        g.fillStyle = "#1A1C22";
        g.font = "600 40px Fredoka, sans-serif";
        placard.forEach((l, i) => g.fillText(l, 28, 70 + i * 56));
      }),
    [placard],
  );
  return (
    <group>
      <mesh position={[0, -0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 1.0, 0.42]} />
        <meshStandardMaterial color="#F1EFEA" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[0.4, 0.34, 0.4]} />
        <meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.1} roughness={0.02} metalness={0} clearcoat={1} />
      </mesh>
      <mesh position={[0.02, -0.04, 0.21]} rotation={[-0.35, 0, 0]}>
        <planeGeometry args={[0.2, 0.1]} />
        <meshStandardMaterial map={tex} roughness={0.6} />
      </mesh>
    </group>
  );
};

/** soft out-of-focus store lights behind the display */
export const Bokeh: React.FC<{ n?: number }> = ({ n = 40 }) => {
  const tex = useMemo(
    () =>
      canvasTex(64, 64, (g) => {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, "rgba(255,255,255,0.9)");
        r.addColorStop(0.7, "rgba(255,255,255,0.6)");
        r.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = r;
        g.fillRect(0, 0, 64, 64);
      }),
    [],
  );
  const pts = useMemo(() => new Array(n).fill(0).map(() => ({ p: [(rnd() - 0.5) * 8, rnd() * 3 - 0.6, -3 - rnd() * 5] as [number, number, number], s: 0.12 + rnd() * 0.35, c: rnd() > 0.6 ? "#FFD7A0" : rnd() > 0.5 ? "#FF6A5A" : "#FFFFFF" })), [n]);
  return (
    <>
      {pts.map((x, i) => (
        <sprite key={i} position={x.p} scale={[x.s, x.s, 1]}>
          <spriteMaterial map={tex} color={x.c} transparent opacity={0.55} depthWrite={false} />
        </sprite>
      ))}
    </>
  );
};

/** link cable between two handhelds (from each top-left port), with travelling pulses */
export const LinkCable: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; t: number; on: number; draw: number; loop?: THREE.Vector3 }> = ({ a, b, t, on, draw, loop = new THREE.Vector3(-0.05, 0, 0) }) => {
  const curve = useMemo(() => {
    // out of each port sideways, down onto the seat, an S across the gap
    const out = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
    const low = Math.min(a.y, b.y) - 0.011;
    const mid = a.clone().lerp(b, 0.5);
    mid.y = low;
    mid.add(loop); // a loose loop toward the viewer
    const p1 = a.clone().addScaledVector(out, 0.012).setY(low + 0.004);
    const p2 = b.clone().addScaledVector(out, -0.012).setY(low + 0.004);
    return new THREE.CatmullRomCurve3([a, p1, mid, p2, b]);
  }, [a, b, loop.x, loop.y, loop.z]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 80, 0.0028, 8, false), [curve]);
  const n = geo.index ? geo.index.count : 0;
  geo.setDrawRange(0, Math.floor((n * Math.max(0, Math.min(1, draw))) / 6) * 6);
  return (
    <>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#4A4B50" roughness={0.6} />
      </mesh>
      {on > 0.01 &&
        [0, 0.33, 0.66].map((o, i) => {
          const u = (t * 0.6 + o) % 1;
          const p = curve.getPoint(i % 2 ? u : 1 - u);
          return (
            <mesh key={i} position={p}>
              <sphereGeometry args={[0.006, 12, 8]} />
              <meshBasicMaterial color={i % 2 ? "#3FC3FF" : "#FF4F28"} toneMapped={false} transparent opacity={on} />
            </mesh>
          );
        })}
    </>
  );
};

/** a column of handhelds lying flat, 32 mm each: instanced bodies near the bottom, a plain column above */
export const Stack: React.FC<{ height: number; near?: number }> = ({ height, near = 600 }) => {
  const { inst, colMat } = useMemo(() => {
    const g = new THREE.BoxGeometry(GB.w, GB.d * 0.94, GB.h);
    const m = new THREE.MeshStandardMaterial({ color: "#BEB9AE", roughness: 0.6 });
    const inst = new THREE.InstancedMesh(g, m, near);
    const q = new THREE.Matrix4();
    for (let i = 0; i < near; i++) {
      const jx = (rnd() - 0.5) * 0.006, jz = (rnd() - 0.5) * 0.006, ry = (rnd() - 0.5) * 0.06;
      q.makeRotationY(ry).setPosition(jx, GB.d * (i + 0.5), jz);
      inst.setMatrixAt(i, q);
    }
    const colMat = new THREE.MeshStandardMaterial({ color: "#BEB9AE", roughness: 0.6 });
    return { inst, colMat };
  }, [near]);
  const shown = Math.max(0, Math.min(near, Math.floor(height / GB.d)));
  inst.count = shown;
  const rest = height - near * GB.d;
  return (
    <>
      <primitive object={inst} />
      {rest > 0 && (
        <mesh position={[0, near * GB.d + rest / 2, 0]} material={colMat}>
          <boxGeometry args={[GB.w, rest, GB.h]} />
        </mesh>
      )}
    </>
  );
};

export { GameBoy3D };

/** wooden supply crate */
export const Crate: React.FC<{ size?: [number, number, number] }> = ({ size = [0.6, 0.4, 0.4] }) => {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: canvasTex(256, 256, (g) => {
          g.fillStyle = "#8C7A55";
          g.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 6; i++) {
            g.fillStyle = i % 2 ? "#806E4B" : "#94825C";
            g.fillRect(0, i * 43, 256, 41);
            g.fillStyle = "rgba(40,30,15,0.5)";
            g.fillRect(0, i * 43 + 41, 256, 2);
          }
          for (let i = 0; i < 300; i++) {
            g.strokeStyle = `rgba(60,45,25,${0.1 + rnd() * 0.15})`;
            g.beginPath();
            const y = rnd() * 256;
            g.moveTo(0, y);
            g.lineTo(256, y + rnd() * 4 - 2);
            g.stroke();
          }
          g.fillStyle = "#6E5E40";
          g.fillRect(0, 0, 14, 256);
          g.fillRect(242, 0, 14, 256);
        }),
        roughness: 0.9,
      }),
    [],
  );
  return (
    <mesh material={mat} position={[0, size[1] / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
};

/** camouflage net on four poles */
export const CamoNet: React.FC<{ w?: number; l?: number; h?: number }> = ({ w = 5, l = 4, h = 2.2 }) => {
  const mat = useMemo(() => {
    const map = canvasTex(512, 512, (g) => {
      g.clearRect(0, 0, 512, 512);
      for (let i = 0; i < 1800; i++) {
        g.fillStyle = ["#7D6A45", "#9A845A", "#5E5136", "#B09A6C"][i % 4];
        g.beginPath();
        g.ellipse(rnd() * 512, rnd() * 512, 6 + rnd() * 14, 4 + rnd() * 9, rnd() * 3, 0, Math.PI * 2);
        g.fill();
      }
    });
    return new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1 });
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, l, 24, 24);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (w / 2), y = p.getY(i) / (l / 2);
      p.setZ(i, -0.35 * (1 - Math.max(Math.abs(x), Math.abs(y)) ** 2) + Math.sin(x * 7 + y * 5) * 0.05);
    }
    g.computeVertexNormals();
    g.rotateX(Math.PI / 2);
    return g;
  }, [w, l]);
  return (
    <group>
      <mesh geometry={geo} material={mat} position={[0, h, 0]} castShadow />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <mesh key={i} position={[(sx * w) / 2, h / 2, (sz * l) / 2]}>
          <cylinderGeometry args={[0.03, 0.03, h, 8]} />
          <meshStandardMaterial color="#5A5040" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
};

/** hurricane lantern with a warm glow */
export const Lantern: React.FC<{ on?: number }> = ({ on = 1 }) => (
  <group>
    <mesh position={[0, 0.02, 0]}>
      <cylinderGeometry args={[0.06, 0.07, 0.04, 20]} />
      <meshStandardMaterial color="#2F3A2C" metalness={0.5} roughness={0.5} />
    </mesh>
    <mesh position={[0, 0.11, 0]}>
      <sphereGeometry args={[0.055, 20, 14]} />
      <meshStandardMaterial color="#FFD9A0" emissive="#FFB050" emissiveIntensity={2.5 * on} transparent opacity={0.85} />
    </mesh>
    <mesh position={[0, 0.2, 0]}>
      <cylinderGeometry args={[0.035, 0.05, 0.04, 16]} />
      <meshStandardMaterial color="#2F3A2C" metalness={0.5} roughness={0.5} />
    </mesh>
    <pointLight position={[0, 0.12, 0]} intensity={0.6 * on} distance={4} color="#FFB060" />
  </group>
);

/** a sandbag wall: rows of bags laid in courses */
export const SandbagWall: React.FC<{ n?: number; rows?: number }> = ({ n = 7, rows = 3 }) => {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: canvasTex(128, 128, (g) => speckle(g, 128, 128, "#A6926A", 3000, ["#968360", "#B5A178", "#8D7A57"], [1, 2])),
        roughness: 1,
      }),
    [],
  );
  return (
    <group>
      {new Array(rows).fill(0).flatMap((_, r) =>
        new Array(n - (r % 2)).fill(0).map((__, i) => (
          <mesh key={`${r}-${i}`} material={mat} position={[i * 0.52 + (r % 2) * 0.26, 0.08 + r * 0.15, 0]} rotation={[0, (rnd() - 0.5) * 0.1, Math.PI / 2]} scale={[0.6, 1, 1]} castShadow receiveShadow>
            <capsuleGeometry args={[0.13, 0.26, 6, 12]} />
          </mesh>
        )),
      )}
    </group>
  );
};

// ---------- a generic colour-screen rival (no brand, not any real model): wide, dark, a bright backlit screen ----------
const RMM = 0.001;
export const RIVAL = { w: 200 * RMM, h: 108 * RMM, d: 36 * RMM };
export const Rival3D: React.FC<{ glow: number }> = ({ glow }) => {
  const parts = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(roundRect(RIVAL.w, RIVAL.h, [40 * RMM, 40 * RMM, 46 * RMM, 46 * RMM]), {
      depth: RIVAL.d - 8 * RMM, bevelEnabled: true, bevelThickness: 4 * RMM, bevelSize: 4 * RMM, bevelSegments: 4, curveSegments: 24,
    });
    body.translate(0, 0, -RIVAL.d / 2 + 4 * RMM);
    const plastic = new THREE.MeshStandardMaterial({ color: "#2A2B30", roughness: 0.55 });
    // a bright made-up game scene: sky, hills, a sun, coloured blocks (no characters)
    const screen = canvasTex(256, 192, (g) => {
      const sky = g.createLinearGradient(0, 0, 0, 192);
      sky.addColorStop(0, "#3BA7FF"); sky.addColorStop(1, "#B5E6FF");
      g.fillStyle = sky; g.fillRect(0, 0, 256, 192);
      g.fillStyle = "#FFD23A"; g.beginPath(); g.arc(205, 42, 20, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#3FBF4A"; g.beginPath(); g.moveTo(0, 150);
      for (let x = 0; x <= 256; x += 8) g.lineTo(x, 132 + Math.sin(x / 30) * 14);
      g.lineTo(256, 192); g.lineTo(0, 192); g.fill();
      g.fillStyle = "#2E8F37"; g.fillRect(0, 168, 256, 24);
      ["#FF4F6D", "#FF9A2E", "#8A5CFF", "#FF4F6D"].forEach((c, i) => { g.fillStyle = c; g.fillRect(40 + i * 30, 96 - (i % 2) * 18, 22, 22); });
    });
    const scrMat = new THREE.MeshBasicMaterial({ map: screen, toneMapped: false });
    const bezel = new THREE.MeshStandardMaterial({ color: "#111216", roughness: 0.35 });
    const btn = new THREE.MeshStandardMaterial({ color: "#3C3D44", roughness: 0.5 });
    return { body, plastic, scrMat, bezel, btn };
  }, []);
  // the backlight fades as the batteries drain
  parts.scrMat.color.setScalar(0.08 + 0.92 * glow);
  const z = RIVAL.d / 2 + 0.2 * RMM;
  return (
    <group>
      <mesh geometry={parts.body} material={parts.plastic} castShadow receiveShadow />
      <mesh position={[0, 6 * RMM, z]} material={parts.bezel}>
        <planeGeometry args={[92 * RMM, 74 * RMM]} />
      </mesh>
      <mesh position={[0, 6 * RMM, z + 0.3 * RMM]} material={parts.scrMat}>
        <planeGeometry args={[76 * RMM, 57 * RMM]} />
      </mesh>
      {/* d-pad left, two buttons right */}
      <mesh position={[-70 * RMM, -4 * RMM, z]} material={parts.btn}>
        <boxGeometry args={[26 * RMM, 8 * RMM, 4 * RMM]} />
      </mesh>
      <mesh position={[-70 * RMM, -4 * RMM, z]} material={parts.btn}>
        <boxGeometry args={[8 * RMM, 26 * RMM, 4 * RMM]} />
      </mesh>
      {[[62, -12], [78, 2]].map(([x, y], i) => (
        <mesh key={i} position={[x * RMM, y * RMM, z]} rotation={[Math.PI / 2, 0, 0]} material={parts.btn}>
          <cylinderGeometry args={[7 * RMM, 7 * RMM, 4 * RMM, 24]} />
        </mesh>
      ))}
    </group>
  );
};

// ---------- a park at dusk: trees, a path, a lamp post (f5) ----------
const leafTex = () =>
  canvasTex(256, 256, (g) => {
    speckle(g, 256, 256, "#3E5B28", 9000, ["#2F4A1E", "#4F7032", "#5E8239", "#27401A", "#6D8F42"], [2, 5]);
  });
/** one broadleaf tree: a tapered trunk and a crown of overlapping lumpy blobs */
export const Tree: React.FC<{ h?: number; seedOff?: number }> = ({ h = 7, seedOff = 0 }) => {
  const g = useMemo(() => {
    for (let i = 0; i < seedOff; i++) rnd();
    const blobs = new Array(9).fill(0).map(() => {
      const a = rnd() * Math.PI * 2, r = rnd() * 0.32;
      return { p: [Math.cos(a) * r * h, h * (0.62 + rnd() * 0.25), Math.sin(a) * r * h] as [number, number, number], s: h * (0.2 + rnd() * 0.14) };
    });
    const geo = new THREE.IcosahedronGeometry(1, 3);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      v.multiplyScalar(0.85 + 0.3 * Math.abs(Math.sin(v.x * 7.1 + v.y * 5.3) * Math.cos(v.z * 6.7)));
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return { blobs, geo };
  }, [h, seedOff]);
  const mats = useMemo(() => ({
    leaf: new THREE.MeshStandardMaterial({ map: leafTex(), roughness: 0.95 }),
    bark: new THREE.MeshStandardMaterial({ color: "#4A3A2C", roughness: 1 }),
  }), []);
  return (
    <group>
      <mesh position={[0, h * 0.3, 0]} material={mats.bark} castShadow>
        <cylinderGeometry args={[h * 0.025, h * 0.04, h * 0.6, 10]} />
      </mesh>
      {g.blobs.map((b, i) => (
        <mesh key={i} position={b.p} scale={b.s} geometry={g.geo} material={mats.leaf} castShadow receiveShadow />
      ))}
    </group>
  );
};
export const ParkTrees: React.FC = () => {
  const spots = useMemo(() => {
    const out: { p: [number, number, number]; h: number }[] = [];
    for (let i = 0; i < 26; i++) {
      const x = 4 + rnd() * 60, z = (rnd() - 0.5) * 70;
      if (Math.abs(z) < 4 && x < 25) continue; // keep the view down the path open
      out.push({ p: [x, 0, z], h: 6 + rnd() * 6 });
    }
    // a few behind and beside the bench
    out.push({ p: [-3, 0, -6], h: 8 }, { p: [2, 0, -9], h: 9 }, { p: [-8, 0, 5], h: 7 });
    return out;
  }, []);
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={s.p}>
          <Tree h={s.h} seedOff={i} />
        </group>
      ))}
    </group>
  );
};
/** a gravel path running past the bench, away into the sun */
export const Path: React.FC = () => {
  const mat = useMemo(() => {
    const map = canvasTex(256, 256, (g) => speckle(g, 256, 256, "#8E806E", 14000, ["#7E705F", "#9C8E7B", "#6F6253", "#A89A86"], [1, 2]), [3, 60]);
    return new THREE.MeshStandardMaterial({ map, roughness: 1 });
  }, []);
  return (
    <mesh position={[40, 0.004, 0.9]} rotation={[-Math.PI / 2, 0, 0]} material={mat} receiveShadow>
      <planeGeometry args={[100, 1.4]} />
    </mesh>
  );
};
/** a cast-iron park lamp, already lit */
export const LampPost: React.FC = () => (
  <group>
    <mesh position={[0, 1.6, 0]} castShadow>
      <cylinderGeometry args={[0.035, 0.06, 3.2, 12]} />
      <meshStandardMaterial color="#1E2320" metalness={0.6} roughness={0.5} />
    </mesh>
    <mesh position={[0, 3.32, 0]}>
      <cylinderGeometry args={[0.13, 0.09, 0.3, 6]} />
      <meshStandardMaterial color="#FFE2A8" emissive="#FFC46B" emissiveIntensity={2.2} toneMapped={false} />
    </mesh>
    <mesh position={[0, 3.52, 0]}>
      <coneGeometry args={[0.2, 0.14, 6]} />
      <meshStandardMaterial color="#1E2320" metalness={0.6} roughness={0.5} />
    </mesh>
    <pointLight position={[0, 3.3, 0]} intensity={2.5} distance={7} decay={2} color="#FFC46B" />
  </group>
);

// ---------- the store exhibit (f1b): a lit plinth, a real glass case, shelves of boxed products behind ----------
export const Exhibit: React.FC<{ placard: string[] }> = ({ placard }) => {
  const m = useMemo(() => {
    const tex = canvasTex(640, 300, (g) => {
      g.fillStyle = "#16181D"; g.fillRect(0, 0, 640, 300);
      g.fillStyle = "#D63A14"; g.fillRect(0, 0, 12, 300);
      g.fillStyle = "#F4F1EA";
      g.font = "600 46px Fredoka, sans-serif";
      placard.forEach((l, i) => g.fillText(l, 40, 120 + i * 70));
    });
    return {
      card: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }),
      plinth: new THREE.MeshStandardMaterial({ color: "#26282E", roughness: 0.7 }),
      top: new THREE.MeshStandardMaterial({ color: "#5E3F28", roughness: 0.5 }),
      metal: new THREE.MeshStandardMaterial({ color: "#C9CCD2", metalness: 0.9, roughness: 0.25 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#EAF4FF", transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, specularIntensity: 1, depthWrite: false }),
      plinthGeo: roundedBoxGeometry(0.44, 1.0, 0.44, 0.01),
      topGeo: roundedBoxGeometry(0.46, 0.04, 0.46, 0.01),
    };
  }, [placard]);
  const W = 0.36, H = 0.36;
  const edges: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  return (
    <group>
      <mesh position={[0, -0.54, 0]} material={m.plinth} geometry={m.plinthGeo} castShadow receiveShadow />
      <mesh position={[0, -0.02, 0]} material={m.top} geometry={m.topGeo} receiveShadow />
      {/* the glass case: panes plus thin metal edges you can see */}
      <mesh position={[0, H / 2, 0]} material={m.glass}>
        <boxGeometry args={[W, H, W]} />
      </mesh>
      {edges.map(([sx, sz], i) => (
        <mesh key={i} position={[(sx * W) / 2, H / 2, (sz * W) / 2]} material={m.metal}>
          <boxGeometry args={[0.006, H, 0.006]} />
        </mesh>
      ))}
      {[-1, 1].map((sz) => (
        <mesh key={`t${sz}`} position={[0, H, (sz * W) / 2]} material={m.metal}>
          <boxGeometry args={[W, 0.006, 0.006]} />
        </mesh>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={`u${sx}`} position={[(sx * W) / 2, H, 0]} material={m.metal}>
          <boxGeometry args={[0.006, 0.006, W]} />
        </mesh>
      ))}
      {/* a long soft highlight on the front pane */}
      <mesh position={[0.07, H * 0.55, W / 2 + 0.001]} rotation={[0, 0, 0.5]}>
        <planeGeometry args={[0.025, 0.5]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      {/* the placard on a little stand in front */}
      <mesh position={[0.03, -0.0, W / 2 + 0.05]} rotation={[-0.55, 0, 0]} material={m.card}>
        <planeGeometry args={[0.2, 0.094]} />
      </mesh>
    </group>
  );
};
/** back wall: lit shelves of plain boxed products (no brands), soft in the distance */
export const StoreWall: React.FC = () => {
  const boxes = useMemo(() => {
    const cols = ["#D63A14", "#2B3E8C", "#F2C230", "#3E8E5A", "#E9E4DA", "#8E1F4E", "#2C8BC9"];
    const out: { p: [number, number, number]; s: [number, number, number]; c: string }[] = [];
    for (let row = 0; row < 5; row++)
      for (let x = -3.6; x < 3.6; ) {
        const w = 0.16 + rnd() * 0.14, h = 0.2 + rnd() * 0.12;
        out.push({ p: [x + w / 2, 0.2 + row * 0.5 + h / 2, -3.2], s: [w, h, 0.12], c: cols[Math.floor(rnd() * cols.length)] });
        x += w + 0.02;
      }
    return out;
  }, []);
  return (
    <group>
      <mesh position={[0, 1.4, -3.4]}>
        <planeGeometry args={[12, 5]} />
        <meshStandardMaterial color="#2A2E3A" roughness={0.9} />
      </mesh>
      {[0, 1, 2, 3, 4].map((row) => (
        <group key={row}>
          <mesh position={[0, 0.19 + row * 0.5, -3.2]}>
            <boxGeometry args={[7.6, 0.02, 0.3]} />
            <meshStandardMaterial color="#D9D4CA" roughness={0.6} />
          </mesh>
          {/* a strip light under each shelf */}
          <mesh position={[0, 0.17 + row * 0.5 + 0.5, -3.08]}>
            <boxGeometry args={[7.6, 0.012, 0.01]} />
            <meshBasicMaterial color="#FFE9C4" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {boxes.map((b, i) => (
        <mesh key={i} position={b.p}>
          <boxGeometry args={b.s} />
          <meshStandardMaterial color={b.c} roughness={0.5} emissive={b.c} emissiveIntensity={0.12} />
        </mesh>
      ))}
      <pointLight position={[0, 2.2, -2.2]} intensity={3} distance={6} color="#FFE2B8" />
    </group>
  );
};
