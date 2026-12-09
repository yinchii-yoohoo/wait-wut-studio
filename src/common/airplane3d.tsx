// The detailed A320-class "Airplane" built in Blender (blender/Airplane.blend,
// scene "Airplane"), exported to public/models/airplane.glb.
// Every movable part hangs off a "Hinge_*" node whose local X axis is the real hinge
// line, so a deflection is just a rotation about that axis. Layers can be hidden for
// cutaways (skin off -> structure, cabin, cockpit, systems, engine core).
import React, { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { glowTexture } from "./env";
import parts from "../../public/models/airplane-parts.json";
import meta from "../../public/models/airplane-meta.json";

export const M_PER_UNIT = 2.6; // same scale as the earlier planes in our scenes

export const AIRPLANE = {
  radius: 1.975 / M_PER_UNIT,
  windowY: meta.windowZ / M_PER_UNIT,
  windowXs: meta.windowXs.map((x: number) => x / M_PER_UNIT),
  heroX: meta.heroWindowX / M_PER_UNIT,
  groundY: meta.groundZ / M_PER_UNIT,
};

export type AirplaneLayers = Partial<
  Record<"Exterior" | "Details" | "Doors" | "ControlSurfaces" | "LandingGear" | "EngineCowls" | "EngineCore" | "Structure" | "Cabin" | "Cockpit" | "Systems", boolean>
>;

/** 0..1 unless noted. Signed ones are -1..1. */
export type AirplaneControls = {
  flaps?: number; // 0 up .. 1 full
  slats?: number; // 0 in .. 1 out
  spoilers?: number; // 0 down .. 1 all up (ground spoilers)
  aileron?: number; // -1..1 (+ = roll right: right aileron up)
  elevator?: number; // -1..1 (+ = nose up: elevators up)
  rudder?: number; // -1..1 (+ = nose right)
  ths?: number; // -1..1 trim
  gear?: number; // 0 down .. 1 retracted
  gearDoors?: number; // 0 closed .. 1 open
  doors?: number; // passenger/cargo doors 0 closed .. 1 open
  reversers?: number; // 0 stowed .. 1 deployed
  fanCowls?: number; // 0 closed .. 1 open
};

const COWLS = /^(IntakeCowl|IntakeLip|FanCowl|ReverserDoor|ExhaustNozzle|CoreCowl)/;
const DECALS: Record<string, number> = { Doors: 1, WindowGaskets: 1, Cheatline: 1, CockpitWindowFrames: 1, Windows: 2, Window_Hero: 2, CockpitWindows: 2 };

const layerOf = (() => {
  const map = new Map<string, string>();
  for (const [layer, names] of Object.entries(parts.layers as Record<string, string[]>)) for (const n of names) map.set(n, layer);
  return (name: string): string => {
    if (name.startsWith("Seats_Row")) return "Cabin";
    if (COWLS.test(name)) return "EngineCowls";
    const l = map.get(name);
    if (l === "Engines") return "EngineCore";
    return l ?? "Other";
  };
})();

const deg = THREE.MathUtils.degToRad;

export const BlenderAirplane: React.FC<{
  layers?: AirplaneLayers;
  controls?: AirplaneControls;
  glow?: number; // hero window glow (orange)
  fanSpin?: number; // radians, spins fans and the LP spool
  /** night look: warm cabin windows, landing lights, nav lights and a blinking beacon (0..1 each) */
  night?: { windows?: number; landing?: number; nav?: number; beacon?: number };
}> = ({ layers = {}, controls = {}, glow = 0, fanSpin = 0, night }) => {
  const gltf = useLoader(GLTFLoader, staticFile("models/airplane.glb"));
  const rig = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const meshes: { o: THREE.Object3D; layer: string }[] = [];
    const hinges: { o: THREE.Object3D; q0: THREE.Quaternion; data: Record<string, unknown> }[] = [];
    const spinners: { o: THREE.Object3D; q0: THREE.Quaternion }[] = [];
    let hero: THREE.Mesh | null = null;
    scene.traverse((o) => {
      if (o.name.startsWith("Hinge_")) hinges.push({ o, q0: o.quaternion.clone(), data: o.userData ?? {} });
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const name = o.name.replace(/\.\d+$/, "");
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      m.material = mat;
      const d = DECALS[name.replace(/_(L|R)_Seam$/, "").replace(/_Seam$/, "")] ?? (name.endsWith("_Seam") ? 1 : 0);
      if (d) {
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -d;
        mat.polygonOffsetUnits = -d * 4;
        mat.side = THREE.DoubleSide;
      }
      if (mat.name.startsWith("Glass")) {
        mat.envMapIntensity = 0.06;
        mat.roughness = 0.4;
        mat.metalness = 0;
        (mat as THREE.MeshPhysicalMaterial).clearcoat = 0;
      }
      if (name === "Window_Hero") hero = m;
      if (/^(FanBlades|Spinner|FanHub|BoosterStage|LPTStage|LPShaft)/.test(name)) spinners.push({ o, q0: o.quaternion.clone() });
      // multi-material parts load as a group of sub-meshes: take the layer from the nearest named ancestor
      let layer = "Other";
      for (let p: THREE.Object3D | null = o; p && layer === "Other"; p = p.parent) layer = layerOf(p.name.replace(/\.\d+$/, "").replace(/_\d+$/, (m) => (p === o ? "" : m)));
      meshes.push({ o, layer });
    });
    // night lights: emissive parts plus a soft glow sprite on each lamp (hidden unless `night` is set)
    const gtex = glowTexture();
    const lamps: Record<string, { m: THREE.Mesh; s?: THREE.Sprite; c: string }> = {};
    const LAMP: Record<string, [string, number]> = {
      LandingLight_L: ["#FFFFFF", 6], LandingLight_R: ["#FFFFFF", 6], NLG_TaxiLight: ["#FFFFFF", 3.5],
      NavLight_L: ["#FF3B3B", 1.4], NavLight_R: ["#3BFF7A", 1.4], TailNavLight: ["#FFFFFF", 1.0],
      Beacon_Top: ["#FF2A2A", 1.6], Beacon_Bottom: ["#FF2A2A", 1.6], Windows: ["#FFD9A0", 0],
    };
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      const name = o.name.replace(/\.\d+$/, "");
      const key = Object.keys(LAMP).find((k) => name === k || name.startsWith(k + "_"));
      if (!m.isMesh || !key || lamps[name]) return;
      const [c, size] = LAMP[key];
      let s: THREE.Sprite | undefined;
      if (size > 0) {
        m.geometry.computeBoundingBox();
        const ctr = m.geometry.boundingBox!.getCenter(new THREE.Vector3());
        s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.position.copy(ctr);
        const ws = new THREE.Vector3();
        m.getWorldScale(ws);
        s.scale.setScalar(size / Math.max(ws.x, 1e-6));
        s.visible = false;
        m.add(s);
      }
      lamps[name] = { m, s, c };
    });
    return { scene, meshes, hinges, spinners, hero: hero as THREE.Mesh | null, lamps };
  }, [gltf]);

  // visibility per layer (default: everything on)
  for (const { o, layer } of rig.meshes) o.visible = layers[layer as keyof AirplaneLayers] ?? true;

  // control surfaces and moving parts
  const c = controls;
  const X = new THREE.Vector3(1, 0, 0);
  for (const h of rig.hinges) {
    const d = h.data as Record<string, number & number[] & string>;
    const name = h.o.name;
    const right = name.endsWith("_R");
    let a = 0;
    // signs worked out from each hinge's axis direction (left hinges point +Y, right hinges -Y in Blender)
    const lr = right ? 1 : -1;
    switch (d.kind) {
      case "flap": a = -deg(d.full_deg) * (c.flaps ?? 0); break; // trailing edge down
      case "slat": a = -deg(d.deploy_deg) * (c.slats ?? 0); break; // out and down along the track arc
      case "spoiler": a = -lr * deg(d.max_deg) * (c.spoilers ?? 0); break; // panel up
      case "aileron": a = -deg(20) * (c.aileron ?? 0); break; // + roll right: right up, left down
      case "elevator": a = -lr * deg(c.elevator && c.elevator > 0 ? 30 : 17) * (c.elevator ?? 0); break; // + = trailing edge up
      case "rudder": a = deg(25) * (c.rudder ?? 0); break; // + = trailing edge right
      case "ths": a = -deg(c.ths && c.ths > 0 ? 13.5 : 4) * (c.ths ?? 0); break; // + = nose-up trim (leading edge down)
      case "main_gear": a = deg(d.retract_deg) * (c.gear ?? 0); break; // swings inboard
      case "nose_gear": a = -deg(d.retract_deg) * (c.gear ?? 0); break; // swings forward
      case "gear_door": a = deg(d.open_deg) * (c.gearDoors ?? 0); break;
      case "door": a = lr * deg(d.open_deg) * (c.doors ?? 0); break; // outward
      case "thrust_reverser_door": a = deg(d.deploy_deg) * (c.reversers ?? 0); break;
      case "fan_cowl": a = (name.includes("FanCowlR") ? 1 : -1) * deg(d.open_deg) * (c.fanCowls ?? 0); break; // up and out
      default: a = 0;
    }
    h.o.quaternion.copy(h.q0).multiply(new THREE.Quaternion().setFromAxisAngle(X, a));
  }
  for (const s of rig.spinners) s.o.quaternion.copy(s.q0).multiply(new THREE.Quaternion().setFromAxisAngle(X, fanSpin));

  if (rig.hero) {
    const mat = rig.hero.material as THREE.MeshStandardMaterial;
    mat.emissive = new THREE.Color("#FF4F28");
    mat.emissiveIntensity = glow;
    mat.color = new THREE.Color(glow > 0.01 ? "#FF4F28" : "#1C2A4A");
  }
  for (const [name, l] of Object.entries(rig.lamps)) {
    const mat = l.m.material as THREE.MeshStandardMaterial;
    let k = 0;
    if (night) {
      if (name.startsWith("Windows")) k = night.windows ?? 0;
      else if (name.startsWith("Landing") || name.startsWith("NLG")) k = night.landing ?? 0;
      else if (name.startsWith("Beacon")) k = night.beacon ?? 0;
      else k = night.nav ?? 0;
    }
    mat.emissive = new THREE.Color(l.c);
    mat.emissiveIntensity = name.startsWith("Windows") ? 1.6 * k : 3 * k;
    if (l.s) {
      l.s.visible = k > 0.01;
      (l.s.material as THREE.SpriteMaterial).opacity = Math.min(1, k);
    }
  }
  return <primitive object={rig.scene} scale={1 / M_PER_UNIT} />;
};
