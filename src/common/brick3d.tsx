// Toy building brick, built in code at real dimensions (owner, 5 Dec: LEGO video first, brick in code).
// Units: CENTIMETRES. Origin at the bottom centre, studs up (+y). A 2x4 brick is 3.18 x 0.96 x 1.58 cm.
// Plain studs and our own colours: no logo or maker's mark anywhere.
//   pitch 8.0 mm, height 9.6 mm, stud 4.8 mm x 1.7 mm, wall 1.5 mm, top 1.0 mm,
//   tubes 6.51 mm outside / 4.8 mm inside. A tube touches its four studs: |(4,4)| = 5.657 = 2.4 + 3.255.
import React, { useMemo } from "react";
import * as THREE from "three";
import { C } from "../brand/brand";
import { HOLO } from "./env";

export const BRICK = {
  pitch: 0.8,
  h: 0.96,
  studR: 0.24,
  studH: 0.17,
  wall: 0.15,
  top: 0.1,
  tubeR: 0.3255,
  tubeRi: 0.24,
  gap: 0.01, // each side
};
export const brickSize = (nx: number, nz: number) => ({ L: nx * BRICK.pitch - 2 * BRICK.gap, W: nz * BRICK.pitch - 2 * BRICK.gap });
export const studPositions = (nx: number, nz: number) => {
  const out: [number, number][] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([(i - (nx - 1) / 2) * BRICK.pitch, (j - (nz - 1) / 2) * BRICK.pitch]);
  return out;
};
export const tubePositions = (nx: number, nz: number) => {
  const out: [number, number][] = [];
  if (nz < 2 || nx < 2) return out;
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) out.push([(i - (nx - 2) / 2) * BRICK.pitch, (j - (nz - 2) / 2) * BRICK.pitch]);
  return out;
};

const rrect = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
};

const cache = new Map<string, { walls: THREE.BufferGeometry; top: THREE.BufferGeometry; stud: THREE.BufferGeometry; tube: THREE.BufferGeometry }>();
const geoms = (nx: number, nz: number) => {
  const key = `${nx}x${nz}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const { L, W } = brickSize(nx, nz);
  const b = 0.012; // tiny bevel so edges catch the light
  // walls: rounded outer rectangle with a rectangular hole, extruded up
  const outer = rrect(L - 2 * b, W - 2 * b, 0.03);
  const hole = new THREE.Path();
  const iw = L - 2 * BRICK.wall, ih = W - 2 * BRICK.wall;
  hole.moveTo(-iw / 2, -ih / 2);
  hole.lineTo(-iw / 2, ih / 2);
  hole.lineTo(iw / 2, ih / 2);
  hole.lineTo(iw / 2, -ih / 2);
  hole.lineTo(-iw / 2, -ih / 2);
  outer.holes.push(hole);
  const wallH = BRICK.h - BRICK.top;
  const walls = new THREE.ExtrudeGeometry(outer, { depth: wallH - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 6 });
  walls.translate(0, 0, b);
  walls.rotateX(-Math.PI / 2);
  const topShape = rrect(L - 2 * b, W - 2 * b, 0.03);
  const top = new THREE.ExtrudeGeometry(topShape, { depth: BRICK.top - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 6 });
  top.translate(0, 0, b);
  top.rotateX(-Math.PI / 2);
  top.translate(0, wallH, 0);
  // stud: cylinder with a soft top edge (lathe)
  const sp = [new THREE.Vector2(0, 0), new THREE.Vector2(BRICK.studR, 0), new THREE.Vector2(BRICK.studR, BRICK.studH - 0.015), new THREE.Vector2(BRICK.studR - 0.015, BRICK.studH), new THREE.Vector2(0, BRICK.studH)];
  const stud = new THREE.LatheGeometry(sp, 40);
  // tube: hollow, from the floor line up to the underside of the top
  const tp = [new THREE.Vector2(BRICK.tubeRi, 0), new THREE.Vector2(BRICK.tubeR, 0), new THREE.Vector2(BRICK.tubeR, wallH), new THREE.Vector2(BRICK.tubeRi, wallH), new THREE.Vector2(BRICK.tubeRi, 0)];
  const tube = new THREE.LatheGeometry(tp, 40);
  const g = { walls, top, stud, tube };
  cache.set(key, g);
  return g;
};

const edgeCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();
const edgesOf = (g: THREE.BufferGeometry) => {
  let e = edgeCache.get(g);
  if (!e) {
    e = new THREE.EdgesGeometry(g, 28);
    edgeCache.set(g, e);
  }
  return e;
};

const Part: React.FC<{
  g: THREE.BufferGeometry;
  position?: [number, number, number];
  color: string;
  roughness: number;
  holo: number;
  accent?: number;
}> = ({ g, position, color, roughness, holo, accent = 0 }) => {
  if (holo > 0.5) {
    const col = new THREE.Color(HOLO.line).lerp(new THREE.Color(C.orange), accent);
    const fill = new THREE.Color(HOLO.fill).lerp(new THREE.Color(C.orange), accent);
    return (
      <group position={position}>
        {/* accented parts draw last and on top, so the blue glass doesn't tint the orange pink */}
        <mesh geometry={g} renderOrder={accent > 0.05 ? 10 : 0}>
          <meshBasicMaterial color={fill} transparent opacity={0.16 + 0.5 * accent} blending={accent > 0.05 ? THREE.NormalBlending : THREE.AdditiveBlending} depthWrite={false} depthTest={accent <= 0.05} side={THREE.DoubleSide} />
        </mesh>
        <lineSegments geometry={edgesOf(g)} renderOrder={accent > 0.05 ? 11 : 0}>
          <lineBasicMaterial color={col} transparent opacity={0.95} depthTest={accent <= 0.05} />
        </lineSegments>
      </group>
    );
  }
  return (
    <mesh geometry={g} position={position}>
      <meshStandardMaterial color={color} roughness={roughness} metalness={0} envMapIntensity={0.9} />
    </mesh>
  );
};

/** A brick of nx by nz studs. `holo` 1 draws it as a hologram; `tubeAccent` turns the tubes orange. */
export const Brick: React.FC<{
  nx?: number;
  nz?: number;
  color?: string;
  roughness?: number;
  holo?: number;
  tubeAccent?: number;
  position?: [number, number, number] | THREE.Vector3;
  rotation?: [number, number, number];
}> = ({ nx = 4, nz = 2, color = "#D9342B", roughness = 0.28, holo = 0, tubeAccent = 0, position, rotation }) => {
  const g = useMemo(() => geoms(nx, nz), [nx, nz]);
  const studs = useMemo(() => studPositions(nx, nz), [nx, nz]);
  const tubes = useMemo(() => tubePositions(nx, nz), [nx, nz]);
  const pos = position instanceof THREE.Vector3 ? (position.toArray() as [number, number, number]) : position;
  return (
    <group position={pos} rotation={rotation}>
      <Part g={g.walls} color={color} roughness={roughness} holo={holo} />
      <Part g={g.top} color={color} roughness={roughness} holo={holo} />
      {studs.map(([x, z], i) => (
        <Part key={`s${i}`} g={g.stud} position={[x, BRICK.h, z]} color={color} roughness={roughness} holo={holo} />
      ))}
      {tubes.map(([x, z], i) => (
        <Part key={`t${i}`} g={g.tube} position={[x, 0, z]} color={color} roughness={roughness} holo={holo} accent={tubeAccent} />
      ))}
    </group>
  );
};
