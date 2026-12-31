// Realistic A320neo (FlightGear A320-family, GPL-2.0; credit in public/models/LICENSES.md), exported 17 Dec 2026 from
// ~/WaitWut-3D/models/Airliner A320neo.blend as public/models/airliner-a320neo.glb. Metres; three axes after export:
// nose +x, up +y, LEFT wing -z (right wing +z); wheels on y 0 (gear hidden in flight). Measured from the file:
// belly about y 1.75-2.2, RAT hinge (2.72, 2.21, -1.73), RAT turbine centre (2.74, 1.61, -1.78), left fan centre (6.38, 2.06, -5.63).
// Moving parts are wrapped at load time in pivot groups (fans about the engine axis, RAT about its hinge).
import React, { useMemo } from "react";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";

const URL = staticFile("models/airliner-a320neo.glb");
const clean = (s: string) => s.replace(/[\s[\].:/]/g, "");
const has = (o: THREE.Object3D, ...keys: string[]) => keys.some((k) => clean(o.name).includes(clean(k)));

const GEAR = ["MLGWheels", "MLGSlidingTube", "MLGTorqueLink", "MLGSlaveLink", "MLGFitting", "MLGCables", "SideStay", "NLGWheels",
  "NLGSlidingTube", "NLGTorqueLink", "NLGDragStrut", "NLGFitting", "GearLDoorActuator", "MLGWingDoor", "NLGAftDoor", "Static-Elements"]; // belly gear doors stay: on the A320 they close again once the gear is down, so the file has them shut

type Rig = {
  root: THREE.Group;
  fans: THREE.Group[]; // blades, spin about x
  blur: THREE.Mesh[]; // spinning-fan discs
  rat: THREE.Group | null; // RAT leg + turbine, swings about z at its hinge
  ratSpin: THREE.Group | null; // turbine blades, spin about the turbine axis
  ratDoors: THREE.Mesh[];
  gear: THREE.Object3D[];
  surfaces: Record<string, { g: THREE.Group; axis: THREE.Vector3 }>; // aileronL/R, elevatorL/R, rudder: hinge pivots
  sleeves: THREE.Group[]; // thrust-reverser covers (outer skin + inner wall), left and right, slide along x
  skin: THREE.Mesh[]; // everything that fades in the x-ray view (all but the control surfaces)
  boxes: Record<string, THREE.Box3>;
};

/** wrap `objs` in a group placed at `at` (root space), keeping their world transforms */
const pivot = (root: THREE.Object3D, objs: THREE.Object3D[], at: THREE.Vector3) => {
  const g = new THREE.Group();
  g.position.copy(at);
  root.add(g);
  g.updateMatrixWorld(true);
  for (const o of objs) g.attach(o);
  return g;
};

// smoothed geometry is made once per source geometry, so extra copies of the plane share it
const CREASED = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const creased = (g: THREE.BufferGeometry) => {
  let c = CREASED.get(g);
  if (!c) {
    c = toCreasedNormals(g, (40 * Math.PI) / 180);
    CREASED.set(g, c);
  }
  return c;
};

const build = (scene: THREE.Object3D): Rig => {
  const root = new THREE.Group();
  const s = scene.clone(true);
  root.add(s);
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  s.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      // own copies of materials so per-instance opacity changes don't leak
      m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
      // the file is gear-down with open bays; tint their primer-coloured walls to shadowed grey so in flight
      // they read as recessed panels rather than holes (shots are framed to keep the bays small)
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        if (/LandingGears/i.test(x.name)) (x as THREE.MeshStandardMaterial).color?.set("#5E656E");
      }
      // the skin is low-poly: smooth its shading so close-ups don't show flat facets (creases over 40 deg stay sharp)
      if (/Fuselage|Wing|Nacelle|Engine|Intake|Fairing|Hstab|Vstab|Tail|Stabil|Door/i.test(m.name)) m.geometry = creased(m.geometry);
      // the paint file has a black ring round the nose cone (seen head-on it looked like a hole): repaint it white
      if (/Fuselage(_\d+)?$/i.test(m.name) && !m.geometry.userData.nose) {
        const g = m.geometry, uv = g.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (u < 0.0345 && ((v > 0.09 && v < 0.155) || (v > 0.265 && v < 0.34))) uv.setX(i, 0.0345); }
        uv.needsUpdate = true; g.userData.nose = true;
      }
      // the windscreen's texture is an alpha mask: you saw the sky straight through the cockpit. Dark, opaque glass.
      if (/Windsheild/i.test(m.name)) m.material = new THREE.MeshStandardMaterial({ name: "cockpit-glass", color: "#10161D", roughness: 0.12, metalness: 0.5, side: THREE.DoubleSide });
      // the skin is one surface: draw its inside too, so cut-away and cabin views never see through it
      if (/Fuselage/i.test(m.name)) for (const mt of Array.isArray(m.material) ? m.material : [m.material]) mt.side = THREE.DoubleSide;
      meshes.push(m);
    }
  });
  const box = (objs: THREE.Object3D[]) => {
    const b = new THREE.Box3();
    for (const o of objs) b.expandByObject(o);
    return b;
  };
  const boxes: Record<string, THREE.Box3> = {};
  const find = (k: string) => meshes.filter((m) => has(m, k));
  const fans: THREE.Group[] = [];
  for (const side of ["L", "R"]) {
    const blades = find(`FanLEAP${side}`).filter((m) => !has(m, "Spinning"));
    if (!blades.length) continue;
    const b = box(blades);
    boxes[`fan${side}`] = b;
    fans.push(pivot(root, blades, b.getCenter(new THREE.Vector3())));
  }
  const blur = find("FanSpinningLEAP");
  for (const m of blur) {
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const x of mats) x.transparent = true;
  }
  // RAT: the leg ("Rat") and its turbine ("RatSpinner"); the hinge is the top of the leg
  const leg = find("A320-216Rat").filter((m) => !has(m, "RatSpinner", "RatDoor"));
  const spinner = find("RatSpinner");
  let rat: THREE.Group | null = null;
  let ratSpin: THREE.Group | null = null;
  if (leg.length) {
    const bl = box(leg);
    boxes.ratLeg = bl;
    const bs = box(spinner);
    boxes.ratSpinner = bs;
    const hinge = new THREE.Vector3((bl.min.x + bl.max.x) / 2, bl.max.y, (bl.min.z + bl.max.z) / 2);
    boxes.ratHinge = new THREE.Box3(hinge, hinge);
    rat = pivot(root, [...leg], hinge);
    if (spinner.length) {
      ratSpin = new THREE.Group();
      const c = bs.getCenter(new THREE.Vector3());
      ratSpin.position.copy(rat.worldToLocal(c.clone()));
      rat.add(ratSpin);
      ratSpin.updateMatrixWorld(true);
      for (const m of spinner) ratSpin.attach(m);
    }
  }
  // control surfaces: pivot on the hinge line (the leading edge), found from the mesh's own vertices
  const surfaces: Rig["surfaces"] = {};
  const hinge = (key: string, name: string, span: (v: THREE.Vector3) => number) => {
    const ms = find(name).filter((m) => !has(m, "Actuator"));
    if (!ms.length) return;
    const pts: THREE.Vector3[] = [];
    for (const m of ms) {
      const pa = m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i += 3) pts.push(new THREE.Vector3().fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld));
    }
    pts.sort((a, b) => span(a) - span(b));
    const n = Math.max(1, Math.floor(pts.length * 0.08));
    const front = (arr: THREE.Vector3[]) => arr.reduce((a, b) => (b.x > a.x ? b : a));
    const pIn = front(pts.slice(0, n)), pOut = front(pts.slice(-n));
    const axis = pOut.clone().sub(pIn).normalize();
    surfaces[key] = { g: pivot(root, ms, pIn), axis };
    boxes[key] = box(ms);
  };
  hinge("aileronL", "AileronL", (v) => -v.z);
  hinge("aileronR", "AileronR", (v) => v.z);
  hinge("elevatorL", "ElevatorL", (v) => -v.z);
  hinge("elevatorR", "ElevatorR", (v) => v.z);
  hinge("rudder", "A320-216Rudder", (v) => v.y);
  for (const n of [1, 2, 3, 4, 5]) { hinge(`spoilerL${n}`, `SpoilerL${n}`, (v) => -v.z); hinge(`spoilerR${n}`, `SpoilerR${n}`, (v) => v.z); }
  const sleeves = ["L", "R"].map((q) => pivot(root, find(`Reverser${q}DoorLEAP`), new THREE.Vector3()));
  const surf = new Set<THREE.Object3D>();
  for (const k of Object.keys(surfaces)) surfaces[k].g.traverse((o) => surf.add(o));
  const skin = meshes.filter((m) => !surf.has(m));
  const ratDoors = find("RatDoor");
  const gear = meshes.filter((m) => GEAR.some((k) => has(m, k)));
  boxes.all = box([s]);
  console.log('A320BOXES ' + JSON.stringify(Object.fromEntries(Object.entries(boxes).map(([k, v]) => [k, [v.min.toArray().map((x) => +x.toFixed(2)), v.max.toArray().map((x) => +x.toFixed(2))]]))));
  return { root, fans, blur, rat, ratSpin, ratDoors, gear, surfaces, sleeves, skin, boxes };
};

export type A320Controls = {
  fanSpin?: number; // radians of fan rotation (blades)
  fanBlur?: number; // 0..1 opacity of the spinning-fan disc (engines running)
  rat?: number; // 0 = stowed (folded up into the belly), 1 = fully out
  ratSpin?: number; // radians of turbine rotation
  gear?: boolean; // show the landing gear (default false: in flight)
  ratAngle?: number; // stow angle in radians (how far the leg folds up)
  aileron?: number; // radians; + = left aileron trailing edge up, right down (roll left)
  elevator?: number; // radians; + = trailing edges up (nose up)
  rudder?: number; // radians; + = trailing edge to the left
  spoilers?: number; // radians; + = the panels on top of the wing stand up (braking)
  reverse?: number | [number, number]; // metres the thrust-reverser covers have slid back (0.6 = open), both or [left, right]
  ghost?: number; // 0..1: x-ray view, the skin fades to a faint shell (control surfaces stay solid)
  surfaceTint?: string; // colour the control surfaces (e.g. when they're powered)
  hide?: string[]; // mesh-name keys to hide (e.g. ["DoorL1"] when a scene brings its own moving door)
  /** move door L1's outer skin (DoorL1 + its placards): pivot = the door centre when closed, then this pose */
  doorL1?: { pivot: [number, number, number]; position: [number, number, number]; rotation: [number, number, number] };
};

export const A320neo: React.FC<A320Controls & { onRig?: (r: Rig) => void }> = ({ fanSpin = 0, fanBlur = 0, rat = 1, ratSpin = 0, gear = false, ratAngle = 1.45, aileron = 0, elevator = 0, rudder = 0, spoilers = 0, ghost = 0, surfaceTint, hide, doorL1, reverse = 0 }) => {
  const { scene } = useLoader(GLTFLoader, URL);
  const rig = useMemo(() => build(scene), [scene]);
  const set = (k: string, a: number) => {
    const s = rig.surfaces[k];
    if (s) s.g.quaternion.setFromAxisAngle(s.axis, a);
  };
  set("aileronL", aileron);
  set("aileronR", aileron);
  set("elevatorL", elevator);
  set("elevatorR", -elevator);
  set("rudder", rudder);
  for (const n of [1, 2, 3, 4, 5]) { set(`spoilerL${n}`, spoilers); set(`spoilerR${n}`, -spoilers); }
  for (const m of rig.skin) {
    if (rig.blur.includes(m)) continue;
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
      const mm = x as THREE.MeshStandardMaterial & { userData: { o?: number; t?: boolean } };
      if (mm.userData.o === undefined) { mm.userData.o = mm.opacity; mm.userData.t = mm.transparent; }
      mm.transparent = ghost > 0.001 || !!mm.userData.t;
      // in the x-ray view the dark engine insides would stack into grey smudges: fade them out completely
      const inner = /Inner/i.test(m.name);
      mm.opacity = (mm.userData.o ?? 1) * (1 - (inner ? 1 : 0.72) * ghost);
      mm.depthWrite = ghost < 0.3;
    }
  }
  for (const k of Object.keys(rig.surfaces))
    rig.surfaces[k].g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        const mm = x as THREE.MeshStandardMaterial;
        if (!mm.userData.c) mm.userData.c = mm.color.clone();
        mm.color.copy(surfaceTint ? new THREE.Color(surfaceTint) : (mm.userData.c as THREE.Color));
        mm.emissive?.set(surfaceTint ? new THREE.Color(surfaceTint).multiplyScalar(0.35) : new THREE.Color(0));
      }
    });
  for (const f of rig.fans) f.rotation.x = fanSpin;
  for (const m of rig.blur) {
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const x of mats) x.opacity = fanBlur;
    m.visible = fanBlur > 0.01;
  }
  for (const f of rig.fans) f.visible = fanBlur < 0.97 && ghost < 0.6; // blades hidden in the x-ray view (no dark smudge)
  if (rig.rat) {
    rig.rat.rotation.z = -ratAngle * (1 - rat); // folded: turbine swung aft (-x) and up into the belly
    rig.rat.visible = rat > 0.02;
  }
  if (rig.ratSpin) rig.ratSpin.rotation.x = ratSpin;
  for (const d of rig.ratDoors) d.visible = rat > 0.02;
  for (const g of rig.gear) g.visible = gear;
  rig.sleeves.forEach((g, i) => { g.position.x = -(Array.isArray(reverse) ? reverse[i] : reverse); });
  if (doorL1) {
    const r = rig as Rig & { door1?: THREE.Group };
    if (!r.door1) {
      const ms: THREE.Object3D[] = [];
      rig.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && has(o, "DoorL1") && !has(o, "DoorL1Inner")) ms.push(o); });
      r.door1 = pivot(rig.root, ms, new THREE.Vector3(...doorL1.pivot));
      r.door1.userData.p0 = new THREE.Vector3(...doorL1.pivot);
    }
    r.door1.position.set(...doorL1.position);
    r.door1.rotation.set(...doorL1.rotation);
  }
  if (hide?.length) rig.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && has(o, ...hide)) o.visible = false; });
  return (
    <group>
      <primitive object={rig.root} />
    </group>
  );
};

/** model-space boxes for camera targets (computed once) */
export const useA320Boxes = () => {
  const { scene } = useLoader(GLTFLoader, URL);
  return useMemo(() => build(scene).boxes, [scene]);
};

