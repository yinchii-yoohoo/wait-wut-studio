// The space inside the car's door pillar where the reel sits. MILLIMETRES, same axes as the reel (+z = into the cabin).
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mulberry } from "../train/track";
const grain = () => { // moulded plastic grain
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d")!, r = mulberry(5); g.fillStyle = "#808080"; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 9000; i++) { const x = r() * N, y = r() * N, s = 2 + r() * 4, v = 90 + r() * 90; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.022, 0.022); return t;
};
const rr = (o: THREE.Shape | THREE.Path, x0: number, y0: number, x1: number, y1: number, r: number) => { o.moveTo(x0 + r, y0); o.lineTo(x1 - r, y0); o.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false); o.lineTo(x1, y1 - r); o.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false); o.lineTo(x0 + r, y1); o.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false); o.lineTo(x0, y0 + r); o.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); return o; };
export const PillarBay: React.FC<{ paint?: string; channel?: boolean; /** without the outer panel, for a camera inside the pillar */ open?: boolean }> = ({ paint = "#8E98A3", channel, open }) => {
  const o = useMemo(() => {
    const e = (s: THREE.Shape, d: number, b: number, z: number) => { const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 24 }); g.translate(0, 0, z + b); return g; };
    // trim panel with a neat window cut in it
    const trim = rr(new THREE.Shape(), -420, -520, 420, 640, 30) as THREE.Shape; trim.holes.push(rr(new THREE.Path(), -62, -84, 62, 112, 16) as THREE.Path);
    // painted steel behind: outer skin with pressed holes
    const skin = rr(new THREE.Shape(), -420, -520, 420, 640, 10) as THREE.Shape;
    const inner = rr(new THREE.Shape(), -420, -520, 420, 640, 10) as THREE.Shape; inner.holes.push(rr(new THREE.Path(), -58, -78, 56, 86, 20) as THREE.Path);
    [[-86, 60, 9], [-86, 10, 6], [84, 40, 12], [82, -30, 7], [-84, -52, 8]].forEach(([x, y, r]) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, 6.283, true); inner.holes.push(p); });
    const wire = (pts: number[][]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), 60, 1.5, 12);
    const m = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...p });
    return {
      trim: e(trim, 2.4, 0.6, 62), skin: e(skin, 1.4, 0.4, -92), inner: e(inner, 1.6, 0.6, -60), foam: new RoundedBoxGeometry(26, 70, 14, 4, 5),
      w: [wire([[-34, -58, -36], [-46, -72, -26], [-52, -52, 4], [-50, 10, 10], [-52, 70, 0], [-48, 160, -10]]), wire([[-32, -60, -34], [-43, -76, -20], [-48, -54, 8], [-46, 12, 14], [-48, 72, 4], [-44, 160, -6]])],
      tr: m({ color: "#2A2C30", roughness: 0.78, bumpMap: grain(), bumpScale: 1.2 }), pt: m({ color: paint, metalness: 0.35, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.15 }), pr: m({ color: "#8D949A", metalness: 0.55, roughness: 0.5 }), fo: m({ color: "#33363A", roughness: 1 }), wy: m({ color: "#F0C000", roughness: 0.45 }), wk: m({ color: "#1A1B1D", roughness: 0.5 }),
      bolt: new THREE.CylinderGeometry(9, 9, 6, 6), washer: new THREE.CylinderGeometry(12, 12, 1.6, 40), zn: m({ color: "#C9B77A", metalness: 1, roughness: 0.35 }),
    };
  }, [paint]);
  return (<group>
    {open ? null : <mesh geometry={o.trim} material={o.pt} castShadow receiveShadow />}<mesh geometry={o.skin} material={o.tr} receiveShadow /><mesh geometry={o.inner} material={o.pr} castShadow receiveShadow />
    {channel ? <group><mesh position={[-74, 60, -15]} rotation={[0, Math.PI / 2, 0]} material={o.pr} receiveShadow><planeGeometry args={[160, 1160]} /></mesh></group> : null}
    <mesh geometry={o.w[0]} material={o.wy} castShadow /><mesh geometry={o.w[1]} material={o.wk} castShadow />
    <group position={[-34, 53, 0]} rotation={[0, 0, Math.PI / 2]}><mesh geometry={o.bolt} material={o.zn} castShadow /><mesh geometry={o.washer} material={o.zn} position={[0, 3, 0]} /></group>
  </group>);
};
