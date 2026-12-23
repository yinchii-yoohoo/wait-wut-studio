// The derailment, filmed: the simulated bodies (physics/derail.py -> derail.json) dressed with our train, thrown stones,
// dust, ruts and crushed grass. METRES; wrap in <group scale={1/U}>.
import React, { useMemo } from "react";
import * as THREE from "three";
import { fbm, U } from "../common/world";
import DATA from "./derail.json";
import { BogieFrame, CarBody, Wheelset } from "./train";
import { groundAt, groundXZ, mulberry, ROCKS, toSD } from "./track";

type Q = number[]; // x y z qw qx qy qz (simulation axes)
const FR = DATA.frames as Q[][];
const NAMES = DATA.names as string[];
const V0 = DATA.kmh / 3.6;
// the simulation writes its first frame before it has placed anything (all zeros): rebuild it from the second one
FR[0] = FR[1].map((q) => { const p = [...q]; p[0] -= V0 / DATA.fps; return p; });
/** before the simulation starts the train is simply rolling along the straight */
const before = (t: number): Q[] => FR[0].map((q, i) => { const p = [...q]; p[0] += V0 * t; if (/w\d$/.test(NAMES[i])) { const a = (V0 * t) / 0.43 / 2; p[3] = Math.cos(a); p[4] = 0; p[5] = Math.sin(a); p[6] = 0; } return p; });
const at = (t: number): Q[] => {
  if (t < 0) return before(t);
  const u = Math.min(FR.length - 1.001, t * DATA.fps), i = Math.floor(u), f = u - i;
  if (f < 0.01) return FR[i];
  return FR[i].map((a, k) => { const b = FR[i + 1][k]; const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1; const o = a.map((v, n) => v + ((n > 2 ? s : 1) * b[n] - v) * f); const L = Math.hypot(o[3], o[4], o[5], o[6]); for (let n = 3; n < 7; n++) o[n] /= L; return o; });
};
export const CARS = NAMES.filter((n) => n.startsWith("car")).length;
export const bodyPos = (name: string, t: number) => { const q = at(t)[NAMES.indexOf(name)]; return new THREE.Vector3(q[0], q[2], -q[1]); };
const Body: React.FC<{ q: Q; children: React.ReactNode }> = ({ q, children }) => (
  <group position={[q[0], q[2], -q[1]]} quaternion={new THREE.Quaternion(q[4], q[6], -q[5], q[3])}>{children}</group>
);

/** first moment the train's wheels or belly pass within 1.5 m of a spot */
export const crushTime = (() => {
  const idx = NAMES.map((n, i) => [n, i] as const).filter(([n]) => /b\dw\d$/.test(n)).map(([, i]) => i);
  const cells = new Map<string, number>();
  FR.forEach((f, k) => idx.forEach((i) => {
    const x = f[i][0], z = -f[i][1];
    if (Math.abs(toSD(x, z).d) < 1.6) return;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -3; dz <= 3; dz++) {
      const key = `${Math.round(x / 0.5) + dx},${Math.round(z / 0.5) + dz}`;
      if (!cells.has(key)) cells.set(key, k / DATA.fps);
    }
  }));
  return (x: number, z: number) => cells.get(`${Math.round(x / 0.5)},${Math.round(z / 0.5)}`) ?? Infinity;
})();

/** every moment a derailed wheel is ploughing through stones or earth: [frame, x, y, z(up)] in simulation axes */
const PLOUGH: number[][] = (() => {
  const idx = NAMES.map((n, i) => [n, i] as const).filter(([n]) => /b\dw\d$/.test(n)).map(([, i]) => i), out: number[][] = [];
  for (let k = 0; k < FR.length; k += 2) for (const i of idx) {
    const q = FR[k][i], q2 = FR[Math.max(0, k - 2)][i];
    if (Math.hypot(q[0] - q2[0], q[1] - q2[1]) * (DATA.fps / 2) < 2.5) continue;
    // the axle direction (local y) in world axes
    const [w, x, y, z] = [q[3], q[4], q[5], q[6]], ax = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
    for (const s of [-0.7525, 0.7525]) {
      const px = q[0] + ax[0] * s, py = q[1] + ax[1] * s, pz = q[2] + ax[2] * s;
      if (pz - 0.43 - groundXZ(px, -py) < 0.1) out.push([k, px, py, pz - 0.43]);
    }
  }
  return out;
})();
const speedAt = (k: number) => { const a = FR[Math.max(0, k - 2)][0], b = FR[Math.min(FR.length - 1, k + 2)][0]; return [((b[0] - a[0]) * DATA.fps) / 4, (-(b[1] - a[1]) * DATA.fps) / 4]; };
type Bit = { k0: number; path: Float32Array; size: number; soil: boolean; rot: number; spin: number };
/** stones and clods thrown by the wheels: real ballistics with bounces, worked out once */
const makeBits = (): Bit[] => {
  const r = mulberry(77), hits = PLOUGH, out: Bit[] = [];
  const keep = 4200 / Math.max(1, hits.length);
  for (const [k, hx, hy] of hits) {
    if (r() > keep) continue;
    const x0 = hx, z0 = -hy, d = toSD(x0, z0).d, soil = Math.abs(d) > 3.2, [vx, vz] = speedAt(k), v = Math.hypot(vx, vz);
    const n = 1 + Math.floor(r() * 1.6);
    for (let j = 0; j < n; j++) {
      let x = x0 + (r() - 0.5) * 0.3, z = z0 + (r() - 0.5) * 0.3, y = groundXZ(x, z) + 0.03;
      const f = 0.1 + r() * r() * 0.85, up = (0.8 + r() * r() * 5.2) * (v / 22), side = (r() - 0.5) * (2 + r() * 7) * (v / 22);
      let ux = vx * f - (vz / (v + 0.01)) * side, uz = vz * f + (vx / (v + 0.01)) * side, uy = up;
      const N = 120, path = new Float32Array(N * 3); // 4 s at 30 fps
      for (let i = 0; i < N; i++) {
        path.set([x, y, z], i * 3);
        for (let q = 0; q < 4; q++) {
          const dt = 1 / 120;
          uy -= 9.81 * dt; x += ux * dt; y += uy * dt; z += uz * dt;
          const g = groundXZ(x, z) + 0.015;
          if (y < g) { y = g; if (uy < -0.7) { uy *= -(soil ? 0.12 : 0.34); ux *= 0.6; uz *= 0.6; } else { uy = 0; ux *= 0.86; uz *= 0.86; } }
        }
      }
      out.push({ k0: k / DATA.fps, path, size: soil ? 0.025 + r() * r() * 0.1 : 0.02 + r() * 0.03, soil, rot: r() * 6, spin: (r() - 0.5) * 30 });
    }
  }
  return out;
};
const Bits: React.FC<{ t: number }> = ({ t }) => {
  const o = useMemo(() => {
    const bits = makeBits();
    const inst = [0, 1].map((k) => { const m = new THREE.InstancedMesh(ROCKS[k], new THREE.MeshStandardMaterial({ color: k ? "#4A3524" : "#9A938A", roughness: 1 }), Math.max(1, bits.filter((b) => b.soil === !!k).length)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m; });
    return { bits, inst };
  }, []);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = [0, 0];
  for (const b of o.bits) {
    const age = t - b.k0, k = b.soil ? 1 : 0, i = Math.max(0, Math.min(118, age * 30)), a = Math.floor(i), f = i - a, P = b.path;
    const s = age < 0 ? 0 : b.size;
    const p = (n: number) => P[a * 3 + n] * (1 - f) + P[a * 3 + 3 + n] * f;
    const still = Math.abs(P[a * 3 + 4] - P[a * 3 + 1]) < 0.002;
    q.setFromEuler(e.set(b.rot + (still ? 0 : b.spin * age), b.rot * 2, still ? 0 : b.spin * 0.7 * age));
    m.compose(new THREE.Vector3(p(0), p(1), p(2)), q, new THREE.Vector3(s, s, s));
    o.inst[k].setMatrixAt(c[k]++, m);
  }
  o.inst.forEach((x) => (x.instanceMatrix.needsUpdate = true));
  return (<>{o.inst.map((x, i) => <primitive key={i} object={x} />)}</>);
};

const puffTex = (seed: number) => {
  const n = 192, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d")!, im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n) * 2 - 1, v = (y / n) * 2 - 1, r = Math.hypot(u, v);
    const w = fbm(u * 2.2 + seed * 9, v * 2.2, 5, seed);
    const a = Math.max(0, Math.min(1, (1 - r - (0.52 - w) * 1.5) * 1.6)) * Math.max(0, Math.min(1, (1 - r) * 4));
    const sh = 200 + 55 * Math.max(0, Math.min(1, 0.5 - v * 0.6 + (w - 0.5) * 1.6));
    im.data.set([sh, sh, sh, a * 255], (y * n + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
// dust fades out where it touches a car body, so a flat puff never slices the paint with a hard edge
const CAR_INV = { value: new Array(CARS).fill(0).map(() => new THREE.Matrix4()) };
const setCars = (t: number) => { const f = at(t); for (let i = 0; i < CARS; i++) { const q = f[NAMES.indexOf(`car${i}`)]; CAR_INV.value[i].compose(new THREE.Vector3(q[0], q[2], -q[1]), new THREE.Quaternion(q[4], q[6], -q[5], q[3]), new THREE.Vector3(1, 1, 1)).invert(); } };
const softDust = (sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
  sh.uniforms.carInv = CAR_INV;
  sh.vertexShader = sh.vertexShader.replace("void main() {", `varying vec3 vMetre;\nvoid main() {`)
    .replace("#include <logdepthbuf_vertex>", `vMetre = (inverse(viewMatrix) * mvPosition).xyz * float(${U.toFixed(6)});\n#include <logdepthbuf_vertex>`);
  sh.fragmentShader = sh.fragmentShader.replace("void main() {", `varying vec3 vMetre; uniform mat4 carInv[${CARS}];\nvoid main() {`)
    .replace("#include <alphatest_fragment>", `for (int i = 0; i < ${CARS}; i++) { vec3 q = abs((carInv[i] * vec4(vMetre, 1.0)).xyz - vec3(0.0, 0.15, 0.0)) - vec3(9.9, 1.4, 1.35); diffuseColor.a *= smoothstep(0.02, 1.0, length(max(q, 0.0))); }\n#include <alphatest_fragment>`);
};
const Dust: React.FC<{ t: number; amount?: number }> = ({ t, amount = 1 }) => {
  const o = useMemo(() => {
    const r = mulberry(5), hits = PLOUGH, keep = 1300 / Math.max(1, hits.length);
    const puffs = hits.filter(() => r() < keep).map(([k, x, y]) => { const [vx, vz] = speedAt(k), soil = Math.abs(toSD(x, -y).d) > 3.2; return { t0: k / DATA.fps, x, z: -y, vx: vx * (0.25 + r() * 0.35), vz: vz * 0.3 + (r() - 0.5) * 2.4, up: 0.5 + r() * 1.3, s: 0.9 + r() * 1.7, life: 1.8 + r() * 2.2, rot: r() * 6, tex: Math.floor(r() * 3), soil, op: (soil ? 0.62 : 0.55) + r() * 0.35 }; });
    return { puffs, tex: [puffTex(1), puffTex(2), puffTex(3)] };
  }, []);
  setCars(t);
  return (
    <group>
      {o.puffs.map((p, i) => {
        const age = t - p.t0; if (age < 0 || age > p.life) return null;
        const k = age / p.life, g = (1 - Math.exp(-2.2 * age)) / 2.2, size = p.s * (0.7 + 3.4 * Math.sqrt(k));
        return (
          <sprite key={i} position={[p.x + p.vx * g, groundXZ(p.x, p.z) + 0.15 + size * 0.28 + p.up * g, p.z + p.vz * g]} scale={[size, size * 0.85, 1]}>
            <spriteMaterial onBeforeCompile={softDust} map={o.tex[p.tex]} color={p.soil ? "#A98F6C" : "#C9C2B6"} rotation={p.rot + age * 0.2} transparent depthWrite={false} opacity={amount * p.op * Math.min(1, age * 12) * Math.pow(1 - k, 1.4)} />
          </sprite>
        );
      })}
    </group>
  );
};

/** torn earth where wheels ran over the bank */
const Ruts: React.FC<{ t: number }> = ({ t }) => {
  const o = useMemo(() => {
    const hits = PLOUGH.filter(([, x, y]) => Math.abs(toSD(x, -y).d) > 2.95), r = mulberry(8);
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: puffTex(4), color: "#3B2A1B", transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }), Math.max(1, hits.length));
    im.frustumCulled = false; im.receiveShadow = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const ts = hits.map(([k, x, y], i) => {
      const z = -y, h = groundXZ(x, z), e = 0.2;
      n.set(-(groundXZ(x + e, z) - h) / e, 1, -(groundXZ(x, z + e) - h) / e).normalize();
      q.setFromUnitVectors(up, n);
      m.compose(new THREE.Vector3(x, h + 0.02, z), q, new THREE.Vector3(0.6 + r() * 0.3, 1, 0.3 + r() * 0.18));
      im.setMatrixAt(i, m); return k / DATA.fps;
    });
    return { im, ts };
  }, []);
  let c = 0; for (const q of o.ts) { if (q <= t) c++; else break; }
  o.im.count = c;
  return <primitive object={o.im} />;
};

export const DerailTrain: React.FC<{ t: number }> = ({ t }) => {
  const f = at(t);
  return (
    <group>
      {NAMES.map((n, i) => (
        <Body key={n} q={f[i]}>
          {n.startsWith("car") ? <CarBody nose={n === "car0"} tail={n === `car${CARS - 1}`} /> : /w\d$/.test(n) ? <Wheelset /> : <BogieFrame />}
        </Body>
      ))}
    </group>
  );
};
export const DerailFx: React.FC<{ t: number }> = ({ t }) => (<><Ruts t={t} /><Bits t={t} /><Dust t={t} /></>);
export { groundAt };
