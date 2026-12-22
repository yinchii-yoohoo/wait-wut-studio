// Props for the plane door clip (21 Dec 2026), all in metres in the A320neo frame (nose +x, up +y, left -z).
import React, { useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CAB, rbox, wallZ } from "./cabin";
import { DOOR } from "./door";

const r01 = (s: number) => {
  let x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, t: number) => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};

export const DOOR_C = new THREE.Vector3((DOOR.x0 + DOOR.x1) / 2, (DOOR.y0 + DOOR.y1) / 2, wallZ((DOOR.y0 + DOOR.y1) / 2, -1, CAB.r));

const softTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c);
    return t;
  };
})();

// ---------- decompression (disaster) ----------
/** where loose things go: into the hole, then out and back along the fuselage (the slipstream) */
const streamPath = (p0: THREE.Vector3, u: number, seed: number) => {
  // u: 0..1 progress (accelerating); first 70%: to the door, then out and aft
  const hole = DOOR_C.clone().add(new THREE.Vector3((r01(seed) - 0.5) * 0.6, (r01(seed + 1) - 0.5) * 0.9, 0));
  if (u < 0.7) {
    const k = Math.pow(u / 0.7, 2.2);
    const mid = p0.clone().lerp(hole, 0.5).add(new THREE.Vector3(0, 0.25 * r01(seed + 2), 0));
    // quadratic bezier p0 -> mid -> hole
    const a = p0.clone().lerp(mid, k), b = mid.clone().lerp(hole, k);
    return a.lerp(b, k);
  }
  const k = (u - 0.7) / 0.3;
  return hole.clone().add(new THREE.Vector3(-k * k * 14, -k * 2, -k * 3.5));
};

type Flyer = { p0: THREE.Vector3; t0: number; dur: number; kind: number; seed: number; size: number };
const KINDS = [
  { geo: () => new THREE.BoxGeometry(0.21, 0.003, 0.297), color: "#F4F2EC" }, // paper
  { geo: () => rbox(0.42, 0.12, 0.3, 0.05), color: "#2E4E8C" }, // pillow
  { geo: () => new THREE.CylinderGeometry(0.04, 0.03, 0.1, 12), color: "#F7F7F5" }, // cup
  { geo: () => rbox(0.075, 0.155, 0.009, 0.004), color: "#16181C" }, // phone
  { geo: () => rbox(0.45, 0.3, 0.22, 0.04), color: "#3A3F48" }, // bag
  {
    geo: () => {
      const g = new THREE.PlaneGeometry(0.75, 0.55, 18, 14), p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.07 * Math.sin(p.getX(i) * 13) + 0.06 * Math.sin(p.getY(i) * 11 + p.getX(i) * 6));
      g.computeVertexNormals();
      return g;
    },
    color: "#8C2B2B",
  }, // blanket (rumpled)
  { geo: () => new THREE.BoxGeometry(0.15, 0.22, 0.012), color: "#D9C9A3" }, // magazine
];

/** everything loose in the cabin streaming to the hole. t0 = when the door goes */
export const Debris: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => {
  const { flyers, geos, mats } = useMemo(() => {
    const flyers: Flyer[] = [];
    let s = 1;
    const add = (kind: number, n: number, where: () => THREE.Vector3, delay: [number, number]) => {
      for (let i = 0; i < n; i++, s++) {
        flyers.push({ p0: where(), t0: delay[0] + r01(s * 3.1) * (delay[1] - delay[0]), dur: 1.6 + r01(s * 1.7) * 1.8, kind, seed: s, size: 0.85 + r01(s * 5.3) * 0.4 });
      }
    };
    const seatTop = () => new THREE.Vector3(CAB.row1 - 0.2 - Math.floor(r01(s * 2.3) * 4) * CAB.rowPitch, CAB.floor + 0.55 + r01(s) * 0.5, -0.2 - r01(s * 7.7) * 1.4);
    const aisle = () => new THREE.Vector3(12.9 - r01(s * 2.9) * 1.6, CAB.floor + 0.2 + r01(s) * 1.0, (r01(s * 4.1) - 0.5) * 0.6);
    // big soft things fly along the aisle ahead of the front passengers, never through anyone or across the lens
    const front = () => new THREE.Vector3(12.0 + r01(s * 2.9) * 0.7, CAB.floor + 0.75 + r01(s) * 0.5, -0.05 + r01(s * 4.1) * 0.25);
    const bin = () => new THREE.Vector3(CAB.row1 - 0.5 - Math.floor(r01(s * 6.1) * 4) * 1.06, CAB.binBottom + 0.1, -1.05);
    add(0, 110, () => (r01(s * 9.3) > 0.5 ? seatTop() : aisle()), [0.0, 3.0]); // papers
    add(6, 30, seatTop, [0.1, 2.4]); // magazines
    add(1, 5, front, [0.2, 1.1]); // pillows
    add(2, 20, seatTop, [0.05, 1.6]); // cups
    add(3, 8, seatTop, [0.15, 1.0]); // phones
    add(4, 6, bin, [0.35, 1.2]); // bags from the popped bins
    add(5, 2, front, [0.25, 1.1]); // blankets
    const geos = KINDS.map((k) => k.geo());
    const mats = KINDS.map((k) => new THREE.MeshStandardMaterial({ color: k.color, roughness: 0.7, side: THREE.DoubleSide }));
    return { flyers, geos, mats };
  }, []);
  if (t < t0) return null;
  return (
    <group>
      {flyers.map((f, i) => {
        const u = (t - t0 - f.t0) / f.dur;
        if (u <= 0 || u >= 1) return null; // nothing hangs in the air before it is pulled loose
        const p = streamPath(f.p0, u, f.seed);
        const spin = (t - t0 - f.t0) * (4 + r01(f.seed * 9) * 10);
        return (
          <mesh key={i} geometry={geos[f.kind]} material={mats[f.kind]} position={p} rotation={[spin, spin * 0.7 + f.seed, spin * 1.3]} scale={f.size * Math.min(1, 0.2 + u * 14)} castShadow />
        );
      })}
    </group>
  );
};

/** the cabin fogging in an instant (air cooling as the pressure drops), streaming to the hole */
export const Fog: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => {
  const puffs = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        p: new THREE.Vector3(14.6 - r01(i * 3.3) * 9.5, CAB.floor + 0.3 + r01(i * 5.1) * 1.8, (r01(i * 7.9) - 0.5) * 3.0),
        s: 0.9 + r01(i * 2.2) * 1.4,
        d: r01(i * 1.3) * 0.5,
      })),
    [],
  );
  const mats = useMemo(() => puffs.map(() => new THREE.SpriteMaterial({ map: softTex(), color: "#F2F4F6", transparent: true, depthWrite: false, opacity: 0 })), [puffs]);
  if (t < t0) return null;
  const dt = t - t0;
  return (
    <group>
      {puffs.map((q, i) => {
        const a = sm(q.d, q.d + 0.35, dt) * (1 - 0.7 * sm(0.9, 2.6, dt));
        // drift toward the door
        const pull = Math.pow(sm(0, 3, dt - q.d), 1.5);
        const p = q.p.clone().lerp(DOOR_C, pull * 0.55);
        const m = mats[i];
        m.opacity = a * 0.045;
        return <sprite key={i} material={m} position={p} scale={[q.s * (1 + dt * 0.4), q.s * (1 + dt * 0.4), 1]} />;
      })}
    </group>
  );
};

/** oxygen masks dropping from the service units, swinging toward the door */
export const Masks: React.FC<{ t: number; t0: number; rows?: number }> = ({ t, t0, rows = 6 }) => {
  const parts = useMemo(() => {
    const cup = new THREE.CylinderGeometry(0.045, 0.06, 0.07, 16, 1, true);
    const mCup = new THREE.MeshStandardMaterial({ color: "#F2C230", roughness: 0.45, side: THREE.DoubleSide });
    const mTube = new THREE.MeshStandardMaterial({ color: "#E8EEF2", roughness: 0.2, transparent: true, opacity: 0.75 });
    const list: { x: number; z: number; d: number }[] = [];
    for (let r = 0; r < rows; r++)
      for (const side of [-1, 1])
        for (let k = 0; k < 3; k++) list.push({ x: CAB.row1 - 0.55 - r * CAB.rowPitch + (k - 1) * 0.12, z: side * (0.55 + k * 0.42), d: r01(r * 9 + k + side) * 0.25 });
    return { cup, mCup, mTube, list };
  }, [rows]);
  if (t < t0) return null;
  return (
    <group>
      {parts.list.map((q, i) => {
        const dt = t - t0 - q.d;
        if (dt < 0) return null;
        const drop = Math.min(1, dt / 0.35);
        const len = 0.15 + 0.55 * drop;
        // swing toward the hole (forward-left), with flutter
        const sw = sm(0.2, 0.9, dt);
        const toward = DOOR_C.clone().sub(new THREE.Vector3(q.x, CAB.binBottom, q.z)).normalize();
        const ang = 0.9 * sw + Math.sin(dt * 17 + i) * 0.12 * sw;
        const top = new THREE.Vector3(q.x, CAB.binBottom - 0.01, q.z);
        const dir = new THREE.Vector3(toward.x * Math.sin(ang), -Math.cos(ang), toward.z * Math.sin(ang)).normalize();
        const end = top.clone().addScaledVector(dir, len);
        const mid = top.clone().lerp(end, 0.5);
        const q4 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
        return (
          <group key={i}>
            <mesh material={parts.mTube} position={mid} quaternion={q4}>
              <cylinderGeometry args={[0.006, 0.006, len, 6]} />
            </mesh>
            <mesh geometry={parts.cup} material={parts.mCup} position={end} quaternion={q4} />
          </group>
        );
      })}
    </group>
  );
};

/** a drinks cart in the aisle; `slide` 0..1 rolls it forward to the door bay and tips it */
export const Cart: React.FC<{ x: number; slide: number }> = ({ x, slide }) => {
  const { body, mat, trim } = useMemo(
    () => ({
      body: rbox(0.8, 1.0, 0.3, 0.02),
      mat: new THREE.MeshStandardMaterial({ color: "#B9BEC4", roughness: 0.3, metalness: 0.8 }),
      trim: new THREE.MeshStandardMaterial({ color: "#2B2F36", roughness: 0.5 }),
    }),
    [],
  );
  const k = Math.pow(slide, 1.8);
  // straight up the aisle past the first row, and only then across the open front bay toward the door
  const px = x + k * (DOOR_C.x - 0.25 - x), turn = sm(CAB.row1 + 0.45, DOOR_C.x - 0.3, px), pz = -turn * 0.75;
  return (
    <group position={[px, CAB.floor + 0.53, pz]} rotation={[turn * 0.2, turn * 0.7, 0]}>
      <mesh geometry={body} material={mat} castShadow />
      <mesh material={trim} position={[0, 0.48, 0]}>
        <boxGeometry args={[0.82, 0.04, 0.32]} />
      </mesh>
      {[-0.32, 0.32].map((dx) => [-0.1, 0.1].map((dz) => (
        <mesh key={`${dx}${dz}`} material={trim} position={[dx, -0.52, dz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.02, 12]} />
        </mesh>
      )))}
    </group>
  );
};

// ---------- the slide ----------
/** the evacuation slide from door L1's sill to the ground; inflate 0..1 */
export const Slide: React.FC<{ inflate: number; groundY?: number }> = ({ inflate, groundY = 0 }) => {
  const { mat, bed } = useMemo(
    () => ({
      mat: new THREE.MeshStandardMaterial({ color: "#E9B820", roughness: 0.55 }),
      bed: new THREE.MeshStandardMaterial({ color: "#C99A12", roughness: 0.8 }),
    }),
    [],
  );
  if (inflate <= 0.001) return null;
  const sill = new THREE.Vector3(DOOR_C.x, DOOR.y0 - 0.02, wallZ(DOOR.y0, -1, DOOR.rOut) - 0.1);
  const foot = new THREE.Vector3(DOOR_C.x - 0.4, groundY + 0.35, sill.z - 7.2);
  // it bursts out folded and unrolls down to the ground
  const unroll = sm(0, 0.75, inflate), fat = sm(0.1, 1, inflate);
  const end = sill.clone().lerp(foot, unroll);
  // sag while it unrolls: the free end droops
  end.y -= Math.sin(unroll * Math.PI) * 0.8;
  const dir = end.clone().sub(sill);
  const L = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir.clone().normalize());
  const r = 0.07 + 0.13 * fat;
  const w = 1.6;
  return (
    <group position={sill} quaternion={q}>
      {[-1, 1].map((s) => (
        <mesh key={s} material={mat} position={[s * w * 0.5, 0, -L / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[r, r, L, 20]} />
        </mesh>
      ))}
      <mesh material={mat} position={[0, 0, -L]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[r, r, w, 20]} />
      </mesh>
      <mesh material={bed} position={[0, -r * 0.2, -L / 2]} receiveShadow castShadow>
        <boxGeometry args={[w, r * 0.9, L]} />
      </mesh>
      {/* the slide's sliding lanes: two lighter strips */}
      {[-0.38, 0.38].map((x) => (
        <mesh key={x} material={mat} position={[x, r * 0.26, -L / 2]}>
          <boxGeometry args={[0.6, 0.01, L * 0.96]} />
        </mesh>
      ))}
    </group>
  );
};

// ---------- the doorway's stops (fix1) ----------
/** the frame lip around the doorway, just outside the door's edge: the door is bigger than this opening */
export const FrameLip: React.FC<{ glow: number }> = ({ glow }) => {
  const geo = useMemo(() => {
    const hw = (DOOR.x1 - DOOR.x0) / 2, hh = (DOOR.y1 - DOOR.y0) / 2;
    const cx = (DOOR.x0 + DOOR.x1) / 2, cy = (DOOR.y0 + DOOR.y1) / 2;
    // a flat ring on the skin: outer = door outline + 6 cm, inner = door outline - 7 cm (so it overlaps the door edge)
    const ring = (inset: number) => {
      const pts: THREE.Vector2[] = [];
      const w = hw + inset, h = hh + inset, rc = DOOR.rc + inset * 0.5;
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const cxq = Math.cos(a) >= 0 ? w - rc : -(w - rc), cyq = Math.sin(a) >= 0 ? h - rc : -(h - rc);
        pts.push(new THREE.Vector2(cxq + Math.cos(a) * rc, cyq + Math.sin(a) * rc));
      }
      return pts;
    };
    const sh = new THREE.Shape(ring(0.06));
    sh.holes.push(new THREE.Path(ring(-0.07).reverse()));
    const g = new THREE.ShapeGeometry(sh, 4);
    // bend onto the skin
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx, y = p.getY(i) + cy;
      p.setXYZ(i, x, y, wallZ(y, -1, DOOR.rOut + 0.012));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#FF4F28", roughness: 0.45, side: THREE.DoubleSide }), []);
  mat.emissive.set("#FF4F28").multiplyScalar(0.25 + 0.6 * glow);
  return <mesh geometry={geo} material={mat} />;
};

// ---------- the approach lights (problem2) ----------
/** rows of white approach lights on poles, in front of a runway threshold at x = 0 (runway runs +x) */
export const ApproachLights: React.FC<{ x0?: number; n?: number }> = ({ x0 = 0, n = 30 }) => {
  const { bulb, pole } = useMemo(
    () => ({
      bulb: new THREE.MeshBasicMaterial({ color: "#FFF6DA", toneMapped: false }),
      pole: new THREE.MeshStandardMaterial({ color: "#C9CDD2", roughness: 0.6 }),
    }),
    [],
  );
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const x = x0 - 30 - i * 30;
        const wide = i === 10 || i === 20; // crossbars
        const lights = wide ? 13 : 5;
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh material={pole} position={[0, 1, 0]}>
              <cylinderGeometry args={[0.06, 0.08, 2, 8]} />
            </mesh>
            {Array.from({ length: lights }, (_, k) => (
              <mesh key={k} material={bulb} position={[0, 2.05, (k - (lights - 1) / 2) * 1.05]}>
                <sphereGeometry args={[0.16, 10, 8]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

// ---------- six cars on a hoist (fix2) ----------
export const HOIST = { stack: new THREE.Vector3(0, 0, 0), pulleyY: 13.2, hands: new THREE.Vector3(3.4, 1.55, 0.9) };
/** a steel gantry with one pulley; a rope from the man's hands over the pulley down to a cradle holding six stacked
 *  cars. `heave` 0..1: how hard he pulls (the rope goes taut and the gantry creaks; the stack never leaves the ground) */
export const Hoist: React.FC<{ heave: number; Car: React.FC<{ i: number }> }> = ({ heave, Car }) => {
  const { steel, rope, yellow } = useMemo(
    () => ({
      steel: new THREE.MeshStandardMaterial({ color: "#5E6670", roughness: 0.5, metalness: 0.7 }),
      rope: new THREE.MeshStandardMaterial({ color: "#C8B48A", roughness: 0.9 }),
      yellow: new THREE.MeshStandardMaterial({ color: "#E9B820", roughness: 0.55 }),
    }),
    [],
  );
  const H = HOIST.pulleyY;
  const st = HOIST.stack;
  const top = new THREE.Vector3(st.x, 6 * 1.47 + 0.6, st.z); // lifting eye on the cradle top
  const pulley = new THREE.Vector3(st.x + 1.7, H, st.z);
  const hands = HOIST.hands.clone();
  const seg = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, key: string) => {
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return (
      <mesh key={key} material={m} position={a.clone().lerp(b, 0.5)} quaternion={q} castShadow>
        <cylinderGeometry args={[r, r, d.length(), 10]} />
      </mesh>
    );
  };
  const slack = (1 - heave) * 0.25;
  const midSag = hands.clone().lerp(pulley, 0.5).add(new THREE.Vector3(0.2 * slack, -slack, 0));
  return (
    <group>
      {/* gantry: two A-frames joined by a beam along x */}
      {[-2.6, 2.6].map((dz) =>
        [-1, 1].map((sx) => seg(new THREE.Vector3(st.x - 2.8 + (sx < 0 ? 0 : 7), 0, st.z + dz), new THREE.Vector3(st.x + 0.6 + (sx < 0 ? 0 : 2.2), H + 0.6, st.z), 0.12, steel, `leg${dz}${sx}`)),
      )}
      {seg(new THREE.Vector3(st.x - 0.4, H + 0.6, st.z), new THREE.Vector3(st.x + 3.6, H + 0.6, st.z), 0.16, steel, "beam")}
      <mesh material={steel} position={pulley} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.32, 0.07, 10, 28]} />
      </mesh>
      {/* rope: cradle eye -> over the pulley -> down to his hands */}
      {seg(top, new THREE.Vector3(pulley.x - 0.32, pulley.y, pulley.z), 0.025, rope, "r1")}
      {seg(new THREE.Vector3(pulley.x + 0.32, pulley.y, pulley.z), midSag, 0.025, rope, "r2")}
      {seg(midSag, hands, 0.025, rope, "r3")}
      {/* cradle: base pallet, four corner posts, top spreader */}
      <mesh material={yellow} position={[st.x, 0.08, st.z]} castShadow receiveShadow>
        <boxGeometry args={[5.3, 0.16, 2.4]} />
      </mesh>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => seg(new THREE.Vector3(st.x + sx * 2.6, 0, st.z + sz * 1.15), new THREE.Vector3(st.x + sx * 2.6, top.y - 0.2, st.z + sz * 1.15), 0.06, yellow, `p${sx}${sz}`)))}
      <mesh material={yellow} position={[st.x, top.y - 0.2, st.z]}>
        <boxGeometry args={[5.3, 0.14, 2.4]} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} position={[st.x + (r01(i * 3) - 0.5) * 0.12, 0.16 + i * 1.47, st.z]} rotation={[0, (r01(i * 7) - 0.5) * 0.06, 0]}>
          <Car i={i} />
        </group>
      ))}
    </group>
  );
};

// ---------- the section view (fix1) ----------
/** cut the whole scene at height y (metres, scene scale k): everything above is removed, like an architect's section */
/** cut the whole scene: keep what lies on the side of the plane that `normal` points to (n.p + d*k > 0).
 *  Set on the renderer right before every draw (useFrame here only sets renderer state, it animates nothing):
 *  setting it from React effects worked for the first frame of a render chunk and was lost after (21 Dec). */
export const SectionCut: React.FC<{ y: number; k: number; on?: boolean; normal?: [number, number, number] }> = ({ y, k, on = true, normal = [0, -1, 0] }) => {
  const { gl } = useThree();
  const [nx, ny, nz] = normal;
  const planes = useMemo(() => (on ? [new THREE.Plane(new THREE.Vector3(nx, ny, nz), y * k)] : []), [on, nx, ny, nz, y, k]);
  gl.clippingPlanes = planes;
  useFrame(({ gl: g }) => {
    g.clippingPlanes = planes;
  });
  useLayoutEffect(() => {
    gl.clippingPlanes = planes;
    return () => {
      gl.clippingPlanes = [];
    };
  }, [gl, planes]);
  return null;
};

/** the door stops on the fuselage frame: blocks outside the door's edges, overlapping them (the door is wider) */
export const DoorStops: React.FC<{ glow: number; ends?: boolean }> = ({ glow, ends }) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#FF4F28", roughness: 0.45 }), []);
  mat.emissive.set("#FF4F28").multiplyScalar(0.2 + 0.7 * glow);
  const blocks: { x: number; y: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const y = DOOR.y0 + 0.12 + (i / 11) * (DOOR.y1 - DOOR.y0 - 0.24);
    blocks.push({ x: DOOR.x0 + 0.015, y }, { x: DOOR.x1 - 0.015, y });
  }
  if (ends)
    for (let i = 0; i < 9; i++) {
      const x = DOOR.x0 + 0.1 + (i / 8) * (DOOR.x1 - DOOR.x0 - 0.2);
      blocks.push({ x, y: DOOR.y0 + 0.03 }, { x, y: DOOR.y1 - 0.03 });
    }
  return (
    <group>
      {blocks.map((b, i) => {
        const z = wallZ(b.y, -1, DOOR.rOut - 0.035);
        const tilt = Math.asin(Math.min(1, (b.y - CAB.cy) / (DOOR.rOut - 0.035)));
        return (
          <mesh key={i} material={mat} position={[b.x, b.y, z]} rotation={[tilt, 0, 0]}>
            <boxGeometry args={[0.12, 0.15, 0.09]} />
          </mesh>
        );
      })}
    </group>
  );
};

/** air pushing the door outward: blue arrows from the cabin to the door */
export const AirArrows: React.FC<{ t: number; y: number; on: number }> = ({ t, y, on }) => {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#45B4FF", transparent: true, toneMapped: false, depthWrite: false }), []);
  if (on <= 0.01) return null;
  return (
    <group>
      {[-0.3, 0, 0.3].map((dx, i) => {
        const u = ((t * 0.9 + i * 0.33) % 1);
        const z = -0.35 - u * 0.95;
        mat.opacity = on * 0.9;
        return (
          <group key={i} position={[DOOR_C.x + dx, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh material={mat} position={[0, -0.12, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.3, 12]} />
            </mesh>
            <mesh material={mat} position={[0, 0.07, 0]}>
              <coneGeometry args={[0.08, 0.14, 16]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ---------- the landing ----------
/** the puff of blue-white smoke when the main wheels touch; it stays on the runway while the plane rolls on */
export const TyreSmoke: React.FC<{ t: number; t0: number; v: number }> = ({ t, t0, v }) => {
  const puffs = useMemo(
    () => Array.from({ length: 44 }, (_, i) => ({ sd: i % 2 ? 1 : -1, d: r01(i * 2.7) * 0.4, s: 1.0 + r01(i * 4.1) * 1.5, y: r01(i * 6.3), z: (r01(i * 8.9) - 0.5) * 1.6 })),
    [],
  );
  const mats = useMemo(() => puffs.map(() => new THREE.SpriteMaterial({ map: softTex(), color: "#E9EDF2", transparent: true, depthWrite: false, opacity: 0 })), [puffs]);
  return (
    <group>
      {puffs.map((q, i) => {
        const k = t - t0 - q.d;
        if (k <= 0) return null;
        mats[i].opacity = 0.75 * Math.min(1, k * 14) * Math.exp(-k * 1.6);
        // dragged along by the wheels at first, then left behind
        const x = 1.1 - v * (k - 0.12 * (1 - Math.exp(-k / 0.12)));
        const r = q.s * (0.7 + 3.2 * Math.sqrt(k));
        return <sprite key={i} material={mats[i]} position={[x, 0.3 + r * 0.28 + q.y * k * 1.6, q.sd * 3.86 + q.z * (0.4 + k)]} scale={[r * 1.3, r, 1]} />;
      })}
    </group>
  );
};
