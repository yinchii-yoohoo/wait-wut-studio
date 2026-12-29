// The cinematic finish (owner, 29 Dec: "a little bit more cinematic"): the scene is drawn into an HDR buffer, then gets a lens and a film
// look in one owner pass: shallow focus from the depth buffer, glow and a faint horizontal streak on real lights, a filmic curve, cool
// shadows against warm highlights, a soft vignette and fine grain. No packages, no CSS filters, no bars. Put <Film .../> inside a
// SceneCanvas that uses logDepth. Focus defaults to the distance between the camera and what it looks at.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCurrentFrame } from "remotion";

export type FilmLook = { /** focus distance in scene units */ focus: number; /** blur radius in px (1080 wide) of things infinitely far away */ ap?: number; exposure?: number; glow?: number; streak?: number; /** 0..1 split toning */ tone?: number; sat?: number; contrast?: number; vignette?: number; grain?: number; shadow?: string; high?: string };
const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const mk = (fs: string, u: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: "varying vec2 vUv;\n" + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
export const Film: React.FC<FilmLook> = ({ focus, ap = 6, exposure = 1, glow = 0.5, streak = 0.25, tone = 1, sat = 1, contrast = 1, vignette = 0.5, grain = 1, shadow = "#1B3A4B", high = "#FFD2A0" }) => {
  const frame = useCurrentFrame();
  const o = useMemo(() => {
    const T = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const, main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); main.depthTexture.format = THREE.DepthFormat;
    const lv = [4, 8, 16, 32].map(() => [new THREE.WebGLRenderTarget(4, 4, T), new THREE.WebGLRenderTarget(4, 4, T)]), st = [new THREE.WebGLRenderTarget(4, 4, T), new THREE.WebGLRenderTarget(4, 4, T)];
    const bright = mk("uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.0); for (int i = -1; i <= 1; i += 2) for (int j = -1; j <= 1; j += 2) c += min(texture2D(t, vUv + vec2(float(i), float(j)) * px).rgb, vec3(12.0)); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.62, 1.35, l), 1.0); }", { t: { value: null }, px: { value: new THREE.Vector2() } });
    const blur = mk("uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.1964; float w[6]; w[0] = 0.1747; w[1] = 0.1210; w[2] = 0.0656; w[3] = 0.0280; w[4] = 0.0093; w[5] = 0.0032; for (int i = 0; i < 6; i++) { vec2 q = d * float(i + 1); c += (texture2D(t, vUv + q).rgb + texture2D(t, vUv - q).rgb) * w[i]; } gl_FragColor = vec4(c, 1.0); }", { t: { value: null }, d: { value: new THREE.Vector2() } });
    const fin = mk(`uniform sampler2D tS, tD, b0, b1, b2, b3, tK; uniform vec2 uR; uniform float uF, uA, uFar, uE, uG, uK, uT, uSat, uC, uV, uN, uFr; uniform vec3 uSh, uHi;
float dist(vec2 u){ return pow(2.0, texture2D(tD, u).r * log2(uFar + 1.0)) - 1.0; }
float coc(float z){ return clamp(uA * abs(z - uF) / max(z, 1e-4), 0.0, uA * 1.6); }
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){ float k = uR.y / 1920.0, z0 = dist(vUv), c0 = coc(z0); vec3 c = min(texture2D(tS, vUv).rgb, vec3(12.0)); float w = 1.0;
  if (uA > 0.05) for (int i = 1; i < 44; i++) { float r = sqrt(float(i) / 43.0) * uA * 1.6, a = float(i) * 2.39996; vec2 q = vUv + vec2(cos(a), sin(a)) * r * k / uR; float z = dist(q), cs = coc(z); if (z > z0) cs = min(cs, c0 * 1.3); float m = smoothstep(r - 1.2, r + 0.6, cs); vec3 s = min(texture2D(tS, q).rgb, vec3(6.0)); c += s * m; w += m; } c /= w;
  vec3 g = texture2D(b0, vUv).rgb * 0.30 + texture2D(b1, vUv).rgb * 0.34 + texture2D(b2, vUv).rgb * 0.42 + texture2D(b3, vUv).rgb * 0.50; c += g * uG + texture2D(tK, vUv).rgb * vec3(0.75, 0.88, 1.0) * uK;
  c *= uE; vec2 v = (vUv - vec2(0.5, 0.48)) * vec2(0.80, 1.0); c *= mix(1.0, 1.0 - smoothstep(0.18, 0.78, length(v)), uV);
  c = film(c * 0.80); c = pow(c, vec3(1.0 / 2.2)); float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.42 * uC); c = mix(vec3(l), c, uSat); float vio = max(min(c.r, c.b) - c.g, 0.0); c.r -= vio * 0.75; c.b -= vio * 0.55; float ov = max(c.b - max(c.r, c.g), 0.0); c.b -= ov * 0.30; c.g += ov * 0.10; vec3 sh = uSh * 1.0; float s0 = pow(1.0 - l, 2.2), s1 = smoothstep(0.42, 0.95, l); c = mix(c, c * 0.72 + sh * 0.30, 0.55 * uT * s0); c = mix(c, c * uHi * 1.06, 0.50 * uT * s1);
  float n = h(gl_FragCoord.xy + vec2(uFr * 17.13, uFr * 7.91)) + h(gl_FragCoord.xy * 0.5 + uFr * 3.7) - 1.0; c += n * 0.020 * uN * (1.0 - 0.6 * l); gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
      { tS: { value: main.texture }, tD: { value: main.depthTexture }, b0: { value: lv[0][0].texture }, b1: { value: lv[1][0].texture }, b2: { value: lv[2][0].texture }, b3: { value: lv[3][0].texture }, tK: { value: st[0].texture }, uR: { value: new THREE.Vector2() }, uF: { value: 1 }, uA: { value: 0 }, uFar: { value: 1 }, uE: { value: 1 }, uG: { value: 0 }, uK: { value: 0 }, uT: { value: 1 }, uSat: { value: 1 }, uC: { value: 1 }, uV: { value: 0 }, uN: { value: 1 }, uFr: { value: 0 }, uSh: { value: new THREE.Color() }, uHi: { value: new THREE.Color() } });
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad); return { main, lv, st, bright, blur, fin, cam, quad, sc };
  }, []);
  useFrame(({ gl, scene, camera }) => {
    const R = gl.getDrawingBufferSize(new THREE.Vector2()), W = R.x, H = R.y, sz = (t: THREE.WebGLRenderTarget, a: number, b: number) => { const x = Math.max(1, Math.round(a)), y = Math.max(1, Math.round(b)); if (t.width !== x || t.height !== y) t.setSize(x, y); }; sz(o.main, W, H); o.lv.forEach((p, i) => p.forEach((t) => sz(t, W / (4 << i), H / (4 << i)))); o.st.forEach((t) => sz(t, W / 8, H / 4));
    gl.setRenderTarget(o.main); gl.clear(); gl.render(scene, camera); const auto = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false;
    const go = (m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) => { o.quad.material = m; gl.setRenderTarget(t); gl.render(o.sc, o.cam); }, bl = (src: THREE.WebGLRenderTarget, tmp: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, x: number, y: number) => { o.blur.uniforms.t.value = src.texture; o.blur.uniforms.d.value.set(x, 0); go(o.blur, tmp); o.blur.uniforms.t.value = tmp.texture; o.blur.uniforms.d.value.set(0, y); go(o.blur, dst); };
    o.bright.uniforms.t.value = o.main.texture; o.bright.uniforms.px.value.set(1 / W, 1 / H); go(o.bright, o.lv[0][1]); let src = o.lv[0][1]; const first = src; void first;
    // streak: the bright spots smeared far along x only
    o.blur.uniforms.t.value = src.texture; o.blur.uniforms.d.value.set(0.011, 0); go(o.blur, o.st[1]); o.blur.uniforms.t.value = o.st[1].texture; o.blur.uniforms.d.value.set(0.034, 0); go(o.blur, o.st[0]);
    o.blur.uniforms.t.value = src.texture; o.blur.uniforms.d.value.set(1.2 / o.lv[0][0].width, 0); go(o.blur, o.lv[1][1]); o.blur.uniforms.t.value = o.lv[1][1].texture; o.blur.uniforms.d.value.set(0, 1.2 / o.lv[0][0].height); go(o.blur, o.lv[0][0]); src = o.lv[0][0];
    for (let i = 1; i < 4; i++) { bl(src, o.lv[i][1], o.lv[i][0], 1.3 / o.lv[i][0].width, 1.3 / o.lv[i][0].height); src = o.lv[i][0]; }
    const u = o.fin.uniforms; u.uR.value.set(W, H); u.uF.value = focus; u.uA.value = ap; u.uFar.value = (camera as THREE.PerspectiveCamera).far; u.uE.value = exposure; u.uG.value = glow; u.uK.value = streak; u.uT.value = tone; u.uSat.value = sat; u.uC.value = contrast; u.uV.value = vignette; u.uN.value = grain; u.uFr.value = frame % 97; const cs = (c: THREE.Color, x: string) => c.set(x).convertLinearToSRGB(); cs(u.uSh.value, shadow); cs(u.uHi.value, high); go(o.fin, null); gl.shadowMap.autoUpdate = auto;
  }, 1);
  return null;
};
