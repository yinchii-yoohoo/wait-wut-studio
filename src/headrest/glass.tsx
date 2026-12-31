// The see-through figure of the headrest clip (owner, 31 Dec: no crash-test dummy). Real bones, a glass skin. METRES, car axes: +x forwards, +y up, right = +z,
// standing on y = 0 as in the source. The neck is a chain of eight joints; the skin follows it.
// Bones: Écorché (github.com/Charleeh/ecorche), CC BY-SA 4.0, based on BodyParts3D (DBCLS) and Z-Anatomy. Skin: BodyParts3D. Built by blender/headrest_glass_body.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
/** joints from the bottom up: C7 on the chest ... the head on C1 (x, y) */
export const JOINTS: [number, number][] = [[-0.0011, 1.4442], [0.0026, 1.4606], [0.0048, 1.476], [0.0039, 1.4924], [0.0011, 1.5079], [-0.0022, 1.5242], [-0.005, 1.541], [-0.006, 1.560]];
/** bend of every joint in radians, + = backwards. `low`: share taken by the lower neck; a real hit first bends the low joints back and the top ones forward (the S) */
export const bend = (low: number, high: number) => [0.24, 0.22, 0.20, 0.16, 0.10, 0.04, 0.02, 0.02].map((l, i) => l * low + [0.02, 0.02, 0.04, 0.10, 0.16, 0.20, 0.20, 0.26][i] * high);
const chain = (a: number[]) => { const M = [new THREE.Matrix4()]; for (let i = 0; i < 8; i++) { const [x, y] = JOINTS[i]; M.push(M[i].clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0)).multiply(new THREE.Matrix4().makeRotationZ(a[i])).multiply(new THREE.Matrix4().makeTranslation(-x, -y, 0))); } return M; };
export const headAt = (a: number[], p: [number, number, number] = [0.01, 1.62, 0]) => new THREE.Vector3(...p).applyMatrix4(chain(a)[8]);
const BONE: Record<string, number> = { spine: 0, ribs: 0, C7: 1, C6: 2, C5: 3, C4: 4, C3: 5, C2: 6, C1: 7, skull: 8, D_seventh: 0.5, D_sixth: 1.5, D_fifth: 2.5, D_fourth: 3.5, D_third: 4.5, D_axis: 5.5 };
const HOT = new THREE.Color("#C42408");
const half = (M: THREE.Matrix4[], k: number) => { const i = Math.floor(k), f = k - i; if (f < 1e-3) return M[i]; const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p2 = new THREE.Vector3(), q2 = new THREE.Quaternion(); M[i].decompose(p, q, s); M[i + 1].decompose(p2, q2, s); return new THREE.Matrix4().compose(p.lerp(p2, f), q.slerp(q2, f), s); };
const RIM = `float fr = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), uP);
 float cut = smoothstep(uLow, uLow + 0.16, vRest.y) * (1.0 - smoothstep(0.165, 0.215, abs(vRest.z)) * (1.0 - smoothstep(1.24, 1.40, vRest.y)));
 diffuseColor.a = mix(uA, uB, fr) * cut; diffuseColor.rgb = mix(uC0, uC1, fr);`;
const glass = (side: THREE.Side, a: number, b: number, p: number) => { const m = new THREE.MeshPhysicalMaterial({ roughness: 0.12, metalness: 0, transparent: true, side, depthWrite: side === THREE.FrontSide, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.65 });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uA: { value: a }, uB: { value: b }, uP: { value: p }, uLow: { value: 1.04 }, uC0: { value: new THREE.Color("#3F7FA8") }, uC1: { value: new THREE.Color("#CFE8F8") } });
    sh.vertexShader = "attribute vec3 rest; varying vec3 vRest;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vRest = rest;");
    sh.fragmentShader = "varying vec3 vRest; uniform float uA, uB, uP, uLow; uniform vec3 uC0, uC1;\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + RIM); };
  m.customProgramCacheKey = () => `glass${a}${b}${p}`; return m; };
export const GlassBody: React.FC<{ /** joint bends, see `bend` */ a: number[]; /** 0..1 how hot each neck joint glows */ hot?: number[]; skin?: number; /** skull and ribs too (looks like a skeleton: off) */ all?: boolean }> = ({ a, hot, skin = 1, all }) => {
  const { scene } = useLoader(GLTFLoader, staticFile("models/headrest/glass.glb"));
  const o = useMemo(() => { const g: Record<string, THREE.BufferGeometry> = {}; scene.updateMatrixWorld(true); scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) g[m.name] = m.geometry.clone().applyMatrix4(m.matrixWorld); });
    const s = g.skin, P = s.attributes.position as THREE.BufferAttribute, n = P.count, w = new Float32Array(n); s.setAttribute("rest", new THREE.BufferAttribute(new Float32Array(P.array as Float32Array), 3));
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), f = Math.max(0, x), lo = 1.436 - 0.35 * f, hi = Math.max(lo + 0.03, 1.560 - 1.25 * f); let u = THREE.MathUtils.clamp((y - lo) / (hi - lo), 0, 1); const r = Math.hypot(P.getZ(i), x); if (y < 1.5) u *= 1 - THREE.MathUtils.smoothstep(r, 0.075, 0.13); w[i] = u * 8; }
    const bone = () => new THREE.MeshPhysicalMaterial({ color: "#E9E1D0", roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.4, emissive: "#FF4308", emissiveIntensity: 0, envMapIntensity: 0.7 });
    return { g, w, rest: s.attributes.rest.array as Float32Array, mats: Object.fromEntries(Object.keys(BONE).map((k) => [k, bone()])), disc: new THREE.MeshPhysicalMaterial({ color: "#8FB4C6", roughness: 0.35, clearcoat: 0.5, emissive: "#FF4308", emissiveIntensity: 0 }), inn: glass(THREE.BackSide, 0.05, 0.40, 1.8), out: glass(THREE.FrontSide, 0.16, 0.92, 2.0) }; }, [scene]);
  const M = chain(a), key = a.map((q) => q.toFixed(5)).join();
  useMemo(() => { const P = o.g.skin.attributes.position as THREE.BufferAttribute, R = o.rest, e = M.map((m) => m.elements); for (let i = 0; i < P.count; i++) { const k = o.w[i], j = Math.min(7, Math.floor(k)), f = k - j, x = R[3 * i], y = R[3 * i + 1], z = R[3 * i + 2], A = e[j], B = e[j + 1]; P.setXYZ(i, (A[0] * x + A[4] * y + A[12]) * (1 - f) + (B[0] * x + B[4] * y + B[12]) * f, (A[1] * x + A[5] * y + A[13]) * (1 - f) + (B[1] * x + B[5] * y + B[13]) * f, z); } P.needsUpdate = true; o.g.skin.computeVertexNormals(); }, [o, key]); // eslint-disable-line
  return (<group>{Object.entries(BONE).map(([k, i]) => { if (!o.g[k] || (!all && (k === "skull" || k === "ribs"))) return null; const d = k.startsWith("D_"), h = hot && i > 0.2 && i < 7.5 ? hot[Math.min(7, Math.floor(i))] : 0, m = o.mats[k]; m.color.set(d ? "#6F93A6" : "#CFC3AC").lerp(HOT, 0.92 * h); m.emissiveIntensity = h * 0.42; return <React.Fragment key={k}><mesh geometry={o.g[k]} material={m} matrixAutoUpdate={false} matrix={half(M, i)} castShadow />{h > 0.02 && !d && <mesh geometry={o.g[k]} matrixAutoUpdate={false} matrix={half(M, i)} renderOrder={12}><meshBasicMaterial color="#F01E08" transparent opacity={0.42 * h} depthTest={false} depthWrite={false} toneMapped={false} /></mesh>}</React.Fragment>; })}
    {skin > 0 && <><mesh geometry={o.g.skin} material={o.inn} renderOrder={8} frustumCulled={false} /><mesh geometry={o.g.skin} material={o.out} renderOrder={9} frustumCulled={false} /></>}</group>);
};

/** the skin of the resting figure as points (for laying the belt on it) */
export const useSkin = () => { const { scene } = useLoader(GLTFLoader, staticFile("models/headrest/glass.glb")); return useMemo(() => { const out: THREE.Vector3[] = []; scene.updateMatrixWorld(true); scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh && m.name === "skin") { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld)); } }); return out; }, [scene]); };
