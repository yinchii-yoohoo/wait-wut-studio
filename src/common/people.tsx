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

/** ground speed (m/s) at which the "Walking" clip's planted foot stays still, for a person `height` metres tall.
 *  Measured 19 Dec 2026 from the clip (scripts/tools/clip-feet.mjs): the planted toe moves back at about 1.72 m/s on
 *  the 1.83 m animation rig. Move a walking Person at this speed, or the feet slide. */
export const walkSpeed = (height = 1.75, speed = 1) => 1.72 * (height / 1.83) * speed;

type V3 = [number, number, number];
/** hands and head that follow real objects (two-bone IK on top of the clip), in the same space as `position` */
export type Reach = { left?: V3; right?: V3; weight?: number; look?: V3; lookWeight?: number; poleBack?: number; /** 0..1 close the fingers round a handle or rope */ /** 0..1: close the hand round a bar lying across the palm (replaces grip) */ wrap?: number; thumb?: [number, number, number, number]; grip?: number; /** finger curl axis (local), default x */ gripAxis?: "x" | "z"; /** turn the hands: fingers point along `fingers`, the palm faces `palm` (world directions) */ handDir?: { fingers: V3; palm: V3; palmAxis?: "x" | "-x" | "z" | "-z" } };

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
  /** put the hands on something (a tyre, a steering wheel) and turn the head to look at a point */
  reach?: Reach;
  /** skin brightness, 1 = as made */
  skin?: number;
  /** change clothes: mesh name (letters and digits only) -> a plain colour, or null to take it off */
  wear?: Record<string, string | null>;
  /** lean the upper body forwards (radians), shared over the spine */
  bend?: number;
  /** swing the shins forward (radians): feet into a car's footwell instead of through its floor */
  shins?: number;
  /** change the figure once after loading (e.g. puff a shirt up into a jacket) */
  tailor?: (scene: THREE.Object3D) => void;
  /** draw something fitted to the posed body (a belt): gets the posed points of the wanted bones, in the space of `position` */
  overlay?: (points: (bones: RegExp, meshes?: RegExp) => THREE.Vector3[]) => React.ReactNode;
}> = ({ who, t, acts, position, facing = 0, height, visible = true, reach, skin = 1, wear, bend = 0, shins = 0, tailor, overlay }) => {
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
  if (skin !== 1)
    rig.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && !Array.isArray(m) && /^body/i.test(o.name)) m.color.setScalar(skin); // skin under close cabin light blows out
    });
  if (wear)
    rig.scene.traverse((o) => {
      const key = o.name.replace(/[^a-z0-9]/gi, "");
      if (!(key in wear) || !(o as THREE.Mesh).isMesh) return;
      const c = wear[key], m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (c === null) o.visible = false;
      else if (m.map || !m.userData.plain) {
        m.map = null;
        m.userData.plain = true;
        m.color.set(c);
        m.needsUpdate = true;
      }
    });
  useMemo(() => tailor?.(rig.scene), [rig]); // eslint-disable-line
  if (bend) {
    const par = rig.scene.parent; rig.scene.parent = null; rig.scene.updateMatrixWorld(true);
    for (const n of ["Spine", "Spine1", "Spine2"]) {
      const b = rig.scene.getObjectByName(n); if (!b) continue;
      const wq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), bend / 3).multiply(b.getWorldQuaternion(new THREE.Quaternion())), pq = b.parent!.getWorldQuaternion(new THREE.Quaternion());
      b.quaternion.copy(pq.invert().multiply(wq)); b.updateMatrixWorld(true);
    }
    rig.scene.parent = par;
  }
  if (shins) {
    const par = rig.scene.parent; rig.scene.parent = null; rig.scene.updateMatrixWorld(true);
    for (const n of ["LeftLeg", "RightLeg"]) { const b = rig.scene.getObjectByName(n); if (!b) continue; const wq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -shins).multiply(b.getWorldQuaternion(new THREE.Quaternion())), pq = b.parent!.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(wq)); b.updateMatrixWorld(true); }
    rig.scene.parent = par;
  }
  if (reach) applyReach(rig.scene, reach, position ?? [0, 0, 0], facing, k, rig.foot);
  const points = (bones: RegExp, meshes?: RegExp) => {
    const par = rig.scene.parent, out: THREE.Vector3[] = [], v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(...(position ?? [0, 0, 0])); rig.scene.parent = null; rig.scene.updateMatrixWorld(true);
    rig.scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || !m.visible || (meshes && !meshes.test(m.name))) return;
      const ok = m.skeleton.bones.map((b) => bones.test(b.name)), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
      for (let i = 0; i < si.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (ok[si.getComponent(i, j)]) w += sw.getComponent(i, j); if (w < 0.5) continue; m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); v.y -= rig.foot; out.push(v.clone().multiplyScalar(k).applyAxisAngle(Y, facing).add(P)); }
    });
    rig.scene.parent = par; return out;
  };
  const extra = overlay?.(points);
  return (
    <>{extra}
    <group position={position} rotation={[0, facing, 0]} scale={k} visible={visible}>
      <group position={[0, -rig.foot, 0]}>
        <primitive object={rig.scene} />
      </group>
    </group></>
  );
};

// ---------- hands on objects: analytic two-bone IK in the rig's own space ----------
const _v = () => new THREE.Vector3();
const toRig = (p: V3, pos: V3, facing: number, k: number, foot: number) =>
  new THREE.Vector3(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), -facing).divideScalar(k).add(new THREE.Vector3(0, foot, 0));
const worldQuat = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
/** turn bone `b` (in world space) so that the direction from its origin to `from` points at `to` */
const aim = (b: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, w: number) => {
  const o = b.getWorldPosition(_v());
  const d0 = from.clone().sub(o).normalize(), d1 = to.clone().sub(o).normalize();
  if (d0.lengthSq() < 1e-9 || d1.lengthSq() < 1e-9) return;
  const q = new THREE.Quaternion().setFromUnitVectors(d0, d1);
  if (w < 1) q.slerp(new THREE.Quaternion(), 1 - w);
  const wq = q.multiply(worldQuat(b));
  const pq = b.parent ? worldQuat(b.parent) : new THREE.Quaternion();
  b.quaternion.copy(pq.invert().multiply(wq));
  b.updateMatrixWorld(true);
};
const applyReach = (scene: THREE.Object3D, r: Reach, pos: V3, facing: number, k: number, foot: number) => {
  const parent = scene.parent;
  // work with the rig at its own origin (the scene graph above it is not updated yet during render)
  scene.parent = null;
  scene.updateMatrixWorld(true);
  const bone = (n: string) => scene.getObjectByName(n);
  const w = r.weight ?? 1;
  for (const side of ["Left", "Right"] as const) {
    const target = side === "Left" ? r.left : r.right;
    if (!target) continue;
    const arm = bone(`${side}Arm`), fore = bone(`${side}ForeArm`), hand = bone(`${side}Hand`);
    if (!arm || !fore || !hand) continue;
    const T = toRig(target, pos, facing, k, foot);
    const A = arm.getWorldPosition(_v()), B = fore.getWorldPosition(_v()), C = hand.getWorldPosition(_v());
    const l1 = A.distanceTo(B), l2 = B.distanceTo(C);
    const AT = T.clone().sub(A);
    const d = Math.min(AT.length(), (l1 + l2) * 0.995);
    const dir = AT.normalize();
    // elbows bend down, a little out and back
    const out = side === "Left" ? 1 : -1;
    const pole = new THREE.Vector3(out * 0.6, -1, -(r.poleBack ?? 0.5)).normalize();
    const pv = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const E = A.clone().add(dir.clone().multiplyScalar(a)).add(pv.multiplyScalar(h));
    const Tc = A.clone().add(dir.clone().multiplyScalar(d));
    aim(arm, B, E, w);
    aim(fore, hand.getWorldPosition(_v()), Tc, w);
    if (r.handDir) {
      // world rotation that takes the bone's +Y to the finger direction and the palm axis to the palm direction
      const Y = new THREE.Vector3(0, 1, 0);
      const f = new THREE.Vector3(...r.handDir.fingers).applyAxisAngle(Y, -facing).normalize();
      const pl = new THREE.Vector3(...r.handDir.palm).applyAxisAngle(Y, -facing);
      pl.sub(f.clone().multiplyScalar(pl.dot(f))).normalize();
      const ax = r.handDir.palmAxis ?? "z";
      const pa = ax === "x" ? new THREE.Vector3(1, 0, 0) : ax === "-x" ? new THREE.Vector3(-1, 0, 0) : ax === "z" ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 0, -1);
      // a mirrored palm axis for the left hand
      if (side === "Left" && (ax === "x" || ax === "-x")) pa.x *= -1;
      const third = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), pa);
      const m0 = new THREE.Matrix4().makeBasis(third, new THREE.Vector3(0, 1, 0), pa);
      const thirdW = new THREE.Vector3().crossVectors(f, pl);
      const m1 = new THREE.Matrix4().makeBasis(thirdW, f, pl);
      const qWorld = new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0.clone().transpose()));
      const parentQ = new THREE.Quaternion();
      hand.parent!.getWorldQuaternion(parentQ);
      const local = parentQ.invert().multiply(qWorld);
      hand.quaternion.slerp(local, w);
      scene.updateMatrixWorld(true);
    }
    if (r.wrap !== undefined) {
      // a real fist round a bar: every finger joint bends about the hand's own x (toward the palm, +z), the four
      // fingers slightly different, the thumb closing from the other side
      const set = (n: string, e: THREE.Euler) => {
        const b = bone(n);
        if (!b) return;
        if (!b.userData.q0) b.userData.q0 = b.quaternion.clone();
        b.quaternion.copy(b.userData.q0).multiply(new THREE.Quaternion().setFromEuler(e));
      };
      const g = r.wrap, sx = side === "Left" ? 1 : -1;
      const F: [string, number][] = [["Index", 0.94], ["Middle", 1], ["Ring", 1.04], ["Pinky", 1.08]];
      F.forEach(([f, m]) => [0.95, 1.25, 0.75].forEach((c, j) => set(`${side}Hand${f}${j + 1}`, new THREE.Euler(c * g * m, 0, 0))));
      const th = r.thumb ?? [0.8, 1.5, 0.9, 0.9];
      set(`${side}HandThumb1`, new THREE.Euler(th[0] * g, 0, -sx * th[1] * g));
      set(`${side}HandThumb2`, new THREE.Euler(th[2] * g, 0, -sx * 0.2 * g));
      set(`${side}HandThumb3`, new THREE.Euler(th[3] * g, 0, -sx * 0.2 * g));
      scene.updateMatrixWorld(true);
    } else if (r.grip) {
      const ax = r.gripAxis === "z" ? new THREE.Vector3(0, 0, side === "Left" ? -1 : 1) : new THREE.Vector3(1, 0, 0);
      for (const f of ["Index", "Middle", "Ring", "Pinky"])
        for (let j = 1; j <= 3; j++) {
          const b = bone(`${side}Hand${f}${j}`);
          // absolute (rest pose x curl): the clip may not key the fingers, so multiplying would build up frame by frame
          if (b) {
            if (!b.userData.q0) b.userData.q0 = b.quaternion.clone();
            b.quaternion.copy(b.userData.q0).multiply(new THREE.Quaternion().setFromAxisAngle(ax, r.grip * (j === 1 ? 1.0 : 1.25)));
          }
        }
      for (let j = 2; j <= 3; j++) {
        const b = bone(`${side}HandThumb${j}`);
        if (b) {
          if (!b.userData.q0) b.userData.q0 = b.quaternion.clone();
          b.quaternion.copy(b.userData.q0).multiply(new THREE.Quaternion().setFromAxisAngle(ax, r.grip * 0.5));
        }
      }
      scene.updateMatrixWorld(true);
    }
  }
  if (r.look) {
    const head = bone("Head"), neck = bone("Neck");
    const L = toRig(r.look, pos, facing, k, foot);
    const lw = r.lookWeight ?? 0.8;
    for (const [b, f] of [
      [neck, 0.4],
      [head, 0.6],
    ] as const) {
      if (!b) continue;
      // the head's forward is the character's +Z at rest: aim a point in front of it at the target
      const o = b.getWorldPosition(_v());
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(worldQuat(scene)).multiplyScalar(0.3).add(o);
      const fwdNow = new THREE.Vector3(0, 0, 0.3).applyQuaternion(worldQuat(head ?? b)).add(o);
      aim(b, fwdNow.lengthSq() ? fwdNow : fwd, L, lw * f);
    }
  }
  scene.parent = parent;
};
