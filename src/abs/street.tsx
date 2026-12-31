// A wet city street at dusk, just after rain: old apartment houses with lit windows over small shops, wet asphalt that mirrors
// everything, lamps, traffic and people. METRES, inside a scale-S group. The hero car drives towards +x in the lane z = 0 (left-hand
// traffic); a free lane at z = -3.4, left kerb -5.2, houses from -9; oncoming lanes 3.5 and 7, right kerb 8.8, houses from 12.6.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { ATMO_DEFAULT, Atmo, PhotoSky, hdriSunDir, m2u, useHdri } from "../common/world";
import { glowTex, seeded, tex } from "../planetyre/set";
import { Person, Who } from "../common/people";
import { BlenderSedan, SEDAN } from "../common/sedan3d";

export const Z = { left: -3.4, kerbL: -5.2, wallL: -9, on1: 3.5, on2: 7, kerbR: 8.8, wallR: 12.6 };
const FACADE = "models/abs/facade.glb";

// ---------------- wet asphalt ----------------
/** a flat mirror pass drawn for every camera, fed into a normal lit material: sharp in puddles, smeared on damp asphalt */
export const mirrorPass = (hideMe: THREE.Mesh) => {
  const rt = new THREE.WebGLRenderTarget(540, 960, { type: THREE.HalfFloatType, samples: 2 }), cam = new THREE.PerspectiveCamera(), mtx = new THREE.Matrix4(); let busy = false;
  const run = (r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => {
    if (busy) return; const wp = new THREE.Vector3().setFromMatrixPosition(hideMe.matrixWorld), n = new THREE.Vector3(0, 1, 0), cp = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (cp.y <= wp.y) return; busy = true;
    const v = wp.clone().sub(cp).reflect(n).negate().add(wp), rm = new THREE.Matrix4().extractRotation(camera.matrixWorld), la = new THREE.Vector3(0, 0, -1).applyMatrix4(rm).add(cp), tg = wp.clone().sub(la).reflect(n).negate().add(wp);
    cam.position.copy(v); cam.up.set(0, 1, 0).applyMatrix4(rm).reflect(n); cam.lookAt(tg); cam.near = (camera as THREE.PerspectiveCamera).near; cam.far = (camera as THREE.PerspectiveCamera).far; cam.updateMatrixWorld(); cam.projectionMatrix.copy((camera as THREE.PerspectiveCamera).projectionMatrix);
    mtx.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, wp).applyMatrix4(cam.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pm = cam.projectionMatrix, q = new THREE.Vector4((Math.sign(c.x) + pm.elements[8]) / pm.elements[0], (Math.sign(c.y) + pm.elements[9]) / pm.elements[5], -1, (1 + pm.elements[10]) / pm.elements[14]);
    c.multiplyScalar(2 / c.dot(q)); pm.elements[2] = c.x; pm.elements[6] = c.y; pm.elements[10] = c.z + 1; pm.elements[14] = c.w;
    const hid: THREE.Object3D[] = []; scene.traverse((o) => { if (o.visible && (o === hideMe || o.userData.noMirror)) { o.visible = false; hid.push(o); } });
    const old = r.getRenderTarget(), au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.state.buffers.depth.setMask(true); r.clear(); r.render(scene, cam); r.shadowMap.autoUpdate = au; r.setRenderTarget(old); hid.forEach((o) => (o.visible = true)); busy = false;
  };
  return { rt, mtx, run };
};
const NOISE = `float wh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float wn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); } float wf(vec2 p){ return 0.5 * wn(p) + 0.27 * wn(p * 2.1 + 3.1) + 0.15 * wn(p * 4.3 + 7.7) + 0.08 * wn(p * 9.1); }`;
export const WetGround: React.FC<{ size?: [number, number]; at?: [number, number, number]; /** road markings etc. drawn on top (transparent) */ paint?: THREE.Texture; paintRepeat?: number; shift?: number; puddle?: number; S: number; color?: string; tile?: number; /** how strongly it mirrors */ gloss?: number; dry?: boolean; /** z of the middle of the painted road (the ABS clip was made with 0) */ paintMid?: number }> = ({ size = [260, 14], at = [0, 0, 0], paint, paintRepeat = 1, shift = 0, puddle = 0.5, S, color = "#5A5D63", tile = 2.6, gloss = 1, dry = false, paintMid = 0 }) => {
  const [d, n] = useLoader(THREE.TextureLoader, [staticFile("textures/asphalt_04_diff_1k.jpg"), staticFile("textures/asphalt_04_nor_gl_1k.jpg")]);
  const { mesh, u, p } = useMemo(() => {
    const u = { uShift: { value: 0 }, uTile: { value: tile }, uPud: { value: puddle }, uS: { value: S }, uGloss: { value: gloss }, uDry: { value: dry ? 1 : 0 }, uMid: { value: paintMid }, tMir: { value: null as THREE.Texture | null }, uMir: { value: new THREE.Matrix4() }, tPaint: { value: paint ?? null }, uPaint: { value: paint ? paintRepeat : 0 }, uSize: { value: new THREE.Vector2(...size) } };
    const dd = d.clone(), nn = n.clone(); for (const t of [dd, nn]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; t.needsUpdate = true; } dd.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: dd, normalMap: nn, color, roughness: 0.6, metalness: 0, normalScale: new THREE.Vector2(0.9, 0.9) });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRd; varying vec4 vMir; uniform mat4 uMir; uniform float uS;").replace("#include <project_vertex>", "#include <project_vertex>\n vec4 wpR = modelMatrix * vec4(transformed, 1.0); vMir = uMir * wpR; vRd = wpR.xz / uS;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vRd; varying vec4 vMir; uniform sampler2D tMir, tPaint; uniform float uShift, uTile, uPud, uPaint, uGloss, uDry, uMid; uniform vec2 uSize; float wetK, pudK; ${NOISE}`)
        .replace("#include <map_fragment>", `vec2 rd = vRd + vec2(uShift, 0.0); pudK = smoothstep(0.62 - 0.14 * uPud, 0.67 - 0.14 * uPud, wf(rd * vec2(0.30, 0.85) + 11.0)); wetK = 0.62 + 0.38 * smoothstep(0.25, 0.7, wf(rd * 0.9)); wetK *= 1.0 - uDry; pudK *= 1.0 - uDry;
  vec3 as = texture2D(map, rd / uTile).rgb; as = mix(as, texture2D(map, rd / (uTile * 5.3) + 0.37).rgb, 0.35); diffuseColor.rgb *= as * (0.62 + 0.5 * wf(rd * 0.35));
  if (uPaint > 0.0) { vec4 pt = texture2D(tPaint, vec2(rd.x / uPaint, 0.5 - (vRd.y - uMid) / uSize.y)); diffuseColor.rgb = mix(diffuseColor.rgb, pt.rgb * 1.15, pt.a * (0.72 + 0.28 * wn(rd * 14.0))); }
  diffuseColor.rgb *= mix(1.0, 0.62, wetK); diffuseColor.rgb *= mix(1.0, 0.7, pudK);`)
        .replace("#include <normal_fragment_maps>", `vec3 tnR = texture2D(normalMap, rd / uTile).xyz * 2.0 - 1.0; vec3 upR = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 wN = normalize(vec3(tnR.x * 0.7, 1.0, -tnR.y * 0.7)); normal = normalize(mix(normalize((viewMatrix * vec4(wN, 0.0)).xyz), upR, pudK * 0.96));`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(mix(0.72, 0.95, uDry), 0.42, wetK), 0.08, pudK);")
        .replace("#include <opaque_fragment>", `{ vec3 vd = normalize(vViewPosition); float ct = clamp(dot(vd, upR), 0.0, 1.0); float fr = 0.03 + 0.97 * pow(1.0 - ct, 4.2); vec2 mu = vMir.xy / vMir.w; float far = clamp(length(vViewPosition) * 0.03, 0.0, 1.0);
  vec2 rip = (vec2(wn(rd * 7.0), wn(rd * 7.0 + 31.0)) - 0.5) * 0.004 * pudK + tnR.xy * 0.018 * (1.0 - pudK); float sp = mix(0.050, 0.002, pudK); vec3 mc = vec3(0.0); float tw = 0.0; float jt = wh(gl_FragCoord.xy * 0.37) - 0.5;
  for (int i = 0; i < 9; i++) { float k = (float(i) - 4.0 + jt) / 4.0; float w = exp(-k * k * 1.6); mc += w * texture2D(tMir, mu + rip + vec2(k * sp * 0.10, k * sp)).rgb; tw += w; } mc = min(mc / tw, vec3(2.2));
  float am = clamp(fr * mix(0.62 * wetK, 1.0, pudK) * 1.35 * uGloss, 0.0, 0.92); outgoingLight = outgoingLight * (1.0 - 0.75 * am) + mc * am; }\n#include <opaque_fragment>`);
    };
    const g = new THREE.PlaneGeometry(size[0], size[1], 1, 1); g.rotateX(-Math.PI / 2); const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.position.set(...at);
    const p = mirrorPass(mesh); u.tMir.value = p.rt.texture; u.uMir.value = p.mtx; mesh.onBeforeRender = (r, sc, c) => p.run(r as THREE.WebGLRenderer, sc as THREE.Scene, c); return { mesh, u, p };
  }, [d, n, paint, dry]);
  void p; u.uShift.value = shift; return <primitive object={mesh} />;
};
/** lane lines of the street, 24 m per repeat */
export const streetPaint = () => tex(2048, 1024, (g) => {
  const L = 24, W = 14, x = (m: number) => (m / L) * 2048, y = (z: number) => ((z + W / 2) / W) * 1024; g.clearRect(0, 0, 2048, 1024); g.fillStyle = "rgba(232,232,226,0.95)"; const c = 1.8; // road centre z = 1.8
  for (let m = 0; m < L; m += 12) { g.fillRect(x(m), y(-1.7 - c) - 5, x(4.5), 10); g.fillRect(x(m), y(5.25 - c) - 5, x(4.5), 10); }
  g.fillStyle = "rgba(240,190,70,0.95)"; for (const z of [1.65, 1.95]) g.fillRect(0, y(z - c) - 4, 2048, 8); g.fillStyle = "rgba(232,232,226,0.8)"; for (const z of [-4.95, 8.55]) g.fillRect(0, y(z - c) - 4, 2048, 8);
  g.globalCompositeOperation = "destination-out"; const r = seeded(77); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.5})`; g.fillRect(r() * 2048, r() * 1024, 2 + r() * 14, 1 + r() * 3); }
});

// ---------------- houses ----------------
const SHOPS: [string, string, string][] = [["NOODLES", "#C2372B", "#FFF1D6"], ["Books & Co.", "#1F4A3A", "#F3E2B0"], ["FLOWERS", "#6A2F56", "#FFE3EC"], ["CAFÉ LUNA", "#2B3A55", "#FFD98A"], ["BAKERY", "#8A5A2B", "#FFF3D8"], ["LAUNDRY", "#1D6B8A", "#EAF8FF"], ["TAILOR", "#3A332C", "#E9D2A2"], ["PHARMACY", "#1C7A4B", "#EFFFF4"], ["BIKES", "#D0762A", "#FFF6E5"], ["TEA ROOM", "#4D5B2C", "#F6F0CE"], ["RECORDS", "#231F33", "#FF9FC4"], ["GROCER", "#2F6B34", "#FFF4CF"]];
const shopTex = (k: number) => tex(768, 640, (g) => { // looking into a lit shop: back wall, shelves, goods, lamps, a counter
  const r = seeded(k * 77 + 13), W = 768, H = 640, q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, "#FFE2AE"); q.addColorStop(0.5, "#F0B56C"); q.addColorStop(1, "#8A5A34"); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(90,52,28,0.55)"; for (let y = 120; y < 440; y += 78) g.fillRect(40, y + 60, W - 80, 9);
  const pal = ["#B3402E", "#2D5C7C", "#E2B04A", "#56793E", "#F0E6CF", "#6C3F63", "#D8773A", "#2A2E36"]; for (let y = 120; y < 440; y += 78) for (let x = 46; x < W - 60;) { const w = 9 + r() * 26, h = 22 + r() * 34; g.fillStyle = pal[Math.floor(r() * 8)]; g.globalAlpha = 0.85; g.fillRect(x, y + 60 - h, w, h); g.globalAlpha = 1; x += w + 2 + r() * 10; }
  g.fillStyle = "#5E3A22"; g.fillRect(0, 500, W, 140); g.fillStyle = "#7B4E2E"; g.fillRect(0, 488, W, 16); for (let i = 0; i < 3; i++) { const x = 130 + i * 250, p = g.createRadialGradient(x, 74, 4, x, 74, 130); p.addColorStop(0, "rgba(255,255,235,1)"); p.addColorStop(0.15, "rgba(255,238,190,0.8)"); p.addColorStop(1, "rgba(255,220,150,0)"); g.fillStyle = p; g.fillRect(x - 130, 0, 260, 220); }
  for (let i = 0; i < 2; i++) { const x = 130 + r() * 480, h = 250; g.fillStyle = `rgba(${40 + r() * 40},${28 + r() * 20},24,0.92)`; g.beginPath(); g.ellipse(x, 600 - h * 0.45, 40, h * 0.42, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, 600 - h * 0.98, 25, 0, 7); g.fill(); }
});
const signTex = (k: number) => tex(1024, 192, (g) => { const [t, bg, fg] = SHOPS[k % SHOPS.length]; g.fillStyle = bg; g.fillRect(0, 0, 1024, 192); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(14, 14, 996, 164); g.fillStyle = fg; g.font = "700 108px 'Inter Tight', Inter, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 512, 102, 900); });
const roomTex = tex.bind(null, 512, 256, (g: CanvasRenderingContext2D) => { const r = seeded(404); const c = ["#FFD08A", "#FFC070", "#FFE1AE", "#F6B25F"]; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = i * 128, y = j * 128, q = g.createLinearGradient(x, y, x, y + 128); q.addColorStop(0, c[(i + j) % 4]); q.addColorStop(1, "#8A5227"); g.fillStyle = q; g.fillRect(x, y, 128, 128); g.fillStyle = "rgba(120,60,30,0.6)"; const w = 14 + r() * 26; g.fillRect(x, y, w, 128); g.fillRect(x + 128 - w, y, w, 128); if (r() < 0.6) { g.fillStyle = "rgba(60,34,22,0.75)"; g.fillRect(x + 40 + r() * 40, y + 70, 30, 58); } g.fillStyle = "rgba(255,250,225,0.95)"; g.beginPath(); g.arc(x + 64, y + 24, 9, 0, 7); g.fill(); } });
type Inst = { name: string; m: THREE.Matrix4; tint?: string };
const useKit = () => { const { scene } = useLoader(GLTFLoader, staticFile(FACADE)); return useMemo(() => { const k: Record<string, { g: THREE.BufferGeometry; m: THREE.MeshStandardMaterial }[]> = {}; scene.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; const nm = (x.parent && x.parent !== scene && x.parent.type === "Group" && !/^Scene/.test(x.parent.name) ? x.parent.name : x.name).replace(/_1$/, "_1"); (k[nm] ??= []).push({ g: x.geometry, m: x.material as THREE.MeshStandardMaterial }); }); return k; }, [scene]); };
const TINT = ["#E9D9BE", "#D8C2A6", "#C9D2CF", "#E3C7B2", "#CFCBBE", "#D9B7A0", "#BFC8CE"];
/** a row of houses, 3 m bays. `side` 1 = faces +z (left of the road), -1 = faces -z */
export const Houses: React.FC<{ x0: number; bays: number; z: number; side: 1 | -1; seed?: number; shops?: boolean; /** daylight: no lamps on inside, the panes mirror the sky */ day?: boolean }> = ({ x0, bays, z, side, seed = 1, shops = true, day = false }) => {
  const kit = useKit();
  const { group } = useMemo(() => {
    const r = seeded(seed * 991 + 7), inst: Inst[] = [], lit: { m: THREE.Matrix4; k: number }[] = [], group = new THREE.Group(), GH = shops ? 3.7 : 0; let b = 0, house = 0;
    const put = (name: string, x: number, y: number, tint?: string) => inst.push({ name, m: new THREE.Matrix4().makeTranslation(x, y, 0), tint });
    while (b < bays) {
      const n = Math.min(bays - b, 3 + Math.floor(r() * 3)), fl = 3 + Math.floor(r() * 2), tint = TINT[Math.floor(r() * TINT.length)], kind = r() < 0.5 ? "centered_large" : r() < 0.5 ? "centered_double" : "centered_small", v = r() < 0.5 ? "01" : "02";
      for (let i = 0; i < n; i++) for (let f = 0; f < fl; f++) { const x = (b + i + 1) * 3, y = GH + f * 3; put(`wall_window_${kind}_${f === fl - 1 ? "03" : v}`, x, y, tint); put(`window_${kind}_${f === fl - 1 ? "03" : v}`, x, y); if (r() < 0.55) lit.push({ m: new THREE.Matrix4().makeTranslation(x - 1.5, y + 1.3, -0.30), k: Math.floor(r() * 8) }); }
      for (let i = 0; i < n; i++) { put("crown_standard_standard_01", (b + i + 1) * 3, GH + fl * 3 - 0.35, tint); put("cornice_standard_standard_01", (b + i + 1) * 3, GH - 0.02, tint); }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(n * 3, GH + fl * 3, 6), new THREE.MeshStandardMaterial({ color: "#4A4440", roughness: 0.95 })); wall.position.set((b + n / 2) * 3, (GH + fl * 3) / 2, -3.35); group.add(wall); // the house behind its front
      for (const e of [b, b + n]) { const pier = new THREE.Mesh(new THREE.BoxGeometry(0.22, GH + fl * 3 + 0.3, 0.16), new THREE.MeshStandardMaterial({ color: "#7A5546", roughness: 0.9 })); pier.position.set(e * 3, (GH + fl * 3) / 2, 0.02); pier.receiveShadow = true; group.add(pier); }
      if (shops) for (let i = 0; i < n; i++) { // ground floor: a shop in every bay
        const k = (house * 5 + i + seed * 3) % SHOPS.length, x = (b + i + 0.5) * 3, add = (g: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number, rx = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x + px, py, pz); q.rotation.x = rx; q.castShadow = q.receiveShadow = true; group.add(q); return q; };
        const fr = new THREE.MeshStandardMaterial({ color: SHOPS[k][1], roughness: 0.55 }), wd = new THREE.MeshStandardMaterial({ color: "#2A2522", roughness: 0.6 }), st = shopTex(k + seed), inside = new THREE.MeshBasicMaterial({ map: st, toneMapped: false, color: day ? "#A89F93" : "#D9CDBE" }), gl = new THREE.MeshStandardMaterial({ color: "#0B1218", roughness: 0.04, metalness: 0.3, transparent: true, opacity: day ? 0.42 : 0.16 });
        add(new THREE.PlaneGeometry(2.62, 2.36), inside, 0, 1.70, -0.32); add(new THREE.PlaneGeometry(2.62, 2.36), gl, 0, 1.70, -0.02); add(new THREE.BoxGeometry(3.0, 0.52, 0.16), fr, 0, 0.26, 0.03); for (const s of [-1.4, 1.4]) add(new THREE.BoxGeometry(0.2, 3.1, 0.18), fr, s, 1.5, 0.03); add(new THREE.BoxGeometry(0.05, 2.4, 0.07), wd, 0.45, 1.7, 0.0); add(new THREE.BoxGeometry(2.62, 0.05, 0.07), wd, 0, 2.42, 0.0);
        add(new THREE.BoxGeometry(3.0, 0.62, 0.22), fr, 0, 3.24, 0.06); const sg = signTex(k); add(new THREE.PlaneGeometry(2.7, 0.5), new THREE.MeshBasicMaterial({ map: sg, toneMapped: false, color: day ? "#C9C2B6" : "#E9E2D6" }), 0, 3.25, 0.18);
        if (k % 3 !== 1) { const aw = tex(256, 64, (g) => { for (let j = 0; j < 8; j++) { g.fillStyle = j % 2 ? "#EFE7D8" : SHOPS[k][1]; g.fillRect(j * 32, 0, 32, 64); } }); add(new THREE.BoxGeometry(2.9, 0.03, 1.25), new THREE.MeshStandardMaterial({ map: aw, roughness: 0.8, side: THREE.DoubleSide }), 0, 2.72, 0.66, 0.38); }
      }
      b += n; house++;
    }
    const by: Record<string, Inst[]> = {}; inst.forEach((i) => (by[i.name] ??= []).push(i)); const col = new THREE.Color();
    for (const [name, list] of Object.entries(by)) for (const part of kit[name] ?? []) { const glass = /glass/.test(part.m.name), mat = glass ? new THREE.MeshStandardMaterial({ color: "#1B2733", roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.30 }) : part.m.clone(); const im = new THREE.InstancedMesh(part.g, mat, list.length); im.castShadow = !glass; im.receiveShadow = true; list.forEach((l, i) => { im.setMatrixAt(i, l.m); if (!glass) im.setColorAt(i, col.set(l.tint && /plaster|trim/.test(part.m.name) ? l.tint : "#FFFFFF")); }); im.frustumCulled = false; group.add(im); }
    const rt = roomTex(); for (let k = 0; k < 8; k++) { const l = lit.filter((q) => q.k === k); if (!l.length) continue; const g = new THREE.PlaneGeometry(2.3, 2.4), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 4) + uv.getX(i)) / 4, (Math.floor(k / 4) + uv.getY(i)) / 2); const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: rt, toneMapped: false, color: day ? "#4A4744" : ["#FFFFFF", "#D8CDBF", "#B9AFA6"][k % 3] }), l.length); l.forEach((q, i) => im.setMatrixAt(i, q.m)); im.frustumCulled = false; group.add(im); }
    group.traverse((o) => { o.matrixAutoUpdate = true; }); return { group };
  }, [kit, bays, seed, shops, day]);
  return <group position={[side === 1 ? x0 : x0 + bays * 3, 0.14, z]} rotation={[0, side === 1 ? 0 : Math.PI, 0]}><primitive object={group} /></group>;
};

// ---------------- pavement, lamps, people, traffic ----------------
const Pavement: React.FC<{ z0: number; z1: number }> = ({ z0, z1 }) => {
  const [d, n] = useLoader(THREE.TextureLoader, [staticFile("textures/concrete_pavers_diff_1k.jpg"), staticFile("textures/concrete_pavers_nor_gl_1k.jpg")]);
  const m = useMemo(() => { const dd = d.clone(), nn = n.clone(); for (const t of [dd, nn]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(140, Math.abs(z1 - z0) / 1.8); t.anisotropy = 12; t.needsUpdate = true; } dd.colorSpace = THREE.SRGBColorSpace; return { p: new THREE.MeshStandardMaterial({ map: dd, normalMap: nn, color: "#9C9A98", roughness: 0.42 }), k: new THREE.MeshStandardMaterial({ color: "#8E8D89", roughness: 0.5 }) }; }, [d, n]);
  const lo = Math.min(z0, z1), hi = Math.max(z0, z1), kerb = Math.abs(z0) < Math.abs(z1) ? z0 : z1; return (<group><mesh material={m.p} position={[30, 0.139, (lo + hi) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[252, hi - lo]} /></mesh><mesh material={m.k} position={[30, 0.07, kerb]} receiveShadow><boxGeometry args={[252, 0.145, 0.24]} /></mesh></group>);
};
const halo = (color: string, op: number) => new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
export const useModel = (n: string) => { const { scene } = useLoader(GLTFLoader, staticFile(`models/abs/${n}.glb`)); return useMemo(() => { const s = scene.clone(true); s.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; } }); return s; }, [scene]); };
export const Prop: React.FC<{ n: string; at?: [number, number, number]; ry?: number; k?: number; rot?: [number, number, number]; tint?: [number, number, number]; /** dye the whole piece like leather: dark in the folds, this colour in the light */ leather?: [number, number, number] }> = ({ n, at = [0, 0, 0], ry = 0, k = 1, rot, tint, leather }) => { const s = useModel(n); useMemo(() => { if (tint) s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const c = (m.material as THREE.MeshStandardMaterial).clone(); c.color = new THREE.Color().setRGB(...tint); m.material = c; } }); }, [s, tint?.join()]); useMemo(() => { if (leather) s.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const c = (m.material as THREE.MeshStandardMaterial).clone(); c.customProgramCacheKey = () => `leather-${leather.join()}`; c.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>\n { float l = dot(diffuseColor.rgb, vec3(0.34)); diffuseColor.rgb = vec3(${leather.map((v) => v.toFixed(3)).join(", ")}) * (0.10 + 0.90 * smoothstep(0.0, 0.10, l)); }`); }; m.material = c; }); }, [s, leather?.join()]); return <group position={at} rotation={rot ?? [0, ry, 0]} scale={k}><primitive object={s} /></group>; };
const StreetLamp: React.FC<{ at: [number, number, number]; ry: number; day?: boolean }> = ({ at, ry, day }) => { const h = useMemo(() => halo("#FFC98A", 0.8), []); return <group position={at} rotation={[0, ry, 0]} scale={1.18}><Prop n="street_lamp_01" /><mesh position={[0, 3.28, 0]}><sphereGeometry args={[0.10, 14, 10]} /><meshBasicMaterial color={day ? "#B9B6AE" : "#FFF1D0"} toneMapped={false} /></mesh><sprite visible={!day} material={h} position={[0, 3.3, 0]} scale={[2.4, 2.4, 1]} /></group>; };
const wheelGeo = () => new THREE.CylinderGeometry(0.335, 0.335, 0.22, 28).rotateX(Math.PI / 2);
/** another car in the traffic (plain dark wheels: it is never the hero); heading 1 = towards +x */
/** the face of a plain alloy wheel, for cars in the distance */
let SPOKES: THREE.MeshStandardMaterial | null = null;
const spokes = () => { if (SPOKES) return SPOKES; const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!; g.fillStyle = "#1B1D21"; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.strokeStyle = "#B4B9C0"; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 119, 0, 7); g.stroke(); g.lineCap = "round"; for (let i = 0; i < 5; i++) for (const d of [-0.13, 0.13]) { const a = (i / 5) * Math.PI * 2; g.lineWidth = 15; g.beginPath(); g.moveTo(Math.cos(a) * 22, Math.sin(a) * 22); g.lineTo(Math.cos(a + d) * 116, Math.sin(a + d) * 116); g.stroke(); } g.fillStyle = "#C3C8CE"; g.beginPath(); g.arc(0, 0, 32, 0, 7); g.fill(); g.fillStyle = "#3A3D43"; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (SPOKES = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.4 })); };
export const Traffic: React.FC<{ x: number; z: number; dir?: 1 | -1; paint: string; brake?: boolean; day?: boolean; solid?: boolean }> = ({ x, z, dir = 1, paint, brake, day, solid }) => {
  const m = useMemo(() => ({ w: new THREE.MeshStandardMaterial({ color: "#141518", roughness: 0.8 }), r: new THREE.MeshStandardMaterial({ color: "#8C9197", roughness: 0.35, metalness: 0.8 }), face: spokes(), g: wheelGeo(), hub: new THREE.CylinderGeometry(0.225, 0.225, 0.225, 20).rotateX(Math.PI / 2), h: halo("#FFF3D6", 0.95), t: halo("#FF2A1E", brake ? 0.9 : 0.5), tl: new THREE.MeshBasicMaterial({ color: brake ? "#FF4A36" : "#B32018", toneMapped: false }), hl: new THREE.MeshBasicMaterial({ color: "#FFFBEA", toneMapped: false }) }), [brake]);
  return (<group position={[x, 0, z]} rotation={[0, dir === 1 ? 0 : Math.PI, 0]}><BlenderSedan paint={paint} solid={solid} />{[SEDAN.front, SEDAN.rear].map((a) => [-1, 1].map((s) => <group key={`${a}${s}`} position={[a, 0.335, s * 0.80]}><mesh geometry={m.g} material={m.w} castShadow /><mesh geometry={m.hub} material={m.r} /><group rotation={[0, 0, -(dir * x) / 0.335]}><mesh material={m.face} position={[0, 0, s * 0.1145]} rotation={[0, s === 1 ? 0 : Math.PI, 0]}><circleGeometry args={[0.226, 32]} /></mesh></group></group>))}
    {[-0.66, 0.66].map((s) => <group key={s}><mesh material={m.hl} visible={!day} position={[2.36, 0.70, s]}><sphereGeometry args={[0.055, 12, 10]} /></mesh>{!day && <><sprite material={m.h} position={[2.42, 0.70, s]} scale={[1.7, 1.7, 1]} /><sprite material={m.t} position={[-2.44, 0.88, s]} scale={[0.9, 0.9, 1]} /></>}</group>)}</group>);
};
const Walker: React.FC<{ who: Who; x: number; z: number; t: number; dir: 1 | -1; brolly?: string }> = ({ who, x, z, t, dir, brolly }) => {
  const m = useMemo(() => brolly ? new THREE.MeshStandardMaterial({ color: brolly, roughness: 0.6, side: THREE.DoubleSide }) : null, [brolly]);
  return (<group position={[x + dir * 1.35 * t, 0.14, z]}><Person who={who} t={t + 3} acts={[{ clip: "Walking", from: 0 }]} facing={dir * Math.PI / 2} />{m && <group position={[0.05 * dir, 0, 0.12]}><mesh material={m} position={[0, 1.92, 0]} castShadow><coneGeometry args={[0.55, 0.26, 8, 1, true]} /></mesh><mesh material={m} position={[0, 1.55, 0]}><cylinderGeometry args={[0.008, 0.008, 0.9, 6]} /></mesh></group>}</group>);
};

const loop = (x: number) => ((((x + 62) % 128) + 128) % 128) - 62;
export type StreetProps = { S: number; t?: number; children?: React.ReactNode; /** drive the world past the car instead */ shift?: number; look?: [number, number, number]; shadowR?: number; traffic?: boolean; people?: boolean; env?: number; exposure?: number; key?: React.Key; road?: boolean; sun?: number; /** cars queueing up behind */ behind?: boolean; /** a dry, sunny day */ day?: boolean };
export const StreetSky: React.FC<{ S: number; look?: [number, number, number]; shadowR?: number; env?: number; exposure?: number; sun?: number; day?: boolean }> = ({ S, look = [0, 0, 0], shadowR = 9, env = 1.0, exposure = 1.0, sun = 0.8, day = false }) => {
  const info = useHdri(day ? "cumulus" : "city"), yaw = 1.9 - (info.sunU - 0.5) * Math.PI * 2, dir = hdriSunDir(info, yaw); dir.y = Math.max(dir.y, 0.5); dir.normalize();
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: m2u(-0.05), sun: dir, horizon: day ? "#CFDDEA" : "#A9B4C6", haze: day ? "#C4D3E2" : "#7F8CA3", zenith: day ? "#5C8FC8" : "#46557F", rho: 1.6e-4, scaleH: m2u(1500) }; const p = new THREE.Vector3(...look).addScaledVector(new THREE.Vector3(...(day ? [-0.52, 0.74, 0.40] : [-0.35, 0.85, 0.4])).normalize(), 40);
  return (<><PhotoSky atmo={atmo} name={day ? "cumulus" : "citySky"} envName={day ? "cumulus" : "city"} yaw={yaw} env={env} exposure={exposure} /><fogExp2 attach="fog" args={[day ? "#C6D4E2" : "#7C8BA3", (day ? 0.0035 : 0.0075) / S]} />
    <group scale={S}><directionalLight position={p.toArray()} intensity={sun} color={day ? "#FFF0D8" : "#D5DEF0"} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-shadowR} shadow-camera-right={shadowR} shadow-camera-top={shadowR} shadow-camera-bottom={-shadowR} shadow-camera-near={1} shadow-camera-far={90} shadow-bias={-0.0006} shadow-normalBias={0.02} onUpdate={(l) => { l.target.position.set(...look); l.parent?.add(l.target); l.target.updateMatrixWorld(); }} />{day && <><directionalLight position={[2, 5, 10]} intensity={0.9} color="#F2F6FC" /><directionalLight position={[-2, 5, -10]} intensity={0.9} color="#F2F6FC" /></>}<hemisphereLight args={day ? ["#DCE8F6", "#A89A88", 1.5] : ["#B4C2DA", "#7A6350", 0.45]} /></group></>);
};
export const Street: React.FC<StreetProps> = ({ S, t = 0, children, shift = 0, look, shadowR, traffic = true, people = true, env, exposure, sun, behind = true, day = false }) => {
  const paint = useMemo(() => streetPaint(), []);
  return (<><StreetSky S={S} look={look} shadowR={shadowR} env={env} exposure={exposure} sun={sun} day={day} />
    <group scale={S}>
      <WetGround S={S} size={[252, 14]} at={[30, 0, 1.8]} paint={paint} paintRepeat={24} shift={shift} dry={day} color={day ? "#9A9C9F" : undefined} gloss={day ? 0 : 1} paintMid={day ? 1.8 : 0} />
      <group position={[-shift, 0, 0]}><Pavement z0={Z.kerbL} z1={Z.wallL} /><Pavement z0={Z.kerbR} z1={Z.wallR} />
        <Houses day={day} x0={-66} bays={54} z={Z.wallL} side={1} seed={3} /><Houses day={day} x0={-66} bays={54} z={Z.wallR} side={-1} seed={8} /><group position={[98, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><Houses day={day} x0={-16} bays={12} z={0} side={1} seed={5} shops={false} /></group><group position={[-70, 0, 0]} rotation={[0, Math.PI / 2, 0]}><Houses day={day} x0={-16} bays={12} z={0} side={1} seed={6} shops={false} /></group>
        {[-30, -14, 2, 18, 34, 50, 66].map((x, i) => <React.Fragment key={x}><StreetLamp day={day} at={[x + 3, 0.14, Z.kerbL - 0.55]} ry={Math.PI / 2} />{i % 2 === 0 && <StreetLamp day={day} at={[x + 9, 0.14, Z.kerbR + 0.55]} ry={-Math.PI / 2} />}<Prop n="planter_box_01" at={[x + 9, 0.14, Z.kerbL - 0.6]} />{i % 2 === 1 && <Prop n="planter_box_01" at={[x + 3, 0.14, Z.kerbR + 0.6]} />}</React.Fragment>)}
        <Prop n="CoffeeCart_01" at={[15, 0.14, -7.2]} ry={0.3} />
        {people && <><Walker who="megan" x={3} z={-7.3} t={t} dir={1} brolly={day ? undefined : "#C23B34"} /><Walker who="remy" x={-9} z={-6.8} t={t} dir={1} /><Walker who="louise" x={8} z={10.3} t={t} dir={-1} brolly={day ? undefined : "#2F5F8F"} /><Walker who="pete" x={18.5} z={10.9} t={t} dir={-1} brolly={day ? undefined : "#D9A33A"} /><Walker who="kate" x={-3} z={11.2} t={t} dir={1} brolly={day ? undefined : "#3E7A58"} /></>}
      </group>
      {traffic && <><Traffic day={day} x={loop(46 - 9 * t)} z={Z.on1} dir={-1} paint="#8E9AA5" /><Traffic day={day} x={loop(66 - 9 * t)} z={Z.on2} dir={-1} paint="#1E2C3E" /><Traffic day={day} x={loop(92 - 9 * t)} z={Z.on1} dir={-1} paint="#A83A2C" /><Traffic day={day} x={loop(8 - 9 * t)} z={Z.on2} dir={-1} paint="#D9A93C" /><Traffic day={day} x={62} z={Z.left} dir={1} paint="#D8D6CE" />{behind && <><Traffic day={day} x={-19} z={0.1} dir={1} paint="#7C2A2A" /><Traffic day={day} x={-29} z={-3.5} dir={1} paint="#C9CED4" /><Traffic day={day} x={-37} z={0} dir={1} paint="#2D3F57" /></>}</>}
      {children}
    </group></>);
};
