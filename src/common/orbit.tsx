// The Earth seen from orbit, made in code (no photos): oceans and continents from 3D noise on the sphere, ice caps,
// a moving cloud layer, a thin blue atmosphere rim, a day/night terminator and a star field.
// Units: KILOMETRES. The Earth's centre is at (0, -R, 0), so the surface below the origin is at y = 0 and an object at
// height h km sits at y = h. Use with <SceneCanvas far={1e5} near={1e-5} logDepth>.
import React, { useMemo } from "react";
import * as THREE from "three";

export const EARTH_R = 6371;

const NOISE3 = /* glsl */ `
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); vec3 u = f*f*(3.0-2.0*f);
  float a = h31(i), b = h31(i+vec3(1,0,0)), c = h31(i+vec3(0,1,0)), d = h31(i+vec3(1,1,0));
  float e = h31(i+vec3(0,0,1)), g = h31(i+vec3(1,0,1)), k = h31(i+vec3(0,1,1)), l = h31(i+vec3(1,1,1));
  return mix(mix(mix(a,b,u.x), mix(c,d,u.x), u.y), mix(mix(e,g,u.x), mix(k,l,u.x), u.y), u.z); }
float fbm3(vec3 p){ float n = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ n += a * vn3(p); p = p * 2.03 + 11.7; a *= 0.5; } return n; }
`;
const HEAD_V = `#include <common>
#include <logdepthbuf_pars_vertex>
`;
const HEAD_F = `#include <common>
#include <logdepthbuf_pars_fragment>
`;
const TAIL_F = `#include <logdepthbuf_fragment>
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

export const Earth: React.FC<{ sun: THREE.Vector3; t: number; grade?: number; layers?: number }> = ({ sun, t, grade = 0, layers = 3 }) => {
  const { ground, clouds, atmo } = useMemo(() => {
    const ground = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: new THREE.Vector3() }, uGrade: { value: 0 } },
      vertexShader: HEAD_V + `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        HEAD_F + NOISE3 +
        `uniform vec3 uSun; uniform float uGrade; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 n = normalize(vN);
  float c = fbm3(n * 2.2 + vec3(3.0, 1.0, 7.0)) + (fbm3(n * 40.0) - 0.5) * 0.04 + (fbm3(n * 260.0) - 0.5) * 0.012;
  float land = smoothstep(0.515, 0.53, c);
  float coast = 1.0 - smoothstep(0.0, 0.03, abs(c - 0.52));
  float dry = fbm3(n * 5.0 + 4.0);
  vec3 sea = mix(vec3(0.012, 0.06, 0.15), vec3(0.03, 0.17, 0.27), coast) * (0.85 + 0.3 * fbm3(n * 90.0));
  vec3 green = mix(vec3(0.10, 0.20, 0.07), vec3(0.24, 0.27, 0.12), fbm3(n * 14.0) * 0.6 + fbm3(n * 180.0) * 0.4);
  vec3 desert = vec3(0.52, 0.43, 0.30);
  vec3 ground = mix(green, desert, smoothstep(0.45, 0.62, dry));
  vec3 col = mix(sea, ground, land);
  float ice = smoothstep(0.82, 0.9, abs(n.y) + (fbm3(n * 9.0) - 0.5) * 0.1);
  col = mix(col, vec3(0.85, 0.88, 0.92), ice);
  vec3 L = normalize(uSun);
  float day = dot(n, L);
  float lit = smoothstep(-0.08, 0.25, day);
  col *= 0.04 + 1.25 * lit * (0.4 + 0.6 * max(day, 0.0));
  // ocean sun glint
  vec3 v = normalize(cameraPosition - vW);
  vec3 h = normalize(L + v);
  col += vec3(1.0, 0.9, 0.75) * pow(max(dot(n, h), 0.0), 220.0) * (1.0 - land) * 0.8 * lit;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(l * 1.08, l * 0.96, l * 0.78), uGrade * 0.8);
  gl_FragColor = vec4(col, 1.0);
` + TAIL_F + `}`,
    });
    const clouds = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: new THREE.Vector3() }, uT: { value: 0 }, uGrade: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: ground.vertexShader,
      fragmentShader:
        HEAD_F + NOISE3 +
        `uniform vec3 uSun; uniform float uT; uniform float uGrade; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 n = normalize(vN);
  vec3 q = n * 6.0 + vec3(uT * 0.004, 0.0, 0.0);
  float w = fbm3(q + fbm3(q * 1.7) * 0.8);
  // fine cloud streets and puffs, seen when close to the ground
  float fine = fbm3(n * 120.0 + vec3(uT * 0.02, 0.0, 0.0)) * 0.6 + fbm3(n * 700.0) * 0.4;
  float a = max(smoothstep(0.58, 0.76, w) * smoothstep(0.5, 0.66, fine + (w - 0.5) * 0.6), smoothstep(0.6, 0.72, fine) * 0.8) * 0.9;
  float day = dot(n, normalize(uSun));
  float lit = smoothstep(-0.08, 0.25, day);
  vec3 col = vec3(1.0) * (0.05 + 1.15 * lit);
  float l = col.r;
  col = mix(col, vec3(l * 1.08, l * 0.96, l * 0.78), uGrade * 0.8);
  gl_FragColor = vec4(col, a * 0.92);
` + TAIL_F + `}`,
    });
    const atmo = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: new THREE.Vector3() }, uR: { value: EARTH_R } },
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader: HEAD_V + `varying vec3 vN; varying vec3 vW; varying vec3 vC; void main(){ vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        HEAD_F +
        `uniform vec3 uSun; uniform float uR; varying vec3 vN; varying vec3 vW; varying vec3 vC;
void main(){
  vec3 n = normalize(vN);
  vec3 d = normalize(vW - cameraPosition);
  vec3 oc = vC - cameraPosition;
  float tc = dot(oc, d);
  float closest = length(oc - d * tc);
  float h = closest - uR; // height of the ray's lowest point above the ground (km)
  float glow = h > 0.0 ? exp(-h / 22.0) : 0.0;
  // looking down at the ground: a faint blue veil instead
  if (h <= 0.0) glow = 0.12;
  float day = smoothstep(-0.3, 0.4, dot(n, normalize(uSun)));
  gl_FragColor = vec4(vec3(0.33, 0.6, 1.0) * glow * day * 1.4, 1.0);
` + TAIL_F + `}`,
    });
    return { ground, clouds, atmo };
  }, []);
  ground.uniforms.uSun.value.copy(sun);
  ground.uniforms.uGrade.value = grade;
  clouds.uniforms.uSun.value.copy(sun);
  clouds.uniforms.uT.value = t;
  clouds.uniforms.uGrade.value = grade;
  atmo.uniforms.uSun.value.copy(sun);
  // turned so the ground under the origin is the tropics (object-space +y would put a pole straight below)
  return (
    <group position={[0, -EARTH_R, 0]} rotation={[1.15, 0.6, 0]}>
      <mesh material={ground}>
        <sphereGeometry args={[EARTH_R, 256, 128]} />
      </mesh>
      {layers >= 2 && <mesh material={clouds}>
        <sphereGeometry args={[EARTH_R + 6, 256, 128]} />
      </mesh>}
      {layers >= 3 && <mesh material={atmo}>
        <sphereGeometry args={[EARTH_R + 90, 128, 64]} />
      </mesh>}
    </group>
  );
};

export const Stars: React.FC<{ n?: number; radius?: number }> = ({ n = 2500, radius = 5e4 }) => {
  const geo = useMemo(() => {
    const p: number[] = [];
    const s: number[] = [];
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2;
      const q = Math.sqrt(1 - u * u);
      p.push(q * Math.cos(th) * radius, u * radius, q * Math.sin(th) * radius);
      s.push(0.3 + Math.pow(r(), 6) * 1.2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("aS", new THREE.Float32BufferAttribute(s, 1));
    return g;
  }, [n, radius]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: HEAD_V + `attribute float aS; varying float vS; void main(){ vS = aS; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 1.5 + aS * 2.5;
#include <logdepthbuf_vertex>
}`,
        fragmentShader: HEAD_F + `varying float vS; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(1.0), (1.0 - d * 2.0) * min(1.0, vS));
#include <logdepthbuf_fragment>
}`,
      }),
    [],
  );
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={-10} />;
};
