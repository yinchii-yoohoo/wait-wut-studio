// Our own test train (23 Dec 2026): a modern electric unit, 20 m cars, no maker's shape or livery. METRES.
// Car origin = body centre (2.325 m above the rail), x forward, y up, z right; same as the simulation bodies.
import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { roundedBoxGeometry } from "../common/three";

export const CZ = 2.325; // body centre above the rail
const HALF = 10;
// half section (z, y above rail), bottom centre to top centre
const HALF_SEC: [number, number][] = [[0, 0.93], [0.7, 0.93], [1.18, 0.95], [1.34, 1.06], [1.4, 1.35], [1.41, 1.9], [1.4, 2.45], [1.36, 2.95], [1.25, 3.33], [1.0, 3.58], [0.6, 3.7], [0, 3.74]];
const section = (() => {
  const full = [...HALF_SEC, ...HALF_SEC.slice(1, -1).reverse().map(([z, y]) => [-z, y] as [number, number])];
  const c = new THREE.CatmullRomCurve3(full.map(([z, y]) => new THREE.Vector3(z, y, 0)), true, "centripetal");
  return c.getSpacedPoints(120).slice(0, 120).map((p) => [p.x, p.y] as [number, number]);
})();
const noseX = (z: number, y: number, rho: number) => {
  const f = y < 1.7 ? 0.22 * Math.pow(Math.max(0, 1.7 - y) / 0.77, 2) : 1.55 * Math.pow((y - 1.7) / 2.04, 1.35);
  return HALF - f - 0.62 * Math.pow(Math.abs(z) / 1.4, 2.4) - 0.34 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(rho, 9))));
};
const bodyGeo = (nose: boolean) => {
  const N = section.length, pos: number[] = [], idx: number[] = [], cy = 2.1;
  const ring = (fn: (z: number, y: number) => [number, number, number]) => { const b = pos.length / 3; section.forEach(([z, y]) => pos.push(...fn(z, y))); return b; };
  const quad = (a: number, b: number) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(a + i, a + j, b + i, a + j, b + j, b + i); } };
  let prev = -1;
  if (nose) {
    const RH = [0.0004, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.78, 0.84, 0.89, 0.93, 0.96, 0.98, 0.992, 1];
    for (const r of RH) { const b = ring((z, y) => { const Z = z * r, Y = cy + (y - cy) * r; return [noseX(Z, Y, r), Y - CZ, Z]; }); if (prev >= 0) quad(prev, b); prev = b; }
    // blend from the nose edge back to a straight section
    for (const k of [0.06, 0.15, 0.3, 0.5, 0.75, 1]) { const b = ring((z, y) => { const x = noseX(z, y, 1); return [x + (7 - x) * k, y - CZ, z]; }); quad(prev, b); prev = b; }
  } else prev = ring((z, y) => [HALF, y - CZ, z]);
  for (let i = 1; i <= 34; i++) { const x0 = nose ? 7 : HALF; const b = ring((z, y) => [x0 + ((-HALF - x0) * i) / 34, y - CZ, z]); quad(prev, b); prev = b; }
  // end caps
  const cap = (x: number, r: number, flip: boolean) => { const c = pos.length / 3; pos.push(x, cy - CZ, 0); for (let i = 0; i < N; i++) { const j = (i + 1) % N; flip ? idx.push(c, r + j, r + i) : idx.push(c, r + i, r + j); } };
  cap(-HALF, prev, false);
  if (!nose) cap(HALF, 0, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = mergeVertices(g, 1e-4);
  m.computeVertexNormals();
  return m;
};

/** paint, glass, doors, lamps: all worked out per pixel from the position on the body, so edges stay sharp in close-ups */
const bodyMat = (nose: boolean) => {
  const m = new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vO;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvO = vec3(position.x, position.y + 2.325, position.z);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vO;
float gRough, gLamp, gRed;
float box(vec2 p, vec2 c, vec2 b, float r){ vec2 q = abs(p-c)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float aa(float d){ float w = fwidth(d)*0.75+1e-5; return 1.-smoothstep(-w,w,d); }
float line(float d, float w){ return aa(abs(d)-w); }
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n1(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
{
  float x = vO.x, y = vO.y, z = vO.z, az = abs(z);
  float side = smoothstep(1.12, 1.2, az);
  vec3 white = vec3(0.86,0.88,0.90), navy = vec3(0.018,0.035,0.11), orange = vec3(0.88,0.055,0.01), glass = vec3(0.012,0.016,0.022);
  vec3 c = white; float ro = 0.32;
  float ns = ${nose ? "1.0" : "0.0"};
  // lower body navy with a thin orange line that sweeps up at the nose
  float lift = ns * 0.55 * smoothstep(5.5, 9.4, x);
  c = mix(c, navy, aa(y - 1.42 - lift*0.4));
  c = mix(c, orange, aa(abs(y - 1.485 - lift*0.4) - 0.045));
  // roof
  c = mix(c, vec3(0.23,0.25,0.27), smoothstep(3.40,3.42,y)); ro = mix(ro, 0.7, smoothstep(3.40,3.42,y));
  // window band
  float x1 = ns > 0.5 ? 6.5 : 9.3;
  float band = aa(box(vec2(x,y), vec2((x1-9.3)*0.5, 2.44), vec2((x1+9.3)*0.5, 0.5), 0.12)) * side;
  c = mix(c, glass, band); ro = mix(ro, 0.05, band);
  float mx = mod(x + 40.0, 1.55) - 0.775;
  c = mix(c, vec3(0.05), band * line(mx, 0.03)); ro = mix(ro, 0.5, band * line(mx, 0.03));
  // faint seats and lit ceiling behind the glass
  float inner = band * smoothstep(1.98,2.0,y);
  c += inner * (vec3(0.05,0.07,0.10) * smoothstep(2.62,2.9,y) + vec3(0.02,0.035,0.07) * aa(box(vec2(mod(x+40.,0.78)-0.39, y), vec2(0.,2.05), vec2(0.22,0.3), 0.1)));
  // two double doors a side
  for (int i = 0; i < 2; i++) {
    float cx = i == 0 ? 4.2 : -4.6;
    float d = box(vec2(x,y), vec2(cx, 2.08), vec2(0.72, 1.06), 0.07);
    float dm = aa(d) * side;
    c = mix(c, orange * 0.92, dm); ro = mix(ro, 0.34, dm);
    float w = min(box(vec2(x,y), vec2(cx-0.35, 2.46), vec2(0.23, 0.52), 0.07), box(vec2(x,y), vec2(cx+0.35, 2.46), vec2(0.23, 0.52), 0.07));
    c = mix(c, glass, aa(w) * side); ro = mix(ro, 0.05, aa(w)*side);
    c = mix(c, vec3(0.015), max(line(d, 0.014), aa(max(abs(x-cx)-0.009, d))) * side);
  }
  // panel joints
  c *= 1. - 0.5 * side * line(mod(x+42.0, 4.0)-2.0, 0.005) * (1.-band) * step(1.55,y) * step(y,3.4);
  gLamp = 0.; gRed = 0.;
  ${nose ? `
  // black visor wrapping round the cab, side cab window included
  float vis = box(vec2(x, y), vec2(11.0, 2.62), vec2(3.55, 0.86), 0.34);
  float vm = aa(vis);
  // a gangway door in the middle of the front with its own window: the front of a train, not of a bus
  float front = step(8.2, x);
  float door = box(vec2(z,y), vec2(0.,2.10), vec2(0.43,0.90), 0.06);
  float mid = front * aa(az - 0.52);
  vm *= 1. - mid * step(y, 3.02);
  c = mix(c, glass, vm); ro = mix(ro, 0.04, vm);
  c = mix(c, orange * 0.92, front * aa(door)); ro = mix(ro, 0.34, front * aa(door));
  float dw = box(vec2(z,y), vec2(0.,2.55), vec2(0.27,0.30), 0.07);
  c = mix(c, glass, front * aa(dw)); ro = mix(ro, 0.05, front * aa(dw));
  c = mix(c, vec3(0.02), front * max(line(door, 0.016), line(dw, 0.014)));
  c = mix(c, vec3(0.02), front * line(az - 0.52, 0.02) * step(1.2,y) * step(y,3.02));
  // frame between the windscreen and the visor
  float ws = max(box(vec2(z,y), vec2(0.,2.62), vec2(1.12,0.72), 0.2), 8.2 - x);
  c = mix(c, vec3(0.03,0.032,0.036), line(ws, 0.012)*vm);
  // LED headlamps
  float lamp = max(box(vec2(az, y - (az-0.9)*0.22), vec2(0.93, 1.60), vec2(0.23, 0.05), 0.045), 8.2 - x);
  float house = max(box(vec2(az, y - (az-0.9)*0.22), vec2(0.93, 1.60), vec2(0.30, 0.105), 0.07), 8.2 - x);
  c = mix(c, vec3(0.01), aa(house)); ro = mix(ro, 0.1, aa(house));
  // third lamp, high in the middle
  float top = max(length(vec2(z, y - 3.40)) - 0.085, 8.0 - x), topH = max(length(vec2(z, y - 3.40)) - 0.13, 8.0 - x);
  c = mix(c, vec3(0.01), aa(topH));
  gLamp = max(aa(lamp), aa(top));
  // dark bumper
  float bump = max(y - 1.16, 8.6 - x);
  c = mix(c, vec3(0.03), aa(bump)); ro = mix(ro, 0.6, aa(bump));` : ""}
  // travel dirt, stronger low down
  float dirt = n1(vec2(x*1.7, y*6.0))*0.5 + n1(vec2(x*7.0, y*14.0))*0.3 + n1(vec2(x*0.5,y*2.))*0.2;
  float dk = smoothstep(2.2, 0.95, y) * 0.34 * dirt + 0.05*dirt;
  c = mix(c, vec3(0.20,0.16,0.12), dk * (1.-gLamp)); ro = mix(ro, 0.8, dk);
  diffuseColor.rgb = c; gRough = ro;
}`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gRough;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vec3(1.0,0.96,0.88) * gLamp * 2.2;");
  };
  m.customProgramCacheKey = () => `trainbody${nose}`;
  return m;
};

const led = () => {
  const c = document.createElement("canvas"); c.width = 512; c.height = 96;
  const g = c.getContext("2d")!; g.fillStyle = "#050505"; g.fillRect(0, 0, 512, 96);
  g.font = "700 66px Inter, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#FFB000"; g.fillText("TEST TRAIN", 256, 50);
  // dot matrix
  g.fillStyle = "rgba(0,0,0,0.55)"; for (let i = 0; i < 512; i += 5) g.fillRect(i, 0, 1.6, 96); for (let j = 0; j < 96; j += 5) g.fillRect(0, j, 512, 1.6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
};
const sideText = () => {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 128;
  const g = c.getContext("2d")!; g.clearRect(0, 0, 1024, 128); g.font = "700 92px Inter, Arial, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = "#0E1530"; g.fillText("TEST TRAIN  01", 20, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
};

const NOSE_G = { a: null as THREE.BufferGeometry | null, b: null as THREE.BufferGeometry | null };
export const CarBody: React.FC<{ nose?: boolean; tail?: boolean }> = ({ nose = false, tail = false }) => {
  const o = useMemo(() => {
    const g = nose ? (NOSE_G.a ??= bodyGeo(true)) : (NOSE_G.b ??= bodyGeo(false));
    return {
      g, m: bodyMat(nose),
      dark: new THREE.MeshStandardMaterial({ color: "#2B2E33", roughness: 0.65, metalness: 0.4 }),
      grey: new THREE.MeshStandardMaterial({ color: "#565B61", roughness: 0.65, metalness: 0.3 }),
      rubber: new THREE.MeshStandardMaterial({ color: "#17181A", roughness: 0.95 }),
      led: new THREE.MeshBasicMaterial({ map: led(), toneMapped: false }),
      txt: new THREE.MeshStandardMaterial({ map: sideText(), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }),
      box: roundedBoxGeometry(1, 1, 1, 0.03, 2),
      roof: new THREE.MeshStandardMaterial({ color: "#7E858C", roughness: 0.7, metalness: 0.2 }),
      unit: (() => { const g = roundedBoxGeometry(3.2, 0.24, 1.7, 0.1, 4); const q = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) { q.setX(i, q.getX(i) * 0.93); q.setZ(i, q.getZ(i) * 0.84); } g.computeVertexNormals(); return g; })(),
    };
  }, [nose]);
  const Y = (y: number) => y - CZ;
  const B = (p: [number, number, number], s: [number, number, number], m = o.dark, k?: string) => <mesh key={k ?? p.join()} position={p} scale={s} geometry={o.box} material={m} castShadow receiveShadow />;
  return (
    <group>
      <mesh geometry={o.g} material={o.m} castShadow receiveShadow />
      {/* underfloor equipment between the bogies */}
      {B([2.6, Y(0.72), 0.55], [2.2, 0.46, 1.25])}{B([0.1, Y(0.7), 0.6], [1.9, 0.5, 1.15], o.grey)}{B([-2.6, Y(0.72), 0.5], [2.4, 0.46, 1.3])}
      {B([1.8, Y(0.72), -0.6], [3.0, 0.46, 1.1], o.grey)}{B([-1.8, Y(0.7), -0.6], [2.6, 0.5, 1.1])}
      {/* roof: air conditioning, pantograph well on the second car */}
      {[nose ? 2.2 : 5.2, -5.2].map((x) => (
        <group key={x} position={[x, Y(3.72), 0]}>
          <mesh geometry={o.unit} material={o.roof} castShadow receiveShadow />
          {[-0.85, 0.85].map((q) => <mesh key={q} position={[q, 0.128, 0]} rotation={[-Math.PI / 2, 0, 0]} material={o.rubber}><circleGeometry args={[0.36, 32]} /></mesh>)}
        </group>
      ))}
      {/* bellows to the next car */}
      {!tail && B([-HALF - 0.33, Y(2.2), 0], [0.68, 2.3, 1.7], o.rubber)}
      {!tail && B([-HALF - 0.35, Y(0.98), 0], [0.9, 0.16, 0.3])}
      {nose && (
        <>
          {/* coupler, lifeguard, wipers, destination display */}
          <mesh position={[9.85, Y(0.86), 0]} rotation={[0, 0, Math.PI / 2]} material={o.dark} castShadow><cylinderGeometry args={[0.13, 0.13, 0.9, 20]} /></mesh>
          {B([10.3, Y(0.86), 0], [0.22, 0.42, 0.42], o.grey)}
          {B([9.2, Y(0.8), 0], [0.4, 0.3, 1.9])}{B([9.25, Y(0.5), 0.75], [0.05, 0.42, 0.16])}{B([9.25, Y(0.5), -0.75], [0.05, 0.42, 0.16])}
          <mesh position={[noseX(0, 3.08, 0.5) + 0.03, Y(3.08), 0]} rotation={[0, Math.PI / 2, 0]}><group /></mesh>
          <group position={[noseX(0, 3.1, 0.5) + 0.02, Y(3.1), 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh rotation={[-0.83, 0, 0]} material={o.led}><planeGeometry args={[1.15, 0.22]} /></mesh>
          </group>
        </>
      )}
      {[1, -1].map((s) => (
        <mesh key={s} position={[0.0, Y(1.72), s * 1.414]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} material={o.txt}><planeGeometry args={[2.4, 0.3]} /></mesh>
      ))}
    </group>
  );
};

/** a wheel's cross-section (axial, radius) turned round the axle; `can` = the plain straight test wheel, no lip, no slope */
export const wheelGeo = (kind: "can" | "cone" = "can") => {
  const T = 0.43, h = 0.0675;
  const tread: [number, number][] = kind === "can" ? [[-h + 0.004, T], [h - 0.004, T]] : [];
  const mk = (p: [number, number][]) => { const g = new THREE.LatheGeometry(p.map(([a, r]) => new THREE.Vector2(r, a)), 72); g.rotateX(Math.PI / 2); return g; };
  return {
    tread: mk([[-h, T - 0.004], ...tread, [h, T - 0.004]]),
    face: mk([[h, T - 0.004], [h, T - 0.055], [h - 0.03, T - 0.075], [h - 0.045, 0.24], [h - 0.02, 0.15], [h + 0.02, 0.13], [h + 0.02, 0.085], [h + 0.02, 0.0001]]),
    back: mk([[-h - 0.02, 0.0001], [-h - 0.02, 0.13], [-h + 0.02, 0.15], [-h + 0.035, 0.24], [-h + 0.03, T - 0.075], [-h, T - 0.055], [-h, T - 0.004]]),
  };
};
let W: ReturnType<typeof wheelGeo> | null = null;
const steel = { tread: null as THREE.Material | null, face: null as THREE.Material | null };
export const Wheelset: React.FC = () => {
  const g = useMemo(() => (W ??= wheelGeo("can")), []);
  const tread = useMemo(() => (steel.tread = new THREE.MeshStandardMaterial({ color: "#D3D7DB", metalness: 1, roughness: 0.2, side: THREE.DoubleSide })), []);
  const face = useMemo(() => (steel.face = new THREE.MeshStandardMaterial({ color: "#7C6A5C", metalness: 0.55, roughness: 0.55, side: THREE.DoubleSide })), []);
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={face} castShadow><cylinderGeometry args={[0.085, 0.085, 2.1, 28]} /></mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, 0, s * 0.7525]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <mesh geometry={g.tread} material={tread} castShadow receiveShadow />
          <mesh geometry={g.face} material={face} castShadow receiveShadow />
          <mesh geometry={g.back} material={face} castShadow receiveShadow />
          {/* four marks so the turning shows */}
          {[0, 1, 2, 3].map((k) => <mesh key={k} position={[Math.cos(k * 1.571) * 0.3, Math.sin(k * 1.571) * 0.3, 0.032]} rotation={[Math.PI / 2, 0, 0]} material={tread}><cylinderGeometry args={[0.022, 0.022, 0.02, 14]} /></mesh>)}
        </group>
      ))}
    </group>
  );
};

/** bogie frame; origin 0.55 m above the rail, axles at x = +-1.25 */
export const BogieFrame: React.FC = () => {
  const o = useMemo(() => ({
    box: roundedBoxGeometry(1, 1, 1, 0.06, 2),
    dark: new THREE.MeshStandardMaterial({ color: "#3A3D42", roughness: 0.55, metalness: 0.5 }),
    spring: new THREE.MeshStandardMaterial({ color: "#C8542E", roughness: 0.45, metalness: 0.3 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#141517", roughness: 0.9 }),
    steel: new THREE.MeshStandardMaterial({ color: "#A9AEB4", roughness: 0.3, metalness: 0.9 }),
  }), []);
  const B = (p: [number, number, number], s: [number, number, number], m: THREE.Material = o.dark) => <mesh key={p.join() + s.join()} position={p} scale={s} geometry={o.box} material={m} castShadow receiveShadow />;
  const spring = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(new Array(61).fill(0).map((_, i) => new THREE.Vector3(Math.cos(i * 0.65) * 0.075, -0.13 + (i / 60) * 0.26, Math.sin(i * 0.65) * 0.075))), 160, 0.016, 7), []);
  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s} position={[0, 0, s * 1.03]}>
          {B([0, 0.02, 0], [1.5, 0.2, 0.17])}
          {B([1.2, 0.15, 0], [1.26, 0.15, 0.17])}{B([-1.2, 0.15, 0], [1.26, 0.15, 0.17])}
          {[1, -1].map((k) => (
            <group key={k} position={[k * 1.25, 0, 0]}>
              {B([0, -0.12, 0.02], [0.32, 0.28, 0.22])}
              <mesh position={[0, -0.12, 0.135]} rotation={[Math.PI / 2, 0, 0]} material={o.steel} castShadow><cylinderGeometry args={[0.1, 0.1, 0.05, 24]} /></mesh>
              <mesh position={[k * -0.27, -0.02, 0]} geometry={spring} material={o.spring} castShadow />
              {B([k * -0.27, -0.17, 0], [0.24, 0.04, 0.2])}
            </group>
          ))}
          <mesh position={[0, 0.25, -0.02]} material={o.rubber} castShadow><cylinderGeometry args={[0.24, 0.27, 0.2, 28]} /></mesh>
          <mesh position={[0.55, 0.18, 0.12]} rotation={[0, 0, 1.25]} material={o.steel}><cylinderGeometry args={[0.03, 0.03, 0.5, 12]} /></mesh>
        </group>
      ))}
      {B([0, 0.04, 0], [0.5, 0.24, 2.0])}{B([1.78, 0.15, 0], [0.1, 0.13, 2.1])}{B([-1.78, 0.15, 0], [0.1, 0.13, 2.1])}
    </group>
  );
};
