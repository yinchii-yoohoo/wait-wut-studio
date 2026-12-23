// Countryside round the road for the seatbelt clip: the train clip's leafy trees and meadow. METRES; road along x at z = 0.
import React, { useMemo } from "react";
import * as THREE from "three";
import { fbm } from "../common/world";
import { leafTex, treeGeo } from "../train/DerailTest";
import { GRASS, grassMat, mulberry, tuftGeo } from "../train/track";
export const Field: React.FC<{ edge?: number; blades?: [number, number, number, number, number][] }> = ({ edge = 5.7, blades = [] }) => {
  const o = useMemo(() => {
    const r = mulberry(31), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), N = 120;
    const leaf = new THREE.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true }), crowns = [1, 2, 3].map((k) => new THREE.InstancedMesh(treeGeo(k * 7), leaf, N)), tg = new THREE.CylinderGeometry(0.014, 0.026, 0.6, 9); tg.translate(0, 0.3, 0);
    const trunk = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: "#4B3B2D", roughness: 1 }), N), n = [0, 0, 0];
    for (let i = 0; i < N; i++) { const side = i % 3 ? -1 : 1, cl = Math.floor(r() * 10), x = -190 + cl * 42 + (r() - 0.5) * 30, z = side * (34 + ((cl * 31) % 60) + (r() - 0.5) * 16), h = 6 + r() * 7, k = i % 3; m.compose(new THREE.Vector3(x, -0.2, z), q.setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(h * (0.9 + r() * 0.3), h, h * (0.9 + r() * 0.3))); crowns[k].setMatrixAt(n[k], m); crowns[k].setColorAt(n[k]++, c.setHSL(0.24 + r() * 0.05, 0.25, 0.62 + r() * 0.22)); trunk.setMatrixAt(i, m); }
    crowns.forEach((x, k) => { x.count = n[k]; x.frustumCulled = false; }); trunk.frustumCulled = false;
    const pg = new THREE.PlaneGeometry(600, 600, 120, 120); pg.rotateX(-Math.PI / 2); const pp = pg.attributes.position, pu = pg.attributes.uv; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); pp.setY(i, -0.04 - 2 * THREE.MathUtils.smoothstep(Math.hypot(x, z), 70, 290) * (0.6 + fbm(x * 0.01, z * 0.01, 3, 2) * 0.8)); pu.setXY(i, x / 2.6, z / 2.6); } pg.computeVertexNormals();
    const total = blades.reduce((a, b) => a + b[4], 0), bl = new THREE.InstancedMesh(tuftGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), Math.max(1, total)); let k = 0; const e = new THREE.Euler();
    for (const [x0, x1, z0, z1, cnt] of blades) for (let i = 0; i < cnt; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), s = (0.09 + r() * 0.12) * (0.55 + fbm(x * 0.4, z * 0.4, 2, 8) * 1.1) * (Math.abs(z) < edge + 0.6 ? 0.55 : 1); m.compose(new THREE.Vector3(x, -0.05, z), q.setFromEuler(e.set(0, r() * 6.28, 0)), new THREE.Vector3(s * 1.15, s * 1.3, s * 1.15)); bl.setMatrixAt(k, m); bl.setColorAt(k++, c.set(GRASS[Math.floor(r() * GRASS.length)]).multiplyScalar(1.25)); }
    bl.frustumCulled = false; bl.receiveShadow = true; bl.count = total;
    return { all: [...crowns, trunk, bl], pg, gm: grassMat() };
  }, []); // eslint-disable-line
  return (<group>{o.all.map((x, i) => <primitive key={i} object={x} />)}<mesh geometry={o.pg} material={o.gm} receiveShadow /></group>);
};
