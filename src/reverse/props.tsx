// Small sets of the reverse-thrust clip: the two pilots from behind (partly, hands out of sight) and the cup on the tray by the window. METRES.
import React, { useMemo } from "react";
import * as THREE from "three";
import { Me, rb } from "../runway/props";
import { seeded, tex } from "../planetyre/set";
import { Person } from "../common/people";
const M = (color: string, roughness = 0.5, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
/** seat backs, shoulders in white shirts and headsets, at the edges of the picture */
export const Pilots: React.FC<{ t: number; pull?: number }> = ({ t, pull = 0 }) => {
  const o = useMemo(() => { const wool = tex(512, 512, (g) => { const r = seeded(5); g.fillStyle = "#6A7078"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 24000; i++) { const v = 80 + r() * 60; g.fillStyle = `rgba(${v},${v + 5},${v + 12},0.5)`; g.fillRect(r() * 512, r() * 512, 2, 2 + r() * 5); } }); wool.wrapS = wool.wrapT = THREE.RepeatWrapping; wool.repeat.set(3, 3); return { seat: new THREE.MeshStandardMaterial({ map: wool, roughness: 0.95 }), lev: M("#C9CDD1", 0.35, 0.2), knob: M("#E6E4DE", 0.45), ped: M("#4E5760", 0.7), slot: M("#121417", 0.8), rev: M("#D7D9DA", 0.4, 0.2), dk: M("#1B1E22", 0.6) }; }, []);
  const lever = (z: number) => { const a = 0.55; return (<group key={z} position={[16.36, 4.235, z]} rotation={[0, 0, a]}><Me g={rb(0.030, 0.20, 0.016, 0.006, [0, 0.10, 0])} m={o.lev} /><Me g={rb(0.055, 0.060, 0.050, 0.014, [0, 0.215, 0])} m={o.knob} /><group position={[-0.030, 0.165, 0]} rotation={[0, 0, 0.25 + 0.95 * pull]}><Me g={rb(0.012, 0.075, 0.040, 0.005, [0, -0.030, 0])} m={o.rev} /></group></group>); };
  return (<group>{[-1, 1].map((q) => <Person key={q} who={q < 0 ? "louise" : "kate"} t={t + (q > 0 ? 1.7 : 0)} acts={[{ clip: "SittingIdle", from: 0 }]} position={[15.86, 3.82, q * 0.62]} facing={Math.PI / 2} height={1.78} />)}
    <Me g={rb(1.1, 0.10, 0.30, 0.02, [16.05, 4.18, 0])} m={o.ped} />{[-0.05, 0.05].map((z) => <Me key={z} g={rb(0.26, 0.012, 0.022, 0.004, [16.33, 4.232, z])} m={o.slot} />)}{[-0.05, 0.05].map(lever)}
    <Me g={rb(3.4, 0.06, 3.6, 0.02, [15.9, 3.76, 0])} m={o.dk} />{[-1, 1].map((q) => <Me key={`k${q}`} g={rb(0.5, 0.75, 1.15, 0.03, [16.75, 4.02, q * 0.80])} m={o.dk} />)}<Me g={rb(0.95, 0.42, 0.52, 0.02, [16.15, 3.91, 0])} m={o.ped} />
    {[-1, 1].map((q) => <Me key={`f${q}`} g={rb(0.95, 0.46, 0.78, 0.05, [16.30, 3.98, q * 0.68])} m={o.dk} />)}
    {[-1, 1].map((q) => <group key={q} position={[15.60, 4.52, q * 0.62]} rotation={[0, 0, 0.12]}><Me g={rb(0.12, 0.72, 0.46, 0.055)} m={o.seat} /></group>)}
  </group>);
};
/** WindowSeat space (origin = middle of the window): a fold-down tray with a clear cup of water; rings run over the water when the engines roar */
export const CupTray: React.FC<{ t: number; k: number }> = ({ t, k }) => {
  const N = 40, o = useMemo(() => ({ tray: M("#BFC3C6", 0.55), rim: M("#A9AEB2", 0.6), cup: new THREE.MeshPhysicalMaterial({ color: "#F4FAFF", transparent: true, opacity: 0.34, roughness: 0.05, side: THREE.DoubleSide, envMapIntensity: 1.6, depthWrite: false }), wat: new THREE.MeshPhysicalMaterial({ color: "#7DB9DC", transparent: true, opacity: 0.72, roughness: 0.02, envMapIntensity: 1.8 }), arm: M("#8F9499", 0.5, 0.4), cupG: new THREE.LatheGeometry([[0.0, 0.002], [0.024, 0.002], [0.026, 0.006], [0.037, 0.088], [0.0385, 0.090], [0.0395, 0.088]].map(([x, y]) => new THREE.Vector2(x, y)), 48), body: new THREE.CylinderGeometry(0.0335, 0.0258, 0.056, 48, 1, true), top: new THREE.CircleGeometry(0.0335, 64, 0, Math.PI * 2) }), []);
  const g = useMemo(() => { const q = new THREE.PlaneGeometry(0.067, 0.067, N, N); q.rotateX(-Math.PI / 2); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), m = Math.max(Math.abs(x), Math.abs(z)), r = Math.hypot(x, z) || 1; p.setXYZ(i, (x / r) * m, 0, (z / r) * m); } return q; }, []), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, 0.0011 * k * Math.sin(r * 620 - t * 70) * (0.5 + 0.5 * Math.cos(r * 90))); } p.needsUpdate = true; g.computeVertexNormals();
  const j = 0.0012 * k; return (<group position={[0.21, -0.345, 0.34]}><pointLight position={[-0.3, 0.5, -0.05]} intensity={0.10} color="#FFF0D8" distance={1.6} decay={2} /><Me g={rb(0.27, 0.018, 0.42, 0.008)} m={o.tray} /><Me g={rb(0.03, 0.02, 0.03, 0.006, [0.12, 0.02, 0.15])} m={o.arm} />
    <group position={[-0.02 + j * Math.sin(t * 83), 0.010, -0.06 + j * Math.sin(t * 97)]} rotation={[0.006 * k * Math.sin(t * 91), 0, 0.006 * k * Math.sin(t * 77)]}><mesh geometry={o.body} material={o.wat} position={[0, 0.034, 0]} /><mesh geometry={g} material={o.wat} position={[0, 0.062, 0]} /><mesh geometry={o.cupG} material={o.cup} castShadow renderOrder={3} /></group></group>);
};
