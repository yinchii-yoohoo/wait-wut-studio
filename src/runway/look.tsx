// look tests for the lines (29 Dec, owner: "our star… the visual isn't so clear and not attractive"). One frame = one picture.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { GEAR, Jet } from "../planetyre/jet";
import { Dusk } from "../planetyre/set";
import { Pose } from "../common/three";
import { GROOVE, PITCH, Plumes } from "./ground";
import { LineWater, Lines3D, Squirt } from "./props";
import { Saw } from "./machines";
import { Beams, P, S, WZ, Wash, World, canvas } from "./RunwayGrooves";

type V = [number, number, number];
const DAY2 = { exposure: 1.55, glow: 0.3, streak: 0.08, vignette: 0.5, sat: 1.05, shadow: "#24404A", high: "#FFE0B8" };
export const RunwayLook: React.FC = () => {
  const f = useCurrentFrame(), t = 3 + f * 0.13;
  const still = (a: V, b: V, fov: number) => () => ({ pos: P(...a), target: P(...b), fov }) as Pose;
  if (f === 0) { const X = -118; return canvas(still([X, 0.16, -3], [X + 0.25, 0.0, 0.2], 50), <World t={t} groove flood={0} sun={0.6} az={Math.PI / 2 + 0.05} look={[X, 0, -1]} shadowR={6}><group position={[0, 0.007, 0]}><Lines3D x={[X - 7, X + 7]} z={[-4, 26]} /><LineWater x={[X - 7, X + 7]} z={[-4, 26]} t={t} level={-0.0008} /></group></World>, 0.004, { fm: 1.4, ap: 3, exposure: 1.35 }); }
  if (f === 1 || f === 2) { const c: V = f === 1 ? [GEAR.x - 0.16, 0.15, WZ - 1.55] : [GEAR.x - 0.34, 0.12, WZ - 1.25], x0 = Math.ceil((GEAR.x - 0.20) / PITCH), from = Array.from({ length: 11 }, (_, i) => ({ at: [(x0 + i) * PITCH + GROOVE / 2, 0.003, WZ - 0.19] as V, v: [0, 0.22, -2.7] as V }));
    return canvas(still(c, f === 1 ? [GEAR.x - 0.03, 0.03, WZ - 0.25] : [GEAR.x - 0.02, 0.02, WZ - 0.25], 40), <World t={t} sea={null} lights={false} groove flood={0} sun={1.3} az={Math.PI / 2 + 0.55} look={[GEAR.x, 0, WZ]} shadowR={3} env={0.9}><group position={[0, 0.007, 0]}><Lines3D x={[-9, 7]} z={[WZ - 2.4, WZ + 20]} /><LineWater x={[-9, 7]} z={[WZ - 2.4, WZ + 20]} t={-t} flow={2.4} level={-0.0008} /></group>
      <Jet S={S} at={[0, 0.007, 0]} spin={f * 0.7} spoilers={0.85} />
      <Squirt t={t} from={from} n={9000} life={0.36} r={0.0010} /><Squirt t={t + 1} from={from.map((q) => ({ ...q, v: [0.1, 0.75, -2.3] as V }))} n={2600} life={0.22} r={0.0007} /><Plumes t={t} from={from.filter((_, i) => i % 3 === 1).map((q) => ({ ...q, v: [0, 0.4, -1.6] as V, spread: 0.3 }))} back={0} n={12} life={0.5} size={0.12} op={0.12} /></World>, 0.004, { ap: 4, exposure: 1.35 }); }
  if (f === 4) { const half = (g: boolean) => { const x = g ? -42 : -9, c = still([33, 8.5, -36], [-19, 1.6, 0], 52); return <div style={{ position: "absolute", left: 0, top: g ? 0 : 964, width: 1080, height: 956, overflow: "hidden" }}><div style={{ position: "absolute", left: 0, top: -560, width: 1080, height: 1920 }}>{canvas(c, <World t={t} groove={g} flood={g ? 0 : 1} look={[x + 4, 0, 0]} shadowR={26}><group position={[x, 0, 0]}><Jet S={S} fanBlur={1} spoilers={0.85} spin={0.4} pitch={g ? -0.004 : -0.012} />{!g && <Wash t={t} n={60} />}<Beams t={t} /></group></World>, 0.02, { fm: 45, ap: 3, exposure: 1.2, streak: 0.4 })}</div><div style={{ position: "absolute", left: 90, bottom: 60, fontFamily: "Inter Tight, Inter, sans-serif", fontWeight: 700, fontSize: 60, color: "#fff", textShadow: "0 3px 18px rgba(0,0,0,.7)" }}>{g ? "With the lines" : "Without"}</div></div>; }; return <AbsoluteFill style={{ background: "#fff" }}>{half(true)}{half(false)}</AbsoluteFill>; }
  return canvas(still([-0.30, 0.20, 1.25], [0.02, 0.15, 0], 56), <><Dusk S={S} look={[0, 0, 0]} shadowR={3} sunAz={1.05} exposure={0.85} env={0.55} sun={1.5} t={t} /><group scale={S}><group position={[0, 0.0072, 0]}><Lines3D x={[-90 * PITCH + 0.016, 12 * PITCH + 0.016]} z={[0, 5]} wet={0.7} color="#8E8F8F" /><LineWater x={[-90 * PITCH + 0.016, 12 * PITCH + 0.016]} z={[0.1, 5]} t={t} level={-0.002} /><Saw t={t} /><Plumes t={t} from={[-0.4, -0.2, 0, 0.2, 0.4].map((x) => ({ at: [x, 0.04, 0.14] as V, v: [0.05, 0.35, 0.5] as V, spread: 0.4 }))} back={0} n={14} life={0.8} size={0.17} op={0.16} color="#C9C6BC" /></group></group></>, 0.004, { ap: 5 }, DAY2);
};
