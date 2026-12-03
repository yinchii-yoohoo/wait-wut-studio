// Look test: the "blueprint" explain mode in two colour schemes.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, useVideoConfig } from "remotion";
import * as THREE from "three";
import { C, FONT, fontsLoaded } from "../brand/brand";
import { SceneCanvas, V, chainCamera, projectToScreen } from "../common/three";
import { H, HOLE_Y, R, W, roundedRect } from "../test/WindowScene";

type Look = "light" | "holo";
const SCHEME = {
  light: { bg: "#F4F1EC", grid: "#C9D3E6", line: "#13203F", fill: "#BFD8F2", fillOp: 0.35, glow: false, text: C.midnight, outline: "#F4F1EC", accentText: "#D63A14" },
  holo: { bg: "#0B1A3A", grid: "#1F4E8C", line: "#7FD8FF", fill: "#2A7FD4", fillOp: 0.18, glow: true, text: "#EAF6FF", outline: "#0B1A3A", accentText: C.orange },
};

const pose = chainCamera(0, { pos: V(4.2, 1.6, 7.4), target: V(0.1, -0.2, 1.2), fov: 40 }, []);

const PANES = [
  { z: 0.1, s: 1.02, name: "outer pane" },
  { z: 1.25, s: 1.0, name: "middle pane" },
  { z: 2.4, s: 0.98, name: "inner pane" },
];
const ROT = -0.25;
const toWorld = (v: THREE.Vector3) => v.clone().applyAxisAngle(V(0, 1, 0), ROT);

const WirePane: React.FC<{ z: number; s: number; look: Look; accent?: boolean }> = ({ z, s, look, accent }) => {
  const sc = SCHEME[look];
  const shape = useMemo(() => roundedRect(W * s, H * s, R * s), [s]);
  const fill = useMemo(() => new THREE.ShapeGeometry(shape, 24), [shape]);
  const outline = useMemo(() => {
    const pts = shape.getPoints(80).map((p) => V(p.x, p.y, 0));
    pts.push(pts[0].clone());
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [shape]);
  const inner = useMemo(() => {
    const sh = roundedRect(W * s * 0.86, H * s * 0.88, R * s * 0.8);
    const pts = sh.getPoints(80).map((p) => V(p.x, p.y, 0));
    pts.push(pts[0].clone());
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [s]);
  const col = accent ? C.orange : sc.line;
  return (
    <group position={[0, 0, z]}>
      <mesh geometry={fill}>
        <meshBasicMaterial color={accent ? C.orange : sc.fill} transparent opacity={accent ? 0.18 : sc.fillOp} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* @ts-expect-error three line */}
      <line geometry={outline}>
        <lineBasicMaterial color={col} />
      </line>
      {/* @ts-expect-error three line */}
      <line geometry={inner}>
        <lineBasicMaterial color={col} transparent opacity={0.45} />
      </line>
      {sc.glow ? (
        <mesh geometry={fill} scale={1.04}>
          <meshBasicMaterial color={col} transparent opacity={0.08} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
    </group>
  );
};

const Scene: React.FC<{ look: Look }> = ({ look }) => {
  const sc = SCHEME[look];
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(30, 60, sc.grid, sc.grid);
    (g.material as THREE.Material).transparent = true;
    (g.material as THREE.Material).opacity = 0.6;
    return g;
  }, [sc.grid]);
  // dimension line along the stack (z axis)
  const dim = useMemo(() => new THREE.BufferGeometry().setFromPoints([V(1.05, -1.15, 0.1), V(1.05, -1.15, 2.4)]), []);
  return (
    <SceneCanvas pose={() => pose}>
      <color attach="background" args={[sc.bg]} />
      <primitive object={grid} position={[0, -1.5, 0]} />
      <ambientLight intensity={1} />
      <group rotation={[0, ROT, 0]}>
        {PANES.map((p, i) => (
          <WirePane key={i} z={p.z} s={p.s} look={look} accent={i === 1} />
        ))}
        {/* the hole on the middle pane */}
        <mesh position={[0, HOLE_Y, 1.252]}>
          <ringGeometry args={[0.06, 0.1, 32]} />
          <meshBasicMaterial color={C.orange} side={THREE.DoubleSide} />
        </mesh>
        {/* @ts-expect-error three line */}
        <line geometry={dim}>
          <lineBasicMaterial color={sc.line} />
        </line>
        {[0.1, 2.4].map((z) => (
          <mesh key={z} position={[1.05, -1.15, z]}>
            <sphereGeometry args={[0.03, 12, 12]} />
            <meshBasicMaterial color={sc.line} />
          </mesh>
        ))}
      </group>
    </SceneCanvas>
  );
};

const stroke = (c: string) =>
  new Array(12)
    .fill(0)
    .map((_, a) => `${(Math.cos((a / 12) * Math.PI * 2) * 6).toFixed(1)}px ${(Math.sin((a / 12) * Math.PI * 2) * 6).toFixed(1)}px 0 ${c}`)
    .join(",");

export const StyleTest: React.FC<{ look: Look }> = ({ look }) => {
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(h));
  }, [h]);
  const { width } = useVideoConfig();
  const sc = SCHEME[look];
  const hole = projectToScreen(pose, toWorld(V(0, HOLE_Y, 1.25)));
  return (
    <AbsoluteFill style={{ backgroundColor: sc.bg, fontFamily: FONT }}>
      <Scene look={look} />
      <div style={{ position: "absolute", top: 250, width, textAlign: "center", fontWeight: 700, fontSize: 80, lineHeight: 1.12, color: sc.text, textShadow: stroke(sc.outline), padding: "0 70px", boxSizing: "border-box" }}>
        It's not one window. It's <span style={{ color: sc.accentText }}>three.</span>
      </div>
      <div style={{ position: "absolute", left: hole.x - 14, top: hole.y + 34, fontWeight: 600, fontSize: 36, color: sc.accentText }}>↑ the hole</div>
      <div style={{ position: "absolute", left: 60, bottom: 120, fontWeight: 600, fontSize: 34, color: sc.text, opacity: 0.7 }}>
        LOOK TEST · {look === "light" ? "A · light blueprint" : "B · hologram"}
      </div>
    </AbsoluteFill>
  );
};
