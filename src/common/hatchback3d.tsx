// The "Hatchback Car" built in Blender (blender/Hatchback Car.blend, scene "Hatchback Car"),
// exported to public/models/hatchback-car.glb. Proportions of a current compact premium hatchback
// (BMW M135i F70 numbers), our own design details and colour, no badges or brand graphics.
// Units are metres (scale it yourself). glTF is Y-up: nose +x, roof +y, the car's RIGHT side is +z.
// Every moving part hangs off a node whose local X axis is the real hinge line, so opening it is just
// a rotation about that axis (doors, bonnet, tailgate, fuel flap, wheels, steering, steering wheel).
// Right-hand drive; the fuel door is on the right rear and the fuel-gauge arrow points right.
import React, { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import parts from "../../public/models/hatchback-car-parts.json";
import meta from "../../public/models/hatchback-car-meta.json";

/** Blender (x, y, z) metres -> three (x, z, -y) metres. */
export const fromBlender = (p: number[]) => new THREE.Vector3(p[0], p[2], -p[1]);

export const HATCHBACK = {
  length: meta.length,
  width: meta.width,
  height: meta.height,
  wheelbase: meta.wheelbase,
  tyreRadius: meta.tyreRadius,
  frontX: meta.frontX,
  rearX: meta.rearX,
  /** centre of the fuel flap on the body skin (right rear quarter) */
  fuelDoor: fromBlender(meta.fuelDoor.center),
  /** the little arrow next to the pump icon on the driver's display */
  fuelGaugeArrow: fromBlender(meta.fuelGaugeArrow.position),
  cluster: fromBlender(meta.cluster),
  steeringWheel: fromBlender(meta.steeringWheel),
};

export type HatchbackLayers = Partial<
  Record<
    | "Body"
    | "Doors"
    | "Glass"
    | "Lamps"
    | "Trim"
    | "Wheels"
    | "Interior_Seats"
    | "Interior_Cockpit"
    | "Interior_Console"
    | "Interior_DoorCards"
    | "Interior_Trim"
    | "Mech_Fuel",
    boolean
  >
>;

/** 0 shut .. 1 fully open unless noted. */
export type HatchbackControls = {
  doorFL?: number;
  doorFR?: number;
  doorRL?: number;
  doorRR?: number;
  bonnet?: number;
  tailgate?: number;
  fuelDoor?: number;
  /** metres driven forward: rolls the wheels */
  distance?: number;
  /** -1..1, + = steer left (front wheels up to ~35 deg, steering wheel follows) */
  steer?: number;
};

const layerOf = (() => {
  const map = new Map<string, string>();
  for (const [layer, names] of Object.entries(parts.layers as Record<string, string[]>)) for (const n of names) map.set(n, layer);
  return (name: string) => map.get(name);
})();

const HINGE_CONTROL: Record<string, keyof HatchbackControls> = {
  Hinge_Door_FL: "doorFL",
  Hinge_Door_FR: "doorFR",
  Hinge_Door_RL: "doorRL",
  Hinge_Door_RR: "doorRR",
  Hinge_Bonnet: "bonnet",
  Hinge_Tailgate: "tailgate",
  Hinge_FuelDoor: "fuelDoor",
};
const LIGHTS = /^HB_(DRL|LightBlade|AmberIndicator|ReverseLamp)/;
const deg = THREE.MathUtils.degToRad;

export const BlenderHatchback: React.FC<{
  layers?: HatchbackLayers;
  controls?: HatchbackControls;
  /** lamp brightness: 0 off .. 1 normal (DRLs, tail-lamp blades) */
  lights?: number;
  /** 0..1 makes the fuel-gauge arrow glow brand orange */
  arrowGlow?: number;
  /** override the paint colour (default: our deep metallic blue) */
  paint?: string;
  /** 0..1 hologram "explain mode": see-through blue skin with glowing edges; the fuel parts glow orange */
  holo?: number;
}> = ({ layers = {}, controls = {}, lights = 1, arrowGlow = 0, paint, holo = 0 }) => {
  const gltf = useLoader(GLTFLoader, staticFile("models/hatchback-car.glb"));
  const rig = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const meshes: { o: THREE.Object3D; layer: string }[] = [];
    const hinges: { o: THREE.Object3D; q0: THREE.Quaternion; sign: number; max: number }[] = [];
    const wheels: { o: THREE.Object3D; q0: THREE.Quaternion; s: number }[] = [];
    const steers: { o: THREE.Object3D; q0: THREE.Quaternion }[] = [];
    const lamps: { m: THREE.MeshStandardMaterial; base: number }[] = [];
    const paints: THREE.MeshStandardMaterial[] = [];
    let wheel: { o: THREE.Object3D; q0: THREE.Quaternion } | null = null;
    let arrow: THREE.MeshStandardMaterial | null = null;
    scene.traverse((o) => {
      const name = o.name.replace(/\.\d+$/, "");
      const ud = (o.userData ?? {}) as Record<string, number>;
      if (HINGE_CONTROL[name]) hinges.push({ o, q0: o.quaternion.clone(), sign: ud.open_sign ?? 1, max: ud.open_max_deg ?? 0 });
      if (name.startsWith("Hinge_Wheel_")) wheels.push({ o, q0: o.quaternion.clone(), s: /_(FL|RL)$/.test(name) ? 1 : -1 });
      if (name.startsWith("Steer_F")) steers.push({ o, q0: o.quaternion.clone() });
      if (name === "Hinge_SteeringWheel") wheel = { o, q0: o.quaternion.clone() };
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => (x as THREE.MeshStandardMaterial).clone());
      m.material = mats.length === 1 ? mats[0] : mats;
      for (const mat of mats) {
        if (LIGHTS.test(mat.name)) lamps.push({ m: mat, base: mat.emissiveIntensity });
        if (mat.name === "HB_Paint") paints.push(mat);
        if (name === "FuelGauge_Arrow") arrow = mat;
        // lamp lenses ship with KHR transmission, which makes three.js re-render the whole scene into a
        // transmission target every frame (about 2x slower in CI's software GL). Plain see-through looks the same here.
        const tm = mat as THREE.MeshPhysicalMaterial;
        if (tm.transmission > 0) {
          tm.transmission = 0;
          tm.transparent = true;
          tm.opacity = Math.min(tm.opacity, 0.6);
          tm.depthWrite = false;
        }
        if (mat.name.startsWith("HB_Glass")) {
          mat.envMapIntensity = 0.3;
          mat.depthWrite = false;
        }
      }
      // multi-material parts load as a group of sub-meshes: take the layer from the nearest named ancestor
      let layer: string | undefined;
      for (let p: THREE.Object3D | null = o; p && !layer; p = p.parent) layer = layerOf(p.name.replace(/\.\d+$/, "")) ?? layerOf(p.name.replace(/_\d+$/, ""));
      meshes.push({ o, layer: layer ?? "Other" });
    });
    return { scene, meshes, hinges, wheels, steers, lamps, paints, wheel: wheel as { o: THREE.Object3D; q0: THREE.Quaternion } | null, arrow: arrow as THREE.MeshStandardMaterial | null };
  }, [gltf]);

  // hologram look, built once on first use: blue see-through fill + edge lines; fuel parts orange
  const holoRig = useMemo(() => {
    if (holo <= 0) return null;
    const fill = new THREE.MeshBasicMaterial({ color: "#2A7FD4", transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const fuelFill = new THREE.MeshBasicMaterial({ color: "#FF4F28", transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    const edge = new THREE.LineBasicMaterial({ color: "#7FD8FF", transparent: true, opacity: 0.55, depthWrite: false });
    const fuelEdge = new THREE.LineBasicMaterial({ color: "#FF8A6A", transparent: true, opacity: 1 });
    const items: { m: THREE.Mesh; orig: THREE.Material | THREE.Material[]; lines: THREE.LineSegments | null; fuel: boolean }[] = [];
    for (const { o, layer } of rig.meshes) {
      const m = o as THREE.Mesh;
      const fuel = layer === "Mech_Fuel" || /Fuel/i.test(m.name) || /Fuel/i.test(m.parent?.name ?? "");
      const exterior = ["Body", "Doors", "Glass", "Lamps", "Wheels", "Mech_Fuel"].includes(layer) || fuel;
      let lines: THREE.LineSegments | null = null;
      if (exterior) {
        lines = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 35), fuel ? fuelEdge : edge);
        lines.visible = false;
        m.add(lines);
      }
      items.push({ m, orig: m.material, lines, fuel });
    }
    return { items, fill, fuelFill, edge, fuelEdge };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig, holo > 0]);
  if (holoRig) {
    const on = holo > 0.5;
    for (const it of holoRig.items) {
      it.m.material = on ? (it.fuel ? holoRig.fuelFill : holoRig.fill) : it.orig;
      if (it.lines) it.lines.visible = on;
    }
    holoRig.edge.opacity = 0.55 * holo;
    holoRig.fill.opacity = 0.1 * holo;
  }

  for (const { o, layer } of rig.meshes) o.visible = layers[layer as keyof HatchbackLayers] ?? true;

  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const rot = (o: THREE.Object3D, q0: THREE.Quaternion, axis: THREE.Vector3, a: number) =>
    o.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(axis, a));
  for (const h of rig.hinges) {
    const key = HINGE_CONTROL[h.o.name.replace(/\.\d+$/, "")];
    rot(h.o, h.q0, X, deg(h.sign * h.max * ((controls[key] as number) ?? 0)));
  }
  const roll = (controls.distance ?? 0) / HATCHBACK.tyreRadius;
  for (const w of rig.wheels) rot(w.o, w.q0, X, w.s * roll);
  const steer = Math.max(-1, Math.min(1, controls.steer ?? 0));
  for (const s of rig.steers) rot(s.o, s.q0, Y, deg(35) * steer);
  if (rig.wheel) rot(rig.wheel.o, rig.wheel.q0, X, -deg(35) * steer * 14); // ~14:1 steering ratio

  for (const l of rig.lamps) l.m.emissiveIntensity = l.base * lights;
  if (paint) for (const p of rig.paints) p.color.set(paint);
  if (rig.arrow && arrowGlow > 0) {
    rig.arrow.emissive.set("#FF4F28");
    rig.arrow.emissiveIntensity = 1 + 6 * arrowGlow;
  }
  return <primitive object={rig.scene} />;
};
