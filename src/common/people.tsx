// Everyday people (13 Dec 2026): five rigged Mixamo characters and 14 shared Mixamo actions.
// Files: public/models/characters/character-<name>.glb (converted in Blender from the owner's Mixamo downloads,
// textures 1024 px) and mixamo-animations.glb (one rig, one NLA clip per action). Any action plays on any
// character: bone names are matched without their "mixamorigN:" prefix.
//
//   <Person who="remy" t={t} acts={[{ clip: "Walking", from: 0 }, { clip: "Surprised", from: 2.4, loop: false }]} />
//
// Animation is driven only by t (each action's time is set from it), so every frame is deterministic.
// Licence: Mixamo characters/animations (Adobe), free for personal and commercial projects; they may not be
// shared as standalone assets (public/models/LICENSES.md).
import React, { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";

export type Who = "remy" | "pete" | "megan" | "kate" | "louise";
/** remy: t-shirt + cargo shorts; pete: hi-vis vest + hard hat (worker, mechanic); megan: t-shirt + jeans;
 *  kate: shirt + chinos; louise: navy blazer suit (office, presenter, cabin-crew-like without logos) */
export const PEOPLE: Who[] = ["remy", "pete", "megan", "kate", "louise"];

export type Clip =
  | "Idle"
  | "Walking"
  | "SittingIdle"
  | "SittingTalking"
  | "Typing"
  | "Talking"
  | "TalkingOnPhone"
  | "Pointing" // seated pointing
  | "Surprised"
  | "PickingUpObject"
  | "LookingAround"
  | "Tripping"
  | "Driving" // seated, hands on a wheel
  | "Thinking";

/** one action: starts at `from` (seconds of t); `speed` scales it; loop (default true) or hold the last pose */
export type Act = { clip: Clip; from: number; speed?: number; loop?: boolean; offset?: number };

const ANIMS = "models/characters/mixamo-animations.glb";
const strip = (name: string) => name.replace(/^mixamorig\d*:?/, "");

const useClips = () => {
  const gltf = useLoader(GLTFLoader, staticFile(ANIMS));
  return useMemo(() => {
    let hipRest = 1;
    const rest: Record<string, THREE.Quaternion> = {};
    gltf.scene.traverse((o) => {
      if (strip(o.name) === "Hips") hipRest = o.position.length();
      rest[strip(o.name)] = o.quaternion.clone();
    });
    const out: Record<string, THREE.AnimationClip> = {};
    for (const c of gltf.animations) {
      const clip = c.clone();
      // "mixamorig8Hips.quaternion" (':' is removed by three's name sanitising) -> "Hips.quaternion"
      for (const tr of clip.tracks) tr.name = strip(tr.name);
      out[c.name] = clip;
    }
    return { clips: out, hipRest, rest };
  }, [gltf]);
};

/** the clips fitted to one character: hips height scaled to its legs, sideways/forward drift removed
 *  so the feet stay where the scene puts the person */
const fitClips = (
  src: Record<string, THREE.AnimationClip>,
  animHip: number,
  charHip: number,
  animRest: Record<string, THREE.Quaternion>,
  charRest: Record<string, THREE.Quaternion>,
) => {
  const k = charHip / animHip;
  const out: Record<string, THREE.AnimationClip> = {};
  const q = new THREE.Quaternion();
  for (const [name, c] of Object.entries(src)) {
    const clip = c.clone();
    // bone lengths stay the character's own: keep only rotations, plus the hips' position
    clip.tracks = clip.tracks.filter((tr) => tr.name.endsWith(".quaternion") || tr.name === "Hips.position");
    // rotations relative to each rig's rest pose, so rigs whose bones point differently still match
    for (const tr of clip.tracks) {
      if (!tr.name.endsWith(".quaternion")) continue;
      const bone = tr.name.slice(0, -".quaternion".length);
      const a = animRest[bone];
      const b = charRest[bone];
      if (!a || !b || a.angleTo(b) < 1e-3) continue;
      const fix = b.clone().multiply(a.clone().invert());
      const v = tr.values;
      for (let i = 0; i < v.length; i += 4) {
        q.fromArray(v, i).premultiply(fix).toArray(v, i);
      }
    }
    const hip = clip.tracks.find((tr) => tr.name === "Hips.position");
    if (hip) {
      const v = hip.values;
      const x0 = v[0];
      const z0 = v[1]; // the rig is rotated: local Y is forward/back, Z is up (Blender export)
      for (let i = 0; i < v.length; i += 3) {
        v[i] = x0 * k;
        v[i + 1] = z0 * k;
        v[i + 2] *= k;
      }
    }
    out[name] = clip;
  }
  return out;
};

const useCharacter = (who: Who) => {
  const gltf = useLoader(GLTFLoader, staticFile(`models/characters/character-${who}.glb`));
  return useMemo(() => {
    const scene = skeletonClone(gltf.scene);
    let hipRest = 1;
    const bones: Record<string, THREE.Object3D> = {};
    const rest: Record<string, THREE.Quaternion> = {};
    scene.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        o.name = strip(o.name);
        bones[o.name] = o;
        rest[o.name] = o.quaternion.clone();
        if (o.name === "Hips") hipRest = o.position.length();
      }
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false; // skinned bounds are the rest pose
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => {
        const c = (x as THREE.MeshStandardMaterial).clone();
        // Mixamo's gloss/specular maps come through as a wet, metallic look: matte cloth and skin instead
        c.metalness = 0;
        c.metalnessMap = null;
        c.roughnessMap = null;
        c.roughness = 0.78;
        c.needsUpdate = true;
        return c;
      });
      m.material = mats.length === 1 ? mats[0] : mats;
    });
    // height from the skeleton (mesh bounds are in a different unit than the bones in these files)
    scene.updateMatrixWorld(true);
    const y = (n: string) => (bones[n] ? bones[n].getWorldPosition(new THREE.Vector3()).y : NaN);
    const top = y("HeadTop_End");
    const foot = Math.min(y("LeftToe_End"), y("LeftFoot") - 0.08 * (top - y("LeftFoot")));
    const height = (top - foot) * 1.04; // head-top bone sits a little under the hair
    return { scene, mixer: new THREE.AnimationMixer(scene), height, hipRest, foot, rest };
  }, [gltf]);
};

const FADE = 0.3; // seconds of cross-fade between actions

export const Person: React.FC<{
  who: Who;
  t: number;
  acts: Act[];
  position?: [number, number, number];
  /** radians about Y; 0 faces +Z */
  facing?: number;
  /** metres tall (default 1.75; the files come in different units, so every person is scaled to this) */
  height?: number;
  visible?: boolean;
}> = ({ who, t, acts, position, facing = 0, height, visible = true }) => {
  const rig = useCharacter(who);
  const anims = useClips();
  const clips = useMemo(() => fitClips(anims.clips, anims.hipRest, rig.hipRest, anims.rest, rig.rest), [anims, rig]);
  const actions = useMemo(() => {
    const m: Record<string, THREE.AnimationAction> = {};
    for (const [name, clip] of Object.entries(clips)) {
      const a = rig.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(0);
      m[name] = a;
    }
    return m;
  }, [rig, clips]);

  // weights: each act fades in over FADE from its start; the newest act wins
  const sorted = [...acts].sort((a, b) => a.from - b.from);
  const weights = new Map<string, { w: number; time: number }>();
  let total = 0;
  sorted.forEach((act, i) => {
    if (t < act.from) return;
    const next = sorted[i + 1];
    const fadeIn = i === 0 ? 1 : Math.min(1, (t - act.from) / FADE);
    const fadeOut = next && t >= next.from ? 1 - Math.min(1, (t - next.from) / FADE) : 1;
    const w = fadeIn * fadeOut;
    if (w <= 0) return;
    const clip = clips[act.clip];
    if (!clip) return;
    let time = (t - act.from) * (act.speed ?? 1) + (act.offset ?? 0);
    time = act.loop === false ? Math.min(time, clip.duration - 1e-3) : time % clip.duration;
    const prev = weights.get(act.clip);
    weights.set(act.clip, { w: (prev?.w ?? 0) + w, time });
    total += w;
  });
  for (const [name, a] of Object.entries(actions)) {
    const s = weights.get(name);
    a.setEffectiveWeight(s && total > 0 ? s.w / total : 0);
    if (s) a.time = s.time;
  }
  rig.mixer.update(0);

  const k = (height ?? 1.75) / rig.height;
  return (
    <group position={position} rotation={[0, facing, 0]} scale={k} visible={visible}>
      <group position={[0, -rig.foot, 0]}>
        <primitive object={rig.scene} />
      </group>
    </group>
  );
};
