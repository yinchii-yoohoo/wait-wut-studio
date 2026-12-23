// Railway for the train-wheels clip (23 Dec 2026). METRES, three axes: x forward, y up (rail top = 0), z = right.
// Same geometry as physics/derail.py: straight for x < 0, then a bend to the LEFT with radius R.
import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm } from "../common/world";
import DATA from "./derail.json";

export const R = DATA.R;
export const YW = 0.7525;
/** centre line at distance s: position and heading (heading > 0 = turned left) */
export const centre = (s: number) => {
  if (s <= 0) return { x: s, z: 0, a: 0 };
  const a = s / R;
  return { x: R * Math.sin(a), z: -R * (1 - Math.cos(a)), a };
};
/** point at (s, d): d = metres to the right (the outside of the bend) */
export const sd = (s: number, d: number, y = 0) => {
  const c = centre(s);
  return new THREE.Vector3(c.x + Math.sin(c.a) * d, y, c.z + Math.cos(c.a) * d);
};
export const toSD = (x: number, z: number) => {
  if (x <= 0) return { s: x, d: z };
  const y = -z;
  return { s: R * Math.atan2(x, R - y), d: Math.hypot(x, y - R) - R };
};
const HX = [0, 1.75, 2.75, 3.4, 7.5, 9, 400], HY = [-0.2, -0.2, -0.72, -0.78, -1.75, -1.85, -1.95];
export const groundAt = (d: number) => {
  const a = Math.abs(d);
  for (let i = 1; i < HX.length; i++) if (a <= HX[i]) return HY[i - 1] + ((HY[i] - HY[i - 1]) * (a - HX[i - 1])) / (HX[i] - HX[i - 1]);
  return HY[HY.length - 1];
};
export const groundXZ = (x: number, z: number) => groundAt(toSD(x, z).d);

export const mulberry = (a: number) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const tex = (n: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  return t;
};
export const STONES = ["#8D8780", "#A19A91", "#77726C", "#B1AAA0", "#6A655F", "#958C80", "#827C78"];
const ballastTex = () => tex(1024, (g) => {
  const r = mulberry(5);
  g.fillStyle = "#55514C"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 5200; i++) {
    const x = r() * 1024, y = r() * 1024, s = 7 + r() * 13;
    g.fillStyle = STONES[Math.floor(r() * STONES.length)];
    for (const [ox, oy] of [[0, 0], [1024, 0], [0, 1024]]) {
      g.beginPath();
      const n = 5 + Math.floor(r() * 3), a0 = r() * 6;
      for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.283, q = s * (0.75 + 0.35 * Math.sin(k * 2.4 + a0)); g.lineTo(x - ox + Math.cos(a) * q, y - oy + Math.sin(a) * q * 0.85); }
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(30,28,26,0.45)"; g.lineWidth = 2; g.stroke();
    }
  }
});

/** ribbon mesh over (s, d) with heights from groundAt plus gentle bumps on the grass */
const ribbon = (s0: number, s1: number, ds: number, dlist: number[], bump: number, uvScale: number) => {
  const ns = Math.round((s1 - s0) / ds) + 1, nd = dlist.length;
  const pos = new Float32Array(ns * nd * 3), uv = new Float32Array(ns * nd * 2), idx: number[] = [];
  for (let i = 0; i < ns; i++) for (let j = 0; j < nd; j++) {
    const s = s0 + i * ds, d = dlist[j], p = sd(s, d), k = (i * nd + j);
    const far = Math.max(0, Math.abs(d) - 8);
    pos[k * 3] = p.x; pos[k * 3 + 2] = p.z;
    pos[k * 3 + 1] = groundAt(d) + bump * (fbm(p.x * 0.35, p.z * 0.35, 3) - 0.5) + far * 0.012 * (fbm(p.x * 0.03, p.z * 0.03, 3, 3) - 0.45);
    uv[k * 2] = s / uvScale; uv[k * 2 + 1] = d / uvScale;
    if (i < ns - 1 && j < nd - 1) idx.push(k, k + 1, k + nd, k + 1, k + nd + 1, k + nd);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure it faces up
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const q = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = q; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
};

// rail profile (60E1-like), z across, y up, top at 0; index ranges: which points belong to the shiny head
const PROFILE: [number, number][] = [[-0.036, -0.012], [-0.024, -0.002], [0, 0], [0.024, -0.002], [0.036, -0.012], [0.036, -0.038], [0.0085, -0.052], [0.0085, -0.13], [0.03, -0.15], [0.075, -0.16], [0.075, -0.172], [-0.075, -0.172], [-0.075, -0.16], [-0.03, -0.15], [-0.0085, -0.13], [-0.0085, -0.052], [-0.036, -0.038]];
const TIP = (() => {
  // when each metre of the outer rail lets go (from the simulation)
  const m = new Map<number, number>();
  for (const [s, side, t] of DATA.tipped as [number, number, number][]) if (side === -1) m.set(Math.round(s * 2) / 2, t);
  return m;
})();
const S0 = -200, S1 = 260, DS = 0.5;
const tipAt = (() => {
  const n = Math.round((S1 - S0) / DS) + 1;
  const arr = new Array(n).fill(Infinity);
  for (const [s, t] of TIP) for (let k = -1; k <= 1; k++) { const i = Math.round((s + k * 0.5 - S0) / DS); if (i >= 0 && i < n) arr[i] = Math.min(arr[i], t); }
  return arr;
})();
export const Rails: React.FC<{ t: number }> = ({ t }) => {
  const mats = useMemo(() => ({
    head: new THREE.MeshStandardMaterial({ color: "#C9CDD2", metalness: 1, roughness: 0.22, side: THREE.DoubleSide }),
    body: new THREE.MeshStandardMaterial({ color: "#6A4A38", metalness: 0.35, roughness: 0.75, side: THREE.DoubleSide }),
  }), []);
  const n = tipAt.length;
  const amt = useMemo(() => {
    const raw = tipAt.map((q) => (t > q ? Math.min(1, (t - q) / 0.18) : 0));
    // steel bends smoothly: average over about 5 m
    return raw.map((_, i) => { let a = 0, w = 0; for (let k = -8; k <= 8; k++) { const g = Math.exp(-(k * k) / 22); a += (raw[Math.min(n - 1, Math.max(0, i + k))] ?? 0) * g; w += g; } return a / w; });
  }, [t, n]);
  const still = amt.every((a) => a < 0.001);
  const build = (side: 1 | -1, tip: number[] | null) => {
    const P = PROFILE.length, pos = new Float32Array(n * P * 3), head: number[] = [], body: number[] = [];
    for (let i = 0; i < n; i++) {
      const s = S0 + i * DS, c = centre(s), a = tip ? tip[i] : 0;
      const ang = a * 1.15, shift = a * 0.12, ca = Math.cos(ang), sa = Math.sin(ang);
      for (let j = 0; j < P; j++) {
        let [q, y] = PROFILE[j];
        if (a > 0) { const qx = q - 0.075, qy = y + 0.172; q = 0.075 + qx * ca + qy * sa + shift; y = -0.172 - qx * sa + qy * ca; }
        const d = side * YW + q, k = (i * P + j) * 3;
        pos[k] = c.x + Math.sin(c.a) * d; pos[k + 1] = y; pos[k + 2] = c.z + Math.cos(c.a) * d;
        if (i < n - 1) { const j2 = (j + 1) % P, A = i * P + j, B = i * P + j2, C = A + P, D = B + P; (j < 4 ? head : body).push(A, B, C, B, D, C); }
      }
    }
    return [head, body].map((ix) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; });
  };
  const inner = useMemo(() => build(-1, null), []); // eslint-disable-line
  const outer = useMemo(() => build(1, still ? null : amt), [still, amt]); // eslint-disable-line
  return (
    <group>
      {[inner, outer].map((g, i) => (
        <group key={i}>
          <mesh geometry={g[0]} material={mats.head} receiveShadow />
          <mesh geometry={g[1]} material={mats.body} castShadow receiveShadow />
        </group>
      ))}
    </group>
  );
};

/** concrete sleepers with clips, every 0.65 m */
export const Sleepers: React.FC = () => {
  const { sl, cl } = useMemo(() => {
    const sh = new THREE.Shape();
    // a trapezoid cross-section, lowered in the middle by scaling is overkill at this size
    sh.moveTo(-0.15, 0); sh.lineTo(0.15, 0); sh.lineTo(0.1, 0.2); sh.lineTo(-0.1, 0.2); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 });
    g.translate(0, 0, -1.3);
    const n = Math.floor((S1 - S0) / 0.65);
    const sl = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#B4AFA6", roughness: 0.92 }), n);
    const cg = new THREE.BoxGeometry(0.1, 0.035, 0.07);
    const cl = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: "#3E3A37", roughness: 0.6, metalness: 0.5 }), n * 4);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const r = mulberry(3), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const s = -30 + Math.round((S0 + 30) / 0.65) * 0.65 + i * 0.65, c = centre(s);
      q.setFromAxisAngle(up, c.a);
      m.compose(new THREE.Vector3(c.x, -0.372, c.z), q, one);
      sl.setMatrixAt(i, m);
      col.setHSL(0.09, 0.06, 0.62 + r() * 0.12); sl.setColorAt(i, col);
      [-1, 1].forEach((side, a) => [-1, 1].forEach((k, b) => {
        m.compose(sd(s, side * YW + k * 0.1, -0.155), q, one);
        cl.setMatrixAt(i * 4 + a * 2 + b, m);
      }));
    }
    sl.receiveShadow = sl.castShadow = true; cl.receiveShadow = true;
    sl.frustumCulled = cl.frustumCulled = false;
    return { sl, cl };
  }, []);
  return (<><primitive object={sl} /><primitive object={cl} /></>);
};

const rock = (seed: number) => {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position as THREE.BufferAttribute, r = mulberry(seed), seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!seen.has(key)) seen.set(key, 0.68 + r() * 0.5);
    const k = seen.get(key)!;
    p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.75, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};
export const ROCKS = [rock(1), rock(2), rock(3)];
export const stoneMat = () => new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.95 });

/** stone bed: a textured strip with real stones on top where the camera is close (s from a to b) */
export const Ballast: React.FC<{ near?: [number, number]; density?: number }> = ({ near = [-14, 105], density = 46 }) => {
  const o = useMemo(() => {
    const map = ballastTex();
    const mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 3, roughness: 1 });
    const g = ribbon(S0, S1, 1, [-3.35, -2.75, -2.3, -1.75, 0, 1.75, 2.3, 2.75, 3.35], 0, 1.6);
    const n = Math.round((near[1] - near[0]) * 6.7 * density), r = mulberry(11);
    const mm = stoneMat();
    const inst = ROCKS.map((rk) => new THREE.InstancedMesh(rk, mm, Math.floor(n / 3)));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    for (let i = 0; i < Math.floor(n / 3) * 3; i++) {
      const s = near[0] + r() * (near[1] - near[0]);
      let d = (r() - 0.5) * 6.7;
      if (Math.abs(d) > 2.9 && r() > 0.4) d *= 0.8;
      const size = 0.022 + r() * 0.03;
      // keep the sleeper tops and rails clear
      const ph = (((s + 30) % 0.65) + 0.65) % 0.65, onSl = (ph < 0.14 || ph > 0.51) && Math.abs(d) < 1.32;
      if (Math.abs(Math.abs(d) - YW) < 0.12) d += 0.2;
      const p = sd(s, d, groundAt(d) + (onSl ? -0.06 : size * 0.35));
      q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6));
      m.compose(p, q, new THREE.Vector3(size, size, size));
      const im = inst[i % 3], k = Math.floor(i / 3);
      im.setMatrixAt(k, m); im.setColorAt(k, col.set(STONES[Math.floor(r() * STONES.length)]).multiplyScalar(0.85 + r() * 0.35));
    }
    inst.forEach((x) => { x.receiveShadow = true; x.castShadow = true; x.frustumCulled = false; });
    return { mat, g, inst };
  }, []); // eslint-disable-line
  return (<><mesh geometry={o.g} material={o.mat} receiveShadow />{o.inst.map((x, i) => <primitive key={i} object={x} />)}</>);
};

export const GRASS = ["#5E7B33", "#6E8C3D", "#4C6A2A", "#7F9A4B", "#8E9F55", "#57732F"];
const grassTex = () => tex(1024, (g) => {
  const r = mulberry(9);
  g.fillStyle = "#58742F"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 90000; i++) { g.strokeStyle = GRASS[Math.floor(r() * GRASS.length)]; g.globalAlpha = 0.55; g.lineWidth = 1 + r(); const x = r() * 1024, y = r() * 1024, a = r() * 6.28, l = 4 + r() * 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.globalAlpha = 1;
});
export const grassMat = () => {
    const map = grassTex();
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 1 });
    // large-scale colour variation so the tile never shows
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWp = position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vWp;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
float nn = n2(vWp.xz*0.09)*0.5 + n2(vWp.xz*0.31)*0.3 + n2(vWp.xz*1.3)*0.2;
diffuseColor.rgb *= mix(vec3(0.78,0.82,0.72), vec3(1.22,1.14,1.02), nn);`);
    };
    return mat;
};
export const tuftGeo = () => {
    // blades: a clump of 7 bent triangles
    const parts: THREE.BufferGeometry[] = [];
    const rr = mulberry(21);
    for (let i = 0; i < 7; i++) {
      const a = rr() * 6.28, l = 0.75 + rr() * 0.5, bend = 0.25 + rr() * 0.45, w = 0.05, ox = (rr() - 0.5) * 0.35, oz = (rr() - 0.5) * 0.35, cx = Math.cos(a), sz = Math.sin(a);
      const g = new THREE.BufferGeometry();
      const P = (u: number, y: number, f: number) => [ox + cx * f - sz * u, y, oz + sz * f + cx * u];
      g.setAttribute("position", new THREE.Float32BufferAttribute([...P(-w, 0, 0), ...P(w, 0, 0), ...P(-w * 0.7, l * 0.55, bend * 0.3), ...P(w, 0, 0), ...P(w * 0.7, l * 0.55, bend * 0.3), ...P(-w * 0.7, l * 0.55, bend * 0.3), ...P(-w * 0.7, l * 0.55, bend * 0.3), ...P(w * 0.7, l * 0.55, bend * 0.3), ...P(0, l, bend)], 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(9).fill([0.15 * cx, 1, 0.15 * sz]).flat(), 3));
      const c: number[] = [];
      [0, 0, 0.55, 0, 0.55, 0.55, 0.55, 0.55, 1].forEach((h) => { const v = 0.5 + 0.62 * h; c.push(v, v, v * 0.95); });
      g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
      parts.push(g);
    }
    return mergeGeometries(parts)!;
};
export const ballastMat = () => { const map = ballastTex(); return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 3, roughness: 1 }); };
/** grass banks either side plus real blades near the camera; `crush` flattens them once the train has gone over (seconds) */
export const Banks: React.FC<{ t: number; crush?: (x: number, z: number) => number; blades?: { s: [number, number]; d: [number, number]; n: number }[] }> = ({ t, crush, blades = [] }) => {
  const o = useMemo(() => {
    const mat = grassMat();
    const out = [3.2, 3.4, 4.4, 5.6, 7.5, 9, 12, 16, 22, 30, 45, 70, 110, 170];
    const right = ribbon(S0, S1, 1.5, out, 0.1, 2.6);
    const left = ribbon(S0, S1, 1.5, out.map((d) => -d).reverse(), 0.1, 2.6);
    const tuft = tuftGeo();
    const bm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
    const list: { x: number; z: number; y: number; k: number; r: number; c: number }[] = [];
    const r = mulberry(31);
    for (const b of blades) for (let i = 0; i < b.n; i++) {
      const s = b.s[0] + r() * (b.s[1] - b.s[0]), d = b.d[0] + r() * (b.d[1] - b.d[0]);
      if (Math.abs(d) < 3.15 + r() * 0.5) continue;
      const p = sd(s, d), patch = fbm(p.x * 0.4, p.z * 0.4, 2, 8);
      list.push({ x: p.x, z: p.z, y: groundAt(d) - 0.03, k: (0.1 + r() * 0.13) * (0.55 + patch * 1.1), r: r() * 6.28, c: Math.floor(r() * GRASS.length) });
    }
    const inst = new THREE.InstancedMesh(tuft, bm, Math.max(1, list.length));
    const col = new THREE.Color();
    list.forEach((b, i) => inst.setColorAt(i, col.set(GRASS[b.c]).multiplyScalar(1.25)));
    inst.receiveShadow = true; inst.frustumCulled = false;
    const when = list.map((b) => (crush ? crush(b.x, b.z) : Infinity));
    return { mat, right, left, inst, list, when };
  }, []); // eslint-disable-line
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  o.list.forEach((b, i) => {
    const flat = t > o.when[i] ? Math.min(1, (t - o.when[i]) / 0.08) : 0;
    const wind = 0.07 * Math.sin(t * 2.3 + b.x * 0.35 + b.z * 0.2);
    q.setFromEuler(e.set(0, b.r, wind + flat * 1.25));
    m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.k * 1.15, b.k * (1.35 - flat * 0.7), b.k * 1.15));
    o.inst.setMatrixAt(i, m);
  });
  o.inst.instanceMatrix.needsUpdate = true;
  return (<><mesh geometry={o.right} material={o.mat} receiveShadow /><mesh geometry={o.left} material={o.mat} receiveShadow /><primitive object={o.inst} /></>);
};
