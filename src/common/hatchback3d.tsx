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

// Windscreen frit (black ceramic band + dot-matrix fade), drawn in the shader so the dots stay crisp in
// extreme close-ups. The glass has no UVs, so each vertex gets its distance to the glass edge, measured in
// the glass's own plane (u across, v up the slope); the fragment shader measures the distance to the outline and draws: solid black inside
// BAND, then halftone dots shrinking to nothing over FADE. Sizes in metres (real bands are ~5-10 cm).
const BAND = 0.075, FADE = 0.07, PITCH = 0.0075;
const addFrit = (m: THREE.Mesh) => {
  const g = m.geometry;
  const pos = g.attributes.position;
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  // slope direction: from the bottom edge (front, low) to the top edge (rear, high), in local x/y
  const a = new THREE.Vector2(bb.max.x, bb.min.y), b = new THREE.Vector2(bb.min.x, bb.max.y);
  const dir = b.clone().sub(a).normalize();
  const uv: THREE.Vector2[] = [];
  for (let i = 0; i < pos.count; i++) {
    const v = (pos.getX(i) - a.x) * dir.x + (pos.getY(i) - a.y) * dir.y;
    uv.push(new THREE.Vector2(pos.getZ(i), v));
  }
  // convex hull of the glass outline (monotone chain)
  const pts = uv.map((p) => p.clone()).sort((p, q) => p.x - q.x || p.y - q.y);
  const cross = (o: THREE.Vector2, p: THREE.Vector2, q: THREE.Vector2) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const lower: THREE.Vector2[] = [], upper: THREE.Vector2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  // the outline goes to the shader (distance per pixel: the glass has long thin triangles at the edges, so a
  // per-vertex distance came out jagged). Resample to at most 48 points.
  const N = 48;
  const step = Math.max(1, Math.ceil(hull.length / N));
  const poly = hull.filter((_, i) => i % step === 0).slice(0, N);
  while (poly.length < N) poly.push(poly[poly.length - 1].clone());
  const fu = new Float32Array(pos.count), fv = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    fu[i] = uv[i].x;
    fv[i] = uv[i].y;
  }
  g.setAttribute("aU", new THREE.BufferAttribute(fu, 1));
  g.setAttribute("aV", new THREE.BufferAttribute(fv, 1));
  const mats = Array.isArray(m.material) ? m.material : [m.material];
  for (const mat of mats as THREE.MeshStandardMaterial[]) {
    mat.transparent = true;
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aU; attribute float aV; varying vec2 vUV2;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUV2 = vec2(aU, aV);");
      sh.uniforms.uPoly = { value: poly };
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec2 vUV2;
          uniform vec2 uPoly[${N}];
          float fritEdge(vec2 p) {
            float d = 1e9;
            for (int i = 0; i < ${N}; i++) {
              vec2 a = uPoly[i], b = uPoly[(i + 1) % ${N}];
              vec2 ab = b - a;
              float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-10), 0.0, 1.0);
              d = min(d, length(p - a - ab * h));
            }
            return d;
          }`,
        )
        .replace(
          "#include <alphamap_fragment>",
          `#include <alphamap_fragment>
          {
            float vEdge = fritEdge(vUV2);
            float band = ${BAND.toFixed(4)}, fade = ${FADE.toFixed(4)}, pitch = ${PITCH.toFixed(4)};
            float k = clamp((vEdge - band) / fade, 0.0, 1.0);
            // staggered dot grid; dot radius shrinks from touching (k=0) to nothing (k=1)
            vec2 q = vUV2 / pitch;
            q.x += 0.5 * mod(floor(q.y), 2.0);
            vec2 c = fract(q) - 0.5;
            float r = 0.62 * (1.0 - k);
            float aa = fwidth(length(c)) * 1.2;
            float dotm = 1.0 - smoothstep(r - aa, r + aa, length(c));
            float f = vEdge < band ? 1.0 : (k >= 1.0 ? 0.0 : dotm);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025), f);
            diffuseColor.a = mix(diffuseColor.a, 1.0, f);
          }`,
        );
    };
    mat.needsUpdate = true;
  }
};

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
  /** windscreen frit: black ceramic edge band fading into halftone dots (windscreen-dots video) */
  frit?: boolean;
}> = ({ layers = {}, controls = {}, lights = 1, arrowGlow = 0, paint, holo = 0, frit = false }) => {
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
        // model fix (11 Dec): the quarter-glass mesh runs the whole side (x -1.45..0.77) and lays dark privacy
        // glass with a stepped front edge over the door windows. Keep only the real quarter light, behind the
        // rear door glass (which ends at x -1.0).
        if (/^Glass_Quarter_/.test(name)) {
          mat.onBeforeCompile = (sh) => {
            sh.vertexShader = sh.vertexShader
              .replace("#include <common>", "#include <common>\nvarying float vLocalX;")
              .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocalX = position.x;");
            sh.fragmentShader = sh.fragmentShader
              .replace("#include <common>", "#include <common>\nvarying float vLocalX;")
              .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vLocalX > -0.99) discard;");
          };
          mat.customProgramCacheKey = () => "quarter-glass-trim";
        }
      }
      // multi-material parts load as a group of sub-meshes: take the layer from the nearest named ancestor
      let layer: string | undefined;
      for (let p: THREE.Object3D | null = o; p && !layer; p = p.parent) layer = layerOf(p.name.replace(/\.\d+$/, "")) ?? layerOf(p.name.replace(/_\d+$/, ""));
      meshes.push({ o, layer: layer ?? "Other" });
    });
    if (frit) scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && /^Windscreen/.test(o.name)) addFrit(m);
    });
    return { scene, meshes, hinges, wheels, steers, lamps, paints, wheel: wheel as { o: THREE.Object3D; q0: THREE.Quaternion } | null, arrow: arrow as THREE.MeshStandardMaterial | null };
  }, [gltf, frit]);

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
