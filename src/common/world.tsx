// Semi-realistic outdoor world for aviation clips (17 Dec 2026, after the owner rejected the empty-sky glide v1).
// Everything is made in code (no photos): a sky dome, an ocean shader (waves, sky reflection, sun glitter, shallow water
// and surf around islands), instanced cumulus fields, and heightfield terrain (a snowy massif, a volcanic island with a
// runway). All of it shares one height-based haze (aerial perspective), so far things fade into the horizon like they do
// from a plane. Scene units: 1 unit = U metres (2.6, the same scale as the glide clip's plane).
// Needs a canvas with a logarithmic depth buffer and a far plane of about 4e5 (SceneCanvas far / logDepth props).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader, useThree } from "@react-three/fiber";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { staticFile } from "remotion";

export const U = 2.6; // metres per scene unit
export const m2u = (m: number) => m / U;

// ---------------- noise (JS, for building meshes) ----------------
const hash = (x: number, y: number, s: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const vnoise = (x: number, y: number, s = 0) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm = (x: number, y: number, oct = 5, s = 0) => {
  let n = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < oct; o++) {
    n += amp * vnoise(x * f, y * f, s + o * 17);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return n / norm;
};
const ridged = (x: number, y: number, oct = 6, s = 0) => {
  let n = 0, amp = 0.5, f = 1, norm = 0, w = 1;
  for (let o = 0; o < oct; o++) {
    let r = 1 - Math.abs(vnoise(x * f, y * f, s + o * 31) * 2 - 1);
    r = r * r * w;
    w = Math.min(1, r * 1.6);
    n += amp * r;
    norm += amp;
    amp *= 0.52;
    f *= 2.1;
  }
  return n / norm;
};
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const rnd = (i: number) => hash(i, i * 0.37, 9.1);

// ---------------- shared atmosphere ----------------
export type Atmo = {
  seaY: number; // world y of sea level (units)
  sun: THREE.Vector3; // direction towards the sun
  zenith: string;
  horizon: string;
  haze: string;
  rho: number; // haze density at sea level, per unit
  scaleH: number; // haze scale height, units
  grade?: number; // 0 = today, 1 = "then" (warm, faded)
};
export const ATMO_DEFAULT: Omit<Atmo, "seaY"> = {
  sun: new THREE.Vector3(0.32, 0.47, 0.82).normalize(),
  zenith: "#2C6FCF",
  horizon: "#B4D1EE",
  haze: "#A8C5E3",
  rho: 1.0e-4,
  scaleH: m2u(1800),
  grade: 0,
};

const ATMO_GLSL = /* glsl */ `
uniform vec3 uCam; uniform float uSeaY; uniform float uRho; uniform float uScaleH;
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uHaze; uniform vec3 uSun; uniform float uGrade;
vec3 skyCol(vec3 d){
  float y = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(y, 0.42));
  if (d.y < 0.0) c = mix(uHorizon, uHaze, clamp(-d.y * 8.0, 0.0, 1.0));
  float s = max(dot(d, uSun), 0.0);
  c += vec3(1.0, 0.93, 0.8) * (pow(s, 1500.0) * 8.0 + pow(s, 18.0) * 0.22);
  return c;
}
float optical(vec3 a, vec3 b){
  float ha = max(a.y - uSeaY, 0.0), hb = max(b.y - uSeaY, 0.0);
  float d = distance(a, b);
  float dh = hb - ha;
  if (abs(dh) < 1.0) return uRho * exp(-ha / uScaleH) * d;
  return uRho * uScaleH * d / dh * (exp(-ha / uScaleH) - exp(-hb / uScaleH));
}
vec3 hazed(vec3 col, vec3 p){
  float t = 1.0 - exp(-optical(uCam, p));
  vec3 h = mix(uHaze, skyCol(normalize(p - uCam)), 0.25);
  return mix(col, h, t);
}
vec3 graded(vec3 c){
  if (uGrade <= 0.0) return c;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 warm = vec3(l * 1.08, l * 0.96, l * 0.78);
  return mix(c, warm * 0.95 + 0.03, uGrade * 0.8);
}
`;

const atmoUniforms = () => ({
  uCam: { value: new THREE.Vector3() },
  uSeaY: { value: 0 },
  uRho: { value: 2e-4 },
  uScaleH: { value: 800 },
  uZenith: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uHaze: { value: new THREE.Color() },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uGrade: { value: 0 },
});
const setAtmo = (u: ReturnType<typeof atmoUniforms>, a: Atmo, cam: THREE.Vector3) => {
  u.uCam.value.copy(cam);
  u.uSeaY.value = a.seaY;
  u.uRho.value = a.rho;
  u.uScaleH.value = a.scaleH;
  u.uZenith.value.set(a.zenith);
  u.uHorizon.value.set(a.horizon);
  u.uHaze.value.set(a.haze);
  u.uSun.value.copy(a.sun).normalize();
  u.uGrade.value = a.grade ?? 0;
};

const HEAD_V = /* glsl */ `#include <common>
#include <logdepthbuf_pars_vertex>
`;
const HEAD_F = /* glsl */ `#include <common>
#include <logdepthbuf_pars_fragment>
`;
const TAIL_F = /* glsl */ `#include <logdepthbuf_fragment>
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

// ---------------- sky ----------------
export const Sky: React.FC<{ atmo: Atmo }> = ({ atmo }) => {
  const { camera } = useThree();
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: atmoUniforms(),
        vertexShader: HEAD_V + `varying vec3 vDir; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
        fragmentShader: HEAD_F + ATMO_GLSL + `varying vec3 vDir; void main(){ gl_FragColor = vec4(graded(skyCol(normalize(vDir))), 1.0);
` + TAIL_F + `}`,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  setAtmo(mat.uniforms as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  return (
    <mesh position={camera.position.toArray()} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[2e5, 48, 24]} />
    </mesh>
  );
};

// ---------------- photographed sky (Poly Haven CC0 HDRIs in public/env) ----------------
export const SKIES = {
  clear: "env/kloofendal_43d_clear_puresky_2k.hdr",
  cumulus: "env/kloofendal_48d_partly_cloudy_puresky_4k.hdr",
  dusk: "env/qwantani_dusk_2_puresky_4k.hdr",
  citySky: "env/city_sky_2k.hdr", // the same sky without the horizon
  city: "env/city_bluehour_2k.hdr", // blue hour in a city: cloudy sky, warm lamps (ABS clip)
  sunset: "env/belfast_sunset_puresky_4k.hdr",
} as const;
export type SkyName = keyof typeof SKIES;

type HdrInfo = { tex: THREE.DataTexture; sunU: number; sunV: number };
const HDR_INFO = new Map<string, HdrInfo>();
const hdrInfo = (tex: THREE.DataTexture, key: string): HdrInfo => {
  const hit = HDR_INFO.get(key);
  if (hit) return hit;
  // the sun = the brightest pixel
  const img = tex.image as { data: Float32Array; width: number; height: number };
  let best = -1, bi = 0;
  for (let i = 0; i < img.width * img.height; i++) {
    const l = img.data[i * 4] + img.data[i * 4 + 1] + img.data[i * 4 + 2];
    if (l > best) { best = l; bi = i; }
  }
  const info = { tex, sunU: ((bi % img.width) + 0.5) / img.width, sunV: (Math.floor(bi / img.width) + 0.5) / img.height };
  HDR_INFO.set(key, info);
  return info;
};
/** direction of the photographed sun once the sky is turned by `yaw` (radians) */
export const hdriSunDir = (info: { sunU: number; sunV: number }, yaw: number) => {
  // three's equirect: u = atan(d.z, d.x) / 2pi + 0.5, v = asin(d.y) / pi + 0.5 (flipY: row 0 is the top)
  const phi = (info.sunU - 0.5) * Math.PI * 2 + yaw;
  const el = (0.5 - info.sunV) * Math.PI;
  return new THREE.Vector3(Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi)).normalize();
};
export const useHdri = (name: SkyName) => {
  const tex = useLoader(HDRLoader, staticFile(SKIES[name]), (l) => (l as HDRLoader).setDataType(THREE.FloatType)) as THREE.DataTexture;
  return hdrInfo(tex, name);
};

/**
 * Photographed sky above the horizon (turned by `yaw`), fading into our haze at the horizon; also lights the plane
 * (scene.environment). `deepen` darkens and saturates the zenith for cruise altitude.
 */
export const PhotoSky: React.FC<{ atmo: Atmo; name: SkyName; yaw: number; exposure?: number; env?: number; deepen?: number; procedural?: boolean; /** light the scene with another photo than the one you see */ envName?: SkyName }> = ({ atmo, name, envName, yaw, exposure = 1, env = 0.9, deepen = 0, procedural = false }) => {
  const { camera, gl, scene } = useThree();
  const info = useHdri(name), lit = useHdri(envName ?? name);
  const pm = useMemo(() => {
    // one prefiltered map per WebGL context: every shot has its own canvas, and a map made in another canvas's
    // context renders black there (the plane went grey for part of a shot in the first v3 render)
    let perGl = PMREM_CACHE.get(gl);
    if (!perGl) PMREM_CACHE.set(gl, (perGl = new Map()));
    const key = envName ?? name;
    const hit = perGl.get(key);
    if (hit) return hit;
    lit.tex.mapping = THREE.EquirectangularReflectionMapping;
    const g = new THREE.PMREMGenerator(gl);
    const rt = g.fromEquirectangular(lit.tex).texture;
    g.dispose();
    perGl.set(key, rt);
    return rt;
  }, [gl, lit, name, envName]);
  scene.environment = pm;
  (scene as unknown as { environmentIntensity: number }).environmentIntensity = env;
  (scene as unknown as { environmentRotation: THREE.Euler }).environmentRotation = new THREE.Euler(0, -yaw, 0);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...atmoUniforms(), uMap: { value: info.tex }, uYaw: { value: 0 }, uExp: { value: 1 }, uDeep: { value: 0 }, uProc: { value: 0 } },
        vertexShader: HEAD_V + `varying vec3 vDir; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w;
  // the dome sits at the far plane: rounding put single triangles behind it, a dark hole in the sky for one frame (24 Dec)
  gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999);
#include <logdepthbuf_vertex>
}`,
        fragmentShader: HEAD_F + ATMO_GLSL + `uniform sampler2D uMap; uniform float uYaw; uniform float uExp; uniform float uDeep; uniform float uProc; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float phi = atan(d.z, d.x) - uYaw;
  // wrap round: with a yaw the angle can run past either end of the photo, and the texture clamps (a plain band)
  vec2 uv = vec2(fract(phi / 6.2831853 + 0.5), asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5);
  // explicit level 0: no mip jump at the u seam or the pole (they showed as a wedge and rings looking up)
  vec3 c = textureLod(uMap, uv, 0.0).rgb * uExp;
  if (uProc > 0.5) { gl_FragColor = vec4(graded(skyCol(d)), 1.0);
` + TAIL_F + `return; }
  // higher up the sky is darker and bluer
  float zen = smoothstep(0.05, 0.9, d.y);
  c = mix(c, c * vec3(0.62, 0.74, 1.0), uDeep * zen);
  float hz = 1.0 - smoothstep(0.0, 0.10, d.y);
  vec3 h = d.y < 0.0 ? mix(uHorizon, uHaze, clamp(-d.y * 8.0, 0.0, 1.0)) : uHorizon;
  c = mix(c, h, hz);
  gl_FragColor = vec4(graded(c), 1.0);
` + TAIL_F + `}`,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [info],
  );
  setAtmo(mat.uniforms as unknown as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  mat.uniforms.uYaw.value = yaw;
  mat.uniforms.uExp.value = exposure;
  mat.uniforms.uDeep.value = deepen;
  mat.uniforms.uProc.value = procedural ? 1 : 0;
  return (
    <mesh position={camera.position.toArray()} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[2e5, 64, 32]} />
    </mesh>
  );
};
const PMREM_CACHE = new WeakMap<THREE.WebGLRenderer, Map<string, THREE.Texture>>();

// ---------------- ocean ----------------
export type Shoal = { x: number; z: number; rx: number; rz: number }; // island footprint (units) for shallow water + surf
/** `shift`: the env group's x/z offset (units), so the waves and shoals travel with the clouds and terrain */
export const Ocean: React.FC<{ atmo: Atmo; time: number; shift?: [number, number]; shoals?: Shoal[]; deep?: string; shallow?: string; /** draw the sea over the whole picture (below the horizon) instead of on one giant plane, which some GitHub machines drop for single frames (31 Dec) */ full?: boolean }> = ({
  atmo, time, shift = [0, 0], shoals = [], deep = "#04223D", shallow = "#1F8C98", full = false,
}) => {
  const { camera } = useThree();
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...atmoUniforms(),
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color() },
          uShallow: { value: new THREE.Color() },
          uShoals: { value: new Array(4).fill(0).map(() => new THREE.Vector4(0, 0, 0, 0)) },
          uU: { value: U },
          uShift: { value: new THREE.Vector2() },
          uVp: { value: new THREE.Vector4(0, 0, 1, 1) }, uPr: { value: new THREE.Vector4(1, 1, 0, 0) }, uCw: { value: new THREE.Matrix4() }, uCp: { value: new THREE.Vector3() }, uPy: { value: 0 },
        },
        vertexShader: HEAD_V + `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = ${full ? "vec4(sign(position.xy), 0.0, 1.0)" : "projectionMatrix * viewMatrix * w"};
#include <logdepthbuf_vertex>
}`,
        fragmentShader:
          HEAD_F + ATMO_GLSL +
          /* glsl */ `
varying vec3 vW; uniform vec2 uShift; uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec4 uShoals[4]; uniform float uU; uniform vec4 uVp, uPr; uniform mat4 uCw; uniform vec3 uCp; uniform float uPy;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
// sea surface height (metres): rotated, drifting value-noise octaves from swell (~150 m) down to chop (~2 m)
float seaH(vec2 p, float foot){
  float h = 0.0;
  float f = 1.0 / 150.0;
  float amp = 1.6;
  for (int i = 0; i < 7; i++){
    float a = float(i) * 1.37 + 0.4;
    mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
    float w = 1.0 - smoothstep(0.25 / f, 1.2 / f, foot);
    vec2 q = R * p * f + vec2(uTime * 0.9 * sqrt(f * 6.0), uTime * 0.35 * sqrt(f * 6.0));
    h += amp * w * (vn(q) - 0.5);
    f *= 2.15;
    amp *= 0.42;
  }
  return h;
}
vec2 waves(vec2 p, float foot){
  float e = max(0.4, foot * 0.5);
  float h0 = seaH(p, foot);
  return vec2(seaH(p + vec2(e, 0.0), foot) - h0, seaH(p + vec2(0.0, e), foot) - h0) / e;
}
void main(){
  // where this pixel's ray meets the sea, worked out here: the plane is only two enormous triangles, and rounding across them put the
  // whole sea in front of everything for single frames on some machines (29 Dec)
  vec2 nd = (gl_FragCoord.xy - uVp.xy) / uVp.zw * 2.0 - 1.0; vec3 dv = vec3((nd + uPr.zw) / uPr.xy, -1.0), dw = mat3(uCw) * dv;
  ${full ? "if (dw.y * sign(uPy - uCp.y) <= 0.0) discard;" : ""}
  float far = (uPy - uCp.y) / (abs(dw.y) < 1e-6 ? -1e-6 : dw.y); far = far < 0.0 ? 1e7 : min(far, 1e7); vec3 pW = uCp + dw * far;
  vec2 lp = pW.xz - uShift; // env-local position (units)
  vec2 pm = lp * uU; // metres
  float foot = length(fwidth(pm));
  vec2 g = waves(pm, foot);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = normalize(uCam - pW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  vec3 refl = skyCol(r);
  // shallow water and surf around islands
  float shallowK = 0.0; float surf = 0.0;
  for (int i = 0; i < 4; i++){
    vec4 s = uShoals[i];
    if (s.z <= 0.0) continue;
    vec2 d = (lp - s.xy) / s.zw;
    float e = length(d);
    float jag = (vn(lp * 0.004 + float(i) * 7.0) - 0.5) * 0.10 + (vn(lp * 0.02) - 0.5) * 0.03;
    shallowK = max(shallowK, 1.0 - smoothstep(0.95, 1.22, e + jag));
    surf = max(surf, (1.0 - smoothstep(0.0, 0.035, abs(e + jag - 1.005))) * (0.55 + 0.45 * vn(lp * 0.08 + uTime * 0.3)));
  }
  vec3 body = mix(uDeep, uShallow, shallowK * 0.85);
  float upw = max(dot(n, uSun), 0.0);
  body *= 0.7 + 0.3 * upw;
  vec3 col = mix(body, refl * 0.85, fres);
  // sun glitter: sharp highlights on the wave slopes
  float sp = max(dot(r, uSun), 0.0);
  col += vec3(1.0, 0.95, 0.85) * (pow(sp, 900.0) * 14.0 + pow(sp, 120.0) * 0.6);
  col = mix(col, vec3(0.92, 0.95, 0.97), surf * 0.85);
  col = hazed(col, pW);
  gl_FragColor = vec4(graded(col), 1.0);
` + TAIL_F + `
#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
  gl_FragDepth = log2(1.0 + min(far, 3.9e5)) * logDepthBufFC * 0.5;
#endif
}`,
      }),
    [full],
  );
  const u = mat.uniforms;
  setAtmo(u as unknown as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  u.uTime.value = time;
  (u.uShift.value as THREE.Vector2).set(shift[0], shift[1]);
  u.uDeep.value.set(deep);
  u.uShallow.value.set(shallow);
  for (let i = 0; i < 4; i++) {
    const s = shoals[i];
    (u.uShoals.value as THREE.Vector4[])[i].set(s?.x ?? 0, s?.z ?? 0, s?.rx ?? 0, s?.rz ?? 0);
  }
  // follow the camera in x/z so the plane never ends (the waves are in world space, so they don't slide)
  const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
  return (
    <mesh position={[cx, atmo.seaY, cz]} rotation={[-Math.PI / 2, 0, 0]} material={mat} frustumCulled={false} renderOrder={-5}
      onBeforeRender={(r, _s, c) => { const P = c.projectionMatrix.elements; (r as THREE.WebGLRenderer).getCurrentViewport(u.uVp.value); u.uPr.value.set(P[0], P[5], P[8], P[9]); u.uCw.value.copy(c.matrixWorld); u.uCp.value.setFromMatrixPosition(c.matrixWorld); u.uPy.value = atmo.seaY; mat.uniformsNeedUpdate = true; }}>
      <planeGeometry args={[4e5, 4e5, 1, 1]} />
    </mesh>
  );
};

// ---------------- clouds ----------------
let ATLAS: THREE.CanvasTexture | null = null; // built once per page (each shot's canvas reuses it)
const cloudAtlas = () => (ATLAS ??= makeAtlas());
const makeAtlas = () => {
  const N = 512;
  const c = document.createElement("canvas");
  c.width = c.height = N * 2;
  const ctx = c.getContext("2d")!;
  for (let k = 0; k < 4; k++) {
    const img = ctx.createImageData(N, N);
    const lobes = new Array(11).fill(0).map((_, i) => ({
      x: 0.5 + (rnd(k * 13 + i) - 0.5) * 0.5,
      y: 0.52 + (rnd(k * 29 + i + 3) - 0.5) * 0.3 - 0.05,
      r: 0.1 + rnd(k * 7 + i + 11) * 0.13,
    }));
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const nx = x / N, ny = y / N;
        let body = 0;
        for (const l of lobes) body = Math.max(body, 1 - Math.hypot(nx - l.x, (ny - l.y) * 1.1) / l.r);
        body = Math.min(body, 1 - sstep(0.62, 0.7, ny)); // flat-ish base
        const n = fbm(nx * 9, ny * 9, 5, k * 9);
        const a = sstep(0.02, 0.16, body + (n - 0.5) * 0.3);
        // brightness baked from the top (sun) and cauliflower detail
        const lit = Math.min(1, Math.max(0, 0.55 + (0.5 - ny) * 0.9 + (n - 0.5) * 0.7));
        const i = (y * N + x) * 4;
        img.data[i] = 255 * lit;
        img.data[i + 1] = 255 * lit;
        img.data[i + 2] = 255 * lit;
        img.data[i + 3] = 255 * a;
      }
    ctx.putImageData(img, (k % 2) * N, Math.floor(k / 2) * N);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
};

export type CloudSpec = {
  seed: number;
  count: number; // clouds (each 6-12 puffs)
  center: [number, number]; // x, z of the field (units)
  size: [number, number]; // field size x, z (units)
  base: number; // cloud base above sea (m)
  tops: [number, number]; // min and max cloud depth (m)
  width: [number, number]; // cloud width range (m)
  avoid?: { x: number; z: number; r: number }[]; // keep clear (e.g. the camera's path)
  coverage?: number; // 0..1 threshold of the clustering noise (default 0.42; lower = more cloud)
  clearZ?: number; // keep a corridor |z| < clearZ (units, field space) free: the plane's path
};

const CLOUD_CACHE = new Map<string, { puffs: { p: THREE.Vector3; s: number; shade: number; tex: number; rot: number }[]; clusters: { x: number; z: number; w: number }[] }>();
export const CloudField: React.FC<{ atmo: Atmo; spec: CloudSpec; opacity?: number }> = ({ atmo, spec, opacity = 1 }) => {
  const { camera } = useThree();
  const atlas = useMemo(cloudAtlas, []);
  const data = useMemo(() => {
    const key = JSON.stringify(spec);
    const hit = CLOUD_CACHE.get(key);
    if (hit) return hit;
    const puffs: { p: THREE.Vector3; s: number; shade: number; tex: number; rot: number }[] = [];
    const clusters: { x: number; z: number; w: number }[] = [];
    const s = spec.seed * 101;
    let made = 0, tries = 0;
    while (made < spec.count && tries < spec.count * 6) {
      tries++;
      const x = spec.center[0] + (rnd(s + tries * 3) - 0.5) * spec.size[0];
      const z = spec.center[1] + (rnd(s + tries * 3 + 1) - 0.5) * spec.size[1];
      // clustered: thin out where a low-frequency noise is low (open sky between groups of clouds)
      if (fbm(x * 0.0006, z * 0.0006, 3, spec.seed) < (spec.coverage ?? 0.42)) continue;
      if (spec.avoid?.some((a) => Math.hypot(x - a.x, z - a.z) < a.r)) continue;
      if (spec.clearZ && Math.abs(z) < spec.clearZ) continue;
      made++;
      const w = m2u(spec.width[0] + rnd(s + tries * 5) * (spec.width[1] - spec.width[0]));
      const depth = m2u(spec.tops[0] + rnd(s + tries * 7) * (spec.tops[1] - spec.tops[0]));
      const baseY = m2u(spec.base);
      clusters.push({ x, z, w });
      const n = 8 + Math.floor(rnd(s + tries * 11) * 9);
      for (let k = 0; k < n; k++) {
        const fx = (rnd(s + tries * 13 + k) - 0.5) * w;
        const fz = (rnd(s + tries * 17 + k) - 0.5) * w * 0.8;
        const edge = 1 - Math.min(1, Math.hypot(fx / (w * 0.5), fz / (w * 0.4)));
        const fy = rnd(s + tries * 19 + k) * depth * (0.25 + 0.75 * edge);
        const size = (w * 0.38 + rnd(s + tries * 23 + k) * w * 0.3) * (0.7 + 0.5 * edge);
        puffs.push({ p: new THREE.Vector3(x + fx, baseY + fy + size * 0.18, z + fz), s: size, shade: Math.min(1, fy / Math.max(depth, 1)), tex: Math.floor(rnd(s + k * 3 + tries) * 4), rot: (rnd(s + k + tries * 2) - 0.5) * 0.5 });
      }
    }
    const out = { puffs, clusters };
    CLOUD_CACHE.set(key, out);
    return out;
  }, [spec]);
  const { geo, mat } = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const n = data.puffs.length;
    g.setAttribute("aC", new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); // size, shade, tex, rot
    g.instanceCount = n;
    const mt = new THREE.ShaderMaterial({
      uniforms: { ...atmoUniforms(), uMap: { value: atlas }, uOpacity: { value: 1 } },
      vertexShader:
        HEAD_V +
        /* glsl */ `attribute vec3 aC; attribute vec4 aS; varying vec2 vUv; varying float vShade; varying vec3 vW; varying float vNear;
void main(){
  float c = cos(aS.w), s = sin(aS.w);
  vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
  vec4 mv = modelViewMatrix * vec4(aC, 1.0);
  mv.xy += q * aS.x;
  vW = (modelMatrix * vec4(aC, 1.0)).xyz;
  float t = aS.z;
  vUv = (uv * 0.94 + 0.03 + vec2(mod(t, 2.0), floor(t / 2.0))) * 0.5;
  vShade = aS.y;
  vNear = smoothstep(aS.x * 0.35, aS.x * 1.2, -mv.z); // fade puffs the camera is inside
  gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        HEAD_F + ATMO_GLSL +
        /* glsl */ `uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv; varying float vShade; varying vec3 vW; varying float vNear;
void main(){
  vec4 t = texture2D(uMap, vUv);
  vec2 lt = fract(vUv * 2.0) - 0.5;
  float a = t.a * uOpacity * vNear * (1.0 - smoothstep(0.36, 0.47, length(lt)));
  if (a < 0.01) discard;
  float lit = t.r * (0.55 + 0.45 * vShade);
  vec3 shadow = vec3(0.62, 0.68, 0.78);
  vec3 col = mix(shadow, vec3(1.0, 0.99, 0.96) * 1.05, lit);
  col = hazed(col, vW);
  gl_FragColor = vec4(graded(col), a);
` + TAIL_F + `}`,
      transparent: true,
      depthWrite: false,
    });
    return { geo: g, mat: mt };
  }, [data, atlas]);
  setAtmo(mat.uniforms as unknown as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  mat.uniforms.uOpacity.value = opacity;
  // back-to-front by distance from the camera (the env group may be offset: use world positions via the parent later)
  const order = useMemo(() => new Array(data.puffs.length).fill(0).map((_, i) => i), [data]);
  const cam = camera.position;
  // cloud shadows on the sea: soft dark ellipses, offset away from the sun
  const shadow = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const n = data.clusters.length;
    const a = new Float32Array(n * 4);
    data.clusters.forEach((c, i) => a.set([c.x, c.z, c.w * 1.25, rnd(i + spec.seed) * 3], i * 4));
    g.setAttribute("aD", new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = n;
    const mt = new THREE.ShaderMaterial({
      uniforms: { ...atmoUniforms(), uOff: { value: new THREE.Vector2() }, uOpacity: { value: 1 } },
      vertexShader:
        HEAD_V +
        `attribute vec4 aD; uniform vec2 uOff; varying vec2 vP; varying vec3 vW; void main(){ vP = position.xz * 2.0; float c = cos(aD.w), s = sin(aD.w);
  vec2 q = vec2(position.x * c - position.z * s, position.x * s + position.z * c) * vec2(aD.z, aD.z * 0.75);
  vec4 w = modelMatrix * vec4(aD.x + q.x + uOff.x, 0.0, aD.y + q.y + uOff.y, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        HEAD_F + ATMO_GLSL +
        `uniform float uOpacity; varying vec2 vP; varying vec3 vW;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
void main(){ float r = length(vP) + (vn(vP * 2.5 + vW.xz * 0.001) - 0.5) * 0.7; float a = (1.0 - smoothstep(0.1, 0.95, r)) * 0.24 * uOpacity * exp(-optical(uCam, vW)); if (a < 0.005) discard; gl_FragColor = vec4(0.0, 0.03, 0.06, a);
#include <logdepthbuf_fragment>
}`,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    return { g, mt };
  }, [data, spec.seed]);
  setAtmo(shadow.mt.uniforms as unknown as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  const base = m2u(spec.base);
  (shadow.mt.uniforms.uOff.value as THREE.Vector2).set((-atmo.sun.x / atmo.sun.y) * base, (-atmo.sun.z / atmo.sun.y) * base);
  shadow.mt.uniforms.uOpacity.value = opacity;
  return (
    <>
      <mesh geometry={shadow.g} material={shadow.mt} frustumCulled={false} renderOrder={-4} />
      <SortedPuffs geo={geo} mat={mat} data={data.puffs} order={order} cam={cam} />
    </>
  );
};

const SortedPuffs: React.FC<{
  geo: THREE.InstancedBufferGeometry;
  mat: THREE.ShaderMaterial;
  data: { p: THREE.Vector3; s: number; shade: number; tex: number; rot: number }[];
  order: number[];
  cam: THREE.Vector3;
}> = ({ geo, mat, data, order, cam }) => {
  // the mesh sits in the env group; sort in that group's space using a ref to its world matrix
  const ref = React.useRef<THREE.Mesh>(null);
  const local = new THREE.Vector3().copy(cam);
  if (ref.current?.parent) {
    ref.current.parent.updateMatrixWorld(true);
    ref.current.parent.worldToLocal(local);
  }
  const d = data.map((x) => x.p.distanceToSquared(local));
  order.sort((a, b) => d[b] - d[a]);
  const aC = geo.getAttribute("aC") as THREE.InstancedBufferAttribute;
  const aS = geo.getAttribute("aS") as THREE.InstancedBufferAttribute;
  order.forEach((idx, i) => {
    const x = data[idx];
    aC.setXYZ(i, x.p.x, x.p.y, x.p.z);
    aS.setXYZW(i, x.s, x.shade, x.tex, x.rot);
  });
  aC.needsUpdate = true;
  aS.needsUpdate = true;
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
};

// ---------------- terrain ----------------
export type TerrainKind = "massif" | "island" | "dunes" | "hills";
type TerrainSpec = { kind: TerrainKind; size: [number, number]; res: [number, number]; seed?: number };

const C3 = (h: string) => new THREE.Color(h);
const PAL = {
  snow: C3("#F2F5F8"),
  snowShade: C3("#C9D3DE"),
  rock: C3("#5D5853"),
  rockDark: C3("#3E3B39"),
  scree: C3("#8A7F73"),
  grassHi: C3("#7C8A4E"),
  field1: C3("#4E8A3A"),
  field2: C3("#6E9E45"),
  field3: C3("#3D6E30"),
  forest: C3("#3B5E2E"),
  lava: C3("#2E2B2A"),
  sand: C3("#B9A98A"),
  town: C3("#D9D2C6"),
  roof: C3("#B5654A"),
};

/** heights in metres for a point (x, z in metres, relative to the terrain centre) */
const heightAt = (kind: TerrainKind, x: number, z: number, seed: number) => {
  if (kind === "dunes") {
    // long barchan-like ridges across the wind, flat where the camp stands (within ~80 m of the centre)
    const warp = fbm(x / 900, z / 900, 3, seed) * 900;
    const ridge = Math.pow(0.5 + 0.5 * Math.sin((x + warp) / 140 + fbm(x / 400, z / 400, 3, seed + 2) * 2.5), 3);
    const big = fbm(x / 1600, z / 1600, 4, seed + 4);
    const flat = sstep(80, 260, Math.hypot(x, z));
    return 49.5 + flat * (ridge * 22 * (0.5 + big) + big * 18);
  }
  if (kind === "hills") {
    // rolling farmland either side of a road along x (flat within ~40 m of z = 0); coloured like the island's fields
    const flat = sstep(45, 220, Math.abs(z));
    const roll = fbm(x / 1800, z / 1800, 5, seed) * 160 + ridged(x / 4200, z / 4200, 4, seed + 3) * 120;
    return 49.6 + flat * roll;
  }
  if (kind === "massif") {
    const r = Math.hypot(x, z * 1.25);
    const main = Math.pow(Math.max(0, 1 - r / 26000), 1.7);
    const rid = ridged(x / 9000, z / 9000, 7, seed);
    const range = ridged(x / 22000 + 3.1, z / 7000, 6, seed + 5) * Math.exp(-Math.pow(z / 16000, 2));
    let h = 3800 + main * 5000 * (0.55 + 0.45 * rid) + range * 500 + fbm(x / 3000, z / 3000, 5, seed + 2) * 350;
    // summit lifted to the real height
    h += Math.exp(-Math.pow(r / 2600, 2)) * 900;
    return h;
  }
  // island: an elongated volcanic island with a flat strip for the runway
  const wx = x + (fbm(x / 9000, z / 9000, 3, seed + 7) - 0.5) * 5000, wz = z + (fbm(x / 9000 + 4, z / 9000, 3, seed + 8) - 0.5) * 4000;
  const e = Math.hypot(wx / 14500, wz / 8800);
  const coast = e + (fbm(x / 5000, z / 5000, 5, seed) - 0.5) * 0.42 + (fbm(x / 1100, z / 1100, 4, seed + 3) - 0.5) * 0.1;
  const land = 1 - sstep(0.93, 1.0, coast);
  // Santa Barbara-like caldera in the west, smaller cones east, ridged gullies on the slopes
  const r1 = Math.hypot(x + 7500, z - 1200);
  const cone1 = Math.exp(-Math.pow(r1 / 3600, 2)) * 950 - Math.exp(-Math.pow(r1 / 900, 2)) * 220;
  const cone2 = Math.exp(-Math.pow(Math.hypot(x - 1500, z + 1500) / 2600, 2)) * 520;
  const cone3 = Math.exp(-Math.pow(Math.hypot(x + 1500, z - 3200) / 1800, 2)) * 380;
  const gully = ridged(x / 2600, z / 2600, 5, seed + 6);
  let h = land * (40 + 200 * fbm(x / 4000, z / 4000, 5, seed + 1) + (cone1 + cone2 + cone3) * (0.8 + 0.35 * gully)) - (1 - land) * 60;
  // runway platform (east end of the island, runway along x)
  // the flat strip runs from 4.5 km before the west threshold (the approach) to 600 m past the east end
  const x0 = RUNWAY.x - RUNWAY.len / 2 - 4500, x1 = RUNWAY.x + RUNWAY.len / 2 + 600;
  const rw = Math.max(Math.abs(x - (x0 + x1) / 2) / ((x1 - x0) / 2), Math.abs(z - RUNWAY.z) / 1100);
  const flat = 1 - sstep(0.85, 1.25, rw);
  h = h * (1 - flat) + 55 * flat;
  return h;
};

/** runway on the island (metres, relative to the island centre); Lajes is about 3,300 m long */
export const RUNWAY = { x: 8200, z: 2600, len: 3300, wid: 60 };

const buildTerrain = ({ kind, size, res, seed = 1 }: TerrainSpec) => {
  const [W, D] = size;
  const [nx, nz] = res;
  const g = new THREE.PlaneGeometry(m2u(W), m2u(D), nx, nz);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const hs = new Float32Array(pos.count);
  // the massif's summit is set to Everest's height (8,849 m); everything above the 3,800 m plateau scales with it
  const h0 = kind === "massif" ? heightAt(kind, 0, 0, seed) : 0;
  const k = kind === "massif" ? (8849 - 3800) / (h0 - 3800) : 1;
  for (let i = 0; i < pos.count; i++) {
    const xm = pos.getX(i) * U, zm = pos.getZ(i) * U;
    let h = heightAt(kind, xm, zm, seed);
    if (kind === "massif") h = Math.min(8849, 3800 + (h - 3800) * k);
    hs[i] = h;
    pos.setY(i, m2u(h));
  }
  g.computeVertexNormals();
  const nrm = g.attributes.normal as THREE.BufferAttribute;
  const cols: number[] = [];
  const field: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const xm = pos.getX(i) * U, zm = pos.getZ(i) * U;
    const h = hs[i];
    const ny = nrm.getY(i);
    const steep = 1 - ny;
    const n = fbm(xm / 700, zm / 700, 4, seed + 9);
    if (kind === "dunes") {
      c.set("#C9A578").lerp(new THREE.Color("#E2C597"), sstep(0.0, 0.25, nrm.getX(i) * 0.6 + 0.3) * 0.7).lerp(new THREE.Color("#A9845A"), n * 0.35);
    } else if (kind === "massif") {
      if (h > 4600) c.copy(PAL.scree).lerp(PAL.rock, sstep(0.1, 0.4, steep) * 0.8 + n * 0.2);
      else c.copy(PAL.grassHi).lerp(PAL.scree, n);
      if (steep > 0.4) c.lerp(PAL.rockDark, sstep(0.4, 0.7, steep) * 0.85);
    } else {
      if (h < 4) c.copy(PAL.lava);
      else if (h < 14) c.copy(PAL.sand).lerp(PAL.lava, 0.5);
      else {
        // stone-walled pastures (drawn per pixel in the shader where aField = 1)
        c.copy(PAL.field1);
        let f = 1;
        const fl = 420 + (n - 0.5) * 300;
        // woods on the high ground come in patches with pasture between, never one solid dark cap
        const woods = sstep(fl, fl + 200, h) * sstep(0.38, 0.62, fbm(xm / 900, zm / 900, 4, seed + 11));
        if (woods > 0) { c.lerp(PAL.forest, woods * 0.85); f *= 1 - woods; }
        if (steep > 0.25) { c.lerp(PAL.rockDark, sstep(0.25, 0.6, steep) * 0.7); f *= 1 - sstep(0.25, 0.5, steep); }
        field[i] = f;
        // small towns near the coast
        const town = fbm(xm / 2500, zm / 2500, 3, seed + 4);
        if (h < 140 && town > 0.6 && hash(Math.floor(xm / 60), Math.floor(zm / 60), 3) > 0.45)
          c.copy(hash(Math.floor(xm / 60), Math.floor(zm / 60), 5) > 0.5 ? PAL.town : PAL.roof);
      }
    }
    cols.push(c.r, c.g, c.b);
    field[i] = field[i] ?? 0;
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.setAttribute("aField", new THREE.Float32BufferAttribute(field, 1));
  return g;
};

const TERRAIN_CACHE = new Map<string, THREE.BufferGeometry>();
export const Terrain: React.FC<{ atmo: Atmo; spec: TerrainSpec; position: [number, number, number] }> = ({ atmo, spec, position }) => {
  const { camera } = useThree();
  const geo = useMemo(() => {
    const key = JSON.stringify(spec);
    let g = TERRAIN_CACHE.get(key);
    if (!g) TERRAIN_CACHE.set(key, (g = buildTerrain(spec)));
    return g;
  }, [spec]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...atmoUniforms(), uKind: { value: 0 } },
        vertexColors: true,
        vertexShader: HEAD_V + `attribute float aField; varying float vHm; varying float vF; varying vec2 vL; varying vec3 vW; varying vec3 vN; varying vec3 vC; void main(){ vF = aField; vL = position.xz * ${U.toFixed(2)}; vHm = position.y * ${U.toFixed(2)}; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
        fragmentShader:
          HEAD_F + ATMO_GLSL +
          /* glsl */ `uniform float uKind; varying float vHm; varying float vF; varying vec2 vL; varying vec3 vW; varying vec3 vN; varying vec3 vC;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
void main(){
  vec3 n = normalize(vN);
  float d = 0.8 * vn(vW.xz * 0.06) + 0.2 * vn(vW.xz * 0.5);
  vec3 alb = vC * (0.86 + 0.28 * d);
  if (vF > 0.01) {
    vec2 q = vL + vec2(vn(vL * 0.002) * 400.0, vn(vL * 0.002 + 5.0) * 400.0);
    vec2 cell = q / vec2(260.0, 190.0);
    vec2 id = floor(cell), fr = fract(cell);
    float k = h21(id);
    vec3 g1 = vec3(0.16, 0.36, 0.10), g2 = vec3(0.30, 0.46, 0.13), g3 = vec3(0.11, 0.27, 0.08), g4 = vec3(0.42, 0.44, 0.20);
    vec3 fc = k < 0.3 ? g1 : k < 0.6 ? g2 : k < 0.88 ? g3 : g4;
    float edge = min(min(fr.x, 1.0 - fr.x) * 260.0, min(fr.y, 1.0 - fr.y) * 190.0);
    float foot = length(fwidth(vL));
    float wall = 1.0 - smoothstep(2.0, 2.0 + foot * 1.2, edge);
    fc = mix(fc, vec3(0.08, 0.14, 0.06), wall * 0.85);
    alb = mix(alb, fc * (0.9 + 0.2 * d), vF);
  }
  float sun = max(dot(n, uSun), 0.0);
  if (uKind < 0.5) {
    float steep = 1.0 - n.y;
    float nz = vn(vL * 0.0011) * 0.7 + vn(vL * 0.006) * 0.3;
    float line = 5500.0 + (nz - 0.5) * 1100.0 + steep * 4200.0;
    float snow = smoothstep(line - 120.0, line + 120.0, vHm);
    vec3 sn = mix(vec3(0.93, 0.95, 0.98), vec3(0.78, 0.83, 0.9), smoothstep(0.0, 0.5, steep));
    alb = mix(alb, sn, snow);
  }
  vec3 amb = mix(vec3(0.22, 0.24, 0.28), vec3(0.34, 0.43, 0.56), n.y * 0.5 + 0.5);
  vec3 col = alb * (amb * 0.85 + vec3(1.0, 0.95, 0.86) * sun * 1.7);
  col = hazed(col, vW);
  gl_FragColor = vec4(graded(col), 1.0);
` + TAIL_F + `}`,
      }),
    [],
  );
  setAtmo(mat.uniforms as unknown as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  mat.uniforms.uKind.value = spec.kind === "massif" ? 0 : 1;
  return <mesh geometry={geo} material={mat} position={position} frustumCulled={false} />;
};

/** runway markings as a canvas texture (asphalt, piano keys, centre line, numbers) */
const runwayTexture = () => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 4096;
  const g = c.getContext("2d")!;
  g.fillStyle = "#4A4C4F";
  g.fillRect(0, 0, 256, 4096);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(${i % 2 ? 30 : 90},${i % 2 ? 30 : 90},${i % 2 ? 32 : 92},0.08)`;
    g.fillRect(rnd(i) * 256, rnd(i + 7) * 4096, 3, 6);
  }
  g.fillStyle = "#E8E8E2";
  for (const y0 of [40, 4096 - 40 - 150]) for (let k = 0; k < 8; k++) g.fillRect(14 + k * 30 + (k > 3 ? 10 : 0), y0, 18, 150);
  for (let y = 300; y < 4096 - 300; y += 120) g.fillRect(124, y, 8, 70);
  g.fillRect(4, 0, 4, 4096);
  g.fillRect(248, 0, 4, 4096);
  // aiming points
  for (const y0 of [560, 4096 - 560 - 140]) {
    g.fillRect(60, y0, 26, 140);
    g.fillRect(170, y0, 26, 140);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

export const Runway: React.FC<{ atmo: Atmo; position: [number, number, number] }> = ({ atmo, position }) => {
  const { camera } = useThree();
  const tex = useMemo(runwayTexture, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...atmoUniforms(), uMap: { value: tex } },
        vertexShader: HEAD_V + `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
        fragmentShader: HEAD_F + ATMO_GLSL + `uniform sampler2D uMap; varying vec3 vW; varying vec2 vUv; void main(){ vec3 col = texture2D(uMap, vUv).rgb * (0.35 + 1.1 * max(uSun.y, 0.0)); col = hazed(col, vW); gl_FragColor = vec4(graded(col), 1.0);
` + TAIL_F + `}`,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    [tex],
  );
  setAtmo(mat.uniforms as unknown as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  // runway along x: the texture's long side (v) maps to x
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={mat}>
      <planeGeometry args={[m2u(RUNWAY.wid), m2u(RUNWAY.len)]} />
    </mesh>
  );
};

/** a plain ground far below a cloud deck (where the terrain mesh ends) */
export const Ground: React.FC<{ atmo: Atmo; height: number; color?: string }> = ({ atmo, height, color = "#5A5A48" }) => {
  const { camera } = useThree();
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...atmoUniforms(), uCol: { value: new THREE.Color() } },
        vertexShader: HEAD_V + `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
        fragmentShader: HEAD_F + ATMO_GLSL + `uniform vec3 uCol; varying vec3 vW;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
void main(){ float n = vn(vW.xz * 0.002) * 0.6 + vn(vW.xz * 0.012) * 0.4; vec3 col = uCol * (0.7 + 0.5 * n) * (0.4 + 0.9 * max(uSun.y, 0.0)); col = hazed(col, vW); gl_FragColor = vec4(graded(col), 1.0);
` + TAIL_F + `}`,
        depthWrite: false,
      }),
    [],
  );
  setAtmo(mat.uniforms as unknown as ReturnType<typeof atmoUniforms>, atmo, camera.position);
  (mat.uniforms.uCol.value as THREE.Color).set(color);
  const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
  return (
    <mesh position={[cx, atmo.seaY + m2u(height), cz]} rotation={[-Math.PI / 2, 0, 0]} material={mat} frustumCulled={false} renderOrder={-6}>
      {/* drawn first as a backdrop under the terrain; it writes no depth, so it can never cover anything
          (on the cloud render's browser its depth sometimes came out as "nearest": a flat green block over the
          car on 33 frames of the tyre clip, 19 Dec) */}
      <planeGeometry args={[4e5, 4e5, 1, 1]} />
    </mesh>
  );
};

/** lights that match the sky: sun + sky fill, for the plane */
export const WorldLights: React.FC<{ atmo: Atmo; intensity?: number }> = ({ atmo, intensity = 1 }) => {
  const s = atmo.sun.clone().normalize().multiplyScalar(100);
  return (
    <>
      <directionalLight position={s.toArray()} intensity={2.6 * intensity} color="#FFF4E2" />
      <hemisphereLight args={["#BFD7F2", "#5D6E80", 0.9 * intensity]} />
    </>
  );
};
