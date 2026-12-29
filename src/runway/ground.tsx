// The rainy coastal runway of the runway-grooves clip (29 Dec 2026): flooded or grooved asphalt that mirrors the sky, runway lights
// (white edges, red centre line in the last 300 m, a red bar across the end), wet grass, a rock edge and the sea; rain and spray.
// METRES inside a scale-S group. The runway runs along x and ENDS at x = 0; the plane lands towards +x.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader, useThree } from "@react-three/fiber";
import { staticFile } from "remotion";
import { ATMO_DEFAULT, Atmo, Ocean, PhotoSky, fbm, hdriSunDir, m2u, useHdri } from "../common/world";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { glowTex, r01, seeded, tex } from "../planetyre/set";
import { Airfield, Lamp } from "../planetyre/airfield";
import { mirrorPass } from "../abs/street";

export const PITCH = 0.038, GROOVE = 0.006; // 6 x 6 mm lines, 38 mm apart (FAA AC 150/5320-12C)
const GL = `float wh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float wn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); } float wf(vec2 p){ return 0.5 * wn(p) + 0.27 * wn(p * 2.1 + 3.1) + 0.15 * wn(p * 4.3 + 7.7) + 0.08 * wn(p * 9.1); }
vec2 rings(vec2 p, float c, float t){ vec2 q = p / c, b = floor(q), o = vec2(0.0); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = b + vec2(float(i), float(j)); float h = wh(g), ph = fract(t * (1.1 + 0.7 * h) + h * 7.0), k = floor(t * (1.1 + 0.7 * h) + h * 7.0); vec2 s = vec2(wh(g + k * 1.7 + 3.0), wh(g + k * 2.3 + 9.0)), d = q - g - s; float r = length(d), e = (r - ph * 0.9) * 22.0; o += (d / max(r, 0.02)) * sin(e) * exp(-e * e * 0.10) * (1.0 - ph) * (1.0 - ph); } return o; }
float grI(float x, float p, float w){ return floor(x / p) * w + min(mod(x, p), w); }`;
/** paint of a runway, 50 m per repeat over 60 m of width */
const paintTex = () => tex(2048, 2048, (g) => {
  const x = (m: number) => (m / 50) * 2048, y = (z: number) => ((z + 30) / 60) * 2048, r = seeded(615); g.clearRect(0, 0, 2048, 2048); g.fillStyle = "rgba(230,232,230,0.95)"; g.fillRect(x(0), y(-0.45), x(30), y(0.45) - y(-0.45)); for (const s of [-1, 1]) g.fillRect(0, y(s * 21.6) - 15, 2048, 30);
  for (const z of [-3.9, 3.9]) for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(10,10,12,${0.04 + r() * 0.07})`; g.fillRect(0, y(z + (r() - 0.5) * 2.4), 2048, 1 + r() * 4); }
  g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.4})`; g.fillRect(r() * 2048, r() * 2048, 2 + r() * 14, 1 + r() * 2); }
});
let PAINT: THREE.Texture | null = null;
export type WetProps = { S: number; t: number; size?: [number, number]; at?: [number, number, number]; shift?: number; /** 0..1 speed blur along x */ blur?: number; /** lines cut across */ groove?: boolean; /** 0 = just wet, 1 = standing water everywhere */ flood?: number; paint?: boolean; color?: string; gloss?: number; concrete?: boolean; rain?: number; mirror?: boolean; /** fine ground mesh around this x: needed as soon as something lies only millimetres above the ground */ mid?: number; /** lines only from this x on (ground metres, moves with shift) */ from?: number };
/** The ground as a grid that is fine around x = mid. One rectangle of 2.6 km gets its depth slightly wrong in GitHub's software graphics, and then the
 *  ground covers things that lie a few millimetres above it, in single frames (30 Dec: the water in the lines blinked off, a dark band crossed the lines). */
const groundMesh = (size: [number, number], at: [number, number, number], mid?: number) => {
  if (mid === undefined) { const g = new THREE.PlaneGeometry(size[0], size[1], 1, 1); g.rotateX(-Math.PI / 2); return g; }
  const cut = (lo: number, hi: number, c: number, first: number, k: number) => { const v = new Set<number>([lo, hi]); for (const s of [-1, 1]) for (let d = 0, st = first; d < hi - lo; d += st, st *= k) { const x = c + s * d; if (x > lo + 1e-3 && x < hi - 1e-3) v.add(x); } return [...v].sort((a, b) => a - b); };
  const xs = cut(-size[0] / 2, size[0] / 2, mid - at[0], 0.5, 1.12), zs = cut(-size[1] / 2, size[1] / 2, -at[2], 0.5, 1.12), pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], w = xs.length;
  for (const z of zs) for (const x of xs) { pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / size[0] + 0.5, 0.5 - z / size[1]); }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
};
export const Wet: React.FC<WetProps> = ({ S, t, size = [2600, 60], at = [-1300, 0, 0], shift = 0, blur = 0, groove = false, flood = 1, paint = true, color = "#63666C", gloss = 1, concrete = false, rain = 1, mirror = true, from = -1e6, mid }) => {
  const [d, n] = useLoader(THREE.TextureLoader, concrete ? [staticFile("textures/concrete_floor_03_diff_2k.jpg"), staticFile("textures/concrete_floor_03_nor_gl_2k.jpg")] : [staticFile("textures/asphalt_04_diff_1k.jpg"), staticFile("textures/asphalt_04_nor_gl_1k.jpg")]);
  const { mesh, u } = useMemo(() => {
    PAINT = PAINT ?? paintTex(); PAINT.wrapS = THREE.RepeatWrapping;
    const u = { uShift: { value: 0 }, uT: { value: 0 }, uS: { value: S }, uBlur: { value: 0 }, uGr: { value: 0 }, uFl: { value: 1 }, uGloss: { value: 1 }, uRain: { value: 1 }, uPt: { value: paint ? 1 : 0 }, uG0: { value: -1e6 }, tPaint: { value: PAINT }, tMir: { value: null as THREE.Texture | null }, uMir: { value: new THREE.Matrix4() } };
    const dd = d.clone(), nn = n.clone(); for (const q of [dd, nn]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 12; q.needsUpdate = true; } dd.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: dd, normalMap: nn, color, roughness: 0.6, metalness: 0 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRd; varying vec4 vMir; uniform mat4 uMir; uniform float uS;").replace("#include <project_vertex>", "#include <project_vertex>\n vec4 wpR = modelMatrix * vec4(transformed, 1.0); vMir = uMir * wpR; vRd = wpR.xz / uS;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vRd; varying vec4 vMir; uniform sampler2D tMir, tPaint; uniform float uShift, uT, uBlur, uGr, uFl, uGloss, uRain, uPt, uG0; float pudK, grC; vec2 rpG; ${GL}`)
        .replace("#include <map_fragment>", `vec2 rd = vRd + vec2(-uShift, 0.0); vec2 rb = vec2(rd.x / (1.0 + 30.0 * uBlur), rd.y); float ft = length(fwidth(vRd));
  pudK = mix(smoothstep(0.50, 0.60, wf(rb * vec2(0.30, 0.85) + 11.0)) * 0.6 * step(uGr, 0.5), 1.0, uFl * (1.0 - 0.8 * uGr * step(uG0, rd.x)));
  vec3 as = texture2D(map, rb / 2.6).rgb; as = mix(as, texture2D(map, rb / 13.8 + 0.37).rgb, 0.35); diffuseColor.rgb *= as * (0.62 + 0.5 * wf(rb * 0.35));
  if (uPt > 0.5) { vec4 pt = texture2D(tPaint, vec2(rd.x / 50.0, 0.5 - vRd.y / 60.0)); diffuseColor.rgb = mix(diffuseColor.rgb, pt.rgb * 0.95, pt.a * (0.72 + 0.28 * wn(rb * 14.0)) * step(abs(vRd.y), 30.0)); }
  diffuseColor.rgb *= mix(0.62, 0.42, pudK);
  float wx = max(fwidth(vRd.x) * (1.0 + 60.0 * uBlur), 1e-5); grC = uGr * step(uG0, rd.x) * step(abs(vRd.y), 20.8) * (grI(rd.x + 1000.008 + wx * 0.5, ${PITCH}, ${GROOVE}) - grI(rd.x + 1000.008 - wx * 0.5, ${PITCH}, ${GROOVE})) / wx; diffuseColor.rgb *= 1.0 - 0.80 * grC;
  float rf = uRain * (1.0 - smoothstep(0.008, 0.05, ft)); rpG = rf > 0.01 ? (rings(rb, 0.20, uT) + 0.7 * rings(rb + 5.3, 0.13, uT * 1.13)) * rf : vec2(0.0); rpG += (vec2(wn(rb * 5.0 + uT * 1.3), wn(rb * 5.0 + 31.0 - uT * 1.1)) - 0.5) * 0.5;`)
        .replace("#include <normal_fragment_maps>", `vec3 tnR = texture2D(normalMap, rb / 2.6).xyz * 2.0 - 1.0; vec3 wN = normalize(vec3(mix(tnR.x * 0.7, rpG.x * 0.16, pudK), 1.0, mix(-tnR.y * 0.7, rpG.y * 0.16, pudK))); normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.50, 0.10, pudK);")
        .replace("#include <opaque_fragment>", `{ vec3 vd = normalize(vViewPosition); vec3 upR = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float ct = clamp(dot(vd, upR), 0.0, 1.0); float fr = 0.03 + 0.97 * pow(1.0 - ct, 4.2); vec2 mu = vMir.xy / vMir.w;
  vec2 rip = rpG * 0.010 * pudK + tnR.xy * 0.018 * (1.0 - pudK); float sp = mix(0.055, 0.012 + 0.02 * uRain * smoothstep(0.004, 0.05, ft), pudK); vec3 mc = vec3(0.0); float tw = 0.0; float jt = wh(gl_FragCoord.xy * 0.37) - 0.5;
  for (int i = 0; i < 9; i++) { float k = (float(i) - 4.0 + jt) / 4.0; float w = exp(-k * k * 1.6); mc += w * texture2D(tMir, mu + rip + vec2(k * sp * 0.10, k * sp)).rgb; tw += w; } mc = min(mc / tw, vec3(2.2));
  float am = clamp(fr * mix(0.60, 1.0, pudK) * 1.35 * uGloss * (1.0 - 0.8 * grC), 0.0, 0.92); outgoingLight = outgoingLight * (1.0 - 0.75 * am) + mc * am; }\n#include <opaque_fragment>`);
    };
    const g = groundMesh(size, at, mid); const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.position.set(...at);
    if (mirror) { const p = mirrorPass(mesh); u.tMir.value = p.rt.texture; u.uMir.value = p.mtx; mesh.onBeforeRender = (r, sc, c) => p.run(r as THREE.WebGLRenderer, sc as THREE.Scene, c); } else u.uGloss.value = 0;
    return { mesh, u };
  }, [d, n, size.join(), at.join(), color, paint, mirror, mid]);
  u.uShift.value = shift; u.uT.value = t; u.uBlur.value = blur; u.uGr.value = groove ? 1 : 0; u.uFl.value = flood; u.uRain.value = rain; u.uG0.value = from; if (mirror) u.uGloss.value = gloss; return <primitive object={mesh} />;
};

// ---------------- sky and light ----------------
export type SkyProps = { S: number; /** the sun lamp stands 40 m away; 24 leaves out things flying overhead */ shadowNear?: number; look?: [number, number, number]; shadowR?: number; exposure?: number; env?: number; sun?: number; fog?: number; yaw?: number; seaY?: number; /** compass direction of the break in the clouds (radians, PI = behind the landing plane) and how strong it is */ az?: number; warm?: number };
export const stormAtmo = (seaY = -4.6): Atmo => ({ ...ATMO_DEFAULT, seaY: m2u(seaY), sun: new THREE.Vector3(-0.35, 0.6, 0.3).normalize(), horizon: "#77848F", haze: "#7C8894", zenith: "#2B3441", rho: 3e-4, scaleH: m2u(900) });
/** low, torn storm clouds with a paler strip along the horizon (drawn over the photo sky, which still lights the scene) */
const Clouds: React.FC<{ t: number; yaw: number; az: number; warm: number }> = ({ t, yaw, az, warm }) => {
  const { camera } = useThree(); const m = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uY: { value: 0 }, uA: { value: new THREE.Vector2(-1, 0) }, uW: { value: 1 } }, side: THREE.BackSide, depthWrite: false,
    vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999);\n#include <logdepthbuf_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec3 vD; uniform float uT, uY, uW; uniform vec2 uA; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(0.8, -0.6, 0.6, 0.8); for (int i = 0; i < 6; i++) { s += a * n(p); p = r * p * 2.03 + 7.1; a *= 0.5; } return s; }
void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0), c = cos(uY), q = sin(uY); vec2 e = mat2(c, -q, q, c) * d.xz, p = e / (y + 0.16) * 0.95 + vec2(uT * 0.012, 3.0); float w = fb(p * 0.8 + 11.0), k = fb(p + 1.7 * w), f = fb(p * 2.6 + 2.2 * k);
  float v = smoothstep(0.28, 0.72, k * 0.75 + f * 0.30); vec3 lo = vec3(0.026, 0.036, 0.050), mi = vec3(0.095, 0.122, 0.155), hi = vec3(0.250, 0.295, 0.345); vec3 col = v < 0.5 ? mix(lo, mi, v * 2.0) : mix(mi, hi, v * 2.0 - 1.0); col *= mix(1.0, 0.72, smoothstep(0.25, 0.9, y));
  float hz = exp(-y * 7.5); col = mix(col, vec3(0.205, 0.250, 0.300), hz * 0.88); float az = max(dot(normalize(d.xz + 1e-5), uA), 0.0), sg = pow(az, 7.0) * uW; float gap = smoothstep(0.30, 0.62, fb(vec2(atan(d.z, -d.x) * 5.0, y * 26.0 - 2.0) + 4.0)); col += vec3(1.15, 0.56, 0.22) * sg * (exp(-y * 17.0) * (0.22 + 0.95 * gap) + exp(-y * 6.0) * v * 0.13); col += vec3(0.13, 0.07, 0.035) * pow(az, 2.0) * uW * exp(-y * 6.0); if (d.y < 0.0) col = mix(vec3(0.150, 0.185, 0.225), vec3(0.42, 0.27, 0.17), sg * 0.8); gl_FragColor = vec4(col, 1.0);\n#include <logdepthbuf_fragment>\n#include <colorspace_fragment>\n}` }), []); m.uniforms.uT.value = t; m.uniforms.uY.value = yaw; m.uniforms.uA.value.set(Math.cos(az), Math.sin(az)); m.uniforms.uW.value = warm; return <mesh position={camera.position.toArray()} material={m} renderOrder={-9} frustumCulled={false}><sphereGeometry args={[1.9e5, 48, 32]} /></mesh>;
};
export const StormSky: React.FC<SkyProps & { t?: number }> = ({ S, look = [0, 0, 0], shadowR = 9, exposure = 0.50, env = 0.50, sun = 2.4, fog = 0.0034, yaw = 0.4, seaY = -4.6, t = 0, az = Math.PI + 0.22, warm = 1, shadowNear = 1 }) => {
  const info = useHdri("city"); void hdriSunDir(info, yaw); const p = new THREE.Vector3(...look).addScaledVector(new THREE.Vector3(Math.cos(az), 0.36, Math.sin(az)).normalize(), 40);
  return (<><PhotoSky atmo={stormAtmo(seaY)} name="citySky" envName="city" yaw={yaw} env={env} exposure={exposure} /><Clouds t={t} yaw={yaw} az={az} warm={warm} /><fogExp2 attach="fog" args={["#74808E", fog / S]} />
    <group scale={S}><directionalLight position={p.toArray()} intensity={sun * warm} color="#FFB877" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-shadowR} shadow-camera-right={shadowR} shadow-camera-top={shadowR} shadow-camera-bottom={-shadowR} shadow-camera-near={shadowNear} shadow-camera-far={90} shadow-bias={-0.0006} shadow-normalBias={0.02} onUpdate={(l) => { l.target.position.set(...look); l.parent?.add(l.target); l.target.updateMatrixWorld(); }} /><hemisphereLight args={["#A6B8C8", "#40464C", 0.50]} /></group></>);
};

// ---------------- lights, land, sea ----------------
const G = (c: string, o = 0.9) => new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
/** all runway lights. `shift` slides the row past a standing plane; `end` = metres from x = 0 to the red bar (null: no end in sight) */
export const Lights: React.FC<{ shift?: number; blur?: number; end?: number | null; from?: number; to?: number }> = ({ shift = 0, blur = 0, end = 0, from = -900, to = 0 }) => {
  const m = useMemo(() => ({ w: G("#FFF0CF"), r: G("#FF2A1C"), c: G("#FF3A28", 0.85), b: new THREE.MeshStandardMaterial({ color: "#B8912A", roughness: 0.6 }), wl: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFF3D8").multiplyScalar(3), toneMapped: false }), rl: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FF2A18").multiplyScalar(3.2), toneMapped: false }) }), []);
  const mod = (x: number, p: number) => ((x % p) + p) % p, out: React.ReactNode[] = [], k = 1 + 2.2 * blur;
  for (let x = Math.floor(from / 60) * 60; x <= to; x += 60) for (const s of [-1, 1]) { const q = x + (shift ? mod(shift, 60) : 0); out.push(<group key={`e${x}${s}`} position={[q, 0, s * 24]}><mesh material={m.b} position={[0, 0.13, 0]}><cylinderGeometry args={[0.07, 0.1, 0.26, 10]} /></mesh><mesh material={m.wl} position={[0, 0.32, 0]}><sphereGeometry args={[0.09, 12, 8]} /></mesh><sprite material={m.w} position={[0, 0.34, 0]} scale={[2.6 * k, 2.6, 1]} /></group>); }
  for (let x = Math.floor(from / 30) * 30; x < to; x += 30) { const q = x + (shift ? mod(shift, 30) : 0); out.push(<group key={`c${x}`} position={[q, 0.03, 0.9]}><mesh material={m.rl} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.07, 14]} /></mesh><sprite material={m.c} position={[0, 0.06, 0]} scale={[1.5 * k, 1.1, 1]} /></group>); }
  if (end !== null) for (let i = 0; i < 16; i++) { const z = -22.5 + i * 3; out.push(<group key={`r${i}`} position={[end, 0, z]}><mesh material={m.b} position={[0, 0.10, 0]}><cylinderGeometry args={[0.09, 0.12, 0.2, 10]} /></mesh><mesh material={m.rl} position={[0, 0.27, 0]}><sphereGeometry args={[0.13, 14, 10]} /></mesh><sprite material={m.r} position={[0, 0.29, 0]} scale={[3.4, 3.4, 1]} /></group>); }
  return <group>{out}</group>;
};
const Grass: React.FC<{ x0: number; x1: number; shift: number; gap: number; cut?: boolean }> = ({ x0, x1, shift, gap, cut }) => {
  const [d, n] = useLoader(THREE.TextureLoader, [staticFile("textures/grass_ground_diff_2k.jpg"), staticFile("textures/grass_ground_nor_gl_2k.jpg")]), L = x1 - x0;
  const mk = useMemo(() => (w: number, h: number) => { const dd = d.clone(), nn = n.clone(); for (const q of [dd, nn]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(w / 4, h / 4); q.anisotropy = 8; q.needsUpdate = true; } dd.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: dd, normalMap: nn, color: "#6D7A58", roughness: 0.75 }); }, [d, n]), a = useMemo(() => mk(L, 400), [mk, L]), b = useMemo(() => mk(gap, 60), [mk, gap]);
  const s = ((shift % 4) + 4) % 4; return (<group>{(cut ? [1] : [-1, 1]).map((q) => <mesh key={q} material={a} position={[(x0 + x1) / 2 + s, -0.03, q * 230]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[L, 400]} /></mesh>)}{gap > 0 && <mesh material={b} position={[gap / 2, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[gap, 60]} /></mesh>}</group>);
};
/** the rock wall between the grass and the sea */
const Rocks: React.FC<{ x: number }> = ({ x }) => {
  const ims = useMemo(() => [0, 1, 2].map((q) => { const g0 = new THREE.IcosahedronGeometry(1, 16); g0.deleteAttribute("uv"); g0.deleteAttribute("normal"); const g = mergeVertices(g0, 1e-4), p = g.attributes.position, v = new THREE.Vector3(), cuts = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(r01(i + q * 20) - 0.5, r01(i * 3 + q * 20 + 1) - 0.5, r01(i * 5 + q * 20 + 2) - 0.5).normalize()), col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let R = 1.05; for (const c of cuts) { const d = v.dot(c); if (d > 0.1) R = Math.min(R, (0.70 + 0.12 * c.x) / d); } const n = fbm(v.x * 3 + 9, v.y * 3 + v.z * 2.1 + q * 7, 5, q), m = fbm(v.x * 14 + 5, v.y * 14 + v.z * 11, 4, q); R *= 0.93 + 0.12 * n + 0.05 * m; p.setXYZ(i, v.x * R, v.y * R * 0.8, v.z * R); const k = 0.45 + 0.75 * m; col.set([k, k, k], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const N = 430, m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#8A8D90", roughness: 0.38, vertexColors: true }), N), o = new THREE.Object3D(), c = new THREE.Color(), r = seeded(88 + q * 31); for (let i = 0; i < N; i++) { const u = r(), s = 0.7 + r() * 0.8; o.position.set(u * 7, -0.55 - u * 4.4, (r() - 0.5) * 120); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(s * 1.25, s, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(0.58, 0.04, (0.45 + r() * 0.4) * (1 - 0.5 * u))); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }), []);
  return <group position={[x, 0, 0]}><mesh position={[3.2, -2.6, 0]} rotation={[0, 0, -0.62]} receiveShadow><boxGeometry args={[9, 0.6, 130]} /><meshStandardMaterial color="#33383B" roughness={0.8} /></mesh>{ims.map((m, i) => <primitive key={i} object={m} />)}</group>;
};
export type CoastProps = SkyProps & Omit<WetProps, "S" | "t" | "size" | "at"> & { t: number; /** the sea starts this far after the red bar; null = endless runway with no sea */ sea?: number | null; lights?: boolean; field?: boolean; children?: React.ReactNode; rainN?: number; wind?: [number, number, number]; rel?: [number, number, number]; rainNear?: number; /** the ground is cut away in front of this z (section shots) */ zcut?: number; splash?: number };
/** the whole wet runway. Endless (shift, blur) for shots that ride with the plane, or ending in the sea at x = 0 + `sea` */
export const Coast: React.FC<CoastProps> = ({ S, t, sea = 15, lights = true, field = true, children, rainN = 1500, wind = [-1.2, -9.5, 0.6], rel, rainNear, zcut, splash, shift = 0, blur = 0, groove, flood, paint, color, gloss, rain = 1, mid, ...sky }) => {
  const L = sea === null ? 1300 : 0;
  return (<><StormSky S={S} t={t} {...sky} />
    {sea !== null && <Ocean atmo={stormAtmo()} time={t * 1.5} deep="#0A1C26" shallow="#24454F" />}
    <group scale={S}><Wet S={S} t={t} size={[2600, zcut === undefined ? 60 : 30 - zcut]} at={[-1300 + L, 0, zcut === undefined ? 0 : (30 + zcut) / 2]} shift={shift} blur={blur} groove={groove} flood={flood} paint={paint} color={color} gloss={gloss} rain={rain} mid={mid} />
      <Grass x0={-2600 + L} x1={sea === null ? 1300 : sea} shift={shift} gap={sea ?? 0} cut={zcut !== undefined} />{sea !== null && <Rocks x={sea} />}
      {lights && <Lights shift={shift} blur={blur} end={sea === null ? null : 0} from={sea === null ? -420 : -900} to={sea === null ? 540 : -30} />}
      {field && <group position={[sea === null ? 0 : -420, 0, 0]}><Airfield t={t} shift={shift} planes={false} /></group>}
      {children}<Rain S={S} t={t} vel={wind} rel={rel} n={rainN} near={rainNear} splash={splash} /></group></>);
};

// ---------------- rain ----------------
/** streaks in a box round the camera, falling along `vel` (m/s, relative to the camera), and small splashes on the ground */
export const Rain: React.FC<{ S: number; t: number; vel: [number, number, number]; /** how the drops look to a moving camera */ rel?: [number, number, number]; n?: number; box?: [number, number, number]; op?: number; floor?: number; splash?: number; w?: number; near?: number }> = ({ S, t, vel, rel, n = 1500, box = [26, 14, 26], op = 0.30, floor = 0, splash = 260, w = 0.0030, near = 0.9 }) => {
  const { camera } = useThree();
  const o = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshBasicMaterial({ color: "#D6E2F2", transparent: true, opacity: op, depthWrite: false, toneMapped: false }), im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.userData.noMirror = true; im.renderOrder = 20;
    const st = tex(128, 128, (c) => { const r = seeded(5); c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineCap = "round"; for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i / 10 - 0.5) * 2.3, l = 26 + r() * 24; c.lineWidth = 2 + r() * 2; c.beginPath(); c.moveTo(64 + Math.cos(a) * 12, 112 + Math.sin(a) * 6); c.lineTo(64 + Math.cos(a) * l, 112 + Math.sin(a) * l * 1.4); c.stroke(); c.beginPath(); c.arc(64 + Math.cos(a) * l * 1.2, 112 + Math.sin(a) * l * 1.65, 2.4, 0, 7); c.fillStyle = "white"; c.fill(); } }); const sg = new THREE.PlaneGeometry(1, 1); sg.translate(0, 0.36, 0); const sm = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: st, color: "#DCE7F5", transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }), Math.max(1, splash)); sm.frustumCulled = false; sm.userData.noMirror = true; sm.renderOrder = 19; return { im, sm }; }, [n, splash, op]);
  const cam = camera.position.clone().divideScalar(S), V = new THREE.Vector3(...(rel ?? vel)), sp = V.length(), len = Math.min(1.3, 0.10 + sp * 0.022), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.clone().normalize()), M = new THREE.Matrix4(), P = new THREE.Vector3(), Z = new THREE.Vector3(), md = (x: number, p: number) => ((x % p) + p) % p;
  for (let i = 0; i < n; i++) { const c = [r01(i * 1.1 + 3) * box[0], r01(i * 2.3 + 7) * box[1], r01(i * 3.7 + 1) * box[2]], u = [0, 1, 2].map((k) => md(c[k] + vel[k] * t * (0.85 + 0.3 * r01(i)) - cam.getComponent(k) + box[k] / 2, box[k]) - box[k] / 2 + cam.getComponent(k)); P.set(u[0], u[1], u[2]); const d = P.distanceTo(cam), hide = P.y - len / 2 < floor || d < near; const k = w * (0.7 + 0.12 * d); Z.set(k, hide ? 0 : len * (0.7 + 0.6 * r01(i * 5)), k); M.compose(P, q, Z); o.im.setMatrixAt(i, M); } o.im.instanceMatrix.needsUpdate = true;
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10])), R = Math.min(11, 1.5 + (cam.y - floor) * 5), fx = -camera.matrixWorld.elements[8], fz = -camera.matrixWorld.elements[10], fl = Math.hypot(fx, fz) || 1;
  for (let i = 0; i < splash; i++) { const T = 0.22, a = t / T + r01(i * 9.1), k = Math.floor(a), u = a - k, px = cam.x + (fx / fl) * R * 0.95 + (r01(i * 3.3 + k * 1.7) - 0.5) * R * 2, pz = cam.z + (fz / fl) * R * 0.95 + (r01(i * 4.9 + k * 2.9) - 0.5) * R * 2, s = (0.028 + 0.035 * r01(i + k)) * (0.35 + 0.9 * u); P.set(px, floor + 0.002, pz); Z.set(s, s * (1 - u * u), s); M.compose(P, yaw, Z); o.sm.setMatrixAt(i, M); } o.sm.instanceMatrix.needsUpdate = true;
  return <><primitive object={o.im} />{splash > 0 && <primitive object={o.sm} />}</>;
};

// ---------------- spray ----------------
let MIST: THREE.Texture | null = null;
/** a puff of water: soft cloud with thousands of fine drops in it */
const mistTex = () => (MIST = MIST ?? tex(256, 256, (g) => { const r = seeded(19); for (let i = 0; i < 40; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 60, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, R = 22 + r() * 42, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, "rgba(255,255,255,0.15)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } for (let i = 0; i < 1100; i++) { const a = r() * 6.3, d = Math.pow(r(), 0.7) * 122; g.fillStyle = `rgba(255,255,255,${0.10 + 0.55 * r() * (1 - d / 126)})`; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 0.5 + r() * 1.2, 0, 7); g.fill(); } }));
export type Jetlet = { at: [number, number, number]; /** m/s of the thrown water */ v: [number, number, number]; spread?: number };
/** water thrown from points, in the frame of the plane; `back` = how fast the air carries it away behind */
export const Plumes: React.FC<{ t: number; from: Jetlet[]; back: number; n?: number; life?: number; size?: number; op?: number; g?: number; color?: string; grow?: number; /** lowest height a puff may sink to */ low?: number; /** the camera (x, y, z) and the distance over which puffs thin out in front of it, so none of them whites out the picture */ clear?: [number, number, number, number] }> = ({ t, from, back, n = 40, life = 0.8, size = 1, op = 0.4, g = 6, color = "#AEBBC8", grow = 1, low = 0, clear }) => {
  const mats = useMemo(() => from.map(() => Array.from({ length: n }, () => new THREE.SpriteMaterial({ map: mistTex(), color, transparent: true, depthWrite: false, opacity: 0 }))), [from.length, n, color]);
  return <group>{from.map((p, q) => mats[q].map((m, i) => { const k = (((t + (i / n) * life + r01(i * 3.1 + q) * life * 0.3) % life) + life) % life, u = k / life, sp = p.spread ?? 0.25, j = (s: number) => (r01(i * s + q * 7.7) - 0.5) * 2 * sp; m.opacity = op * Math.min(1, u * 9) * Math.pow(1 - u, 1.35); m.rotation = r01(i * 7 + q) * 6.3; const s = size * (0.20 + (0.7 + 1.3 * grow) * u) * (0.7 + 0.6 * r01(i * 11 + q)), L = Math.hypot(...p.v);
    const at: [number, number, number] = [p.at[0] + (p.v[0] + j(3) * L) * k - back * k * (0.45 + 0.55 * u), Math.max(low + s * 0.50, p.at[1] + (p.v[1] * (0.65 + 0.7 * r01(i * 13 + q)) + j(5) * L * 0.4) * k - (g / 2) * k * k), p.at[2] + (p.v[2] * (0.7 + 0.5 * r01(i * 17 + q)) + j(7) * L * 0.4) * k];
    if (clear) { const f = Math.max(0, Math.min(1, (Math.hypot(at[0] - clear[0], at[1] - clear[1], at[2] - clear[2]) - s * 0.62) / clear[3])); m.opacity *= f * f * (3 - 2 * f); }
    return <sprite key={`${q}-${i}`} material={m} position={at} scale={[s * 1.25, s, 1]} />; }))}</group>;
};
/** the flying drops themselves, for close shots */
export const Drops: React.FC<{ t: number; from: Jetlet[]; back: number; n?: number; life?: number; r?: number; g?: number }> = ({ t, from, back, n = 160, life = 0.5, r = 0.005, g = 9.8 }) => {
  const im = useMemo(() => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: "#DCEBF5", roughness: 0.05, metalness: 0, transparent: true, opacity: 0.8, envMapIntensity: 1.6 }), n * from.length); m.frustumCulled = false; return m; }, [n, from.length]), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3();
  from.forEach((p, q) => { const L = Math.hypot(...p.v), sp = p.spread ?? 0.3; for (let i = 0; i < n; i++) { const id = q * n + i, a = t / life + r01(id * 1.7), c = Math.floor(a), k = (a - c) * life, j = (s: number) => (r01(id * s + c * 3.1) - 0.5) * 2 * sp * L; P.set(p.at[0] + (p.v[0] + j(3)) * k - back * k, p.at[1] + (p.v[1] + j(5) * 0.6) * k - (g / 2) * k * k, p.at[2] + (p.v[2] + j(7)) * k); const s = r * (0.35 + 1.1 * Math.pow(r01(id * 11), 2)) * (P.y < 0 ? 0 : 1); Z.set(s * 1.3, s, s); M.compose(P, Q, Z); im.setMatrixAt(id, M); } }); im.instanceMatrix.needsUpdate = true; return <primitive object={im} />;
};
/** a lamp bright enough to flare in the lens */
export const Hot: React.FC<{ at: [number, number, number]; size: number; color?: string; k?: number; op?: number }> = ({ at, size, color = "#FFF1D8", k = 3, op = 1 }) => { const m = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(color).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [color, k]); m.opacity = op; return <sprite material={m} position={at} scale={[size, size, 1]} />; };
export { Lamp };
