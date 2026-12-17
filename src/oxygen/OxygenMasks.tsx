// Plane oxygen masks have no tank (14 Dec 2026, style v2, cut kit from first-digital-camera v3). Calm aviation tone:
// a bright daytime cabin, seated calm passengers, no alarms or smoke. About 35 s, 12 moving shots:
//  open: the panel above a row already popping open, masks dropping and bouncing (camera rising up the aisle)
//  -> whip: up into the opening, the silver can (hint) -> stamp, cut: from the row ahead, the middle mask comes
//  down to the passenger -> punch: macro, the lanyard pulls and the pin pops out of the can -> push: the can
//  explodes (spring + striker, starter, chlorate/iron block, filter) -> glitch: hologram cutaway, the striker
//  fires, the block glows end to end, oxygen flows to three masks -> whip: the can, warm, shimmering -> punch: the
//  bag hangs limp, a tick: still flowing -> whip: hologram timer 12-20 min -> whip: our airliner gently descending
//  in daylight -> whip: back in the cabin, from the can down to the seat (payoff) -> whip to frame 1 (loop).
// Units: metres. Cabin: aisle along z, seats face -z, floor y = 0, right-hand seats +x.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand/brand";
import { ExplodePart, ExplodedView, explodeLabels, orbitBlend } from "../common/exploded";
import { Explainer, ExplainerProps, PinnedLabel } from "../common/Explainer";
import { Clouds, DaySky, HOLO } from "../common/env";
import { BlenderAirplane } from "../common/airplane3d";
import { Person } from "../common/people";
import { Pose, SceneCanvas, V, roundedBoxGeometry } from "../common/three";
import { Timeline, beatOf, prog } from "../common/timeline";
import { CutScene, Seg, lin, path } from "../common/cuts";


// ---------------- beats ----------------
type B = {
  hook: number; hint: number; sting: number; pull: number; explode: number; assemble: number; normal: number; minutes: number;
  payoff: number; cta: number; end: number;
  pin: number; fires: number; bag: number; mins: number; whileW: number; made: number;
};
const word = (tl: Timeline, id: string, w: string, fallback: number) => {
  const l = tl.lines.find((x) => x.id === id);
  const hit = l?.words?.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, "").startsWith(w));
  return hit ? hit.start : fallback;
};
const beats = (tl: Timeline): B => {
  const o = {
    hook: beatOf(tl, "hook"), hint: beatOf(tl, "hint"), sting: Math.min(beatOf(tl, "sting"), beatOf(tl, "pull") - 0.15), pull: beatOf(tl, "pull"), explode: beatOf(tl, "explode"),
    assemble: beatOf(tl, "assemble"), normal: beatOf(tl, "normal"), minutes: beatOf(tl, "minutes"), payoff: beatOf(tl, "payoff"),
    cta: Math.min(beatOf(tl, "cta"), tl.seconds), end: tl.seconds, // 17 Dec test: no sting/cta lines (GUIDEBOOK section 20)
  };
  return {
    ...o,
    pin: word(tl, "pull", "pin", o.pull + 2.3),
    fires: word(tl, "assemble", "fires", o.assemble + 0.5),
    bag: word(tl, "normal", "bag", o.normal + 2.2),
    mins: word(tl, "minutes", "minutes", o.minutes + 1.6),
    whileW: word(tl, "minutes", "while", o.minutes + 2.2),
    made: word(tl, "payoff", "made", o.payoff + 2.0),
  };
};

// ---------------- shots ----------------
type World = "open" | "can" | "pull" | "pin" | "explode" | "react" | "heat" | "bag" | "timer" | "descent" | "payoff" | "loop";
const segments = (b: B): Seg<World>[] => [
  { w: "open", a: -1, tr: "none" },
  { w: "can", a: b.hint - 0.1, tr: "whipD" },
  { w: "pull", a: b.sting + 0.15, tr: "cut" },
  { w: "pin", a: b.pin - 0.25, tr: "punch" },
  { w: "explode", a: b.explode - 0.1, tr: "push" },
  { w: "react", a: b.assemble - 0.05, tr: "glitch" },
  { w: "heat", a: b.normal - 0.1, tr: "whipL" },
  { w: "bag", a: b.bag - 0.1, tr: "punch" },
  { w: "timer", a: b.minutes - 0.1, tr: "whipL" },
  { w: "descent", a: b.whileW - 0.1, tr: "whipR" },
  { w: "payoff", a: b.payoff - 0.1, tr: "whipL" },
  { w: "loop", a: b.end - 0.55, tr: "whipL" },
];
const EX_EARLY = 0.45;
const exT = (b: B) => ({ at: b.explode, back: b.assemble - EX_EARLY });

// ---------------- the cabin (daytime, our own colours) ----------------
const ROWS = new Array(8).fill(0).map((_, i) => 0.6 - i * 0.81);
const HERO = 2; // the hero row
const ROW_Z = ROWS[HERO];
const PSU_Y = 1.66; // underside of the passenger service unit (a shallow box under the bins, 1.66-1.76)
const DOOR_Z = (row: number) => ROWS[row] + 0.02;
const CAN = V(0.95, PSU_Y + 0.05, DOOR_Z(HERO)); // the oxygen generator, inside the panel, above the door
const SEAT_COL = "#2F7F86"; // teal (the cabin-lights video had blue seats)

const seatG = () => ({
  cushion: roundedBoxGeometry(0.44, 0.12, 0.46, 0.04),
  back: roundedBoxGeometry(0.44, 0.74, 0.12, 0.05),
  head: roundedBoxGeometry(0.4, 0.18, 0.02, 0.01),
  arm: roundedBoxGeometry(0.05, 0.06, 0.42, 0.02),
});
const Seat: React.FC<{ g: ReturnType<typeof seatG>; x: number; z: number }> = ({ g, x, z }) => (
  <group position={[x, 0, z]}>
    <mesh geometry={g.cushion} position={[0, 0.45, 0.02]}>
      <meshStandardMaterial color={SEAT_COL} roughness={0.85} />
    </mesh>
    <mesh geometry={g.back} position={[0, 0.86, 0.25]} rotation={[-0.12, 0, 0]}>
      <meshStandardMaterial color={SEAT_COL} roughness={0.85} />
    </mesh>
    <mesh geometry={g.head} position={[0, 1.12, 0.2]} rotation={[-0.12, 0, 0]}>
      <meshStandardMaterial color="#F4F1EC" roughness={0.9} />
    </mesh>
    <mesh geometry={g.arm} position={[0.245, 0.62, 0.05]}>
      <meshStandardMaterial color="#C9CDD4" roughness={0.5} />
    </mesh>
  </group>
);
const dayWindowTex = () => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 360;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 360);
  sky.addColorStop(0, "#6FB6EC");
  sky.addColorStop(0.7, "#BFE3F7");
  sky.addColorStop(1, "#F4F8FB");
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 360);
  g.fillStyle = "rgba(255,255,255,0.95)";
  for (const [x, y, r] of [[60, 250, 46], [120, 262, 58], [190, 248, 44], [30, 290, 40], [220, 286, 52]]) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};

/** one yellow mask: cup, strap, the clear reservoir bag below, hanging on its tube from the panel */
const Mask: React.FC<{ from: THREE.Vector3; at: THREE.Vector3; bag?: number }> = ({ from, at, bag = 0.35 }) => {
  const tube = useMemo(() => {
    const mid = from.clone().lerp(at, 0.5).add(V(0, 0.02, 0.03));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from.clone(), mid, at.clone().add(V(0, 0.06, 0))]), 24, 0.0045, 6, false);
  }, [from.x, from.y, from.z, at.x, at.y, at.z]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <mesh geometry={tube}>
        <meshStandardMaterial color="#BFEBD7" transparent opacity={0.7} roughness={0.3} />
      </mesh>
      <group position={[at.x, at.y, at.z]}>
        {/* the reservoir bag hangs under the cup; `bag` 0 = flat, 1 = round */}
        <mesh position={[0, -0.06, 0]} scale={[0.55 + 0.45 * bag, 1, 0.35 + 0.65 * bag]}>
          <capsuleGeometry args={[0.032, 0.09, 6, 14]} />
          <meshStandardMaterial color="#EAF5FF" transparent opacity={0.55} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[Math.PI, 0, 0]}>
          <sphereGeometry args={[0.052, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#F5C518" roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.052, 0.006, 8, 30]} />
          <meshStandardMaterial color="#E2B514" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.0025, 6, 30, Math.PI]} />
          <meshStandardMaterial color="#D9D4C8" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
};

// ---------------- the oxygen generator (a steel can about the size of two soda cans) ----------------
const CAN_L = 0.18, CAN_R = 0.03;
const canParts = (pinOut: number, glow: number): ExplodePart[] => {
  const steel = <meshStandardMaterial color="#C9D0D8" metalness={0.35} roughness={0.38} />;
  return [
    {
      id: "shell",
      offset: V(0, 0.2, -0.06),
      node: (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[CAN_R, CAN_R, CAN_L, 36, 1, true]} />
          <meshStandardMaterial color="#C9D0D8" metalness={0.35} roughness={0.38} side={THREE.DoubleSide} emissive="#FF9A3C" emissiveIntensity={0.22 * glow} />
        </mesh>
      ),
    },
    {
      id: "wrap",
      offset: V(0, 0.1, -0.04),
      node: (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[CAN_R - 0.003, CAN_R - 0.003, CAN_L - 0.02, 30, 1, true]} />
          <meshStandardMaterial color="#EADFC4" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ),
    },
    {
      id: "core",
      label: "chlorate + iron",
      accent: true,
      offset: V(0, 0.0, -0.02),
      anchor: V(0.02, 0.022, 0),
      node: (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.021, 0.021, 0.13, 30]} />
          <meshStandardMaterial color="#6E6A66" roughness={0.95} emissive="#FF6A1A" emissiveIntensity={0.8 * glow} />
        </mesh>
      ),
    },
    {
      id: "starter",
      label: "starter",
      offset: V(-0.02, -0.09, -0.03),
      anchor: V(-0.072, 0.012, 0),
      node: (
        <mesh position={[-0.072, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.014, 20]} />
          <meshStandardMaterial color={C.orange} roughness={0.5} />
        </mesh>
      ),
    },
    {
      id: "spring",
      label: "spring",
      offset: V(-0.03, -0.18, -0.02),
      anchor: V(-0.1, 0.018, 0),
      node: (
        <group position={[-0.1, 0, 0]}>
          {/* striker housing, its spring, and the pin held by the lanyard */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.014, 0.014, 0.03, 20]} />
            {steel}
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} geometry={GEO.coil()}>
            <meshStandardMaterial color="#E7EBEF" metalness={0.8} roughness={0.25} />
          </mesh>
          <group position={[-0.006, 0.0, 0.0]}>
            {/* the pin sticks out of the bottom; the lanyard yanks it down and out */}
            <mesh position={[0, -0.022 - 0.1 * pinOut, -0.03 * pinOut]} rotation={[0.6 * pinOut, 0, 0]}>
              <cylinderGeometry args={[0.003, 0.003, 0.05, 8]} />
              <meshStandardMaterial color="#E5E8EC" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0, -0.055 - 0.1 * pinOut, -0.03 * pinOut]} rotation={[0.6 * pinOut, 0, 0]}>
              <boxGeometry args={[0.04, 0.024, 0.004]} />
              <meshStandardMaterial color="#D42A20" roughness={0.5} />
            </mesh>
          </group>
        </group>
      ),
    },
    {
      id: "filter",
      offset: V(0.05, -0.27, -0.03),
      node: (
        <group position={[0.092, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[CAN_R, CAN_R, 0.006, 30]} />
            <meshStandardMaterial color="#8E959E" roughness={0.6} />
          </mesh>
          <mesh position={[0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.006, 0.006, 0.02, 12]} />
            {steel}
          </mesh>
        </group>
      ),
    },
  ];
};
const once = <T,>(f: () => T) => {
  let v: T | null = null;
  return () => (v ??= f());
};
const GEO = {
  coil: once(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2 * 7;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.011, Math.sin(a) * 0.011, -0.022 + (i / 160) * 0.03));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.0011, 5, false);
  }),
};

type CabinState = { drop: number; door: number; pull: number; pinOut: number; glow: number; bag: number; isolate?: boolean };
const Cabin: React.FC<{ t: number; b: B; s: CabinState }> = ({ t, b, s }) => {
  const g = useMemo(seatG, []);
  const win = useMemo(dayWindowTex, []);
  const ex = exT(b);
  const { drop, door, pull, pinOut, glow, bag, isolate = false } = s;
  // the masks: stowed at the panel, dropped to face height with a springy bounce
  const hang = (i: number, row: number) => {
    const x = 0.62 + i * 0.33;
    const z = ROWS[row] - 0.16;
    const sway = 0.012 * Math.sin(t * 2.1 + i + row) * drop;
    const hero = i === 1 && row === HERO;
    const y = PSU_Y - 0.04 - (0.5 + (hero ? 0.1 * pull : 0)) * drop;
    return V(x + sway, y, z - (hero ? 0.06 * pull : 0));
  };
  return (
    <>
      <color attach="background" args={[isolate ? "#EAF4FB" : "#F4EFE6"]} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#FFF8EC", "#B8B2A6", 0.85]} />
      {[0.4, -1.4, -3.6].map((z) => (
        <pointLight key={z} position={[0, 2.1, z]} intensity={1.6} distance={7} color="#FFF4E2" />
      ))}
      {isolate ? <pointLight position={[CAN.x + 0.4, CAN.y - 0.3, CAN.z + 0.5]} intensity={1.4} distance={2.5} color="#FFFFFF" /> : null}
      <group visible={!isolate}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.05, -2.5]}>
          <cylinderGeometry args={[1.98, 1.98, 12, 48, 1, true]} />
          <meshStandardMaterial color="#ECE6DA" roughness={0.9} side={THREE.BackSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2.5]}>
          <planeGeometry args={[4, 12]} />
          <meshStandardMaterial color="#5C6B86" roughness={1} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -2.5]}>
          <planeGeometry args={[0.5, 12]} />
          <meshStandardMaterial color="#6E7C96" roughness={1} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.28, -2.5]}>
          <planeGeometry args={[1.6, 12]} />
          <meshStandardMaterial color="#FAF7F1" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <mesh position={[sd * 1.25, 1.98, -2.6]}>
              <boxGeometry args={[0.72, 0.44, 7.4]} />
              <meshStandardMaterial color="#F4F1EB" roughness={0.6} />
            </mesh>
            {/* the service panel under the bins: a shallow box, dark inside, open where a mask door is */}
            <mesh position={[sd * 1.05, PSU_Y + 0.098, -2.6]}>
              <boxGeometry args={[0.9, 0.004, 7.4]} />
              <meshStandardMaterial color="#3A3F48" roughness={0.9} />
            </mesh>
            <mesh position={[sd * 0.6, PSU_Y + 0.05, -2.6]}>
              <boxGeometry args={[0.012, 0.1, 7.4]} />
              <meshStandardMaterial color="#E4DFD5" roughness={0.6} />
            </mesh>
            {[
              [0.65, 0.1],
              [1.35, 0.3],
            ].map(([x, w]) => (
              <mesh key={x} position={[sd * x, PSU_Y, -2.6]}>
                <boxGeometry args={[w, 0.012, 7.4]} />
                <meshStandardMaterial color="#E4DFD5" roughness={0.6} />
              </mesh>
            ))}
            {/* between the openings */}
            {(() => {
              const zs = sd === 1 ? [HERO - 1, HERO, HERO + 1].map(DOOR_Z) : [];
              const edges = [1.1, ...zs.flatMap((zz) => [zz + 0.1, zz - 0.1]), -6.3];
              const out: React.ReactNode[] = [];
              for (let k = 0; k < edges.length; k += 2) {
                const z0 = edges[k], z1 = edges[k + 1];
                out.push(
                  <mesh key={k} position={[sd * 0.95, PSU_Y, (z0 + z1) / 2]}>
                    <boxGeometry args={[0.5, 0.012, Math.abs(z0 - z1)]} />
                    <meshStandardMaterial color="#E4DFD5" roughness={0.6} />
                  </mesh>,
                );
              }
              return out;
            })()}
          </group>
        ))}
        {ROWS.map((z, i) =>
          [-1, 1].map((sd) => (
            <group key={`w${i}${sd}`} position={[sd * 1.945, 1.2, z + 0.1]} rotation={[0, -sd * Math.PI / 2, 0]}>
              <mesh>
                <planeGeometry args={[0.27, 0.38]} />
                <meshBasicMaterial map={win} toneMapped={false} />
              </mesh>
              <mesh position={[0, 0, 0.004]}>
                <ringGeometry args={[0.2, 0.26, 40]} />
                <meshStandardMaterial color="#EDE7DC" roughness={0.8} />
              </mesh>
            </group>
          )),
        )}
        {ROWS.map((z, i) => [-1.45, -0.95, -0.45, 0.45, 0.95, 1.45].map((x) => <Seat key={`${i}${x}`} g={g} x={x} z={z} />))}
        {/* three calm passengers in the hero row, one in the row ahead */}
        {[
          ["kate", 0.95, HERO],
          ["pete", 0.45, HERO],
          ["megan", 1.45, HERO],
        ].map(([who, x, row], i) => (
          <Person key={i} who={who as "kate"} t={t} acts={[{ clip: "SittingIdle", from: -1 - i, loop: true }]} position={[x as number, 0.06, ROWS[row as number] + 0.06]} facing={Math.PI} height={1.68} />
        ))}
      </group>
      {/* mask doors (rows near the hero row) and the masks */}
      {[HERO - 1, HERO].map((row) => (
        <group key={row} visible={!isolate}>
          <group position={[1.2, PSU_Y, DOOR_Z(row)]} rotation={[0, 0, -1.4 * door]}>
            <mesh position={[-0.25, -0.006, 0]}>
              <boxGeometry args={[0.5, 0.012, 0.2]} />
              <meshStandardMaterial color="#E9E4DA" roughness={0.6} />
            </mesh>
          </group>
          {drop > 0.02 ? [0, 1, 2].map((i) => <Mask key={i} from={V(0.95, PSU_Y + 0.03, DOOR_Z(row))} at={hang(i, row)} bag={i === 1 && row === HERO ? bag : 0.35} />) : null}
        </group>
      ))}
      {/* the lanyard from the hero mask to the pin, and the can inside the panel */}
      {drop > 0.02 && !isolate ? (
        <mesh>
          <tubeGeometry args={[new THREE.CatmullRomCurve3([CAN.clone().add(V(-0.106, -0.066 - 0.1 * pinOut, -0.03 * pinOut)), CAN.clone().add(V(-0.06, -0.2, -0.04 - 0.04 * pull)), hang(1, HERO).add(V(0.03, 0.05, 0))]), 20, 0.0014, 4, false]} />
          <meshStandardMaterial color="#F7F3EA" roughness={0.8} />
        </mesh>
      ) : null}
      <group position={[CAN.x, CAN.y, CAN.z]}>
        <ExplodedView t={t} timing={ex} parts={canParts(pinOut, glow)} />
      </group>
      {/* the heat shimmer over the can on "it gets hot" */}
      {glow > 0.05 && !isolate
        ? [0, 1, 2, 3].map((i) => {
            const u = (t * 0.8 + i / 4) % 1;
            return (
              <mesh key={i} position={[CAN.x - 0.06 + i * 0.04, CAN.y - 0.05 - 0.12 * u, CAN.z + 0.02]}>
                <planeGeometry args={[0.012, 0.05]} />
                <meshBasicMaterial color="#FFB27A" transparent opacity={glow * 0.5 * Math.sin(Math.PI * u)} toneMapped={false} />
              </mesh>
            );
          })
        : null}
    </>
  );
};

// ---------------- the descent: our airliner over clouds in daylight ----------------
const Descent: React.FC<{ t: number; a: number }> = ({ t, a }) => {
  const u = t - a;
  return (
    <>
      <DaySky sunDir={V(0.4, 0.7, 0.6)} />
      <hemisphereLight args={["#FFFFFF", "#B9C8D8", 0.8]} />
      <directionalLight position={[20, 30, 20]} intensity={1.8} />
      <Clouds center={V(0, -14 + u * 2.2, 0)} area={[160, 6, 120]} speed={0.4} scale={4.5} count={26} />
      <group rotation={[0, 0, -0.06]}>
        <BlenderAirplane controls={{ spoilers: 0.25 }} fanSpin={t * 5} />
      </group>
    </>
  );
};

// ---------------- 2D holograms ----------------
const HoloBg: React.FC<{ u: number; children: React.ReactNode }> = ({ u, children }) => (
  <AbsoluteFill style={{ backgroundColor: HOLO.bg }}>
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <pattern id="ogrid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke={HOLO.grid} strokeWidth={1.5} opacity={0.55} />
        </pattern>
      </defs>
      <g transform={`translate(540,960) scale(${1 + 0.1 * u}) rotate(${-1.5 + 3 * u}) translate(-540,-960)`}>
        <rect x={-300} y={-300} width={1680} height={2520} fill="url(#ogrid)" transform={`translate(0,${-50 * u})`} />
        {children}
      </g>
    </svg>
  </AbsoluteFill>
);
const Pill: React.FC<{ x: number; y: number; text: string; k: number; accent?: boolean; green?: boolean }> = ({ x, y, text, k, accent, green }) =>
  k > 0 ? (
    <g transform={`translate(${x},${y}) scale(${0.7 + 0.3 * k})`} opacity={Math.min(1, k)}>
      <rect x={-(text.length * 13 + 30)} y={-36} width={text.length * 26 + 60} height={72} rx={36} fill={green ? "#2BB673" : accent ? C.orange : HOLO.line} />
      <text x={0} y={14} fill={accent || green ? "#FFFFFF" : C.midnight} fontSize={44} fontFamily={FONT} fontWeight={700} textAnchor="middle">
        {text}
      </text>
    </g>
  ) : null;

/** cutaway: the striker fires into the starter, the glow front runs along the block, oxygen flows to three masks */
const React2D: React.FC<{ t: number; b: B; a: number; z: number }> = ({ t, b, a, z }) => {
  const u = prog(t, a, z, lin);
  const fire = prog(t, b.fires - 0.15, b.fires + 0.05, Easing.in(Easing.quad));
  const flash = Math.max(0, 1 - Math.abs(t - (b.fires + 0.08)) / 0.15);
  const burn = prog(t, b.fires + 0.1, z + 0.6, lin);
  const flow = prog(t, b.fires + 0.5, b.fires + 1.0);
  const X0 = 230, X1 = 850, Y = 720;
  const front = X0 + 60 + (X1 - X0 - 120) * burn;
  const dots = Array.from({ length: 26 }, (_, i) => i);
  return (
    <HoloBg u={u}>
      {/* the can, cut open */}
      <rect x={X0} y={Y - 110} width={X1 - X0} height={220} rx={40} fill="#1B2F55" stroke={HOLO.line} strokeWidth={6} />
      <rect x={X0 + 60} y={Y - 70} width={X1 - X0 - 120} height={140} rx={18} fill="#3A4660" stroke={HOLO.line} strokeWidth={3} />
      {/* the smouldering part, glowing behind its front */}
      {burn > 0 ? <rect x={X0 + 60} y={Y - 70} width={front - X0 - 60} height={140} rx={18} fill="url(#ember)" /> : null}
      <defs>
        <linearGradient id="ember" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#7A3A1E" />
          <stop offset="0.85" stopColor="#FF7A2A" />
          <stop offset="1" stopColor="#FFD27A" />
        </linearGradient>
      </defs>
      {burn > 0 && burn < 1 ? <rect x={front - 6} y={Y - 80} width={12} height={160} rx={6} fill="#FFE6A8" opacity={0.9} /> : null}
      {/* the striker on its spring, snapping into the starter */}
      <g transform={`translate(${X0 - 20 + 50 * fire},${Y})`}>
        <path d={`M -120 0 ${Array.from({ length: 8 }, (_, k) => `L ${-120 + (k + 0.5) * (70 + 40 * fire) / 8} ${k % 2 ? 22 : -22}`).join(" ")} L ${-50 + 40 * fire - 30} 0`} stroke="#E7EBEF" strokeWidth={6} fill="none" />
        <rect x={-30} y={-16} width={50} height={32} rx={8} fill="#E7EBEF" />
      </g>
      <rect x={X0 + 40} y={Y - 34} width={30} height={68} rx={8} fill={C.orange} />
      {flash > 0 ? <circle cx={X0 + 60} cy={Y} r={40 + 80 * flash} fill={`rgba(255,220,150,${0.8 * flash})`} /> : null}
      {/* oxygen leaves through the outlet to the three masks */}
      <path d={`M ${X1} ${Y} L ${X1 + 40} ${Y} L ${X1 + 40} ${Y + 260}`} stroke="#BFEBD7" strokeWidth={14} fill="none" strokeLinecap="round" />
      {[300, 540, 780].map((mx, i) => (
        <g key={i}>
          <path d={`M ${X1 + 40} ${Y + 260} Q ${(X1 + 40 + mx) / 2} ${Y + 300} ${mx} ${Y + 440}`} stroke="#BFEBD7" strokeWidth={10} fill="none" />
          <path d={`M ${mx - 60} ${Y + 470} Q ${mx} ${Y + 400} ${mx + 60} ${Y + 470} Z`} fill="#F5C518" stroke="#FFFFFF" strokeWidth={3} />
        </g>
      ))}
      {flow > 0
        ? dots.map((i) => {
            const path = i % 3;
            const s = (t * 0.7 + i / dots.length) % 1;
            const mx = [300, 540, 780][path];
            let x: number, y: number;
            if (s < 0.35) {
              const k = s / 0.35;
              x = X1 + 40 * Math.min(1, k * 3);
              y = Y + 260 * Math.max(0, (k * 3 - 1) / 2);
            } else {
              const k = (s - 0.35) / 0.65;
              x = X1 + 40 + (mx - X1 - 40) * k;
              y = Y + 260 + 180 * k + 40 * Math.sin(Math.PI * k);
            }
            return (
              <g key={i} transform={`translate(${x},${y})`} opacity={flow}>
                <circle cx={-9} cy={0} r={10} fill="#7FD8FF" />
                <circle cx={9} cy={0} r={10} fill="#7FD8FF" />
              </g>
            );
          })
        : null}
      <Pill x={540} y={1420} text="O₂, made on the spot" k={prog(t, b.fires + 0.8, b.fires + 1.2, Easing.out(Easing.back(1.6)))} />
    </HoloBg>
  );
};

/** the timer: a ring fills to 12-20 minutes */
const Timer2D: React.FC<{ t: number; b: B; a: number; z: number }> = ({ t, b, a, z }) => {
  const u = prog(t, a, z, lin);
  const run = prog(t, a + 0.1, b.mins + 0.1, Easing.out(Easing.cubic));
  const minsNow = Math.round(20 * run);
  const R = 230;
  const arc = (k: number) => {
    const ang = -Math.PI / 2 + 2 * Math.PI * Math.min(0.9999, k);
    return `M 540 ${860 - R} A ${R} ${R} 0 ${k > 0.5 ? 1 : 0} 1 ${540 + R * Math.cos(ang)} ${860 + R * Math.sin(ang)}`;
  };
  return (
    <HoloBg u={u}>
      <circle cx={540} cy={860} r={R} fill="none" stroke="#24406F" strokeWidth={46} />
      {/* 12-20 min band */}
      <path d={`M ${540 + R * Math.cos(-Math.PI / 2 + 2 * Math.PI * 0.6)} ${860 + R * Math.sin(-Math.PI / 2 + 2 * Math.PI * 0.6)} A ${R} ${R} 0 0 1 ${540 + R * Math.cos(-Math.PI / 2 + 2 * Math.PI * 0.9999)} ${860 + R * Math.sin(-Math.PI / 2 + 2 * Math.PI * 0.9999)}`} stroke={C.orange} strokeWidth={10} fill="none" opacity={0.6} transform="translate(0,0)" />
      {run > 0 ? <path d={arc(run)} stroke={HOLO.line} strokeWidth={46} fill="none" strokeLinecap="round" /> : null}
      <text x={540} y={900} fill="#FFFFFF" fontSize={150} fontFamily={FONT} fontWeight={700} textAnchor="middle">
        {run < 1 ? minsNow : "12–20"}
      </text>
      <text x={540} y={980} fill={HOLO.line} fontSize={52} fontFamily={FONT} fontWeight={700} textAnchor="middle">
        minutes
      </text>
      {/* a bright sweep keeps circling the ring */}
      <g transform={`rotate(${(t * 220) % 360},540,860)`}>
        <path d={`M 540 ${860 - R} A ${R} ${R} 0 0 1 ${540 + R * Math.sin(0.6)} ${860 - R * Math.cos(0.6)}`} stroke="#FFFFFF" strokeWidth={14} fill="none" strokeLinecap="round" opacity={0.75 * run} />
      </g>
      <Pill x={540} y={1260} text="one can" k={prog(t, a + 0.2, a + 0.6, Easing.out(Easing.back(1.6)))} />
    </HoloBg>
  );
};

// ---------------- cameras ----------------
const OPEN_K = { pos: V(0.02, 1.3, ROW_Z - 0.75), tgt: V(1.0, 1.38, ROW_Z - 0.1) };
const poseFor = (w: World, b: B): ((t: number) => Pose) => {
  const seg = segments(b);
  const i = seg.findIndex((s) => s.w === w);
  const a = seg[i].a, z = seg[i + 1]?.a ?? b.end;
  switch (w) {
    case "open":
    case "loop":
      // frame 1: from the aisle, rising towards the row as the masks fall and bounce
      return path([
        { t: w === "loop" ? b.end - 0.6 : 0, ...OPEN_K, fov: 46 },
        { t: w === "loop" ? b.end + 1.2 : z + 0.15, pos: V(0.1, 1.45, ROW_Z - 0.4), tgt: V(1.0, 1.42, ROW_Z - 0.05), fov: 46, ease: lin },
      ], 0.02);
    case "can":
      // up into the opening: the little can above the door
      return path([
        { t: a - 0.15, pos: V(0.45, 1.2, ROW_Z - 0.45), tgt: CAN.clone().add(V(0, -0.06, 0)), fov: 44 },
        { t: z + 0.15, pos: V(0.72, 1.42, ROW_Z - 0.25), tgt: CAN, fov: 38, ease: Easing.out(Easing.cubic) },
      ], 0.01);
    case "pull":
      // from the row ahead, looking back: the middle mask comes down to the passenger
      return path([
        { t: a - 0.15, pos: V(0.5, 1.2, ROW_Z - 0.5), tgt: V(0.95, 1.1, ROW_Z - 0.1), fov: 54 },
        { t: z + 0.15, pos: V(0.6, 1.16, ROW_Z - 0.49), tgt: V(0.95, 1.06, ROW_Z - 0.12), fov: 52, ease: lin },
      ], 0.02);
    case "pin":
      // macro up at the can: the lanyard pulls the pin out
      return path([
        { t: a, pos: CAN.clone().add(V(-0.18, -0.32, -0.2)), tgt: CAN.clone().add(V(-0.08, -0.05, 0)), fov: 36 },
        { t: z + 0.15, pos: CAN.clone().add(V(-0.14, -0.29, -0.16)), tgt: CAN.clone().add(V(-0.08, -0.05, 0)), fov: 36, ease: Easing.out(Easing.cubic) },
      ], 0.006);
    case "explode": {
      const main = path([{ t: a - 0.2, pos: CAN.clone().add(V(0.15, -0.15, -0.6)), tgt: CAN }]);
      const ex = exT(b);
      return (t: number): Pose => orbitBlend({ ...main(t), fov: 44 }, t, ex, CAN.clone(), { radius: 0.74, startAngle: Math.PI + 0.45, sweep: -2.4, height: -0.08, lift: 0.12 });
    }
    case "heat":
      return path([
        { t: a - 0.15, pos: CAN.clone().add(V(-0.3, -0.36, -0.28)), tgt: CAN, fov: 38 },
        { t: z + 0.15, pos: CAN.clone().add(V(-0.12, -0.32, -0.22)), tgt: CAN.clone().add(V(0, -0.02, 0)), fov: 36, ease: Easing.out(Easing.cubic) },
      ], 0.008);
    case "bag":
      return path([
        { t: a, pos: V(0.5, 1.12, ROW_Z - 0.5), tgt: V(0.95, 0.96, ROW_Z - 0.22), fov: 50 },
        { t: z + 0.15, pos: V(0.58, 1.08, ROW_Z - 0.48), tgt: V(0.95, 0.95, ROW_Z - 0.22), fov: 48, ease: lin },
      ], 0.01);
    case "descent":
      // beside our airliner, gently nose-down over the clouds (calm)
      return path([
        { t: a - 0.15, pos: V(24, 4, 34), tgt: V(0, 0, 0), fov: 40 },
        { t: z + 0.15, pos: V(14, 2, 32), tgt: V(-2, -0.5, 0), fov: 40, ease: lin },
      ], 0.1);
    case "payoff":
    default:
      // from the can (made here) tilting down to the seat below it
      return path([
        { t: a - 0.15, pos: CAN.clone().add(V(-0.25, -0.4, -0.3)), tgt: CAN, fov: 40 },
        { t: b.made, pos: V(0.45, 1.45, ROW_Z - 0.45), tgt: V(0.95, 1.2, ROW_Z - 0.05), fov: 48, ease: Easing.inOut(Easing.cubic) },
        { t: b.end - 0.55, pos: V(0.3, 1.38, ROW_Z - 0.6), tgt: V(1.0, 1.15, ROW_Z - 0.05), fov: 50, ease: Easing.inOut(Easing.sin) },
      ], 0.015);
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
  // the drop: door pops at frame 1, masks fall with a springy bounce
  const door = prog(t, -0.15, 0.2, Easing.out(Easing.cubic));
  const drop = prog(t, -0.1, 0.75, Easing.out(Easing.elastic(1.2)));
  const pull = prog(t, b.pull + 0.3, b.pin - 0.05, Easing.inOut(Easing.cubic));
  const pinOut = prog(t, b.pin - 0.1, b.pin + 0.25, Easing.out(Easing.back(1.6)));
  const glow = prog(t, b.fires, b.fires + 0.6) * 0.9;
  const bag = 0.12;
  const st = (w: World): CabinState =>
    w === "loop" ? { drop: 0, door: 0, pull: 0, pinOut: 0, glow: 0, bag } : { drop, door, pull, pinOut: w === "explode" ? 0 : pinOut, glow: w === "heat" || w === "payoff" ? glow : 0, bag, isolate: w === "explode" };
  const render = (w: World) => {
    if (w === "react") return <React2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    if (w === "timer") return <Timer2D t={t} b={b} a={span(w)[0]} z={span(w)[1]} />;
    if (w === "descent")
      return (
        <SceneCanvas pose={poses[w]!} env={0.5}>
          <Descent t={t} a={span(w)[0]} />
        </SceneCanvas>
      );
    return (
      <SceneCanvas pose={poses[w]!} env={0.4}>
        <Cabin t={t} b={b} s={st(w)} />
      </SceneCanvas>
    );
  };
  return <CutScene t={t} segs={segs} render={render} bg="#F4EFE6" />;
};

/** the bag "still flowing" tick and the descent altitude pill, as 2D overlays */
const Overlays: React.FC<{ t: number; b: B }> = ({ t, b }) => {
  const k = prog(t, b.bag + 0.5, b.bag + 0.9, Easing.out(Easing.back(1.6))) * (1 - prog(t, b.minutes - 0.3, b.minutes - 0.1));
  const d = prog(t, b.whileW + 0.2, b.whileW + 0.6, Easing.out(Easing.back(1.6))) * (1 - prog(t, b.payoff - 0.3, b.payoff - 0.1));
  const alt = Math.round(30000 - 20000 * prog(t, b.whileW, b.payoff - 0.2, Easing.inOut(Easing.sin)));
  return (
    <>
      {k > 0 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1300, textAlign: "center", opacity: Math.min(1, k), scale: String(0.75 + 0.25 * k) }}>
          <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 50, color: "#FFFFFF", background: "#2BB673", padding: "10px 30px", borderRadius: 40 }}>✓ oxygen still flowing</span>
        </div>
      ) : null}
      {d > 0 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1300, textAlign: "center", opacity: Math.min(1, d), scale: String(0.75 + 0.25 * d) }}>
          <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 54, color: C.midnight, background: "#FFFFFF", padding: "10px 30px", borderRadius: 40, boxShadow: "0 10px 26px rgba(14,21,48,0.2)" }}>
            {alt.toLocaleString("en-US")} ft → 10,000 ft
          </span>
        </div>
      ) : null}
    </>
  );
};

export const OxygenMasks: React.FC<ExplainerProps> = (props) => {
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
  const toWorld = (local: THREE.Vector3) => local.clone().add(CAN);
  const labels: PinnedLabel[] = [
    { from: b.hint + 0.35, to: b.sting, text: "oxygen generator", at: () => CAN.clone().add(V(0, -0.03, 0)), accent: true },
    ...explodeLabels(canParts(0, 0), ex, toWorld),
    { from: b.normal + 0.15, to: b.bag - 0.15, text: "warm: normal", at: () => CAN.clone().add(V(0.02, -0.035, -0.01)), accent: true },
  ];
  return (
    <Explainer
      {...props}
      scene={<Scene b={b} poses={P} />}
      pose={main}
      hook={["This mask gives you oxygen.", "But there's no [tank]."]}
      question={["", ""]}
      labels={labels}
      extras={(t) => <Overlays t={t} b={b} />}
    />
  );
};
