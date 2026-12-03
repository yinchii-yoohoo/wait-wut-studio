// Stylised twin-engine airliner built in code, with real narrow-body
// proportions (A320-class: length 37.6 m, fuselage Ø 3.95 m, span 35.8 m,
// 25° sweep, 5° dihedral). Scale: 1 unit ≈ 2.6 m. Nose points to +x.
// No real airline livery: white body, navy belly, orange tail (brand colours).
import React, { useMemo } from "react";
import * as THREE from "three";
import { C } from "../brand/brand";

const R = 0.75; // fuselage radius
const NOSE_X = 7.15;
const TAIL_X = -7.15;
const CYL_FRONT = 4.6; // where the nose taper starts
const CYL_BACK = -3.3; // where the tail cone starts

export const AIRLINER = { radius: R, windowY: 0.2, windowXs: [] as number[] };
for (let x = -2.9; x <= 3.9; x += 0.3) AIRLINER.windowXs.push(+x.toFixed(2));

// radius and centre-line height of the fuselage at a given x
export const fuselageAt = (x: number) => {
  if (x > CYL_FRONT) {
    const k = (x - CYL_FRONT) / (NOSE_X - CYL_FRONT);
    return { r: R * Math.pow(Math.max(0, 1 - k * k), 0.55), y: -0.12 * k * k };
  }
  if (x < CYL_BACK) {
    const k = (CYL_BACK - x) / (CYL_BACK - TAIL_X);
    return { r: R * (1 - 0.82 * Math.pow(k, 1.3)), y: 0.42 * k * k };
  }
  return { r: R, y: 0 };
};

const fuselageGeometry = () => {
  const xs: number[] = [];
  for (let i = 0; i <= 140; i++) xs.push(TAIL_X + ((NOSE_X - TAIL_X) * i) / 140);
  const seg = 56;
  const pos: number[] = [];
  const idx: number[] = [];
  xs.forEach((x) => {
    const { r, y } = fuselageAt(x);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push(x, y + Math.cos(a) * r, Math.sin(a) * r);
    }
  });
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// lofted wing / tail surface with a NACA-style airfoil section
type Loft = { span: number; root: number; tip: number; sweep: number; dihedral: number; thick: number; vertical?: boolean };
const loftGeometry = ({ span, root, tip, sweep, dihedral, thick, vertical }: Loft) => {
  const N = 16;
  const M = 24;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const chord = root + (tip - root) * s;
    const le = -sweep * s;
    const lift = Math.tan(THREE.MathUtils.degToRad(dihedral)) * span * s;
    for (let side = 0; side < 2; side++)
      for (let k = 0; k <= M; k++) {
        const u = side === 0 ? k / M : 1 - k / M;
        const xc = 1 - Math.cos((u * Math.PI) / 2);
        const half = thick * chord * 5 * (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
        const x = le - xc * chord;
        const t = (side === 0 ? 1 : -1) * half;
        if (vertical) pos.push(x, span * s, t);
        else pos.push(x, lift + t, span * s);
      }
  }
  const ring = 2 * (M + 1);
  for (let i = 0; i < N; i++)
    for (let k = 0; k < ring - 1; k++) {
      const a = i * ring + k;
      const b = a + ring;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

const nacelleGeometry = () => {
  const pts = [
    [0.4, 0.0],
    [0.455, 0.05],
    [0.47, 0.25],
    [0.46, 0.9],
    [0.4, 1.45],
    [0.33, 1.7],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 48);
  g.rotateZ(Math.PI / 2); // axis along -x from the intake
  return g;
};

const windowShape = (() => {
  const s = new THREE.Shape();
  const w = 0.11;
  const h = 0.16;
  const r = 0.05;
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
})();

const BELLY_CLIP = [new THREE.Plane(new THREE.Vector3(0, -1, 0), -0.36)];

export const Airliner: React.FC<{ highlightWindow?: number; glow?: number }> = ({ highlightWindow = -1, glow = 0 }) => {
  const g = useMemo(
    () => ({
      body: fuselageGeometry(),
      wing: loftGeometry({ span: 6.1, root: 2.35, tip: 0.6, sweep: 2.9, dihedral: 5, thick: 0.13 }),
      winglet: loftGeometry({ span: 0.75, root: 0.55, tip: 0.22, sweep: 0.45, dihedral: 0, thick: 0.1, vertical: true }),
      stab: loftGeometry({ span: 2.4, root: 1.35, tip: 0.5, sweep: 1.3, dihedral: 4, thick: 0.1 }),
      fin: loftGeometry({ span: 2.3, root: 2.2, tip: 0.85, sweep: 1.75, dihedral: 0, thick: 0.1, vertical: true }),
      nacelle: nacelleGeometry(),
      win: new THREE.ShapeGeometry(windowShape, 8),
    }),
    [],
  );
  const paint = (color: string, rough = 0.32) => (
    <meshPhysicalMaterial color={color} roughness={rough} metalness={0.05} clearcoat={0.6} clearcoatRoughness={0.25} side={THREE.DoubleSide} />
  );
  const winZ = (x: number) => {
    const f = fuselageAt(x);
    const dy = AIRLINER.windowY - f.y;
    return Math.sqrt(Math.max(0, f.r * f.r - dy * dy)) + 0.004;
  };
  const ck = fuselageAt(6.3);
  const tan5 = Math.tan(THREE.MathUtils.degToRad(5));
  return (
    <group>
      <mesh geometry={g.body}>{paint("#F7F7F4")}</mesh>
      {/* navy belly: a slightly larger shell, clipped to the lower part */}
      <mesh geometry={g.body} scale={[1, 1.006, 1.006]}>
        <meshPhysicalMaterial color={C.navy} roughness={0.35} clearcoat={0.6} clippingPlanes={BELLY_CLIP} side={THREE.DoubleSide} />
      </mesh>
      {/* cockpit windows */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[6.3, ck.y + 0.27, s * ck.r * 0.84]} rotation={[0, s * 1.0, 0]}>
          <planeGeometry args={[0.36, 0.13]} />
          <meshStandardMaterial color="#14203F" roughness={0.05} metalness={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* passenger windows */}
      {AIRLINER.windowXs.map((x, i) =>
        [-1, 1].map((s) => {
          const on = i === highlightWindow && s > 0;
          return (
            <mesh key={`${i}${s}`} geometry={g.win} position={[x, AIRLINER.windowY, s * winZ(x)]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
              <meshStandardMaterial color={on ? C.orange : "#1E2B4A"} emissive={C.orange} emissiveIntensity={on ? glow : 0} roughness={0.08} metalness={0.5} />
            </mesh>
          );
        }),
      )}
      {/* belly fairing */}
      <mesh position={[0.6, -0.6, 0]} scale={[2.3, 0.3, 0.7]}>
        <sphereGeometry args={[1, 40, 24]} />
        {paint(C.navy, 0.35)}
      </mesh>
      {/* wings, winglets, engines, stabilisers: both sides */}
      {[1, -1].map((s) => (
        <group key={s} scale={[1, 1, s]}>
          <mesh geometry={g.wing} position={[1.75, -0.45, 0.55]}>
            {paint("#E9EBEF", 0.4)}
          </mesh>
          <mesh geometry={g.winglet} position={[1.75 - 2.9 - 0.02, -0.45 + tan5 * 6.1, 0.55 + 6.1]}>
            {paint(C.orange)}
          </mesh>
          <group position={[2.0, -1.0, 2.2]}>
            <mesh geometry={g.nacelle} position={[0.55, 0, 0]}>
              {paint(C.navy, 0.3)}
            </mesh>
            <mesh position={[0.52, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[0.41, 48]} />
              <meshStandardMaterial color="#1A2238" roughness={0.6} metalness={0.4} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0.58, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.12, 0.22, 24]} />
              <meshStandardMaterial color="#C9CCD6" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0.555, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <ringGeometry args={[0.395, 0.46, 48]} />
              <meshStandardMaterial color="#D9DCE3" metalness={0.85} roughness={0.2} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[-0.35, 0.42, 0]}>
              <boxGeometry args={[1.3, 0.3, 0.12]} />
              {paint("#E9EBEF", 0.4)}
            </mesh>
          </group>
          <mesh geometry={g.stab} position={[-5.1, 0.32, 0.12]}>
            {paint("#E9EBEF", 0.4)}
          </mesh>
        </group>
      ))}
      <mesh geometry={g.fin} position={[-4.55, 0.55, 0]}>
        {paint(C.orange)}
      </mesh>
    </group>
  );
};
