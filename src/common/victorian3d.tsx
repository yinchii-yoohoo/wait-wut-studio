// Victorian street models built in Blender for the traffic-light video and anything set before ~1900.
//   Horse.blend    -> public/models/horse.glb    (bay cab horse, 1.60 m at the withers, harness, rigged; clips Walk, Stand)
//   Carriage.blend -> public/models/carriage.glb (London hansom cab, 1860s; wheels on Hinge_WheelL/R)
//   Person.blend   -> public/models/person.glb   (one rigged adult, outfits as Base_/Coachman_/Police_ parts;
//                                                 clips Stand, Sit, Crank, Walk)
// All three: metres, glTF Y-up, facing +x. Builders live as text blocks inside each .blend (copies in blender/).
// Animation is driven only by the time/distance props (AnimationMixer.setTime), so every frame is deterministic.
import React, { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { ThreeElements } from "@react-three/fiber";
type G = ThreeElements["group"];
import horseMeta from "../../public/models/horse-meta.json";
import coachMeta from "../../public/models/coach-carriage-meta.json";
import motorMeta from "../../public/models/motor-car-1886-meta.json";
import carriageMeta from "../../public/models/carriage-meta.json";

/** Blender (x, y, z) -> three (x, z, -y) */
const fromBlender = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);

const WALK_CYCLE_S = horseMeta.walk.frames / horseMeta.walk.fps; // seconds per walk cycle
export const HORSE = {
  withers: horseMeta.withers,
  metresPerCycle: horseMeta.walk.metresPerCycle,
  /** walking speed when the clip plays at 1x */
  speed: horseMeta.walk.metresPerCycle / WALK_CYCLE_S,
};
export const CARRIAGE = {
  wheelRadius: carriageMeta.wheelRadius,
  horseOrigin: new THREE.Vector3(...(carriageMeta.attach.horseOrigin as [number, number, number])),
  driverSeat: new THREE.Vector3(...(carriageMeta.attach.driverSeat as [number, number, number])),
  reinRail: new THREE.Vector3(...(carriageMeta.attach.reinRail as [number, number, number])),
  /** overall length from the driver's footboard to the horse's nose */
  length: 1.15 + 2.45 + 1.45,
};

type Rig = {
  scene: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  nodes: Record<string, THREE.Object3D>;
  mats: Record<string, THREE.MeshStandardMaterial[]>;
  meshes: THREE.Mesh[];
};

const useRig = (file: string): Rig => {
  const gltf = useLoader(GLTFLoader, staticFile(file));
  return useMemo(() => {
    const scene = skeletonClone(gltf.scene);
    const nodes: Rig["nodes"] = {};
    const mats: Rig["mats"] = {};
    const meshes: THREE.Mesh[] = [];
    scene.traverse((o) => {
      nodes[o.name] = o;
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false; // skinned bounds are the rest pose
      const list = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => (x as THREE.MeshStandardMaterial).clone());
      m.material = list.length === 1 ? list[0] : list;
      for (const mat of list) (mats[mat.name] ??= []).push(mat);
      meshes.push(m);
    });
    const mixer = new THREE.AnimationMixer(scene);
    const actions: Rig["actions"] = {};
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    return { scene, mixer, actions, nodes, mats, meshes };
  }, [gltf]);
};

const play = (rig: Rig, clip: string, t: number) => {
  for (const [name, a] of Object.entries(rig.actions)) {
    if (name === clip) {
      if (!a.isRunning()) a.reset().play();
    } else a.stop();
  }
  rig.mixer.setTime(Math.max(0, t));
};

const tint = (rig: Rig, mat: string, color?: string) => {
  if (color) for (const m of rig.mats[mat] ?? []) m.color.set(color);
};

// ---------------------------------------------------------------------------------------------
export type HorseProps = {
  /** metres walked: drives the walk cycle so hooves don't slide. Ignored when standing. */
  distance?: number;
  standing?: boolean;
  /** multiplies the bay coat (vertex colours), e.g. "#c9a27a" for a chestnut-ish horse, "#555" for a dark one */
  coat?: string;
  /** shift the walk phase so a row of horses doesn't step in unison (0..1) */
  phase?: number;
};

export const BlenderHorse: React.FC<HorseProps & G> = ({ distance = 0, standing, coat, phase = 0, ...g }) => {
  const rig = useRig("models/horse.glb");
  play(rig, standing ? "Stand" : "Walk", standing ? 0 : (distance / HORSE.metresPerCycle + phase) * WALK_CYCLE_S);
  tint(rig, "Horse_Coat", coat);
  return (
    <group {...g}>
      <primitive object={rig.scene} />
    </group>
  );
};

// ---------------------------------------------------------------------------------------------
export type CarriageProps = {
  /** metres driven forward: rolls the wheels */
  distance?: number;
  paint?: string;
  wheels?: string;
};

export const BlenderCarriage: React.FC<CarriageProps & G> = ({ distance = 0, paint, wheels, ...g }) => {
  const rig = useRig("models/carriage.glb");
  tint(rig, "Carriage_Body", paint);
  tint(rig, "Carriage_Wheel", wheels);
  const roll = distance / CARRIAGE.wheelRadius;
  for (const n of ["Hinge_WheelL", "Hinge_WheelR"]) {
    const o = rig.nodes[n];
    if (o) o.rotation.set(0, 0, -roll); // three Z = Blender -Y: forward roll
  }
  return (
    <group {...g}>
      <primitive object={rig.scene} />
    </group>
  );
};

// ---------------------------------------------------------------------------------------------
export type Outfit = "coachman" | "police";
export type PersonClip = "Stand" | "Sit" | "Crank" | "Walk";
export type PersonProps = {
  outfit?: Outfit;
  clip?: PersonClip;
  /** seconds into the clip (all clips loop) */
  time?: number;
  coat?: string;
  /** optional: called with the rig after posing (e.g. to read hand positions) */
  onPose?: (rig: Rig) => void;
};

const OUTFIT_PREFIX: Record<Outfit, string> = { coachman: "Coachman_", police: "Police_" };

export const BlenderPerson: React.FC<PersonProps & G> = ({ outfit = "coachman", clip = "Stand", time = 0, coat, onPose, ...g }) => {
  const rig = useRig("models/person.glb");
  const keep = OUTFIT_PREFIX[outfit];
  for (const m of rig.meshes) {
    const n = m.name;
    m.visible = n.startsWith("Base_") || n.startsWith("Person_") || n.startsWith(keep);
  }
  play(rig, clip, time);
  tint(rig, outfit === "police" ? "Police_Tunic" : "Coachman_Coat", coat);
  onPose?.(rig);
  return (
    <group {...g}>
      <primitive object={rig.scene} />
    </group>
  );
};

// ---------------------------------------------------------------------------------------------
/** A complete hansom cab: horse in the shafts, cabman on the high seat behind, reins over the roof.
 *  Origin on the ground under the cab's axle, facing +x. */
export const HansomCab: React.FC<
  {
    distance?: number;
    time?: number;
    paint?: string;
    wheels?: string;
    coat?: string;
    driverCoat?: string;
    phase?: number;
    standing?: boolean;
  } & G
> = ({ distance = 0, time = 0, paint, wheels, coat, driverCoat, phase = 0, standing, ...g }) => {
  const seat = CARRIAGE.driverSeat;
  const terrets = [fromBlender(0.16, 0.085, 1.66), fromBlender(0.16, -0.085, 1.66)].map((p) => p.add(CARRIAGE.horseOrigin));
  const rail = CARRIAGE.reinRail;
  const reins = useMemo(
    () =>
      [-1, 1].map((s, i) => {
        const hand = new THREE.Vector3(seat.x + 0.42, seat.y + 0.1, s * 0.17);
        const pts = [hand, new THREE.Vector3(rail.x, rail.y + 0.01, s * 0.12), terrets[i]];
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.1), 24, 0.006, 5, false);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <group {...g}>
      <BlenderCarriage distance={distance} paint={paint} wheels={wheels} />
      <BlenderHorse position={CARRIAGE.horseOrigin} distance={distance} standing={standing} coat={coat} phase={phase} />
      <BlenderPerson position={[seat.x, seat.y - 0.86, seat.z]} outfit="coachman" clip="Sit" time={time} coat={driverCoat} />
      {reins.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color="#15110f" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
};

// ---------------------------------------------------------------------------------------------
// Four-wheeled cab ("growler", a working Clarence): Coach Carriage.blend -> coach-carriage.glb.
// Driver on a box seat at the FRONT (unlike the hansom). Origin on the ground mid-wheelbase, facing +x.
export const COACH = {
  horseOrigin: new THREE.Vector3(...(coachMeta.attach.horseOrigin as [number, number, number])),
  driverSeat: new THREE.Vector3(...(coachMeta.attach.driverSeat as [number, number, number])),
  wheels: coachMeta.wheels as Record<string, number>,
};

export const BlenderCoach: React.FC<CarriageProps & G> = ({ distance = 0, paint, wheels, ...g }) => {
  const rig = useRig("models/coach-carriage.glb");
  tint(rig, "Coach_Body", paint);
  tint(rig, "Coach_Wheel", wheels);
  for (const [n, r] of Object.entries(COACH.wheels)) {
    const o = rig.nodes[n];
    if (o) o.rotation.set(0, 0, -distance / r);
  }
  return (
    <group {...g}>
      <primitive object={rig.scene} />
    </group>
  );
};

export const FourWheelerCab: React.FC<
  { distance?: number; time?: number; paint?: string; wheels?: string; coat?: string; driverCoat?: string; phase?: number; standing?: boolean } & G
> = ({ distance = 0, time = 0, paint, wheels, coat, driverCoat, phase = 0, standing, ...g }) => {
  const seat = COACH.driverSeat;
  const reins = useMemo(
    () =>
      [-1, 1].map((s) => {
        const hand = new THREE.Vector3(seat.x + 0.42, seat.y + 0.1, s * 0.17);
        const terret = fromBlender(0.16, -s * 0.085, 1.66).add(COACH.horseOrigin);
        const mid = hand.clone().lerp(terret, 0.5).add(new THREE.Vector3(0, -0.12, 0));
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([hand, mid, terret]), 24, 0.006, 5, false);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <group {...g}>
      <BlenderCoach distance={distance} paint={paint} wheels={wheels} />
      <BlenderHorse position={COACH.horseOrigin} distance={distance} standing={standing} coat={coat} phase={phase} />
      <BlenderPerson position={[seat.x, seat.y - 0.86, seat.z]} outfit="coachman" clip="Sit" time={time + 0.7} coat={driverCoat} />
      {reins.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color="#15110f" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
};

// ---------------------------------------------------------------------------------------------
// Motor Car 1886.blend -> motor-car-1886.glb: generic three-wheeled motor car with the proportions of the first
// petrol car (2.70 x 1.40 x 1.45 m). Driver seat on the left. Origin on the ground mid-wheelbase, facing +x.
export const MOTOR_1886 = { wheels: motorMeta.wheels as Record<string, number>, driverSeat: new THREE.Vector3(...(motorMeta.attach.driverSeat as [number, number, number])) };
export const BlenderMotorCar1886: React.FC<{ distance?: number; time?: number; driverCoat?: string } & G> = ({ distance = 0, time = 0, driverCoat, ...g }) => {
  const rig = useRig("models/motor-car-1886.glb");
  for (const [n, r] of Object.entries(MOTOR_1886.wheels)) {
    const o = rig.nodes[n];
    if (o) o.rotation.set(0, 0, -distance / r);
  }
  const s = MOTOR_1886.driverSeat;
  return (
    <group {...g}>
      <primitive object={rig.scene} />
      <BlenderPerson position={[s.x, s.y - 0.86, s.z]} outfit="coachman" clip="Sit" time={time} coat={driverCoat} />
    </group>
  );
};
