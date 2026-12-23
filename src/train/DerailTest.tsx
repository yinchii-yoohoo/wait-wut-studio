// Test clip for the owner: the derailment only (23 Dec 2026). Sim time starts at T0.
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneCanvas } from "../common/three";
import { ATMO_DEFAULT, Atmo, Ground, hdriSunDir, m2u, PhotoSky, Terrain, U, useHdri } from "../common/world";
import { bodyPos, crushTime, DerailFx, DerailTrain } from "./Derail";
import { mulberry } from "./track";
import { Ballast, Banks, Rails, sd, Sleepers } from "./track";

export const T0 = 0.95;
const S = 1 / U;
const Sun: React.FC<{ dir: THREE.Vector3; at: THREE.Vector3; size: number }> = ({ dir, at, size }) => {
  const target = React.useMemo(() => new THREE.Object3D(), []);
  target.position.copy(at);
  return (<><primitive object={target} /><directionalLight position={at.clone().addScaledVector(dir, 70).toArray()} target={target} intensity={3} color="#FFF0D8" castShadow shadow-mapSize={[4096, 4096]} shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size} shadow-camera-bottom={-size} shadow-camera-near={1} shadow-camera-far={160} shadow-bias={-0.0004 * Math.min(1, size / 12)} shadow-normalBias={0.03 * Math.min(1, size / 34)} /></>);
};
/** sky, far hills and light; children in metres */
export const Outdoors: React.FC<{ sunAt: THREE.Vector3; sunSize?: number; hills?: number; children?: React.ReactNode }> = ({ sunAt, sunSize = 34, hills = -2.5, children }) => {
  const info = useHdri("cumulus");
  const yaw = 2.35 - (info.sunU - 0.5) * Math.PI * 2;
  const sun = hdriSunDir(info, yaw);
  const atmo: Atmo = { ...ATMO_DEFAULT, seaY: -m2u(50), sun, horizon: "#DCE8F2", haze: "#C9D9E6", rho: 3.2e-4, scaleH: m2u(1200) };
  return (
    <>
      <PhotoSky atmo={atmo} name="cumulus" yaw={yaw} env={0.85} exposure={0.95} />
      <Ground atmo={atmo} height={47} color="#5C7A3A" />
      <group position={[0, m2u(hills - 49.6 * 0.28), 0]} scale={[1, 0.28, 1]}><Terrain atmo={atmo} spec={{ kind: "hills", size: [16000, 16000], res: [300, 300], seed: 3 }} position={[0, 0, 0]} /></group>
      <hemisphereLight args={["#CFE2F5", "#5A6B48", 0.45]} />
      <group scale={S}><Sun dir={sun} at={sunAt} size={sunSize} />{children}</group>
    </>
  );
};
type Blades = { s: [number, number]; d: [number, number]; n: number }[];
export const RailWorld: React.FC<{ t: number; sunAt: THREE.Vector3; sunSize?: number; children?: React.ReactNode; blades?: Blades; near?: [number, number]; crush?: boolean }> = ({ t, sunAt, sunSize, children, blades, near, crush = true }) => (
  <Outdoors sunAt={sunAt} sunSize={sunSize}>
    <Ballast near={near} /><Sleepers /><Rails t={t} />
    <Banks t={t} crush={crush ? crushTime : undefined} blades={blades} />
    {children}
  </Outdoors>
);

/** trees made of leaf cards (soft light, see-through edges), well back on both sides */
export const leafTex = () => {
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d")!, r = mulberry(4);
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.28, q = Math.sqrt(r()) * n * 0.42, x = n / 2 + Math.cos(a) * q, y = n / 2 + Math.sin(a) * q, l = 26 + r() * 24;
    g.save(); g.translate(x, y); g.rotate(r() * 6.28);
    const v = 105 + r() * 120; g.fillStyle = `rgb(${v * 0.62},${v * 0.86},${v * 0.34})`;
    g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -l * 0.42, l / 2, 0); g.quadraticCurveTo(0, l * 0.42, -l / 2, 0); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
export const treeGeo = (seed: number) => {
  const r = mulberry(seed), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [];
  const blobs = new Array(11).fill(0).map((_, i) => { const a = r() * 6.28, q = i ? 0.1 + r() * 0.24 : 0; return new THREE.Vector4(Math.cos(a) * q, 0.42 + r() * 0.42, Math.sin(a) * q, 0.13 + r() * 0.1); });
  const c0 = new THREE.Vector3(0, 0.58, 0), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
  for (const b of blobs) for (let i = 0; i < 60; i++) {
    n.set(r() - 0.5, r() - 0.42, r() - 0.5).normalize();
    p.set(b.x, b.y, b.z).addScaledVector(n, b.w * (0.7 + r() * 0.4));
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); v.crossVectors(n, u).applyAxisAngle(u, (r() - 0.5) * 1.1);
    const s = 0.07 + r() * 0.04, out = p.clone().sub(c0).normalize().lerp(n, 0.35).normalize();
    const shade = 0.42 + 0.58 * THREE.MathUtils.clamp((p.y - 0.36) / 0.5, 0, 1) * (0.75 + 0.25 * r());
    for (const [a, q] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (u.x * a + v.x * q) * s, p.y + (u.y * a + v.y * q) * s, p.z + (u.z * a + v.z * q) * s); nor.push(out.x, out.y, out.z); uv.push((a + 1) / 2, (q + 1) / 2); col.push(shade, shade, shade); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
};
export const Trees: React.FC = () => {
  const o = React.useMemo(() => {
    const r = mulberry(14), N = 130, tex = leafTex();
    const leaf = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true });
    const bark = new THREE.MeshStandardMaterial({ color: "#4B3B2D", roughness: 1 });
    const crowns = [1, 2, 3].map((k) => new THREE.InstancedMesh(treeGeo(k * 7), leaf, N));
    const tg = new THREE.CylinderGeometry(0.014, 0.026, 0.6, 9); tg.translate(0, 0.3, 0);
    const trunk = new THREE.InstancedMesh(tg, bark, N * 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = [0, 0, 0], c = new THREE.Color();
    let tn = 0;
    for (let i = 0; i < N; i++) {
      // clumps along hedgerows, not an even scatter
      const side = i % 3 ? -1 : 1, clump = Math.floor(r() * 9), s = -330 + clump * 48 + (r() - 0.5) * 34, d = side * (58 + ((clump * 37) % 90) + (r() - 0.5) * 22);
      const p = s < -79 ? new THREE.Vector3(s, 0, d) : sd(s, d), h = 7 + r() * 8, k = i % 3;
      m.compose(new THREE.Vector3(p.x, -2.4, p.z), q.setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(h * (0.9 + r() * 0.3), h, h * (0.9 + r() * 0.3)));
      crowns[k].setMatrixAt(n[k], m); crowns[k].setColorAt(n[k]++, c.setHSL(0.24 + r() * 0.05, 0.25, 0.62 + r() * 0.22)); trunk.setMatrixAt(tn++, m);
    }
    crowns.forEach((x, k) => { x.count = n[k]; x.frustumCulled = false; }); trunk.count = tn; trunk.frustumCulled = false;
    return [...crowns, trunk];
  }, []);
  return (<>{o.map((x, i) => <primitive key={i} object={x} />)}</>);
};
export const CRASH_BLADES: Blades = [{ s: [84, 117], d: [3.2, 13], n: 13000 }, { s: [50, 118], d: [3.2, 46], n: 46000 }, { s: [-60, 60], d: [3.2, 34], n: 34000 }, { s: [-10, 110], d: [-9, -3.2], n: 9000 }];
const sm = THREE.MathUtils.smoothstep;
/** the crash camera at simulation time T (metres): out to the side first, so the whole long train and its rails show; then it sinks to the plain front wheel */
export const crashCam = (T: number) => {
  const c = bodyPos("car0", T), nose = c.clone().add(new THREE.Vector3(7, 0, 0));
  const u = sm(T, 0.4, 2.0), v = sm(T, 1.4, 4.0);
  const p = new THREE.Vector3(66, 3.4, 18).lerp(new THREE.Vector3(100, 2.0, 9.5), u).lerp(new THREE.Vector3(108.5, 1.0, 6.4), v).add(new THREE.Vector3(0, 0.95 * sm(T, 3.0, 4.2), 0));
  const near = Math.max(0, 1 - Math.abs(c.x + 8 - p.x) / 26), sh = near * near * 0.05;
  const j = (k: number) => sh * (Math.sin(T * 41 + k * 5) + 0.6 * Math.sin(T * 67 + k * 11));
  const w = sm(T, 3.0, 4.1), wheel = bodyPos("c0b0w0", T).add(new THREE.Vector3(-0.45, 0.2, 0.75));
  const look = nose.clone().add(new THREE.Vector3(-6 + 4 * u, 0.1, 0.2 * u)).lerp(wheel, w), dist = p.distanceTo(nose);
  const H = 16 - 3.2 * u - 4.6 * sm(T, 1.8, 3.4) - 4.2 * w; // height of the picture at the nose, in metres
  return { pos: new THREE.Vector3(p.x + j(1), p.y + j(2), p.z + j(3)), target: new THREE.Vector3(look.x + j(4), look.y + j(5), look.z + j(6)), fov: THREE.MathUtils.clamp((2 * Math.atan(H / dist / 2) * 180) / Math.PI, 9, 46) };
};
export const DerailTest: React.FC = () => {
  const { fps } = useVideoConfig();
  const T = 0.5, t = T + useCurrentFrame() / fps, c = bodyPos("car0", t);
  const pose = (tt: number) => { const q = crashCam(T + tt); return { pos: q.pos.multiplyScalar(S), target: q.target.multiplyScalar(S), fov: q.fov }; };
  return (
    <AbsoluteFill>
      <SceneCanvas pose={pose} shadows env={0} far={4e5} near={0.05} logDepth>
        <RailWorld t={t} sunAt={new THREE.Vector3(c.x + 2, 0, c.z + 3)} near={[-50, 112]} blades={CRASH_BLADES}><Trees /><DerailTrain t={t} /><DerailFx t={t} /></RailWorld>
      </SceneCanvas>
    </AbsoluteFill>
  );
};
