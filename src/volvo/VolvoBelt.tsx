// Volvo gave the three-point belt away, v2 (15 Dec 2026). Owner on v1: too fast, the belt went through the person,
// the mechanism didn't look real. v2: everything in code on a crash-test sled, a code-built dummy whose body is
// exact solids (src/volvo/dummy.ts) so every strap is laid ON his surface (and re-laid every frame as he lurches);
// the retractor follows the real layout (spool + webbing, spiral spring under a cap, a ratchet gear on the spool,
// a weighted pendulum whose pawl catches the gear: HowStuffWorks + the retractor patents in the job's sources).
// 10 shots of 2.5-4.5 s, labels on screen 1.5 s or more:
//  1 click: macro on the buckle, the tongue slides in and clicks, slow pull back
//  2 the V lights up along the belt (hint)            3 hologram: jet, the seat ejects (who) + credit card
//  4 side view: the sled stops, the old belt's buckle at the ribs, he folds over it (soft glow, no injury)
//  5 front 3/4: the V draws on, hips then chest       6 low: both anchors beside the hip ring up
//  7 the retractor on the pillar comes apart, labels one by one, slow orbit
//  8 the sled stops, he is held; push in to the lock: the weight swings, the pawl catches the teeth, the reel stops
//  9 hologram: patent filed 1958, every carmaker      10 the three points count 1-2-3, back to the buckle (loop)
// No Volvo logo or badge. Units: metres. x forward, y up, z = the dummy's right (pillar side).
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { ExplodePart, ExplodedView, explodeLabels } from "../common/exploded";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { HOLO } from "../common/env";
import { Pose, SceneCanvas, V, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { CutScene, Seg, lin, path } from "../common/cuts";
import { Credit } from "../common/credit";
import { ANKLE, ARM, CHEST, HEAD, HIP, KNEE, NECK, PELVIS, Prim, R_SHIN, R_THIGH, SHOULDER, drape, dummyPrims, handWorld, torsoAngle, torsoToWorld } from "./dummy";

const BELT = "#2B2F36";
const DUMMY = "#EDB94A"; // crash-test-dummy yellow
const JOINT = "#3A3F48";
const box = (w: number, h: number, d: number, r = 0.006) => roundedBoxGeometry(w, h, d, r);

// the rig (all fixed to the sled)
const DRING = V(-0.38, 1.22, 0.36);
const BUCKLE = V(-0.03, 0.56, -0.285); // just outside the seat's side bolster
const ANCHOR = V(-0.12, 0.43, 0.28);
const PILLAR = V(-0.44, 0, 0.42);
const RETRACTOR = V(-0.44, 0.32, 0.47); // on the post's outer face, turned round: lock side forward
const SHOULDER_WAY = V(-0.035, 0.545, 0.12); // torso frame: on top of the shoulder, between neck and shoulder tip
const LAP_WAY = [V(-0.005, 0.665, -0.12), V(-0.005, 0.665, 0.13)]; // on the front of the pelvis, above the thighs
const OLD_ANCHORS = [V(-0.1, 0.42, -0.29), V(-0.1, 0.42, 0.29)];
const OLD_WAY = V(0.13, 0.22, 0); // torso frame: across the belly at the lower ribs

// ---------------- beats ----------------
type B = {
  hook: number; hint: number; sting: number; who: number; old: number; vee: number; low: number; explode: number; sensor: number; assemble: number;
  patent: number; payoff: number; cta: number; end: number;
  ejection: number; ribs: number; hips: number; chest: number; lowW: number; reel: number; spring: number; tiny: number; swingW: number;
  brake: number; weight: number; tooth: number; locks: number; y1958: number; every: number; three: number;
};
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};
const beats = (tl: Timeline): B => {
  const o = {
    hook: beatOf(tl, "hook"), hint: beatOf(tl, "hint"), sting: beatOf(tl, "sting"), who: beatOf(tl, "who"), old: beatOf(tl, "old"),
    vee: beatOf(tl, "vee"), low: beatOf(tl, "low"), explode: beatOf(tl, "explode"), sensor: beatOf(tl, "sensor"), assemble: beatOf(tl, "assemble"),
    patent: beatOf(tl, "patent"), payoff: beatOf(tl, "payoff"), cta: beatOf(tl, "cta"), end: tl.seconds,
  };
  return {
    ...o,
    ejection: word(tl, "who", "ejection", o.who + 2.0),
    ribs: word(tl, "old", "ribs", o.old + 1.2),
    hips: word(tl, "vee", "hips", o.vee + 2.4),
    chest: word(tl, "vee", "chest", o.vee + 3.4),
    lowW: word(tl, "low", "low", o.low + 0.9),
    reel: word(tl, "explode", "reel", o.explode + 1.2),
    spring: word(tl, "explode", "wound", o.explode + 1.8), // "wound in by a spring": the label lands on "wound"
    tiny: word(tl, "sensor", "tiny", o.sensor + 1.2),
    swingW: word(tl, "sensor", "swing", o.sensor + 2.3),
    brake: word(tl, "assemble", "brake", o.assemble),
    weight: word(tl, "assemble", "weight", o.assemble + 1.0),
    tooth: word(tl, "assemble", "tooth", o.assemble + 2.0),
    locks: word(tl, "assemble", "locks", o.assemble + 2.3),
    y1958: word(tl, "patent", "1958", o.patent + 0.3),
    every: word(tl, "patent", "every", o.patent + 2.8),
    three: word(tl, "payoff", "three", o.payoff + 2.1),
  };
};

// ---------------- shots ----------------
type World = "open" | "hint" | "jet" | "old" | "vee" | "low" | "explode" | "sensor" | "lock" | "patent" | "payoff";
const segments = (b: B): Seg<World>[] => [
  { w: "open", a: -1, tr: "none" },
  { w: "hint", a: b.hint - 0.1, tr: "whipR" },
  { w: "jet", a: b.sting + 0.15, tr: "cut" },
  { w: "old", a: b.old - 0.1, tr: "whipL" },
  { w: "vee", a: b.vee - 0.1, tr: "whipR" },
  { w: "low", a: b.low - 0.1, tr: "whipU" },
  { w: "explode", a: b.explode - 0.1, tr: "push" },
  { w: "sensor", a: b.sensor - 0.1, tr: "whipD" },
  { w: "lock", a: b.assemble - 0.15, tr: "punch" },
  { w: "patent", a: b.patent - 0.1, tr: "glitch" },
  { w: "payoff", a: b.payoff - 0.1, tr: "whipR" },
];
const exT = (b: B) => ({ at: b.explode + 0.15, back: b.assemble - 0.35 });

// ---------------- small geometry helpers ----------------
const Capsule: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; color: string }> = ({ a, b, r, color }) => {
  const d = b.clone().sub(a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = a.clone().add(b).multiplyScalar(0.5);
  return (
    <mesh position={[m.x, m.y, m.z]} quaternion={q}>
      <capsuleGeometry args={[r, len, 8, 18]} />
      <meshStandardMaterial color={color} roughness={0.55} />
    </mesh>
  );
};
/** crash-test target: a disc in yellow and black quarters */
const useTargetTex = () =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d")!;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? "#111" : "#FFD23F";
      g.beginPath();
      g.moveTo(64, 64);
      g.arc(64, 64, 60, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
      g.fill();
    }
    g.strokeStyle = "#111";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.stroke();
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  }, []);
const Target: React.FC<{ p: THREE.Vector3; n: THREE.Vector3; r?: number; tex: THREE.Texture }> = ({ p, n, r = 0.03, tex }) => {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().normalize());
  const at = p.clone().add(n.clone().normalize().multiplyScalar(0.002));
  return (
    <mesh position={[at.x, at.y, at.z]} quaternion={q}>
      <circleGeometry args={[r, 28]} />
      <meshStandardMaterial map={tex} roughness={0.5} />
    </mesh>
  );
};

/** the dummy: the same solids as dummy.ts, so what you see is what the belt is laid on */
const Dummy: React.FC<{ pitch: number }> = ({ pitch }) => {
  const tex = useTargetTex();
  const T = (p: THREE.Vector3) => torsoToWorld(p, pitch);
  const ang = torsoAngle(pitch);
  const chestC = T(CHEST.c), headC = T(HEAD.c);
  const chestG = useMemo(() => roundedBoxGeometry(CHEST.h.x * 2, CHEST.h.y * 2, CHEST.h.z * 2, CHEST.rr), []);
  const pelvisG = useMemo(() => roundedBoxGeometry(PELVIS.h.x * 2, PELVIS.h.y * 2, PELVIS.h.z * 2, PELVIS.rr), []);
  return (
    <group>
      <mesh geometry={pelvisG} position={[PELVIS.c.x, PELVIS.c.y, PELVIS.c.z]}>
        <meshStandardMaterial color={DUMMY} roughness={0.55} />
      </mesh>
      <mesh geometry={chestG} position={[chestC.x, chestC.y, chestC.z]} rotation={[0, 0, ang]}>
        <meshStandardMaterial color={DUMMY} roughness={0.55} />
      </mesh>
      <Capsule a={T(NECK.a)} b={T(NECK.b)} r={NECK.r} color={JOINT} />
      <mesh position={[headC.x, headC.y, headC.z]} rotation={[0, 0, ang]} scale={[1, 1.12, 0.92]}>
        <sphereGeometry args={[HEAD.r, 32, 24]} />
        <meshStandardMaterial color={DUMMY} roughness={0.5} />
      </mesh>
      {[-1, 1].map((sz) => {
        const m = (p: THREE.Vector3) => V(p.x, p.y, p.z * sz);
        const sh = T(m(SHOULDER.c));
        return (
          <group key={sz}>
            <mesh position={[sh.x, sh.y, sh.z]}>
              <sphereGeometry args={[SHOULDER.r, 24, 18]} />
              <meshStandardMaterial color={JOINT} roughness={0.6} />
            </mesh>
            <Capsule a={T(m(ARM.shoulder))} b={T(m(ARM.elbow))} r={ARM.rU} color={DUMMY} />
            <Capsule a={T(m(ARM.elbow))} b={handWorld(pitch, sz)} r={ARM.rF} color={DUMMY} />
            <Capsule a={m(HIP)} b={m(KNEE)} r={R_THIGH} color={DUMMY} />
            <Capsule a={m(KNEE)} b={m(ANKLE)} r={R_SHIN} color={DUMMY} />
            <mesh position={[ANKLE.x + 0.07, 0.05, ANKLE.z * sz]} geometry={box(0.24, 0.08, 0.1, 0.03)}>
              <meshStandardMaterial color={JOINT} roughness={0.7} />
            </mesh>
            {/* targets: side of the head, the knee */}
            <Target p={headC.clone().add(V(0, 0.01, sz * HEAD.r * 0.92))} n={V(0, 0, sz)} r={0.035} tex={tex} />
            <Target p={m(KNEE).clone().add(V(0, 0, sz * R_THIGH))} n={V(0, 0, sz)} r={0.03} tex={tex} />
          </group>
        );
      })}
      <Target p={T(V(0.0, 0.3, CHEST.h.z))} n={V(0, 0, 1)} r={0.035} tex={tex} />
    </group>
  );
};

/** a flat strap through samples, lying on the body where it touches it */
const Strap: React.FC<{ pts: THREE.Vector3[]; normals: (THREE.Vector3 | null)[]; draw?: number; glow?: number; width?: number }> = ({ pts, normals, draw = 1, glow = 0, width = 0.048 }) => {
  const geo = useMemo(() => {
    const n = Math.max(2, Math.round(pts.length * draw));
    const pos: number[] = [];
    const idx: number[] = [];
    let lastFace = V(1, 0, 0);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const tng = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      let face = normals[i] ?? lastFace;
      face = face.clone().sub(tng.clone().multiplyScalar(face.dot(tng))).normalize();
      lastFace = face;
      const side = new THREE.Vector3().crossVectors(tng, face).normalize().multiplyScalar(width / 2);
      pos.push(p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z);
      if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [pts, normals, draw, width]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color={BELT} roughness={0.8} side={THREE.DoubleSide} emissive={C.orange} emissiveIntensity={1.3 * glow} />
    </mesh>
  );
};

/** buckle on its stalk: black housing, red release button, the slot on top */
const Buckle: React.FC = () => (
  <group rotation={[0, 0, -0.35]}>
    <mesh position={[0, -0.1, 0]}>
      <boxGeometry args={[0.022, 0.13, 0.014]} />
      <meshStandardMaterial color="#1E2127" roughness={0.7} />
    </mesh>
    <mesh geometry={box(0.034, 0.075, 0.03, 0.009)}>
      <meshStandardMaterial color="#202329" roughness={0.45} />
    </mesh>
    <mesh position={[0, 0.0, 0.0152]} geometry={box(0.024, 0.032, 0.004, 0.003)}>
      <meshStandardMaterial color="#C8322A" roughness={0.4} />
    </mesh>
    <mesh position={[0, 0.0376, 0]}>
      <boxGeometry args={[0.026, 0.002, 0.005]} />
      <meshStandardMaterial color="#050506" />
    </mesh>
  </group>
);
/** tongue: steel latch plate with a slot, black plastic grip with the webbing slot */
const Tongue: React.FC = () => (
  <group rotation={[0, 0, -0.35]}>
    <mesh position={[0, -0.018, 0]}>
      <boxGeometry args={[0.024, 0.034, 0.0025]} />
      <meshStandardMaterial color="#D7DCE2" metalness={0.6} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0.02, 0]} geometry={box(0.05, 0.036, 0.012, 0.005)}>
      <meshStandardMaterial color="#1C1F25" roughness={0.5} />
    </mesh>
  </group>
);

// ---------------- the retractor, built to the real layout ----------------
// local: the spool's axis is x; the belt leaves the spool upwards; the frame's back plate is bolted to the pillar (+z);
// the spring cap is on the +x side, the lock (ratchet gear + pendulum) on the -x side. About 10 x 10 x 7 cm.
const ratchetGeo = (r: number, teeth: number, depth: number, thick: number) => {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2, a1 = ((i + 1) / teeth) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    s.lineTo(Math.cos(a0 + 0.06) * (r + depth), Math.sin(a0 + 0.06) * (r + depth)); // steep face
    s.lineTo(Math.cos(a1) * r, Math.sin(a1) * r); // ramp back
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.006, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -thick / 2);
  return g;
};
const spiralGeo = () => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240) * Math.PI * 2 * 6;
    const r = 0.006 + 0.0034 * (a / (Math.PI * 2));
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 0.0008, 5, false);
};
const once = <T,>(f: () => T) => {
  let v: T | null = null;
  return () => (v ??= f());
};
const GEO = { gear: once(() => ratchetGeo(0.026, 16, 0.006, 0.005)), spiral: once(spiralGeo) };
const STEEL = "#B9C1CA";
/**
 * The lock, after the HowStuffWorks cutaway and US 4173318 / 5622327, simplified: a toothed wheel on the shaft end
 * (outside the frame plate), a sensing lever under it, and a pendulum ("standing man") whose head the lever rests on.
 * Braking: the weight keeps going forward (local -x is the car's front once mounted), the head tips, its edge lifts the
 * lever, and the lever tip goes up between the teeth. The lever turns about the shaft direction (local x), the pendulum
 * about the car's sideways axis (local z), so it swings fore and aft like the real one.
 */
const GEAR_X = -0.06;
const LEVER_PIV = V(GEAR_X, -0.046, 0.016); // lever pin; tip 24 mm away, 3 mm under the teeth at rest
const HANG = V(-0.052, -0.047, 0); // where the pendulum hangs in its cup
const PIVOT = LEVER_PIV; // kept for the camera targets
const LEVER_A = Math.atan2(0.006, 0.024);
const retractorParts = (spin: number, swing: number, coverOpacity: number, housing = 1): ExplodePart[] => {
  const s01 = Math.max(0, swing / 0.55);
  const tilt = -0.42 * s01; // weight forward
  const lift = 0.3 * s01; // lever up into the teeth
  const hous = (color: string, rough = 0.6, metal = 0) => (
    <meshStandardMaterial color={color} roughness={rough} metalness={metal} transparent={housing < 0.99} opacity={housing} depthWrite={housing > 0.95} />
  );
  return [
    {
      id: "frame",
      offset: V(0, 0, 0.2),
      node: (
        <group visible={housing > 0.01}>
          <mesh position={[0, 0, 0.03]} geometry={box(0.084, 0.1, 0.005, 0.004)}>{hous(STEEL, 0.35, 0.5)}</mesh>
          {[-1, 1].map((k) => (
            <mesh key={k} position={[k * 0.039, 0, 0.002]} geometry={box(0.005, 0.09, 0.058, 0.004)}>{hous(STEEL, 0.35, 0.5)}</mesh>
          ))}
          {[-0.03, 0.03].map((y) => (
            <mesh key={y} position={[0, y, 0.034]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.006, 6]} />
              {hous("#5B636E", 0.4, 0.6)}
            </mesh>
          ))}
        </group>
      ),
    },
    {
      id: "spool",
      label: "reel of belt",
      offset: V(0, 0, 0),
      anchor: V(0, 0.026, 0),
      node: (
        <group rotation={[spin, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.027, 0.027, 0.05, 40]} />
            <meshStandardMaterial color={BELT} roughness={0.8} />
          </mesh>
          {[0.012, 0.018, 0.024].map((r) => (
            <mesh key={r} position={[0.0252, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <ringGeometry args={[r, r + 0.0008, 40]} />
              <meshBasicMaterial color="#4A505A" side={THREE.DoubleSide} />
            </mesh>
          ))}
          {/* the steel shaft, long enough for the spring on one end and the toothed wheel on the other */}
          <mesh position={[-0.005, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.006, 0.006, 0.12, 16]} />
            <meshStandardMaterial color={STEEL} metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ),
    },
    {
      id: "spring",
      label: "spring",
      offset: V(0.05, 0, 0),
      anchor: V(0.046, 0.026, 0),
      node: (
        <group position={[0.046, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={GEO.spiral()}>
            <meshStandardMaterial color="#C9D0D8" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      ),
    },
    {
      id: "springcap",
      offset: V(0.11, 0, 0),
      node: (
        <mesh visible={housing > 0.01} position={[0.052, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.012, 32]} />
          {hous("#D5D8DC")}
        </mesh>
      ),
    },
    {
      id: "gear",
      label: "toothed wheel",
      offset: V(-0.03, 0, 0),
      anchor: V(GEAR_X, 0.03, 0),
      node: (
        <group position={[GEAR_X, 0, 0]} rotation={[spin, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]} geometry={GEO.gear()}>
            <meshStandardMaterial color="#6C7682" metalness={0.45} roughness={0.35} />
          </mesh>
        </group>
      ),
    },
    {
      id: "lever",
      offset: V(-0.03, -0.012, 0),
      node: (
        <group position={[LEVER_PIV.x, LEVER_PIV.y, LEVER_PIV.z]} rotation={[lift, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0022, 0.0022, 0.01, 10]} />
            <meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.003, -0.012]} rotation={[LEVER_A, 0, 0]}>
            <boxGeometry args={[0.004, 0.004, 0.0247]} />
            <meshStandardMaterial color={C.orange} roughness={0.4} />
          </mesh>
          {/* the tip that goes up between the teeth */}
          <mesh position={[0, 0.0075, -0.024]}>
            <boxGeometry args={[0.004, 0.007, 0.004]} />
            <meshStandardMaterial color={C.orange} roughness={0.4} />
          </mesh>
        </group>
      ),
    },
    {
      id: "pendulum",
      label: "swinging weight",
      accent: true,
      offset: V(-0.03, -0.025, 0),
      anchor: HANG.clone().add(V(0, -0.026, 0)),
      node: (
        <group position={[HANG.x, HANG.y, HANG.z]}>
          {/* the cup it hangs in */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.0065, 0.0018, 8, 24]} />
            <meshStandardMaterial color="#8B939D" roughness={0.5} />
          </mesh>
          <group rotation={[0, 0, tilt]}>
            <mesh position={[0, 0.0015, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.002, 28]} />
              <meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.012, 0]}>
              <cylinderGeometry args={[0.0016, 0.0016, 0.025, 8]} />
              <meshStandardMaterial color={STEEL} metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.026, 0]}>
              <sphereGeometry args={[0.0078, 20, 16]} />
              <meshStandardMaterial color="#D9A73A" metalness={0.6} roughness={0.3} />
            </mesh>
          </group>
        </group>
      ),
    },
    {
      id: "lockcover",
      offset: V(-0.13, 0, 0),
      node: (
        <mesh visible={Math.min(coverOpacity, housing) > 0.01} position={[-0.05725, -0.025, 0.0]} geometry={box(0.0295, 0.13, 0.07, 0.006)}>
          <meshStandardMaterial color="#D5D8DC" roughness={0.6} transparent opacity={Math.min(coverOpacity, housing)} depthWrite={Math.min(coverOpacity, housing) > 0.95} />
        </mesh>
      ),
    },
  ];
};

// ---------------- the lab and the sled ----------------
const labTex = () => {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#F1F3F5";
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#DDE2E7";
  for (let x = 0; x < 1024; x += 64) g.fillRect(x, 0, 2, 256);
  for (let y = 0; y < 256; y += 64) g.fillRect(0, y, 1024, 2);
  // big calibration targets along the wall
  for (let i = 0; i < 4; i++) {
    const cx = 128 + i * 256, cy = 128;
    for (let k = 0; k < 4; k++) {
      g.fillStyle = k % 2 ? "#15171B" : "#FFC83D";
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, 44, (k * Math.PI) / 2, ((k + 1) * Math.PI) / 2);
      g.fill();
    }
  }
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = THREE.RepeatWrapping;
  return tx;
};
const floorTex = () => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#C9CED4";
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#FFC83D";
  g.fillRect(0, 0, 18, 512);
  g.fillStyle = "#B7BDC4";
  g.fillRect(256, 0, 4, 512);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(16, 16);
  return tx;
};
/** the lab around the sled; `travel` (m) slides it past, so the sled reads as moving and then braking */
const Lab: React.FC<{ travel: number }> = ({ travel }) => {
  const wall = useMemo(labTex, []);
  const floor = useMemo(floorTex, []);
  wall.offset.x = -travel / 6;
  floor.offset.x = travel / 2;
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial map={floor} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[4.5, 4.5, 4, 64, 1, true]} />
        <meshStandardMaterial map={wall} roughness={0.95} side={THREE.BackSide} />
      </mesh>
    </>
  );
};
const CarSeat: React.FC = () => (
  <group>
    <mesh position={[-0.02, 0.38, 0]} geometry={box(0.52, 0.14, 0.5, 0.05)}>
      <meshStandardMaterial color="#383C44" roughness={0.85} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[-0.02, 0.45, s * 0.235]} geometry={box(0.5, 0.08, 0.06, 0.03)}>
        <meshStandardMaterial color="#30333A" roughness={0.85} />
      </mesh>
    ))}
    {/* the back leans 15 degrees, its front face just behind the dummy's back */}
    <group position={[-0.37, 0.48, 0]} rotation={[0, 0, 0.26]}>
      <mesh position={[0, 0.36, 0]} geometry={box(0.12, 0.74, 0.5, 0.05)}>
        <meshStandardMaterial color="#383C44" roughness={0.85} />
      </mesh>
      {[-0.08, 0.08].map((z) => (
        <mesh key={z} position={[0.0, 0.79, z]}>
          <cylinderGeometry args={[0.006, 0.006, 0.08, 8]} />
          <meshStandardMaterial color={STEEL} metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0.02, 0.88, 0]} geometry={box(0.1, 0.17, 0.28, 0.05)}>
        <meshStandardMaterial color="#383C44" roughness={0.85} />
      </mesh>
    </group>
    {/* seat frame on the sled */}
    <mesh position={[-0.04, 0.2, 0]}>
      <boxGeometry args={[0.46, 0.22, 0.4]} />
      <meshStandardMaterial color="#4A505A" roughness={0.7} />
    </mesh>
  </group>
);
const Sled: React.FC = () => (
  <group>
    <mesh position={[0, 0.05, 0]} geometry={box(1.5, 0.1, 1.0, 0.02)}>
      <meshStandardMaterial color="#7D8591" metalness={0.4} roughness={0.5} />
    </mesh>
    {[-0.42, 0.42].map((z) => (
      <mesh key={z} position={[0, 0.0, z]}>
        <boxGeometry args={[8, 0.03, 0.06]} />
        <meshStandardMaterial color="#5B636E" metalness={0.5} roughness={0.4} />
      </mesh>
    ))}
    {/* the pillar post with the shoulder loop at the top */}
    <mesh position={[PILLAR.x, 0.72, PILLAR.z]} geometry={box(0.09, 1.3, 0.07, 0.012)}>
      <meshStandardMaterial color="#9AA3AE" metalness={0.4} roughness={0.45} />
    </mesh>
    <mesh position={[DRING.x - 0.01, DRING.y, DRING.z + 0.02]} geometry={box(0.06, 0.035, 0.014, 0.008)}>
      <meshStandardMaterial color="#202329" roughness={0.5} />
    </mesh>
    {/* lap anchor bracket */}
    <mesh position={[ANCHOR.x, ANCHOR.y - 0.03, ANCHOR.z + 0.03]} geometry={box(0.05, 0.08, 0.012, 0.004)}>
      <meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} />
    </mesh>
  </group>
);

const NumberDisc: React.FC<{ n: number; k: number }> = ({ n, k }) => {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = C.orange;
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#FFFFFF";
    g.font = "bold 84px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(n), 64, 70);
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  }, [n]);
  if (k <= 0) return null;
  return (
    <sprite scale={[0.1 * k, 0.1 * k, 1]} renderOrder={10}>
      <spriteMaterial map={tex} depthTest={false} toneMapped={false} />
    </sprite>
  );
};

type RigState = {
  pitch: number; travel: number; tongue: number; belt: "three" | "old" | "none"; draw: [number, number]; glow: number; tint: number;
  rings: number; nums: number[]; spin: number; swing: number; cover: number; t: number; b: B;
};
const Rig: React.FC<{ s: RigState; isolate?: boolean }> = ({ s, isolate = false }) => {
  const prims: Prim[] = useMemo(() => dummyPrims(s.pitch), [s.pitch]);
  // the tongue: slides in to latch on the buckle (1) from above (0)
  const tPos = BUCKLE.clone().add(V(0.0 + 0.05 * (1 - s.tongue), 0.045 + 0.13 * (1 - s.tongue), 0.03 * (1 - s.tongue)));
  const three = useMemo(() => {
    if (s.belt !== "three") return null;
    // the D-ring holds the webbing flat, facing into the cabin
    const sh = drape([DRING, torsoToWorld(SHOULDER_WAY, s.pitch), tPos], prims, 0.009, 22, V(1, 0.25, 0), true, V(1, 0.1, -0.35));
    const lap = drape([tPos, ...LAP_WAY, ANCHOR], prims, 0.009, 22, V(1, 0.4, 0), false);
    return { sh, lap };
  }, [s.belt, s.pitch, prims, tPos.x, tPos.y, tPos.z]); // eslint-disable-line react-hooks/exhaustive-deps
  const old = useMemo(() => (s.belt === "old" ? drape([OLD_ANCHORS[0], torsoToWorld(OLD_WAY, s.pitch), OLD_ANCHORS[1]], prims, 0.009, 26) : null), [s.belt, s.pitch, prims]);
  // from the reel up the post's outer face, over the top and down through the shoulder loop
  const pillarRun = useMemo(() => [RETRACTOR.clone().add(V(0, 0.03, 0.006)), V(PILLAR.x, 0.8, PILLAR.z + 0.05), V(PILLAR.x, 1.28, PILLAR.z + 0.045), V(PILLAR.x + 0.01, 1.31, PILLAR.z - 0.02), DRING.clone().add(V(0, 0.02, 0))], []);
  const oldBuckle = old ? old.pts[Math.floor(old.pts.length / 2)] : null;
  const ex = exT(s.b);
  if (isolate)
    return (
      <group position={[RETRACTOR.x, RETRACTOR.y, RETRACTOR.z]} rotation={[0, Math.PI, 0]}>
        {/* the case and frame fade off as it opens, leaving only the working parts big on a phone screen */}
        <ExplodedView t={s.t} timing={ex} parts={retractorParts(s.spin, s.swing, s.cover, 1 - prog(s.t, ex.at - 0.05, ex.at + 0.4))} />
      </group>
    );
  return (
    <>
      <Sled />
      <CarSeat />
      <Dummy pitch={s.pitch} />
      {three ? (
        <>
          <Strap pts={three.lap.pts} normals={three.lap.normals} draw={s.draw[0]} glow={s.glow} />
          <Strap pts={three.sh.pts} normals={three.sh.normals} draw={s.draw[1]} glow={s.glow} />
          <group position={[tPos.x, tPos.y, tPos.z]}>
            <Tongue />
          </group>
        </>
      ) : null}
      {old ? (
        <>
          <Strap pts={old.pts} normals={old.normals} />
          {oldBuckle ? (
            <mesh position={[oldBuckle.x + 0.008, oldBuckle.y, oldBuckle.z]} rotation={[0, 0, torsoAngle(s.pitch)]} geometry={box(0.014, 0.06, 0.08, 0.006)}>
              <meshStandardMaterial color="#B9C1CA" metalness={0.6} roughness={0.3} />
            </mesh>
          ) : null}
          {s.tint > 0 && oldBuckle ? (
            <mesh position={[oldBuckle.x + 0.02, oldBuckle.y, oldBuckle.z]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[0.07 + 0.03 * s.tint, 32]} />
              <meshBasicMaterial color="#FF5A3C" transparent opacity={0.6 * s.tint} depthTest={false} toneMapped={false} />
            </mesh>
          ) : null}
        </>
      ) : null}
      <group position={[BUCKLE.x, BUCKLE.y, BUCKLE.z]}>
        <Buckle />
      </group>
      {/* the belt runs down the pillar into the retractor */}
      {s.belt !== "old" ? <Strap pts={pillarRun} normals={[V(0, 0, 1), V(0, 0, 1), V(0, 0, 1), V(0, 1, 0), V(0, 0, -1)]} /> : null}
      <group position={[RETRACTOR.x, RETRACTOR.y, RETRACTOR.z]} rotation={[0, Math.PI, 0]}>
        <ExplodedView t={s.t} timing={ex} parts={retractorParts(s.spin, s.swing, s.cover)} />
      </group>
      {/* both anchors low beside the hip */}
      {s.rings > 0
        ? [BUCKLE.clone().add(V(0.0, -0.01, 0)), ANCHOR].map((p, i) => (
            <mesh key={i} position={[p.x + 0.03, p.y, p.z]} rotation={[0, Math.PI / 2, 0]} scale={0.7 + 0.3 * s.rings}>
              <ringGeometry args={[0.045, 0.06, 40]} />
              <meshBasicMaterial color={C.orange} transparent opacity={s.rings} side={THREE.DoubleSide} depthTest={false} toneMapped={false} />
            </mesh>
          ))
        : null}
      {/* the three points, counted */}
      {[DRING.clone().add(V(0.05, 0.07, 0.0)), ANCHOR.clone().add(V(0.06, 0.04, 0.03)), BUCKLE.clone().add(V(0.06, 0.05, -0.04))].map((p, i) => (
        <group key={i} position={[p.x, p.y, p.z]}>
          <NumberDisc n={i + 1} k={s.nums[i]} />
        </group>
      ))}
    </>
  );
};

const World3D: React.FC<{ s: RigState; isolate?: boolean }> = ({ s, isolate }) => (
  <>
    <color attach="background" args={[isolate ? "#E9F1F7" : "#EEF2F5"]} />
    <hemisphereLight args={["#FFFFFF", "#AEB5BE", 0.95]} />
    <directionalLight position={[2.5, 4, -2]} intensity={1.5} />
    <directionalLight position={[-2, 2.5, 3]} intensity={0.55} />
    {isolate ? <pointLight position={[RETRACTOR.x + 0.2, RETRACTOR.y + 0.25, RETRACTOR.z - 0.6]} intensity={1.2} distance={2} /> : null}
    {isolate ? null : <Lab travel={s.travel} />}
    <Rig s={s} isolate={isolate} />
  </>
);

// ---------------- 2D holograms ----------------
/** hologram backdrop: grid, a steady push-in with a little roll and pan; `streaks` = speed lines flying past (t in s) */
const HoloBg: React.FC<{ u: number; streaks?: number; children: React.ReactNode }> = ({ u, streaks, children }) => (
  <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <pattern id="vgrid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
        </pattern>
      </defs>
      <g transform={`translate(${540 - 40 * u},960) scale(${1 + 0.16 * u}) rotate(${-2 + 4 * u}) translate(-540,-960)`}>
        <rect x={-300} y={-300} width={1680} height={2520} fill="url(#vgrid)" transform={`translate(${streaks !== undefined ? -((streaks * 600) % 60) : 0},${-70 * u})`} />
        {streaks !== undefined
          ? Array.from({ length: 16 }, (_, i) => {
              const y = 420 + ((i * 97) % 1100);
              const len = 120 + ((i * 53) % 160);
              const x = 1200 - (((streaks * (900 + (i % 4) * 260) + i * 211) % 1500) + 1500) % 1500;
              return <rect key={i} x={x} y={y} width={len} height={4} rx={2} fill={HOLO.line} opacity={0.35} />;
            })
          : null}
        {children}
      </g>
    </svg>
  </AbsoluteFill>
);
const Pill: React.FC<{ x: number; y: number; text: string; k: number; accent?: boolean }> = ({ x, y, text, k, accent }) =>
  k > 0 ? (
    <g transform={`translate(${x},${y}) scale(${0.7 + 0.3 * k})`} opacity={Math.min(1, k)}>
      <rect x={-(text.length * 13 + 30)} y={-36} width={text.length * 26 + 60} height={72} rx={36} fill={accent ? C.orange : HOLO.line} />
      <text x={0} y={14} fill={accent ? "#FFFFFF" : C.midnight} fontSize={44} fontFamily={FONT} fontWeight={700} textAnchor="middle">
        {text}
      </text>
    </g>
  ) : null;

/** who: a jet crosses, the canopy lifts and the seat pops out under a little parachute (Bohlin's old job) */
const Jet2D: React.FC<{ t: number; b: B; a: number; z: number }> = ({ t, b, a, z }) => {
  const u = prog(t, a, z, lin);
  const jx = 60 + 700 * u;
  const pop = prog(t, b.ejection - 0.1, b.ejection + 0.9, Easing.out(Easing.cubic));
  const chute = prog(t, b.ejection + 0.5, b.ejection + 1.1, Easing.out(Easing.back(1.4)));
  const seatX = jx + 170 - 40 * pop, seatY = 730 - 330 * pop + 90 * prog(t, b.ejection + 1.0, z + 0.3, lin);
  const bob = 14 * Math.sin(t * 3.1);
  return (
    <HoloBg u={u} streaks={t}>
      <g transform={`translate(${jx},${760 + bob}) scale(1.55) rotate(${-2 + 1.5 * Math.sin(t * 2.3)})`}>
        <path d="M -260 0 L 120 -14 Q 230 -14 270 0 Q 230 14 120 14 L -260 10 Z" fill="#1B2F55" stroke={HOLO.line} strokeWidth={5} />
        <path d="M -40 4 L -170 120 L -110 120 L 40 8 Z" fill="#1B2F55" stroke={HOLO.line} strokeWidth={4} />
        <path d="M -200 -2 L -260 -95 L -220 -95 L -150 -6 Z" fill="#1B2F55" stroke={HOLO.line} strokeWidth={4} />
        {/* canopy, lifting off */}
        <path d={`M 60 ${-12 - 60 * pop} Q 110 ${-46 - 60 * pop} 170 ${-12 - 60 * pop} Z`} fill="rgba(127,216,255,0.25)" stroke={HOLO.line} strokeWidth={4} transform={`rotate(${-25 * pop},110,-12)`} />
      </g>
      {pop > 0 ? (
        <g transform={`translate(${seatX},${seatY})`}>
          {chute > 0 ? (
            <g opacity={chute}>
              <path d={`M ${-70 * chute} ${-120} Q 0 ${-200 * chute - 40} ${70 * chute} -120`} fill="rgba(255,79,40,0.85)" stroke="#FFFFFF" strokeWidth={3} />
              <path d={`M ${-70 * chute} -120 L -10 -26 M ${70 * chute} -120 L 10 -26`} stroke="#FFFFFF" strokeWidth={2} />
            </g>
          ) : null}
          <rect x={-22} y={-30} width={44} height={60} rx={10} fill={C.orange} />
          <rect x={-24} y={24} width={52} height={14} rx={6} fill={C.orange} />
        </g>
      ) : null}
      <Pill x={540} y={1080} text="jet ejection seats" k={prog(t, b.ejection + 0.2, b.ejection + 0.6, Easing.out(Easing.back(1.6)))} />
    </HoloBg>
  );
};

/** the patent card (filed 1958), then nine different cars each light up their own V */
const CarIcon: React.FC<{ kind: number; k: number }> = ({ kind, k }) => {
  const shapes = [
    "M -110 30 L -110 0 L -70 -10 L -40 -45 L 50 -45 L 85 -10 L 110 0 L 110 30 Z",
    "M -110 30 L -110 -5 L -60 -12 L -30 -48 L 70 -48 L 90 -5 L 110 5 L 110 30 Z",
    "M -110 30 L -110 -50 L 60 -50 L 90 -10 L 110 -5 L 110 30 Z",
    "M -115 30 L -115 0 L -50 -8 L -20 -38 L 40 -38 L 80 -6 L 115 2 L 115 30 Z",
  ];
  return (
    <g opacity={0.5 + 0.5 * k}>
      <path d={shapes[kind % 4]} fill="#1B2F55" stroke={HOLO.line} strokeWidth={4} />
      <circle cx={-62} cy={32} r={18} fill="#0B1A3A" stroke={HOLO.line} strokeWidth={4} />
      <circle cx={62} cy={32} r={18} fill="#0B1A3A" stroke={HOLO.line} strokeWidth={4} />
      {k > 0 ? (
        <path d="M 14 -34 L -16 6 L 26 6" stroke={C.orange} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={k} />
      ) : null}
    </g>
  );
};
const Patent2D: React.FC<{ t: number; b: B; a: number; z: number }> = ({ t, b, a, z }) => {
  const u = prog(t, a, z, lin);
  const card = prog(t, a, a + 0.6, Easing.out(Easing.back(1.4)));
  const stamp = prog(t, b.y1958 - 0.05, b.y1958 + 0.2, Easing.out(Easing.back(2)));
  const grid = prog(t, b.every - 0.35, b.every + 0.1, Easing.out(Easing.cubic));
  const cardOut = grid;
  return (
    <HoloBg u={u}>
      <g transform={`translate(${540 + 30 * Math.sin(t * 1.7)},${760 - 140 * cardOut + 300 * (1 - card) + 18 * Math.sin(t * 2.3)}) rotate(${-4 + 4 * card + 2 * Math.sin(t * 1.9)}) scale(${(0.8 + 0.2 * card) * (1 - 0.45 * cardOut)})`} opacity={Math.min(1, card)}>
        <rect x={-280} y={-200} width={560} height={400} rx={20} fill="#F4F1EC" />
        <text x={0} y={-120} fill={C.midnight} fontSize={52} fontFamily={FONT} fontWeight={700} textAnchor="middle">PATENT</text>
        <text x={0} y={-60} fill={C.midnight} fontSize={34} fontFamily={FONT} fontWeight={600} textAnchor="middle" opacity={0.8}>three-point safety belt</text>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={-200} y={-10 + i * 34} width={i === 3 ? 240 : 400} height={12} rx={6} fill={C.midnight} opacity={0.18} />
        ))}
        {stamp > 0 ? (
          <g transform={`translate(120,110) rotate(-12) scale(${stamp})`}>
            <rect x={-130} y={-44} width={260} height={88} rx={12} fill="none" stroke="#D63A14" strokeWidth={8} />
            <text x={0} y={18} fill="#D63A14" fontSize={50} fontFamily={FONT} fontWeight={700} textAnchor="middle">FILED 1958</text>
          </g>
        ) : null}
      </g>
      {grid > 0
        ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
            const cx = 250 + (i % 3) * 290, cy = 900 + Math.floor(i / 3) * 190;
            const k = prog(t, b.every + 0.05 + i * 0.2, b.every + 0.4 + i * 0.2, Easing.out(Easing.back(1.8)));
            const slide = (1 - grid) * (i % 2 ? 300 : -300);
            return (
              <g key={i} transform={`translate(${cx + slide},${cy}) scale(${0.9 + 0.1 * k})`} opacity={grid}>
                <CarIcon kind={i} k={k} />
              </g>
            );
          })
        : null}
      <Pill x={540} y={1450} text="free for every carmaker" accent k={prog(t, b.every + 0.2, b.every + 0.6, Easing.out(Easing.back(1.6)))} />
    </HoloBg>
  );
};

// ---------------- cameras ----------------
// frame 1 (hook A, owner 15 Dec): low front-left, the sled already moving and braking, the belt catching him
const OPEN_K = { pos: V(1.08, 1.18, -2.12), tgt: V(-0.1, 1.04, -0.1) };
const OPEN_STOP = 0.4; // the sled stops 0.4 s in
const LOCK_PIVOT_W = V(RETRACTOR.x - PIVOT.x, RETRACTOR.y + PIVOT.y, RETRACTOR.z - PIVOT.z);
// between the lock and the reel, so the reel is seen stopping too
const LOCK_MID = LOCK_PIVOT_W.clone().lerp(RETRACTOR, 0.5).add(V(0, 0.005, 0));
const poseFor = (w: World, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  const R = RETRACTOR;
  switch (w) {
    case "open":
      // the hard stop, then a slow push in while he settles back into the seat
      return path([
        { t: 0, ...OPEN_K, fov: 42 },
        { t: OPEN_STOP + 0.5, pos: V(1.02, 1.16, -1.98), tgt: V(-0.1, 1.03, -0.1), fov: 42, ease: Easing.out(Easing.cubic) },
        { t: z + 0.15, pos: V(0.97, 1.15, -1.86), tgt: V(-0.1, 1.02, -0.1), fov: 42, ease: lin },
      ], 0.01);
    case "hint":
      return path([
        { t: a - 0.15, pos: V(1.2, 1.08, -0.85), tgt: V(-0.12, 0.84, 0.0), fov: 40 },
        { t: z + 0.15, pos: V(1.25, 1.02, -0.45), tgt: V(-0.12, 0.84, 0.02), fov: 40, ease: lin },
      ], 0.015);
    case "old":
      // side-on from his left: the lab slides past, the sled stops, he folds over the old buckle
      return path([
        { t: a - 0.15, pos: V(1.05, 0.95, -1.35), tgt: V(-0.02, 0.8, 0) },
        { t: z + 0.15, pos: V(0.95, 0.92, -1.15), tgt: V(-0.02, 0.78, 0), ease: lin },
      ], 0.01);
    case "vee":
      return path([
        { t: a - 0.15, pos: V(1.3, 1.02, 0.55), tgt: V(-0.1, 0.8, 0.02), fov: 40 },
        { t: z + 0.15, pos: V(1.3, 0.98, -0.15), tgt: V(-0.1, 0.8, 0.0), fov: 40, ease: Easing.inOut(Easing.sin) },
      ], 0.015);
    case "low":
      return path([
        { t: a - 0.15, pos: V(0.46, 1.72, 0.0), tgt: V(0.0, 0.52, 0.0), fov: 54 },
        { t: z + 0.15, pos: V(0.4, 1.6, 0.0), tgt: V(0.0, 0.52, 0.0), fov: 54, ease: lin },
      ], 0.01);
    case "explode": {
      // the unit in, then settle on the reel and the spring end-on enough to see the spring's spiral
      const C = R.clone().add(V(-0.04, 0, 0));
      const off = V(-0.367, 0.171, 0.171).multiplyScalar(0.8);
      return path([
        { t: a - 0.2, pos: C.clone().add(off.clone().multiplyScalar(1.7)), tgt: C, fov: 44 },
        { t: b.explode + 0.75, pos: C.clone().add(off), tgt: C, fov: 44, ease: Easing.inOut(Easing.cubic) },
        { t: z + 0.15, pos: C.clone().add(off.clone().multiplyScalar(0.93)).add(V(0, 0, 0.03)), tgt: C, fov: 44, ease: lin },
      ]);
    }
    case "sensor": {
      // under the wheel: the lever and the weight it rests on, big
      const C = V(-0.355, 0.231, 0.47); // the weight in the middle, the wheel above it, captions below (line pos lower)
      const off = V(0.307, 0.05, 0.143).multiplyScalar(0.72);
      return path([
        { t: a - 0.1, pos: C.clone().add(off).add(V(0, 0.05, 0)), tgt: C.clone().add(V(0, 0.03, 0)), fov: 44 },
        { t: a + 0.45, pos: C.clone().add(off), tgt: C, fov: 44, ease: Easing.out(Easing.cubic) },
        { t: z + 0.15, pos: C.clone().add(off.clone().multiplyScalar(0.92)), tgt: C, fov: 44, ease: lin },
      ]);
    }
    case "lock":
      // wide on the sled as it brakes and he is held; then in to the lock on the pillar foot
      return path([
        { t: a, pos: V(1.45, 1.0, 1.35), tgt: V(-0.15, 0.72, 0.15), fov: 40 },
        { t: b.weight - 0.2, pos: V(1.25, 0.95, 1.25), tgt: V(-0.18, 0.66, 0.2), fov: 40, ease: lin },
        { t: b.weight + 0.55, pos: LOCK_MID.clone().add(V(0.15, 0.06, 0.21)), tgt: LOCK_MID, fov: 40, ease: Easing.inOut(Easing.cubic) },
        { t: z + 0.15, pos: LOCK_MID.clone().add(V(0.135, 0.055, 0.19)), tgt: LOCK_MID, fov: 40, ease: lin },
      ], 0.004);
    case "payoff":
    default:
      return path([
        { t: a - 0.15, pos: V(1.65, 1.15, 0.2), tgt: V(-0.12, 0.84, 0.0), fov: 48 },
        { t: b.cta + 0.2, pos: V(1.55, 1.1, -0.05), tgt: V(-0.12, 0.84, -0.02), fov: 48, ease: lin },
        { t: b.end, ...OPEN_K, fov: 42, ease: Easing.inOut(Easing.cubic) },
      ], 0.01);
  }
};

// ---------------- the scene ----------------
const travelFor = (t: number, start: number, stop: number) => {
  if (t < start) return 0;
  if (t < stop) return 6 * (t - start);
  const u = prog(t, stop, stop + 0.32);
  return 6 * (stop - start) + 6 * 0.16 * (1 - (1 - u) * (1 - u));
};
const Scene: React.FC<{ b: B; poses: Partial<Record<World, (t: number) => Pose>> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const span = (w: World) => {
    const i = segs.findIndex((s) => s.w === w);
    return [segs[i].a, segs[i + 1]?.a ?? b.end] as const;
  };
  const tongue = 1; // buckled the whole video (the opening is now the hard stop, not the click)
  const stopOld = b.ribs - 0.2, stopV = b.brake + 0.15;
  const state = (w: World): RigState => {
    const base: RigState = { pitch: 0, travel: 0, tongue, belt: "three", draw: [1, 1], glow: 0, tint: 0, rings: 0, nums: [0, 0, 0], spin: t * 0.4, swing: 0, cover: 1, t, b };
    if (w === "open") {
      base.travel = travelFor(t, -3, OPEN_STOP);
      base.pitch = 0.24 * prog(t, OPEN_STOP, OPEN_STOP + 0.3, Easing.out(Easing.quad)) - 0.2 * prog(t, OPEN_STOP + 0.45, OPEN_STOP + 1.4, Easing.inOut(Easing.sin));
    }
    if (w === "open" || w === "hint") base.glow = 0.75 * prog(t, b.hint + 0.15, b.hint + 0.7) * (1 - prog(t, b.sting, b.sting + 0.3));
    if (w === "old") {
      base.belt = "old";
      base.travel = travelFor(t, span("old")[0] - 0.2, stopOld);
      base.pitch = 0.55 * prog(t, stopOld, stopOld + 0.35, Easing.out(Easing.quad)) - 0.25 * prog(t, stopOld + 0.5, stopOld + 1.4, Easing.inOut(Easing.sin));
      base.tint = prog(t, stopOld + 0.1, stopOld + 0.4) * (1 - 0.4 * prog(t, stopOld + 1.2, span("old")[1]));
    }
    if (w === "vee") {
      base.draw = [prog(t, b.hips - 0.35, b.hips + 0.45, Easing.inOut(Easing.cubic)), prog(t, b.chest - 0.35, b.chest + 0.55, Easing.inOut(Easing.cubic))];
      base.glow = 0.7;
    }
    if (w === "sensor") {
      const k = t - (b.swingW - 0.15);
      base.swing = k > 0 ? 0.55 * 0.85 * Math.max(0, Math.sin(k * 5.2)) * Math.exp(-k * 0.5) : 0;
    }
    if (w === "low") base.rings = prog(t, b.lowW - 0.25, b.lowW + 0.15, Easing.out(Easing.back(2)));
    if (w === "lock") {
      base.travel = travelFor(t, span("lock")[0] - 0.3, stopV);
      base.pitch = 0.15 * prog(t, stopV, stopV + 0.3, Easing.out(Easing.quad)) - 0.12 * prog(t, stopV + 0.45, stopV + 1.3, Easing.inOut(Easing.sin));
      base.swing = 0.55 * prog(t, b.weight - 0.05, b.weight + 0.35, Easing.out(Easing.back(1.8)));
      base.spin = t < b.locks ? (t - span("lock")[0]) * -5 : (b.locks - span("lock")[0]) * -5;
      base.cover = 0.22; // a ghost of the case, so the parts are seen inside it
    }
    if (w === "payoff") {
      base.travel = travelFor(t, b.end - 1.0, 1e9); // the sled starts rolling again, so the loop lands on a moving frame 1
      const at = [b.payoff + 0.45, b.payoff + 1.15, b.three - 0.05];
      base.nums = at.map((x) => prog(t, x, x + 0.25, Easing.out(Easing.back(2.2))) * (1 - prog(t, b.cta - 0.05, b.cta + 0.3))); // gone before the follow button pops up
    }
    return base;
  };
  const render = (w: World) => {
    if (w === "jet") return <Jet2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    if (w === "patent") return <Patent2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    return (
      <SceneCanvas pose={poses[w]!} env={0.4}>
        <World3D s={state(w)} isolate={w === "explode" || w === "sensor"} />
      </SceneCanvas>
    );
  };
  return <CutScene t={t} segs={segs} render={render} bg="#EEF2F5" />;
};

export const VolvoBelt: React.FC<ExplainerProps> = (props) => {
  const tl = props.timeline;
  const b = useMemo(() => beats(tl), [tl]);
  const P = useMemo(() => {
    const o: Partial<Record<World, (t: number) => Pose>> = {};
    for (const s of segments(b)) o[s.w] = poseFor(s.w, b);
    return o;
  }, [b]);
  const main = (t: number) => {
    let w: World = "open";
    for (const x of segments(b)) if (t >= x.a) w = x.w;
    return P[w] ? P[w]!(t) : P.open!(0);
  };
  const ex = exT(b);
  // the retractor is mounted turned round (lock side forward): local (x, y, z) -> world (-x, y, -z) + RETRACTOR
  const toWorld = (l: THREE.Vector3) => V(-l.x, l.y, -l.z).add(RETRACTOR);
  // each label pops on the word that names it and stays until the parts go back (1.5 s or more each);
  // the toothed wheel is named in the lock close-up, on "tooth"
  const back = ex.back;
  const named: Record<string, [number, number]> = {
    spool: [b.reel - 0.1, b.sensor - 0.15],
    spring: [b.spring - 0.1, b.sensor - 0.15],
    pendulum: [b.tiny - 0.1, back],
    gear: [b.tooth - 0.3, b.patent - 0.2],
  };
  const labels: PinnedLabel[] = explodeLabels(retractorParts(0, 0, 1), ex, toWorld).map((l) => {
    const id = Object.keys(named).find((k) => l.text === retractorParts(0, 0, 1).find((p) => p.id === k)?.label);
    return id ? { ...l, from: named[id][0], to: named[id][1], size: 60, dark: true, side: id === "spring" ? "left" : undefined } : l;
  });
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["Volvo invented this belt.", "Then gave it away for [free]."]}
      question={["", ""]}
      labels={labels}
      extras={(t) => <Credit t={t} from={b.who + 0.4} to={b.old - 0.3} name="Nils Bohlin" role="Volvo safety engineer" chip="three-point belt · 1959" />}
    />
  );
};
