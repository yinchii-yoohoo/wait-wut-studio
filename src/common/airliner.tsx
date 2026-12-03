// A friendly stylised twin-engine airliner, built in code (no real airline
// livery). Nose points to +x. Length ~11 units; fuselage radius 0.75.
import React, { useMemo } from "react";
import * as THREE from "three";
import { C } from "../brand/brand";
import { V } from "./three";

const R = 0.75;
export const AIRLINER = { radius: R, windowY: 0.18, windowXs: [] as number[] };
for (let x = -3.2; x <= 3.0; x += 0.34) AIRLINER.windowXs.push(+x.toFixed(2));

const wingShape = (root: number, tip: number, span: number, sweep: number) => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(-sweep, span);
  s.lineTo(-sweep - tip, span);
  s.lineTo(-root, 0);
  s.lineTo(0, 0);
  return s;
};

const winShape = (() => {
  const s = new THREE.Shape();
  const w = 0.12;
  const h = 0.17;
  const r = 0.055;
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

export const Airliner: React.FC<{ highlightWindow?: number; glow?: number }> = ({ highlightWindow = -1, glow = 0 }) => {
  const white = <meshStandardMaterial color="#F8F7F4" roughness={0.4} metalness={0.05} emissive="#FFFFFF" emissiveIntensity={0.12} />;
  const wing = useMemo(() => new THREE.ExtrudeGeometry(wingShape(2.3, 0.7, 4.6, 1.9), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }), []);
  const stab = useMemo(() => new THREE.ExtrudeGeometry(wingShape(1.1, 0.45, 1.8, 0.9), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), []);
  const fin = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(-1.1, 1.9);
    s.lineTo(-1.75, 1.9);
    s.lineTo(-2.0, 0);
    s.lineTo(0, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  }, []);
  const tail = useMemo(() => {
    // tapered, slightly up-swept tail cone
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      pts.push(new THREE.Vector2(R * (1 - t * 0.78), t * 2.6));
    }
    const g = new THREE.LatheGeometry(pts, 40);
    g.rotateZ(Math.PI / 2);
    g.translate(-3.6, 0, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const k = Math.max(0, (-3.6 - x) / 2.6);
      pos.setY(i, pos.getY(i) + k * k * 0.5);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const win = useMemo(() => new THREE.ShapeGeometry(winShape, 8), []);
  const wz = Math.sqrt(R * R - AIRLINER.windowY * AIRLINER.windowY) + 0.005;
  return (
    <group>
      {/* fuselage */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[R, R, 7.2, 48, 1, true]} />
        {white}
      </mesh>
      {/* nose */}
      <mesh position={[3.6, 0, 0]} scale={[1.55, 1, 1]}>
        <sphereGeometry args={[R, 48, 32, 0, Math.PI * 2, 0, Math.PI]} />
        {white}
      </mesh>
      <mesh position={[3.6, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 1.55, 1]}>
        <sphereGeometry args={[R * 0.999, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {white}
      </mesh>
      <mesh geometry={tail}>{white}</mesh>
      {/* belly stripe */}
      <mesh position={[0, -0.32, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1]}>
        <cylinderGeometry args={[R + 0.004, R + 0.004, 7.2, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76]} />
        <meshStandardMaterial color={C.navy} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      {/* cockpit windows */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[4.28, 0.3, s * 0.32]} rotation={[0, s * 0.9, 0]}>
          <planeGeometry args={[0.32, 0.14]} />
          <meshStandardMaterial color="#1B2547" roughness={0.1} metalness={0.5} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* passenger windows, both sides */}
      {AIRLINER.windowXs.map((x, i) =>
        [-1, 1].map((s) => (
          <mesh key={`${i}${s}`} geometry={win} position={[x, AIRLINER.windowY, s * wz]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
            <meshStandardMaterial
              color={i === highlightWindow && s > 0 ? C.orange : "#22314F"}
              emissive={C.orange}
              emissiveIntensity={i === highlightWindow && s > 0 ? glow : 0}
              roughness={0.15}
              metalness={0.4}
            />
          </mesh>
        )),
      )}
      {/* wings */}
      {[-1, 1].map((s) => (
        <group key={s} position={[1.3, -0.42, s * 0.45]} rotation={[s * Math.PI / 2 + (s > 0 ? 0 : 0), 0, 0]} scale={[1, s, 1]}>
          <mesh geometry={wing} rotation={[0, 0, 0]}>
            {white}
          </mesh>
        </group>
      ))}
      {/* engines */}
      {[-1, 1].map((s) => (
        <group key={s} position={[1.15, -0.95, s * 1.75]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.34, 0.3, 1.3, 32]} />
            <meshStandardMaterial color={C.navy} roughness={0.35} metalness={0.3} />
          </mesh>
          <mesh position={[0.66, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <circleGeometry args={[0.3, 32]} />
            <meshStandardMaterial color="#0C1022" />
          </mesh>
          <mesh position={[0.67, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[0.3, 0.345, 32]} />
            <meshStandardMaterial color="#C9CCD6" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      ))}
      {/* tail: stabilisers + fin in brand orange */}
      {[-1, 1].map((s) => (
        <group key={s} position={[-4.9, 0.32, s * 0.15]} rotation={[s * Math.PI / 2, 0, 0]} scale={[1, s, 1]}>
          <mesh geometry={stab}>{white}</mesh>
        </group>
      ))}
      <mesh geometry={fin} position={[-4.0, 0.45, -0.05]}>
        <meshStandardMaterial color={C.orange} roughness={0.35} />
      </mesh>
    </group>
  );
};

export const airlinerWindowWorld = (i: number) => V(AIRLINER.windowXs[i], AIRLINER.windowY, R);
