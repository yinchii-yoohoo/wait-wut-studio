// Wheels for the train-wheels clip (23 Dec 2026). METRES. Axle along z, wheels at z = +-YW, origin on the axle.
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { fbm } from "../common/world";
import { mulberry, YW } from "./track";

export const T = 0.43; // rolling radius in the middle of the tread
export type WheelSpec = { slope: number; inn: number; out: number; flange: number }; // tread from -inn to +out along the axle; slope = cone; flange = lip height
export const REAL: WheelSpec = { slope: 1 / 16, inn: 0.052, out: 0.075, flange: 0.03 };
/** the same wheel with the slope drawn about 3.5 times steeper, so it can be seen on a phone */
export const SHOW: WheelSpec = { slope: 0.22, inn: 0.1, out: 0.105, flange: 0.05 };
export const PLAIN: WheelSpec = { slope: 0, inn: 0.0675, out: 0.0675, flange: 0 };
/** straight sides plus a lip on the inside edge: the "obvious fix" */
export const LIP: WheelSpec = { slope: 0, inn: 0.062, out: 0.0675, flange: 0.045 };
export const mix = (a: WheelSpec, b: WheelSpec, u: number): WheelSpec => ({ slope: a.slope + (b.slope - a.slope) * u, inn: a.inn + (b.inn - a.inn) * u, out: a.out + (b.out - a.out) * u, flange: a.flange + (b.flange - a.flange) * u });
/** wheel radius at axial position a (+ = outward) */
export const radius = (w: WheelSpec, a: number) => T - w.slope * a;

const lathe = (p: [number, number][], seg = 96) => { const g = new THREE.LatheGeometry(p.map(([a, r]) => new THREE.Vector2(Math.max(r, 1e-4), a)), seg); g.rotateX(Math.PI / 2); return g; };
const treadPts = (w: WheelSpec): [number, number][] => {
  const p: [number, number][] = [];
  if (w.flange > 0.001) {
    const f = w.flange, a0 = -w.inn, r0 = radius(w, a0), b = 0.032;
    for (let i = 0; i <= 10; i++) { const u = (i / 10) * Math.PI; p.push([a0 - b / 2 - (b / 2) * Math.cos(u), r0 + f * (0.55 + 0.45 * Math.sin(u))]); }
    p.push([a0 + 0.004, r0 + f * 0.22], [a0 + 0.012, radius(w, a0 + 0.012) + f * 0.03], [a0 + 0.018, radius(w, a0 + 0.018)]);
  } else p.push([-w.inn, T - 0.005], [-w.inn + 0.005, radius(w, -w.inn)]);
  p.push([w.out - 0.006, radius(w, w.out - 0.006)], [w.out, radius(w, w.out) - 0.006]);
  return p;
};
export const useSteel = () => useMemo(() => ({
  tread: new THREE.MeshStandardMaterial({ color: "#D3D7DB", metalness: 1, roughness: 0.2, side: THREE.DoubleSide }),
  face: new THREE.MeshStandardMaterial({ color: "#7C6A5C", metalness: 0.55, roughness: 0.55, side: THREE.DoubleSide }),
  newFace: new THREE.MeshStandardMaterial({ color: "#59636E", metalness: 0.75, roughness: 0.38, side: THREE.DoubleSide }),
}), []);
/** one wheelset; `rings`: painted bands at the place where each wheel touches the rail [axial left, axial right], 0..1 strength */
export const WheelSet: React.FC<{ spec: WheelSpec; angle?: number; fresh?: boolean; rings?: { l: number; r: number; kl: number; kr: number }; paint?: number }> = ({ spec, angle = 0, fresh, rings, paint = 0 }) => {
  const m = useSteel(), face = fresh ? m.newFace : m.face;
  const key = `${spec.slope.toFixed(4)},${spec.inn.toFixed(4)},${spec.out.toFixed(4)},${spec.flange.toFixed(4)}`;
  const g = useMemo(() => {
    const h = spec.out, i = spec.inn + (spec.flange > 0.001 ? 0.032 : 0), rO = radius(spec, h) - 0.006, rI = spec.flange > 0.001 ? radius(spec, -spec.inn) + spec.flange * 0.55 : T - 0.005;
    return {
      tread: lathe(treadPts(spec)),
      face: lathe([[h, rO], [h, rO - 0.05], [h - 0.035, rO - 0.075], [h - 0.055, 0.24], [h - 0.03, 0.15], [h + 0.02, 0.13], [h + 0.02, 0]]),
      back: lathe([[-i - 0.02, 0], [-i - 0.02, 0.13], [-i + 0.02, 0.15], [-i + 0.04, 0.24], [-i + 0.03, rO - 0.075], [-i, rO - 0.05], [-i, rI]]),
    };
  }, [key]); // eslint-disable-line
  // yellow paint on the lip only, so the eye can follow it
  const lipPaint = useMemo(() => { if (spec.flange < 0.004) return null; const a0 = -spec.inn, b = 0.032, p: [number, number][] = [[a0 - b - 0.0015, T - 0.03]]; for (let i = 0; i <= 12; i++) { const u = (i / 12) * Math.PI; p.push([a0 - b / 2 - (b / 2 + 0.0015) * Math.cos(u), radius(spec, a0) + spec.flange * (0.55 + 0.45 * Math.sin(u)) + 0.0015]); } p.push([a0 + 0.0055, T + spec.flange * 0.22]); p.sort((x, y) => x[0] - y[0]); return lathe(p, 120); }, [key]); // eslint-disable-line
  const ring = (a: number, k: number, col: string) => {
    if (k <= 0.001) return null;
    const w = 0.016, c = [-w, -w * 0.5, 0, w * 0.5, w].map((q) => [a + q, radius(spec, a + q) + 0.002] as [number, number]);
    return <mesh geometry={lathe(c)}><meshBasicMaterial color={col} transparent opacity={k} side={THREE.DoubleSide} toneMapped={false} /></mesh>;
  };
  return (
    <group rotation={[0, 0, -angle]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={face} castShadow receiveShadow><cylinderGeometry args={[0.085, 0.085, 2 * YW + 0.02, 40]} /></mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, 0, s * YW]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <mesh geometry={g.tread} material={m.tread} castShadow receiveShadow />
          <mesh geometry={g.face} material={face} castShadow receiveShadow />
          <mesh geometry={g.back} material={face} castShadow receiveShadow />
          <mesh position={[0, 0, spec.out + 0.05]} rotation={[Math.PI / 2, 0, 0]} material={m.tread} castShadow><cylinderGeometry args={[0.075, 0.075, 0.12, 32]} /></mesh>
          {[0, 1, 2, 3].map((k) => <mesh key={k} position={[Math.cos(k * 1.571) * 0.3, Math.sin(k * 1.571) * 0.3, spec.out - 0.045]} rotation={[Math.PI / 2, 0, 0]} material={m.tread}><cylinderGeometry args={[0.024, 0.024, 0.02, 18]} /></mesh>)}
          {paint > 0.01 && lipPaint ? <mesh geometry={lipPaint} receiveShadow><meshPhysicalMaterial color="#FFB800" roughness={0.42} clearcoat={0.5} transparent={paint < 0.99} opacity={paint} side={THREE.DoubleSide} /></mesh> : null}
          {rings ? (s > 0 ? ring(rings.r, rings.kr, "#FF4F28") : ring(rings.l, rings.kl, "#2F9BFF")) : null}
        </group>
      ))}
    </group>
  );
};

/** two giant tin cans on the same axle: ribbed sides, rolled rims, a ring-pull lid */
export const TinCans: React.FC<{ angle?: number }> = ({ angle = 0 }) => {
  const o = useMemo(() => {
    const L = 0.19, p: [number, number][] = [[-L, T - 0.012], [-L - 0.004, T + 0.006], [-L + 0.012, T + 0.012], [-L + 0.022, T - 0.004]];
    for (let i = 0; i <= 120; i++) { const u = i / 120, a = -L + 0.03 + u * (2 * L - 0.06); const rib = Math.abs(a) < 0.125 ? 0.007 * Math.sin((a / 0.028) * Math.PI * 2) : 0; p.push([a, T - 0.004 + rib]); }
    p.push([L - 0.022, T - 0.004], [L - 0.012, T + 0.012], [L + 0.004, T + 0.006], [L, T - 0.012]);
    const lid = lathe([[L - 0.014, T - 0.012], [L - 0.016, T - 0.05], [L - 0.008, T - 0.058], [L - 0.016, T - 0.068], [L - 0.016, 0.3], [L - 0.01, 0.29], [L - 0.016, 0.28], [L - 0.016, 0]]);
    const tab = new THREE.TorusGeometry(0.055, 0.013, 14, 40); tab.scale(1, 1.25, 1);
    return { can: lathe(p, 140), lid, tab, bar: new RoundedBoxGeometry(0.1, 0.16, 0.016, 4, 0.008),
      tin: new THREE.MeshStandardMaterial({ color: "#D9DCDD", metalness: 1, roughness: 0.24, side: THREE.DoubleSide }), rod: new THREE.MeshStandardMaterial({ color: "#59636E", metalness: 0.75, roughness: 0.38 }) };
  }, []);
  return (
    <group rotation={[0, 0, -angle]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={o.rod} castShadow><cylinderGeometry args={[0.085, 0.085, 2 * YW - 0.3, 40]} /></mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, 0, s * YW]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <mesh geometry={o.can} material={o.tin} castShadow receiveShadow />
          <mesh geometry={o.lid} material={o.tin} castShadow receiveShadow />
          <mesh rotation={[Math.PI, 0, 0]} geometry={o.lid} material={o.tin} />
          <mesh position={[0, 0.2, 0.19]} geometry={o.tab} material={o.tin} castShadow /><mesh position={[0, 0.09, 0.187]} geometry={o.bar} material={o.tin} castShadow />
        </group>
      ))}
    </group>
  );
};

// ---------- paper cups on a little wooden track ----------
export const CUP = { r0: 0.031, r1: 0.046, h: 0.105, gauge: 0.054, Rc: 0.62, x0: -0.42 }; // small end, rim, height, half gauge, bend radius
const cupSlope = (CUP.r1 - CUP.r0) / CUP.h;
export const cupR = (z: number) => CUP.r1 - cupSlope * Math.abs(z);
/** straight, then a bend to the left; distance u along it */
export const toy = (u: number) => { if (u <= 0) return { x: u, z: 0, a: 0 }; const a = u / CUP.Rc; return { x: CUP.Rc * Math.sin(a), z: -CUP.Rc * (1 - Math.cos(a)), a }; };
/** the cups steering themselves: rolling without slipping on both sides (cone kinematics), worked out once */
export const CUPS = (() => {
  const out: { u: number; y: number; psi: number; roll: number }[] = []; const dt = 1 / 480, v = 0.42;
  let u = CUP.x0, y = 0.007, psi = 0, roll = 0;
  const r = CUP.r1 - cupSlope * CUP.gauge, k = cupSlope / (r * CUP.gauge);
  for (let i = 0; i < 480 * 5; i++) {
    out.push({ u, y, psi, roll });
    const kap = u > 0 ? 1 / CUP.Rc : 0;
    // y + = outside of the bend (right); psi + = nose turned to the right of the track
    psi += v * (kap - k * y) * dt - 0.9 * psi * dt; y += v * psi * dt; u += v * dt; roll += (v / r) * dt;
  }
  return out;
})();
const woodTex = (seed: number, base: [number, number, number]) => {
  const W = 1024, H = 256, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!, im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const warp = fbm(x / 260 + seed, y / 60, 3, seed) * 3.2, ring = 0.5 + 0.5 * Math.sin((y / 17 + warp * 3.4) * 2.1), fib = fbm(x / 90, y / 2.2, 3, seed + 3);
    const v = 0.78 + 0.2 * ring * 0.8 + (fib - 0.5) * 0.42;
    im.data.set([base[0] * v, base[1] * v, base[2] * v, 255], (y * W + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
};
export const CupTable: React.FC<{ t: number }> = ({ t }) => {
  const o = useMemo(() => {
    const r = mulberry(6);
    const rail = (side: number) => { // a round stick, bent along the track
      const pts = new Array(90).fill(0).map((_, i) => { const u = -0.62 + (i / 89) * 1.5, p = toy(u); return new THREE.Vector3(p.x + Math.sin(p.a) * side * CUP.gauge, 0, p.z + Math.cos(p.a) * side * CUP.gauge); });
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.0055, 14);
    };
    const cup = lathe([[-0.001, CUP.r1 - 0.004], [0, CUP.r1 + 0.0012], [0.003, CUP.r1 + 0.0012], [0.0045, CUP.r1 - 0.0006], [CUP.h - 0.002, CUP.r0], [CUP.h, CUP.r0 - 0.001], [CUP.h, CUP.r0 - 0.003], [CUP.h - 0.006, CUP.r0 - 0.0035], [CUP.h - 0.006, 0]], 80);
    const tape = lathe([[-0.013, CUP.r1 + 0.0004 - 0.013 * cupSlope + 0.0014], [-0.004, CUP.r1 + 0.0022], [0.004, CUP.r1 + 0.0022], [0.013, CUP.r1 + 0.0004 - 0.013 * cupSlope + 0.0014]], 80);
    const planks = new Array(9).fill(0).map((_, i) => { const m = woodTex(i + 1, [158 + r() * 18, 134 + r() * 14, 106 + r() * 12]); m.repeat.set(0.5, 1); m.offset.set(r(), 0); return new THREE.MeshStandardMaterial({ map: m, roughness: 0.62, bumpMap: m, bumpScale: 0.6 }); });
    const pale = woodTex(20, [226, 196, 150]); pale.repeat.set(6, 0.4);
    return { rails: [rail(1), rail(-1)], cup, tape, planks, plank: new RoundedBoxGeometry(3.2, 0.036, 0.145, 4, 0.006),
      stick: new THREE.MeshStandardMaterial({ map: pale, roughness: 0.55 }), sl: new RoundedBoxGeometry(0.02, 0.008, 0.17, 3, 0.003),
      paper: new THREE.MeshStandardMaterial({ color: "#F3EFE6", roughness: 0.72, side: THREE.DoubleSide }), band: new THREE.MeshStandardMaterial({ color: "#D9482A", roughness: 0.5, side: THREE.DoubleSide }),
      stripe: lathe([[0.05, cupR(0.05) + 0.0005], [0.058, cupR(0.058) + 0.0005]], 80), marks: [0, 1, 2].map((k) => { const g = new THREE.LatheGeometry([0.022, 0.034, 0.046].map((a) => new THREE.Vector2(cupR(a) + 0.0006, a)), 10, k * 2.094, 0.5); g.rotateX(Math.PI / 2); return g; }), stripeM: new THREE.MeshStandardMaterial({ color: "#1E3A6E", roughness: 0.6, side: THREE.DoubleSide }) };
  }, []);
  const q = CUPS[Math.max(0, Math.min(CUPS.length - 1, Math.round(t * 480)))], p = toy(q.u);
  const rr = cupR(CUP.gauge - q.y), rl = cupR(CUP.gauge + q.y), tilt = Math.atan2(rr - rl, 2 * CUP.gauge); // the side on the fatter part stands higher
  const top = 0.0055;
  return (
    <group>
      {o.planks.map((m, i) => <mesh key={i} geometry={o.plank} material={m} position={[0.1, -0.018 - 0.0135, (i - 4) * 0.152]} castShadow receiveShadow />)}
      {[-0.35, 0.95].map((x) => <mesh key={x} position={[x, -0.42, 0]} material={o.planks[0]} castShadow><boxGeometry args={[0.09, 0.74, 1.1]} /></mesh>)}
      {new Array(17).fill(0).map((_, i) => { const k = toy(-0.58 + i * 0.09); return <mesh key={i} geometry={o.sl} material={o.stick} position={[k.x, -0.0095, k.z]} rotation={[0, k.a, 0]} castShadow receiveShadow />; })}
      {o.rails.map((g, i) => <mesh key={i} geometry={g} material={o.stick} castShadow receiveShadow />)}
      <group position={[p.x + Math.sin(p.a) * q.y, top + (rr + rl) / 2, p.z + Math.cos(p.a) * q.y]} rotation={[0, p.a - q.psi, 0]}>
        <group rotation={[-tilt, 0, 0]}><group rotation={[0, 0, -q.roll]}>
          {[1, -1].map((s) => <group key={s} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><mesh geometry={o.cup} material={o.paper} castShadow receiveShadow /><mesh geometry={o.stripe} material={o.stripeM} />{o.marks.map((g, k) => <mesh key={k} geometry={g} material={o.band} />)}</group>)}
          <mesh geometry={o.tape} material={o.band} castShadow />
        </group></group>
      </group>
    </group>
  );
};
