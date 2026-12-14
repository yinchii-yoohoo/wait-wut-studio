// Volvo gave the three-point belt away (14 Dec 2026, style v2, cut kit from first-digital-camera v3).
// About 36 s, 13 moving shots joined by whips, a push-through, punch-ins and a glitch cut:
//  open: macro on the buckle, the tongue already sliding in, CLICK at 0.65 s -> whip: our red hatchback driving
//  -> whip: inside, crane along the belt as the V lights up (hint) -> stamp, cut: hologram jet, the seat ejects
//  (Bohlin designed ejection seats) + credit card -> whip: side-view hologram, the old belt's buckle at the ribs
//  -> whip: front-view hologram, the V draws on (hips, chest) -> whip: real close-up, both anchors low beside the
//  hip -> push: the pillar trim pops and the retractor explodes (reel, spring, toothed wheel, swinging weight)
//  -> punch: the car brakes hard, nose dips -> punch: macro on the retractor, the weight swings, the pawl locks
//  the wheel -> glitch: hologram patent card 1958, then a grid of different cars each lighting up its V
//  -> whip: inside, the three points count 1-2-3 (payoff) -> pull back to frame 1 as the tongue slides out (loop).
// No Volvo logo or badge anywhere (the name is in the voice only); our own car, our own red.
// Units: metres. Car frame: nose +x, roof +y, the driver's (right-hand drive) side +z. Cabin floor y = 0.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { ExplodePart, ExplodedView, explodeLabels, orbitBlend } from "../common/exploded";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Clouds, DaySky, HOLO } from "../common/env";
import { BlenderHatchback } from "../common/hatchback3d";
import { Person } from "../common/people";
import { Pose, SceneCanvas, V, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { CutScene, Seg, lin, path } from "../common/cuts";
import { Credit } from "../common/credit";

const DEBUG: number = 0;
const PAINT = "#B23A2E"; // our brick red (dots was pearl white, fuel blue)
const BELT = "#2B2F36";
const box = (w: number, h: number, d: number, r = 0.006) => roundedBoxGeometry(w, h, d, r);

// ---------------- beats ----------------
type B = {
  hook: number; hint: number; sting: number; who: number; old: number; vee: number; explode: number; assemble: number;
  patent: number; payoff: number; cta: number; end: number;
  then: number; ejection: number; ribs: number; hips: number; chest: number; both: number; brake: number; weight: number;
  locks: number; y1958: number; every: number; three: number; points: number;
};
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};
const beats = (tl: Timeline): B => {
  const o = {
    hook: beatOf(tl, "hook"), hint: beatOf(tl, "hint"), sting: beatOf(tl, "sting"), who: beatOf(tl, "who"), old: beatOf(tl, "old"),
    vee: beatOf(tl, "vee"), explode: beatOf(tl, "explode"), assemble: beatOf(tl, "assemble"), patent: beatOf(tl, "patent"),
    payoff: beatOf(tl, "payoff"), cta: beatOf(tl, "cta"), end: tl.seconds,
  };
  return {
    ...o,
    then: word(tl, "hook", "then", o.hook + 1.5),
    ejection: word(tl, "who", "ejection", o.who + 2.0),
    ribs: word(tl, "old", "ribs", o.old + 1.2),
    hips: word(tl, "vee", "hips", o.vee + 1.6),
    chest: word(tl, "vee", "chest", o.vee + 2.6),
    both: word(tl, "vee", "both", o.vee + 3.2),
    brake: word(tl, "assemble", "brake", o.assemble),
    weight: word(tl, "assemble", "weight", o.assemble + 0.9),
    locks: word(tl, "assemble", "locks", o.assemble + 2.3),
    y1958: word(tl, "patent", "1958", o.patent + 0.2),
    every: word(tl, "patent", "every", o.patent + 2.6),
    three: word(tl, "payoff", "three", o.payoff + 2.0),
    points: word(tl, "payoff", "points", o.payoff + 2.4),
  };
};

// ---------------- shots ----------------
type World = "open" | "road" | "hint" | "jet" | "old" | "vee" | "low" | "explode" | "brake" | "lock" | "patent" | "payoff";
const segments = (b: B): Seg<World>[] => [
  { w: "open", a: -1, tr: "none" },
  { w: "road", a: b.then - 0.1, tr: "whipL" },
  { w: "hint", a: b.hint - 0.1, tr: "whipR" },
  { w: "jet", a: b.sting + 0.15, tr: "cut" },
  { w: "old", a: b.old - 0.1, tr: "whipL" },
  { w: "vee", a: b.vee - 0.1, tr: "whipU" },
  { w: "low", a: b.both - 0.1, tr: "whipL" },
  { w: "explode", a: b.explode - 0.1, tr: "push" },
  { w: "brake", a: b.brake - 0.1, tr: "punch" },
  { w: "lock", a: b.weight - 0.1, tr: "punch" },
  { w: "patent", a: b.patent - 0.1, tr: "glitch" },
  { w: "payoff", a: b.payoff - 0.1, tr: "whipR" },
];
const EX_EARLY = 0.45; // the retractor is back together just before "Brake hard"
const exT = (b: B) => ({ at: b.explode, back: b.assemble - EX_EARLY });

// ---------------- the driver's seat, the pillar and the belt (all in code) ----------------
const SEAT_Z = 0.42; // driver's seat centre (right-hand drive: +z side)
const PILLAR = V(-0.36, 0, 0.8); // B-pillar foot, outer side
const DRING = V(-0.33, 1.2, 0.74); // the shoulder loop at the top of the pillar
const LAP_ANCHOR = V(-0.12, 0.3, 0.72); // the lap anchor on the sill, low beside the hip
const BUCKLE = V(-0.04, 0.47, 0.17); // the buckle on its stalk, low beside the inner hip
const RETRACTOR = V(-0.36, 0.34, 0.735); // inside the pillar foot
// the belt as it lies over the seated driver (tuned to the SittingIdle pose)
const SHOULDER_PATH = [V(-0.15, 1.05, 0.55), V(-0.045, 1.0, 0.51), V(0.04, 0.86, 0.45), V(0.045, 0.7, 0.36), V(0.03, 0.56, 0.27)];
const LAP_PATH = [V(0.05, 0.5, 0.27), V(0.07, 0.5, 0.42), V(0.035, 0.48, 0.58)];

/** a flat strap along a smooth curve; `face` is roughly where its flat side looks */
const Ribbon: React.FC<{ pts: THREE.Vector3[]; width?: number; face: THREE.Vector3; color?: string; glow?: number; draw?: number }> = ({ pts, width = 0.046, face, color = BELT, glow = 0, draw = 1 }) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const N = 48;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * Math.max(0.001, draw);
      const p = curve.getPointAt(u);
      const tng = curve.getTangentAt(u);
      const side = new THREE.Vector3().crossVectors(tng, face).normalize().multiplyScalar(width / 2);
      pos.push(p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [pts, width, face, draw]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color={color} roughness={0.75} side={THREE.DoubleSide} emissive={C.orange} emissiveIntensity={1.4 * glow} />
    </mesh>
  );
};

const Buckle: React.FC = () => (
  <group>
    {/* the stalk from the seat side, then the buckle housing with its red release button */}
    <mesh position={[-0.02, -0.08, 0]} rotation={[0.35, 0, 0]}>
      <boxGeometry args={[0.03, 0.14, 0.012]} />
      <meshStandardMaterial color="#1D2026" roughness={0.6} />
    </mesh>
    <mesh geometry={box(0.075, 0.055, 0.03, 0.01)}>
      <meshStandardMaterial color="#22262D" roughness={0.45} />
    </mesh>
    <mesh position={[0.0, 0.029, 0.0]} geometry={box(0.038, 0.006, 0.02, 0.002)}>
      <meshStandardMaterial color="#C8322A" roughness={0.4} />
    </mesh>
    <mesh position={[0.039, 0.006, 0]}>
      <boxGeometry args={[0.002, 0.008, 0.024]} />
      <meshStandardMaterial color="#0A0B0D" />
    </mesh>
  </group>
);
/** the tongue: a steel plate with a black plastic grip, the belt runs through it */
const Tongue: React.FC = () => (
  <group>
    <mesh position={[0.025, 0, 0]}>
      <boxGeometry args={[0.04, 0.0025, 0.022]} />
      <meshStandardMaterial color="#D9DEE5" metalness={0.9} roughness={0.25} />
    </mesh>
    <mesh position={[-0.01, 0, 0]} geometry={box(0.04, 0.012, 0.05, 0.004)}>
      <meshStandardMaterial color="#1C1F25" roughness={0.5} />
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
    <sprite scale={[0.1 * k, 0.1 * k, 1]}>
      <spriteMaterial map={tex} depthTest={false} toneMapped={false} />
    </sprite>
  );
};

// ---------------- the retractor (spring reel with a pendulum lock) ----------------
const ratchetGeo = (r: number, teeth: number, depth: number, thick: number) => {
  const s = new THREE.Shape();
  for (let i = 0; i <= teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / teeth;
    const p0 = [Math.cos(a0) * r, Math.sin(a0) * r];
    const p1 = [Math.cos(a1 - 0.02) * (r + depth), Math.sin(a1 - 0.02) * (r + depth)];
    if (i === 0) s.moveTo(p0[0], p0[1]);
    else s.lineTo(p0[0], p0[1]);
    if (i < teeth) {
      s.lineTo(p1[0], p1[1]);
      s.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    }
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  return g;
};
const spiralGeo = () => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 220; i++) {
    const a = (i / 220) * Math.PI * 2 * 5.5;
    const r = 0.004 + 0.0036 * (a / (Math.PI * 2));
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.0007, 5, false);
};
const once = <T,>(f: () => T) => {
  let v: T | null = null;
  return () => (v ??= f());
};
const GEO = { spiral: once(spiralGeo), ratchet: once(() => ratchetGeo(0.028, 14, 0.006, 0.008)) };
/** retractor parts, local: the reel's axis is local x (fore-aft in the car), the belt leaves upwards */
const retractorParts = (wheel: number, pend: number, pawl: number, cover: number): ExplodePart[] => {
  const steel = <meshStandardMaterial color="#AEB6C0" metalness={0.85} roughness={0.3} />;
  return [
    {
      id: "cover",
      offset: V(0.0, 0.02, -0.2),
      node: (
        <mesh position={[0, 0.02, -0.04]} geometry={box(0.14, 0.2, 0.012, 0.01)}>
          <meshStandardMaterial color="#D8D0C2" roughness={0.75} transparent opacity={cover} />
        </mesh>
      ),
    },
    {
      id: "frame",
      offset: V(0, -0.02, 0.08),
      node: (
        <group>
          <mesh position={[0, 0, 0.025]}>
            <boxGeometry args={[0.1, 0.11, 0.004]} />
            {steel}
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.045, 0, 0.0]}>
              <boxGeometry args={[0.004, 0.1, 0.05]} />
              {steel}
            </mesh>
          ))}
        </group>
      ),
    },
    {
      id: "reel",
      label: "reel",
      offset: V(0, 0.17, -0.05),
      anchor: V(0, 0.035, 0),
      node: (
        <group rotation={[wheel, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.07, 36]} />
            <meshStandardMaterial color={BELT} roughness={0.7} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.086, 16]} />
            {steel}
          </mesh>
        </group>
      ),
    },
    {
      id: "spring",
      label: "spring",
      offset: V(0.11, 0.07, -0.05),
      spin: 0.8,
      anchor: V(0.05, 0.03, 0),
      node: (
        <group position={[0.052, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={GEO.spiral()}>
            <meshStandardMaterial color="#E1E5EA" metalness={0.9} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, -0.003]}>
            <cylinderGeometry args={[0.026, 0.026, 0.002, 30]} />
            <meshStandardMaterial color="#3A3F48" roughness={0.6} />
          </mesh>
        </group>
      ),
    },
    {
      id: "wheel",
      label: "toothed wheel",
      offset: V(-0.11, 0.06, -0.05),
      anchor: V(-0.052, 0.04, 0),
      node: (
        <group position={[-0.052, 0, 0]} rotation={[wheel, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]} geometry={GEO.ratchet()}>
            <meshStandardMaterial color="#C9D0D8" metalness={0.3} roughness={0.42} />
          </mesh>
        </group>
      ),
    },
    {
      id: "sensor",
      label: "swinging weight",
      accent: true,
      offset: V(-0.08, -0.13, -0.06),
      anchor: V(-0.058, -0.072, 0),
      node: (
        <group position={[-0.058, -0.045, 0]}>
          {/* the pawl: a little lever that tips up into the teeth */}
          <group position={[0, 0.0, 0.0]} rotation={[-0.75 * pawl, 0, 0]}>
            <mesh position={[0, 0.006, 0.018]}>
              <boxGeometry args={[0.005, 0.004, 0.04]} />
              <meshStandardMaterial color={C.orange} roughness={0.4} />
            </mesh>
          </group>
          {/* the cup and the swinging weight */}
          <mesh position={[0, -0.006, 0]}>
            <cylinderGeometry args={[0.011, 0.006, 0.01, 20, 1, true]} />
            <meshStandardMaterial color="#5A616C" roughness={0.5} side={THREE.DoubleSide} />
          </mesh>
          <group rotation={[pend, 0, 0]}>
            <mesh position={[0, -0.012, 0]}>
              <cylinderGeometry args={[0.0014, 0.0014, 0.02, 8]} />
              {steel}
            </mesh>
            <mesh position={[0, -0.024, 0]}>
              <sphereGeometry args={[0.0075, 18, 14]} />
              <meshStandardMaterial color="#E2B53A" metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        </group>
      ),
    },
  ];
};

// ---------------- the cabin set ----------------
const CarSeat: React.FC = () => (
  <group position={[0, 0, SEAT_Z]}>
    <mesh position={[0.04, 0.33, 0]} geometry={box(0.52, 0.14, 0.52, 0.05)}>
      <meshStandardMaterial color="#3B3F47" roughness={0.85} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[0.04, 0.4, s * 0.24]} geometry={box(0.5, 0.1, 0.07, 0.03)}>
        <meshStandardMaterial color="#33363D" roughness={0.85} />
      </mesh>
    ))}
    <group position={[-0.24, 0.42, 0]} rotation={[0, 0, 0.22]}>
      <mesh position={[0, 0.36, 0]} geometry={box(0.13, 0.74, 0.52, 0.05)}>
        <meshStandardMaterial color="#3B3F47" roughness={0.85} />
      </mesh>
      <mesh position={[0.03, 0.82, 0]} geometry={box(0.11, 0.18, 0.3, 0.05)}>
        <meshStandardMaterial color="#3B3F47" roughness={0.85} />
      </mesh>
    </group>
    <mesh position={[0.04, 0.13, 0]}>
      <boxGeometry args={[0.44, 0.26, 0.4]} />
      <meshStandardMaterial color="#1F2228" roughness={0.9} />
    </mesh>
  </group>
);

const Cabin: React.FC<{ t: number; b: B; tongue: number; glow: number; cover: number; wheel: number; pend: number; pawl: number; nums: number[]; isolate?: boolean; rings?: number }> = ({ t, b, tongue, glow, cover, wheel, pend, pawl, nums, isolate = false, rings = 0 }) => {
  // the tongue slides along x into the buckle; 1 = latched
  const tPos = BUCKLE.clone().add(V(0.05 + 0.12 * (1 - tongue), 0.012 + 0.03 * (1 - tongue), 0.02 * (1 - tongue)));
  const shoulder = useMemo(() => [DRING.clone(), ...SHOULDER_PATH], []);
  const sh = useMemo(() => [...shoulder, tPos], [shoulder, tPos.x, tPos.y, tPos.z]); // eslint-disable-line react-hooks/exhaustive-deps
  const lap = useMemo(() => [tPos, ...LAP_PATH, LAP_ANCHOR.clone()], [tPos.x, tPos.y, tPos.z]); // eslint-disable-line react-hooks/exhaustive-deps
  const up = useMemo(() => [RETRACTOR.clone().add(V(0.0, 0.035, -0.02)), V(-0.35, 0.7, 0.74), DRING.clone().add(V(0, -0.02, 0))], []);
  const ex = exT(b);
  return (
    <>
      <color attach="background" args={[isolate ? "#EAF4FB" : "#DCEFFB"]} />
      <hemisphereLight args={["#FFF6E6", "#B9A88E", 0.95]} />
      <directionalLight position={[2.5, 3, -1.5]} intensity={1.5} color="#FFF1DA" />
      <pointLight position={[0.6, 1.4, 0.1]} intensity={0.35} color="#FFE9C8" />
      {/* floor, sill, the door opening with sky and a street beyond */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.3]} visible={!isolate}>
        <planeGeometry args={[3, 1.6]} />
        <meshStandardMaterial color="#2D3036" roughness={0.95} />
      </mesh>
      <mesh position={[0.2, 0.2, 0.84]} geometry={box(1.7, 0.4, 0.12, 0.03)} visible={!isolate}>
        <meshStandardMaterial color="#3A3E46" roughness={0.8} />
      </mesh>
      {/* the B-pillar with its trim, the shoulder loop at the top */}
      <mesh position={[PILLAR.x, 0.75, PILLAR.z]} geometry={box(0.16, 1.1, 0.09, 0.03)} visible={!isolate}>
        <meshStandardMaterial color="#D8D0C2" roughness={0.75} transparent opacity={isolate ? 0.18 : 1} depthWrite={!isolate} />
      </mesh>
      <mesh position={[DRING.x, DRING.y, DRING.z - 0.005]} geometry={box(0.06, 0.035, 0.012, 0.008)}>
        <meshStandardMaterial color="#2A2E35" roughness={0.5} />
      </mesh>
      {/* windows: sky, a hint of street */}
      <mesh position={[0.55, 1.05, 0.86]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.0, 0.5]} />
        <meshBasicMaterial color="#BFE3F7" />
      </mesh>
      <mesh position={[0.55, 0.85, 0.855]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.0, 0.1]} />
        <meshBasicMaterial color="#9FC79A" />
      </mesh>
      {/* the roof lining above */}
      <mesh position={[0.2, 1.45, 0.3]} rotation={[Math.PI / 2, 0, 0]} visible={!isolate}>
        <planeGeometry args={[2, 1.4]} />
        <meshStandardMaterial color="#D9D3C8" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {isolate ? null : (<>
      {/* dashboard and the steering wheel ahead */}
      <mesh position={[0.95, 0.85, 0.2]} geometry={box(0.5, 0.3, 1.4, 0.06)}>
        <meshStandardMaterial color="#2F333A" roughness={0.8} />
      </mesh>
      <group position={[0.42, 0.9, SEAT_Z]} rotation={[0, 0, 0.5]}>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.18, 0.018, 12, 40]} />
          <meshStandardMaterial color="#1E2127" roughness={0.6} />
        </mesh>
      </group>
      {/* centre console */}
      <mesh position={[0.15, 0.25, -0.02]} geometry={box(0.8, 0.5, 0.22, 0.04)}>
        <meshStandardMaterial color="#2A2D33" roughness={0.8} />
      </mesh>
      </>)}
      {isolate ? null : <CarSeat />}
      {isolate ? null : <Person who="remy" t={t} acts={[{ clip: "Driving", from: -2, loop: true }]} position={[-0.07, 0.0, SEAT_Z]} facing={Math.PI / 2} height={1.75} />}
      {/* the belt: shoulder strap from the loop over the chest to the tongue, lap strap to the anchor, and the run down the pillar */}
      {isolate ? (
        <pointLight position={[RETRACTOR.x + 0.3, RETRACTOR.y + 0.25, RETRACTOR.z - 0.5]} intensity={1.6} distance={2} color="#FFFFFF" />
      ) : (
        <>
          <Ribbon pts={sh} face={V(1, 0.15, -0.6).normalize()} glow={glow} />
          <Ribbon pts={lap} face={V(1, 0.6, 0).normalize()} glow={glow} />
          <Ribbon pts={up} face={V(0, 0, -1)} />
          <group position={[tPos.x, tPos.y, tPos.z]} rotation={[0, 0.15, -0.35]}>
            <Tongue />
          </group>
          <group position={[BUCKLE.x, BUCKLE.y, BUCKLE.z]} rotation={[0, 0.15, -0.35]}>
            <Buckle />
          </group>
        </>
      )}
      <mesh position={[LAP_ANCHOR.x, LAP_ANCHOR.y, LAP_ANCHOR.z + 0.01]} geometry={box(0.05, 0.03, 0.012, 0.006)}>
        <meshStandardMaterial color="#AEB6C0" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* the retractor at the pillar foot (explodes on the explode line) */}
      <group position={[RETRACTOR.x, RETRACTOR.y, RETRACTOR.z]} rotation={[0, 0, 0]}>
        <ExplodedView t={t} timing={ex} parts={retractorParts(wheel, pend, pawl, cover)} />
      </group>
      {/* the two low anchors pulse on "both anchored low" */}
      {rings > 0
        ? [BUCKLE, LAP_ANCHOR].map((p, i) => (
            <mesh key={i} position={[p.x + 0.02, p.y + 0.03, p.z - 0.04]} rotation={[0, -0.6, 0]} scale={0.6 + 0.4 * rings}>
              <ringGeometry args={[0.035, 0.05, 36]} />
              <meshBasicMaterial color={C.orange} transparent opacity={rings} side={THREE.DoubleSide} depthTest={false} toneMapped={false} />
            </mesh>
          ))
        : null}
      {/* the three points, counted on the payoff */}
      {/* 1 sits where the strap comes over the shoulder from the top anchor (the loop itself hides behind the seat from the front) */}
      {[V(-0.02, 0.96, 0.64), LAP_ANCHOR, BUCKLE].map((p, i) => (
        <group key={i} position={[p.x + (i === 0 ? 0 : 0.05), p.y + (i === 1 ? 0.12 : i === 0 ? 0 : 0.06), p.z - (i === 0 ? 0 : i === 1 ? 0.02 : 0.08)]}>
          <NumberDisc n={i + 1} k={nums[i]} />
        </group>
      ))}
    </>
  );
};

// ---------------- the street (our red hatchback) ----------------
const Street: React.FC<{ t: number; dist: number; pitch: number }> = ({ t, dist, pitch }) => {
  const blocks = useMemo(
    () =>
      [
        { x: -9, z: -9, w: 7, h: 6.5, d: 5, c: "#E5EEDB" },
        { x: -1, z: -9.5, w: 6, h: 9, d: 5, c: "#F6D9C8" },
        { x: 6.5, z: -9, w: 7, h: 5.5, d: 5, c: "#CFE4F2" },
        { x: 14, z: -9.5, w: 6, h: 8, d: 5, c: "#F3E3C7" },
        { x: 22, z: -9, w: 8, h: 6, d: 5, c: "#E9DCEF" },
        { x: 30, z: -9.5, w: 6, h: 10, d: 5, c: "#E5EEDB" },
      ].map((bk) => ({ ...bk, g: roundedBoxGeometry(bk.w, bk.h, bk.d, 0.15) })),
    [],
  );
  const roll = dist % 40;
  return (
    <>
      <DaySky sunDir={V(0.5, 0.65, 0.55)} />
      <Clouds center={V(10, 24, -30)} area={[120, 6, 40]} speed={-0.15} scale={2.4} count={12} />
      <hemisphereLight args={["#FFF6E6", "#B9A88E", 0.5]} />
      <directionalLight position={[6, 9, 5]} intensity={1.6} color="#FFF1DA" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, 0, 0]}>
        <planeGeometry args={[160, 9]} />
        <meshStandardMaterial color="#A9ADB3" roughness={0.92} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[10, 0.06, s * 5.75]}>
          <planeGeometry args={[160, 2.5]} />
          <meshStandardMaterial color="#DDD7CC" roughness={0.85} />
        </mesh>
      ))}
      {new Array(22).fill(0).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-30 + i * 4 - (dist % 4), 0.01, -1.6]}>
          <planeGeometry args={[2, 0.14]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      ))}
      <group position={[-roll, 0, 0]}>
        {blocks.map((bk, i) => (
          <group key={i}>
            {[0, 40].map((o) => (
              <mesh key={o} geometry={bk.g} position={[bk.x + o, bk.h / 2, bk.z]}>
                <meshStandardMaterial color={bk.c} roughness={0.8} />
              </mesh>
            ))}
          </group>
        ))}
        {new Array(16).fill(0).map((_, i) => {
          const x = -12 + i * 5;
          return (
            <group key={i} position={[x, 0, -5.4]}>
              <mesh position={[0, 1.0, 0]}>
                <cylinderGeometry args={[0.1, 0.13, 2, 10]} />
                <meshStandardMaterial color="#8A6A4F" roughness={0.9} />
              </mesh>
              <mesh position={[0, 2.8, 0]} scale={[1, 1.15, 1]}>
                <sphereGeometry args={[1.1, 18, 14]} />
                <meshStandardMaterial color={i % 3 ? "#6DBB6A" : "#5FAE63"} roughness={0.8} />
              </mesh>
            </group>
          );
        })}
      </group>
      {/* the car pitches about its front axle when it brakes */}
      <group position={[1.335, 0, 0]} rotation={[0, 0, -pitch]}>
        <group position={[-1.335, 0, 0]}>
          <BlenderHatchback paint={PAINT} controls={{ distance: dist }} />
        </group>
      </group>
      {void t}
    </>
  );
};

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

/** a seated person seen from the side (facing right), the old belt buckled at the ribs; `lurch` 0..1 */
const SideBody: React.FC<{ lurch: number; tint: number }> = ({ lurch, tint }) => (
  <g>
    {/* seat */}
    <path d="M 330 1260 L 330 760 Q 330 720 370 720 L 400 720 L 430 1180 L 700 1180 Q 730 1180 730 1210 L 730 1260 Z" fill="#1B2F55" stroke={HOLO.line} strokeWidth={5} />
    <g transform={`rotate(${22 * lurch},470,1170)`}>
      <circle cx={455} cy={640} r={62} fill="#24406F" stroke={HOLO.line} strokeWidth={5} />
      <rect x={400} y={715} width={130} height={330} rx={60} fill="#24406F" stroke={HOLO.line} strokeWidth={5} />
      {/* soft glow where the old buckle presses (ribs / belly) */}
      <circle cx={525} cy={930} r={70 + 30 * tint} fill={`rgba(255,79,40,${0.55 * tint})`} />
      {/* the old belt: one strap, buckle high on the ribs */}
      <path d="M 430 760 L 540 950 L 470 1120" stroke={C.orange} strokeWidth={18} fill="none" strokeLinecap="round" />
      <rect x={520} y={925} width={46} height={40} rx={8} fill="#FFFFFF" />
    </g>
    <path d="M 470 1150 L 700 1150 L 760 1360" stroke={HOLO.line} strokeWidth={60} fill="none" strokeLinecap="round" opacity={0.55} />
  </g>
);
const Old2D: React.FC<{ t: number; b: B; a: number; z: number }> = ({ t, b, a, z }) => {
  const u = prog(t, a, z, lin);
  const hit = b.ribs - 0.15;
  const lurch = prog(t, hit, hit + 0.18, Easing.out(Easing.quad)) * (1 - 0.5 * prog(t, hit + 0.25, hit + 0.8, Easing.inOut(Easing.sin)));
  const tint = prog(t, hit + 0.05, hit + 0.3) * (1 - 0.3 * prog(t, hit + 0.8, z, lin));
  const rumble = 3 * Math.sin(t * 37) * (1 - prog(t, hit, hit + 0.2));
  return (
    <HoloBg u={u} streaks={t < hit ? t : hit}>
      <g transform={`translate(${-40 * u + rumble},${rumble * 0.6})`}>
        <SideBody lurch={lurch} tint={tint} />
      </g>
      <Pill x={540} y={1430} text="old belt: buckle at the ribs" k={prog(t, b.ribs, b.ribs + 0.4, Easing.out(Easing.back(1.6)))} />
    </HoloBg>
  );
};

/** front view: the V draws on, hips first, then the chest; both meet low beside the hip */
const Vee2D: React.FC<{ t: number; b: B; a: number; z: number }> = ({ t, b, a, z }) => {
  const u = prog(t, a, z, lin);
  const hip = prog(t, b.hips - 0.2, b.hips + 0.35, Easing.out(Easing.cubic));
  const chest = prog(t, b.chest - 0.2, b.chest + 0.45, Easing.out(Easing.cubic));
  const sway = 26 * Math.sin(Math.PI * prog(t, b.chest + 0.5, b.chest + 1.0));
  // lap: from the outer anchor (right) across the hips to the buckle (left); chest: shoulder to the buckle
  const lapD = "M 700 1150 Q 540 1118 380 1150";
  const chestD = "M 640 640 Q 560 840 380 1150";
  const ride = 6 * Math.sin(t * 9) + 4 * Math.sin(t * 5.3);
  return (
    <HoloBg u={u} streaks={t}>
      <g transform={`translate(0,${sway + ride})`}>
        {/* seat back and body, front view */}
        <rect x={300} y={520} width={480} height={760} rx={70} fill="#1B2F55" stroke={HOLO.line} strokeWidth={5} />
        <circle cx={540} cy={500} r={78} fill="#24406F" stroke={HOLO.line} strokeWidth={5} />
        <path d="M 400 600 Q 540 560 680 600 L 700 1140 Q 540 1180 380 1140 Z" fill="#24406F" stroke={HOLO.line} strokeWidth={5} />
        <path d="M 390 1140 L 360 1300 M 690 1140 L 720 1300" stroke={HOLO.line} strokeWidth={70} strokeLinecap="round" opacity={0.6} />
        {/* the two straps, drawing on */}
        <path d={lapD} stroke={C.orange} strokeWidth={30} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={`${hip} 1`} />
        <path d={chestD} stroke={C.orange} strokeWidth={30} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={`${chest} 1`} />
        {/* anchors, low beside the hips */}
        {[
          [700, 1150, hip],
          [380, 1150, Math.max(hip, chest)],
        ].map(([x, y, k], i) => (k > 0.6 ? <circle key={i} cx={x} cy={y} r={22 * k} fill="#FFFFFF" stroke={C.orange} strokeWidth={6} /> : null))}
      </g>
      <Pill x={830} y={1235} text="hips" k={prog(t, b.hips, b.hips + 0.35, Easing.out(Easing.back(1.6)))} />
      <Pill x={830} y={720} text="chest" k={prog(t, b.chest, b.chest + 0.35, Easing.out(Easing.back(1.6)))} />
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
      <g transform={`translate(${540 + 30 * Math.sin(t * 1.7)},${760 - 260 * cardOut + 300 * (1 - card) + 18 * Math.sin(t * 2.3)}) rotate(${-4 + 4 * card + 2 * Math.sin(t * 1.9)}) scale(${(0.8 + 0.2 * card) * (1 - 0.35 * cardOut)})`} opacity={Math.min(1, card)}>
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
            const k = prog(t, b.every + 0.05 + i * 0.12, b.every + 0.3 + i * 0.12, Easing.out(Easing.back(1.8)));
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
const OPEN_K = { pos: BUCKLE.clone().add(V(0.3, 0.12, -0.22)), tgt: BUCKLE.clone().add(V(0.06, 0.01, 0)) };
const poseFor = (w: World, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  const R = RETRACTOR;
  switch (w) {
    case "open":
      // frame 1 already moving: track across the buckle as the tongue slides in and clicks
      return path([
        { t: 0, ...OPEN_K, fov: 36 },
        { t: z + 0.15, pos: BUCKLE.clone().add(V(0.24, 0.2, -0.32)), tgt: BUCKLE.clone().add(V(0.0, 0.05, 0.05)), fov: 36, ease: Easing.out(Easing.quad) },
      ], 0.02);
    case "road":
      // low tracking shot beside the moving car (the street rolls past)
      return path([
        { t: a - 0.15, pos: V(5.2, 0.8, 8.2), tgt: V(0.5, 0.75, 0) },
        { t: z + 0.15, pos: V(2.2, 1.0, 7.6), tgt: V(-0.2, 0.75, 0), ease: lin },
      ], 0.06);
    case "hint":
      if (DEBUG === 1) return () => ({ pos: V(0.75, 1.0, 0.05), target: V(-0.05, 0.75, 0.45), fov: 48 });
      if (DEBUG === 2) return () => ({ pos: V(0.0, 0.85, -1.8), target: V(0, 0.75, 0.42), fov: 40 });
      // inside: crane down along the shoulder strap from the loop to the buckle as the V lights up
      return path([
        { t: a - 0.15, pos: V(0.32, 1.2, -0.2), tgt: V(-0.08, 0.98, 0.55), fov: 44 },
        { t: z + 0.15, pos: V(0.4, 0.78, -0.3), tgt: V(0.0, 0.58, 0.35), fov: 44, ease: Easing.inOut(Easing.cubic) },
      ], 0.03);
    case "low":
      // the real anchors, low beside the hip: sweep from the buckle across the lap to the sill anchor
      return path([
        { t: a - 0.15, pos: V(0.55, 0.95, -0.45), tgt: V(-0.02, 0.62, 0.45), fov: 46 },
        { t: z + 0.15, pos: V(0.42, 0.62, -0.5), tgt: V(-0.06, 0.44, 0.45), fov: 46, ease: Easing.inOut(Easing.sin) },
      ], 0.02);
    case "explode": {
      const main = path([{ t: a - 0.2, pos: R.clone().add(V(0.45, 0.2, -0.55)), tgt: R.clone().add(V(0, 0.03, 0)) }]);
      const ex = exT(b);
      return (t: number): Pose => orbitBlend({ ...main(t), fov: 44 }, t, ex, R.clone().add(V(0, 0.03, -0.05)), { radius: 0.62, startAngle: -0.6, sweep: -1.5, height: 0.08, lift: 0.1 });
    }
    case "brake":
      // side-on to the car as it brakes, the nose dips towards us
      return path([
        { t: a - 0.15, pos: V(3.4, 0.8, 6.6), tgt: V(0.3, 0.65, 0) },
        { t: z + 0.15, pos: V(2.9, 0.7, 6.0), tgt: V(0.5, 0.6, 0), ease: Easing.out(Easing.cubic) },
      ], 0.05);
    case "lock":
      // macro on the lock: the weight swings, the orange pawl tips into the teeth
      return path([
        { t: a, pos: R.clone().add(V(-0.3, 0.0, -0.12)), tgt: R.clone().add(V(-0.055, -0.02, 0)), fov: 34 },
        { t: z + 0.15, pos: R.clone().add(V(-0.24, 0.01, -0.09)), tgt: R.clone().add(V(-0.055, -0.02, 0)), fov: 32, ease: Easing.out(Easing.cubic) },
      ], 0.008);
    case "payoff":
    default:
      // the three points, counted; then back to the buckle for the loop
      return path([
        { t: a - 0.15, pos: V(1.35, 1.5, -0.6), tgt: V(-0.2, 0.82, 0.6), fov: 52 },
        { t: b.points + 0.4, pos: V(0.95, 1.25, -1.0), tgt: V(-0.2, 0.78, 0.6), fov: 52, ease: Easing.out(Easing.quad) },
        { t: b.cta + 0.4, pos: V(0.36, 0.8, -0.3), tgt: V(-0.02, 0.55, 0.3), fov: 44, ease: Easing.inOut(Easing.cubic) },
        { t: b.end, ...OPEN_K, fov: 36, ease: Easing.in(Easing.quad) },
      ], 0.02);
  }
};

// ---------------- the scene ----------------
const Scene: React.FC<{ b: B; poses: Partial<Record<World, (t: number) => Pose>> }> = ({ b, poses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const segs = segments(b);
  const span = (w: World) => {
    const i = segs.findIndex((s) => s.w === w);
    return [segs[i].a, segs[i + 1]?.a ?? b.end] as const;
  };
  // the belt: latched by 0.65 s; slides back out at the very end so the loop starts with it sliding in
  const latch = prog(t, -0.2, b.hook + 0.45, Easing.in(Easing.quad));
  const release = prog(t, b.end - 0.9, b.end, Easing.out(Easing.quad));
  const tongue = latch * (1 - release);
  const glow = 0.8 * prog(t, b.hint + 0.3, b.hint + 0.9) * (1 - prog(t, b.sting, b.sting + 0.3));
  const cover = 1 - prog(t, b.explode - 0.05, b.explode + 0.2) + prog(t, b.assemble - EX_EARLY, b.assemble - EX_EARLY + 0.3);
  // the lock: the reel turns as belt pays out, the weight swings on "weight", the pawl locks on "locks"
  const swing = prog(t, b.weight - 0.05, b.weight + 0.35, Easing.out(Easing.back(2)));
  const pawl = prog(t, b.locks - 0.25, b.locks, Easing.in(Easing.quad));
  const wheel = t < b.locks ? t * 3 : b.locks * 3;
  // the three points pop one by one across the payoff line, done before the follow button comes up
  const numAt = [b.payoff + 0.55, b.payoff + 1.25, b.three - 0.1];
  const nums = numAt.map((at) => prog(t, at, at + 0.25, Easing.out(Easing.back(2.2))) * (1 - prog(t, b.cta + 0.6, b.cta + 1.0)));
  // the drive: steady, then the hard stop on "Brake"
  const stopAt = b.brake + 0.1;
  const dist = t < stopAt ? t * 7 : stopAt * 7 + 7 * 0.35 * (1 - Math.pow(1 - prog(t, stopAt, stopAt + 0.7), 2));
  const pitch = 0.045 * Math.sin(Math.PI * prog(t, stopAt, stopAt + 0.9)) * Math.exp(-2 * prog(t, stopAt, stopAt + 1.4));
  const rings = prog(t, b.both - 0.05, b.both + 0.3, Easing.out(Easing.back(2))) * (1 - prog(t, b.explode - 0.3, b.explode));
  const cab = (w: World) => (
    <SceneCanvas pose={poses[w]!} env={0.35}>
      <Cabin t={t} b={b} tongue={tongue} glow={w === "low" ? 0.6 : glow} cover={w === "lock" ? 0 : Math.min(1, cover)} wheel={wheel} pend={0.55 * swing} pawl={pawl} nums={nums} isolate={w === "explode" || w === "lock"} rings={rings} />
    </SceneCanvas>
  );
  const render = (w: World) => {
    if (w === "jet") return <Jet2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    if (w === "old") return <Old2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    if (w === "vee") return <Vee2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    if (w === "patent") return <Patent2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    if (w === "road" || w === "brake")
      return (
        <SceneCanvas pose={poses[w]!} env={0.5}>
          <Street t={t} dist={dist} pitch={pitch} />
        </SceneCanvas>
      );
    return cab(w);
  };
  return <CutScene t={t} segs={segs} render={render} bg="#DCEFFB" />;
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
    const s = segments(b);
    let w: World = "open";
    for (const x of s) if (t >= x.a) w = x.w;
    return P[w] ? P[w]!(t) : P.open!(0);
  };
  const ex = exT(b);
  const toWorld = (local: THREE.Vector3) => local.clone().add(RETRACTOR);
  const labels: PinnedLabel[] = [...explodeLabels(retractorParts(0, 0, 0, 1), ex, toWorld)];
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

