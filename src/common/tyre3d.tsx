// A realistic car tyre on an alloy wheel, built to 235/40 R19 (the hatchback's size), in metres.
// Local axes: the axle runs along Z, the outer (show) sidewall faces +Z, up is +Y. Roll it by rotating about Z.
// Parts: carcass (sidewalls + the under-tread), a separate tread cap with four grooves and cross sipes (so it can peel
// off: tread separation), two steel belts and the cracks between them (seen when `xray` > 0), moulded sidewall lettering,
// the DOT code patch with the date oval ("4820" = week 48 of 2020) that can glow, and a 10-spoke rim with a brake disc.
import React, { useMemo } from "react";
import * as THREE from "three";

export const TYRE = {
  R: 0.3353, // outer radius
  rim: 0.2413, // 19 in / 2
  width: 0.235,
  tread: 0.012, // tread cap thickness
};

let seed = 4820;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// ---------- the cross-section (r, z), outboard side is +z ----------
const sidewall = (side: 1 | -1): [number, number][] => {
  const p: [number, number][] = [
    [0.244, 0.103],
    [0.252, 0.109],
    [0.266, 0.1145],
    [0.282, 0.117],
    [0.298, 0.1165],
    [0.311, 0.1135],
    [0.32, 0.108],
    [0.3265, 0.1],
    [0.3305, 0.092],
  ];
  return p.map(([r, z]) => [r, z * side]);
};
const R0 = TYRE.R - TYRE.tread; // under-tread radius (top of the belts)
const carcassProfile = (): THREE.Vector2[] => {
  const inb = sidewall(-1);
  const outb = sidewall(1).reverse();
  const pts: [number, number][] = [...inb, [R0 + 0.002, -0.088], [R0, -0.075], [R0, 0.075], [R0 + 0.002, 0.088], ...outb];
  // lathe revolves (x=r, y=h) about Y; we rotate Y->Z afterwards
  return pts.map(([r, z]) => new THREE.Vector2(r, z));
};
// tread cap: shoulder to shoulder with four circumferential grooves 8 mm deep
const GROOVES = [-0.052, -0.018, 0.018, 0.052];
const capProfile = (): THREE.Vector2[] => {
  const R = TYRE.R;
  const pts: [number, number][] = [
    [R0 + 0.002, -0.088],
    [R - 0.004, -0.087],
    [R - 0.001, -0.082],
    [R, -0.076],
  ];
  for (const g of GROOVES) {
    pts.push([R, g - 0.006], [R - 0.008, g - 0.005], [R - 0.008, g + 0.005], [R, g + 0.006]);
  }
  pts.push([R, 0.076], [R - 0.001, 0.082], [R - 0.004, 0.087], [R0 + 0.002, 0.088]);
  return pts.map(([r, z]) => new THREE.Vector2(r, z));
};

const lathe = (pts: THREE.Vector2[], seg: number, phiStart = 0, phiLength = Math.PI * 2) => {
  const g = new THREE.LatheGeometry(pts, seg, phiStart, phiLength);
  // lathe: axis Y, angle in XZ. Turn it so the axle is Z.
  g.rotateX(Math.PI / 2);
  return g;
};

// ---------- textures ----------
const RUBBER = "#1C1D20";
/** tread: cross sipes and block edges as a bump map (u around, v across) */
const treadBump = () =>
  canvasTex(
    4096,
    256,
    (g) => {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, 4096, 256);
      const blocks = 72;
      for (let i = 0; i < blocks; i++) {
        const x = (i / blocks) * 4096;
        // lateral grooves in the two shoulder ribs, slanted sipes in the middle ribs
        g.strokeStyle = "#202020";
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 14, 48);
        g.stroke();
        g.beginPath();
        g.moveTo(x + 6, 256);
        g.lineTo(x + 20, 208);
        g.stroke();
        g.lineWidth = 3;
        for (const [y0, y1, dx] of [
          [62, 108, 20],
          [114, 142, -14],
          [148, 194, 20],
        ] as const) {
          g.beginPath();
          g.moveTo(x + 28, y0);
          g.lineTo(x + 28 + dx, y1);
          g.stroke();
        }
      }
      // wear: faint streaks round the tread
      for (let i = 0; i < 400; i++) {
        g.fillStyle = `rgba(${150 + rnd() * 40},${150 + rnd() * 40},${150 + rnd() * 40},0.08)`;
        g.fillRect(rnd() * 4096, rnd() * 256, 40 + rnd() * 200, 1);
      }
    },
    false,
  );
/** sidewall: moulded lettering and ribs; returns colour-ish (raised = a touch lighter) and bump */
const sidewallTex = (pts: THREE.Vector2[], from: number, to: number, words = false) => {
  const H = 1024, W = 8192;
  const n = pts.length - 1;
  const vOf = (r: number) => {
    // find the profile index whose r is closest on the outboard sidewall [from..to]
    let best = from, bd = 1e9;
    for (let i = from; i <= to; i++) {
      const d = Math.abs(pts[i].x - r);
      if (d < bd) (bd = d), (best = i);
    }
    return best / n;
  };
  const vText = vOf(0.296), vRing = vOf(0.268), vRib = vOf(0.32);
  const draw = (g: CanvasRenderingContext2D, raised: string, base: string) => {
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    g.fillStyle = raised;
    // canvas y = (1 - v) * H (textures are flipped)
    const y = (v: number) => (1 - v) * H;
    // a thin ring near the rim and fine ribs near the shoulder
    g.fillRect(0, y(vRing) - 3, W, 6);
    for (let i = 0; i < 4; i++) g.fillRect(0, y(vRib) - 14 + i * 9, W, 3);
    g.font = "700 44px Inter, sans-serif";
    g.textBaseline = "middle";
    const words = ["235/40 R19 96Y", "RADIAL TUBELESS", "M+S", "235/40 R19 96Y", "STEEL BELTED RADIAL", "MAX LOAD 710 KG"];
    words.forEach((w, i) => {
      const x = (i / words.length) * W + 220;
      g.save();
      g.translate(x, y(vText));
      g.scale(words ? -1 : 1, -1); // the lathe's v runs the other way round on the outboard side: un-mirror the letters
      g.fillText(w, 0, 0);
      g.restore();
    });
  };
  const color = canvasTex(W, H, (g) => draw(g, "#2A2B2F", RUBBER));
  const bump = canvasTex(W, H, (g) => draw(g, "#FFFFFF", "#000000"), false);
  return { color, bump };
};

/** the DOT code patch: "DOT 4D7Y ABC2" then the date in an oval. `part` picks what is drawn (for the glow map). */
export type CodePart = "all" | "dot" | "week" | "year";
const dotTex = (code: string, part: CodePart = "all") =>
  canvasTex(
    1600,
    320,
    (g) => {
      g.fillStyle = "#000000";
      g.fillRect(0, 0, 1600, 320);
      g.fillStyle = "#FFFFFF";
      g.strokeStyle = "#FFFFFF";
      g.textBaseline = "middle";
      g.font = "700 96px Inter, sans-serif";
      if (part === "all" || part === "dot") g.fillText("DOT", 40, 160);
      if (part === "all") g.fillText("4D7Y ABC2", 300, 160);
      if (part === "all") {
        g.lineWidth = 12;
        g.beginPath();
        g.ellipse(1300, 160, 230, 118, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.font = "700 150px Inter, sans-serif";
      g.textAlign = "right";
      if (part === "all" || part === "week") g.fillText(code.slice(0, 2), 1296, 166);
      g.textAlign = "left";
      if (part === "all" || part === "year") g.fillText(code.slice(2), 1304, 166);
    },
    false,
  );
/** where along the code (0..1 of the patch, left to right as read) a part sits */
export const CODE_AT: Record<CodePart, number> = { all: 0.8125, dot: 0.09, week: 0.775, year: 0.85 };

/** a patch that hugs the outboard sidewall between radii r0..r1 over the angle a0..a1 (radians, 0 = +X, CCW from +Z) */
const sidewallPatch = (r0: number, r1: number, a0: number, a1: number, lift = 0.0008) => {
  const side = sidewall(1); // (r, z) on the outboard side
  const zAt = (r: number) => {
    for (let i = 0; i < side.length - 1; i++) {
      const [ra, za] = side[i], [rb, zb] = side[i + 1];
      if ((r >= ra && r <= rb) || (r <= ra && r >= rb)) return za + ((r - ra) / (rb - ra)) * (zb - za);
    }
    return side[side.length - 1][1];
  };
  const nu = 48, nv = 12;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      const a = a0 + (a1 - a0) * u, r = r0 + (r1 - r0) * v;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, zAt(r) + lift);
      uv.push(1 - u, v);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
/** where the DOT patch sits (angle, metres), so cameras and labels can find the date oval */
export const DOT_AT = { a0: 0.35, a1: 0.7, r0: 0.279, r1: 0.302 }; // about 2 o'clock, clear of the wheel arch
export const dotOvalPoint = (f = 0.8125) => {
  // canvas fraction f along the code -> angle (the patch's u runs a0 -> a1 reversed)
  const a = DOT_AT.a1 - f * (DOT_AT.a1 - DOT_AT.a0);
  const r = (DOT_AT.r0 + DOT_AT.r1) / 2;
  return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.117);
};

// ---------- the rim ----------
const Rim: React.FC<{ mat: THREE.Material; dark: THREE.Material; disc: THREE.Material; caliper: THREE.Material; blur?: number }> = ({ mat, dark, disc, caliper, blur = 0 }) => {
  // at speed the spokes smear into a disc: several faint copies over the angle turned during one exposure
  const ghost = useMemo(() => {
    const m = (mat as THREE.MeshStandardMaterial).clone();
    m.transparent = true;
    m.depthWrite = false;
    return m;
  }, [mat]);
  const N = blur > 0.05 ? 9 : 0;
  ghost.opacity = Math.min(1, 2.2 / Math.max(1, N));
  const g = useMemo(() => {
    const barrel = lathe(
      [
        [0.236, -0.108],
        [0.246, -0.106],
        [0.243, -0.098],
        [0.232, -0.09],
        [0.232, 0.08],
        [0.243, 0.092],
        [0.247, 0.102],
        [0.241, 0.107],
        [0.236, 0.104],
      ].map(([r, z]) => new THREE.Vector2(r, z)),
      96,
    );
    // one spoke: wide at the lip, narrow at the hub, curved out (concave face)
    const s = new THREE.Shape();
    s.moveTo(-0.012, 0.06);
    s.quadraticCurveTo(-0.016, 0.15, -0.03, 0.232);
    s.lineTo(0.03, 0.232);
    s.quadraticCurveTo(0.016, 0.15, 0.012, 0.06);
    s.closePath();
    const spoke = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 12 });
    // dish the spoke: push the outer end back
    const p = spoke.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setZ(i, p.getZ(i) - ((y - 0.06) / 0.17) * 0.03 + 0.07);
    }
    spoke.computeVertexNormals();
    const hub = new THREE.CylinderGeometry(0.075, 0.08, 0.03, 48);
    hub.rotateX(Math.PI / 2);
    hub.translate(0, 0, 0.088);
    const discG = new THREE.CylinderGeometry(0.17, 0.17, 0.028, 64);
    discG.rotateX(Math.PI / 2);
    discG.translate(0, 0, -0.02);
    return { barrel, spoke, hub, discG };
  }, []);
  return (
    <group>
      <mesh geometry={g.barrel} material={mat} castShadow />
      {new Array(10).fill(0).map((_, i) =>
        N === 0 ? (
          <mesh key={i} geometry={g.spoke} material={mat} rotation={[0, 0, (i / 10) * Math.PI * 2]} castShadow />
        ) : (
          new Array(N).fill(0).map((__, j) => (
            <mesh key={`${i}-${j}`} geometry={g.spoke} material={ghost} rotation={[0, 0, (i / 10) * Math.PI * 2 + (j / (N - 1) - 0.5) * blur * 1.3]} />
          ))
        ),
      )}
      <mesh geometry={g.hub} material={mat} />
      {new Array(5).fill(0).map((_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh key={`n${i}`} position={[Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.106]} rotation={[Math.PI / 2, 0, 0]} material={dark}>
            <cylinderGeometry args={[0.009, 0.009, 0.012, 6]} />
          </mesh>
        );
      })}
      <mesh position={[0, 0, 0.105]} material={dark}>
        <circleGeometry args={[0.03, 32]} />
      </mesh>
      <mesh geometry={g.discG} material={disc} />
      <mesh position={[0.12, 0.08, 0.0]} rotation={[0, 0, -0.6]} material={caliper}>
        <boxGeometry args={[0.08, 0.14, 0.06]} />
      </mesh>
    </group>
  );
};

// ---------- the tyre ----------
export type TyreProps = {
  /** 0..1 the tread cap tearing off (tread separation) */
  peel?: number;
  /** seconds, for the flapping strip */
  t?: number;
  /** 0..1 see-through rubber: belts and cracks show */
  xray?: number;
  /** 0..1 cracks spreading between the belts */
  cracks?: number;
  /** 0..1 the date oval catches the light */
  dateGlow?: number;
  /** cheap version for racks: no lettering, no belts, 64 segments */
  simple?: boolean;
  /** hide the rim (a loose tyre) */
  noRim?: boolean;
  /** 0..1 dust on the rubber (old stock) */
  dust?: number;
  /** the four-digit date code in the oval (week, year) */
  code?: string;
  /** wheel turn (radians about Z) for everything except a peeling tread, which stays hanging off the back */
  spin?: number;
  /** which part of the DOT code glows with dateGlow */
  glowPart?: CodePart;
  /** 0..1 motion blur of the spinning rim (1 = about 100 km/h) */
  blur?: number;
  /** side-wall words the right way round (found mirrored 25 Dec; older clips keep what they had) */
  wordsRight?: boolean;
};

export const Tyre3D: React.FC<TyreProps> = ({ peel = 0, t = 0, xray = 0, cracks = 0, dateGlow = 0, simple = false, noRim = false, dust = 0, code = "4820", spin = 0, glowPart = "all", blur = 0, wordsRight = false }) => {
  const seg = simple ? 64 : 240;
  const base = useMemo(() => {
    const cp = carcassProfile();
    const carcass = lathe(cp, seg);
    const nIn = sidewall(-1).length;
    const outFrom = cp.length - sidewall(1).length, outTo = cp.length - 1;
    const sw = simple ? null : sidewallTex(cp, outFrom, outTo, wordsRight);
    const tb = simple ? null : treadBump();
    if (tb) tb.repeat.set(1, 1);
    const rubber = new THREE.MeshStandardMaterial({
      color: RUBBER,
      roughness: 0.82,
      metalness: 0,
      map: sw?.color ?? null,
      bumpMap: sw?.bump ?? null,
      bumpScale: 1.4,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: "#1E1F22", roughness: 0.9, bumpMap: tb, bumpScale: 2.2 });
    const belt = new THREE.MeshStandardMaterial({
      map: canvasTex(2048, 128, (g) => {
        g.fillStyle = "#6E7279";
        g.fillRect(0, 0, 2048, 128);
        g.strokeStyle = "#B9BEC6";
        g.lineWidth = 2;
        for (let x = -200; x < 2248; x += 7) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x + 90, 128);
          g.stroke();
        }
      }),
      metalness: 0.85,
      roughness: 0.35,
    });
    const beltG = new THREE.CylinderGeometry(R0 - 0.002, R0 - 0.002, 0.19, seg, 1, true);
    beltG.rotateX(Math.PI / 2);
    const beltG2 = new THREE.CylinderGeometry(R0 - 0.005, R0 - 0.005, 0.18, seg, 1, true);
    beltG2.rotateX(Math.PI / 2);
    const rim = new THREE.MeshStandardMaterial({ color: "#C9CDD3", metalness: 1, roughness: 0.22 });
    const dark = new THREE.MeshStandardMaterial({ color: "#2B2E33", metalness: 0.7, roughness: 0.4 });
    const disc = new THREE.MeshStandardMaterial({ color: "#7D7F84", metalness: 0.9, roughness: 0.45 });
    const caliper = new THREE.MeshStandardMaterial({ color: "#3A3D44", metalness: 0.4, roughness: 0.5 });
    const dotPatch = simple ? null : sidewallPatch(DOT_AT.r0, DOT_AT.r1, DOT_AT.a0, DOT_AT.a1);
    const dotBump = simple ? null : dotTex(code);
    const dotMat = simple
      ? null
      : new THREE.MeshStandardMaterial({
          color: RUBBER,
          roughness: 0.78,
          bumpMap: dotBump,
          bumpScale: 2.5,
          emissive: new THREE.Color("#FFB070"),
          emissiveMap: dotBump, // swapped per part below
          emissiveIntensity: 0,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
    return { carcass, rubber, capMat, belt, beltG, beltG2, rim, dark, disc, caliper, dotPatch, dotMat, nIn };
  }, [seg, simple, code, wordsRight]);

  // the tread cap, minus the peeled arc
  const peelArc = peel * 2.0; // radians of bare belt at full peel (about 0.67 m)
  const cap = useMemo(() => {
    const prof = capProfile();
    // keep the bump texture running around the full tyre: lathe uv u goes 0..1 over phiLength
    return lathe(prof, simple ? 64 : 240, peelArc, Math.PI * 2 - peelArc);
  }, [peelArc, simple]);
  useMemo(() => {
    const tb = base.capMat.bumpMap;
    if (tb) {
      tb.repeat.set(1 - peelArc / (Math.PI * 2), 1);
    }
  }, [base, peelArc]);

  // the torn strip (tread separation): the tread and its top belt tear off as one band, hanging from the back of the
  // tyre and thrashing along the road. Outer face = tread blocks, inner face = bare steel cords, ragged edges, a frayed
  // end. Tyre-local and not spinning: the root sits at ROOT (rear, a little below the axle); the bare arc is above it.
  const ROOT = 3.75; // radians in the wheel plane (0 = forward), about 215 deg
  const stripMats = useMemo(() => {
    if (simple) return null;
    const tb2 = treadBump();
    return [
      new THREE.MeshStandardMaterial({ color: "#1E1F22", roughness: 0.92, bumpMap: tb2, bumpScale: 2.6, side: THREE.DoubleSide }),
      base.belt,
      new THREE.MeshStandardMaterial({ color: "#2A2A2C", roughness: 1 }),
    ];
  }, [simple, base]);
  const strip = useMemo(() => {
    if (peel <= 0.001 || simple) return null;
    const L = Math.max(0.05, peel * 0.95); // metres of loose tread band
    const N = 64;
    const th = TYRE.tread + 0.003;
    const pos: number[] = [], uv: number[] = [];
    const root = new THREE.Vector3(Math.cos(ROOT) * TYRE.R, Math.sin(ROOT) * TYRE.R, 0);
    const back = new THREE.Vector3(-Math.sin(ROOT), Math.cos(ROOT), 0).negate(); // tangent, round the wheel backwards
    const pts: THREE.Vector3[] = [];
    const ground = -TYRE.R + 0.006;
    for (let i = 0; i <= N; i++) {
      const s = i / N, d = s * L;
      // leaves along the tangent, bends back and down onto the road, and whips: a wave running down its length
      const p = root.clone().addScaledVector(back, Math.min(d, 0.12));
      const rest = Math.max(0, d - 0.12);
      p.x -= rest * 0.95;
      p.y -= rest * 0.35;
      const wave = Math.sin(t * 26 - s * 11) * (0.03 + 0.16 * s * s) + Math.sin(t * 41 - s * 17) * 0.025 * s;
      p.y += wave;
      p.z += Math.sin(t * 15 - s * 7) * 0.07 * s;
      // it slaps the road and bounces off it
      if (p.y < ground) p.y = ground + (ground - p.y) * 0.25;
      pts.push(p);
    }
    const halfW = (s: number) => 0.088 * (1 - 0.35 * s * s) + 0.009 * Math.sin(s * 47 + 1.3) * s + 0.006 * Math.sin(s * 113) * s;
    const twist = (s: number) => Math.sin(t * 19 - s * 9) * 0.9 * s;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const p = pts[i];
      const tg = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      const across = new THREE.Vector3(0, 0, 1).applyAxisAngle(tg, twist(s));
      const up = across.clone().cross(tg).normalize().negate();
      const hw = halfW(s);
      // 4 verts per row: outer L, outer R, inner L, inner R
      for (const [sz, so] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ] as const) {
        const ragged = sz * hw * (so ? 0.97 : 1);
        const q = p.clone().addScaledVector(across, ragged).addScaledVector(up, -so * th);
        pos.push(q.x, q.y, q.z);
        uv.push(((s * L) / (2 * Math.PI * TYRE.R)) * 1.0, (sz + 1) / 2);
      }
    }
    const outer: number[] = [], inner: number[] = [], edge: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = i * 4, b = a + 4;
      outer.push(a, b, a + 1, a + 1, b, b + 1);
      inner.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
      edge.push(a, a + 2, b, a + 2, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex([...outer, ...inner, ...edge]);
    g.addGroup(0, outer.length, 0);
    g.addGroup(outer.length, inner.length, 1);
    g.addGroup(outer.length + inner.length, edge.length, 2);
    g.computeVertexNormals();
    // frayed steel cords sticking out of the torn end
    const end = pts[N], tg = pts[N].clone().sub(pts[N - 4]).normalize();
    const cords: number[] = [];
    for (let k = 0; k < 18; k++) {
      const z = (k / 17 - 0.5) * 0.12;
      const o = end.clone().add(new THREE.Vector3(0, 0, z));
      const len = 0.02 + ((k * 37) % 11) * 0.004;
      const bend = new THREE.Vector3(((k * 13) % 7) * 0.003 - 0.01, ((k * 7) % 5) * 0.004 - 0.008, 0);
      const e = o.clone().addScaledVector(tg, len).add(bend);
      cords.push(o.x, o.y, o.z, e.x, e.y, e.z);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.Float32BufferAttribute(cords, 3));
    return { g, cg };
  }, [peel, t, simple]);

  // cracks between the belt edges, growing with `cracks`
  const crackTex = useMemo(() => {
    if (simple) return null;
    const q = Math.round(cracks * 24) / 24;
    let s2 = 99;
    const r2 = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647);
    return canvasTex(
      4096,
      256,
      (g) => {
        g.clearRect(0, 0, 4096, 256);
        g.strokeStyle = "#FF6A2B";
        g.lineCap = "round";
        const n = 46;
        for (let i = 0; i < n; i++) {
          const show = i / n < q;
          const x = r2() * 4096;
          for (const yc of [26, 230]) {
            let x0 = x, y0 = yc + (r2() - 0.5) * 10;
            g.lineWidth = 6 + r2() * 5;
            g.beginPath();
            g.moveTo(x0, y0);
            const len = (40 + r2() * 160) * (show ? Math.min(1, (q - i / n) * n * 0.5 + 0.3) : 0);
            for (let k = 0; k < 6 && len > 0; k++) {
              x0 += len / 6;
              y0 += (r2() - 0.5) * 14;
              g.lineTo(x0, y0);
            }
            g.stroke();
          }
        }
      },
      true,
    );
  }, [cracks, simple]);

  base.rubber.transparent = xray > 0.01;
  base.rubber.opacity = 1 - 0.78 * xray;
  base.rubber.depthWrite = xray < 0.5;
  base.capMat.transparent = xray > 0.01;
  base.capMat.opacity = 1 - 0.8 * xray;
  base.capMat.depthWrite = xray < 0.5;
  base.rubber.color.set(dust > 0 ? new THREE.Color(RUBBER).lerp(new THREE.Color("#6A6660"), dust * 0.5) : RUBBER);
  const glowMap = useMemo(() => (simple ? null : dotTex(code, glowPart)), [code, glowPart, simple]);
  if (base.dotMat) {
    if (glowMap && base.dotMat.emissiveMap !== glowMap) {
      base.dotMat.emissiveMap = glowMap;
      base.dotMat.needsUpdate = true;
    }
    base.dotMat.emissiveIntensity = dateGlow * 2.2;
    base.dotMat.transparent = xray > 0.01;
    base.dotMat.opacity = 1 - 0.8 * xray;
  }

  // a peeling tread: the bare arc ends at ROOT (the lathe's phi 0 sits at -90 deg in the wheel plane), the strip hangs
  // from there; the rest of the wheel spins under it
  const capTurn = peel > 0.001 ? ROOT - peelArc + Math.PI / 2 : spin;
  return (
    <group>
      <group rotation={[0, 0, capTurn]}>
        <mesh geometry={cap} material={base.capMat} castShadow receiveShadow renderOrder={2} />
      </group>
      {strip && stripMats && (
        <>
          <mesh geometry={strip.g} material={stripMats} castShadow receiveShadow />
          <lineSegments geometry={strip.cg}>
            <lineBasicMaterial color="#6F757C" />
          </lineSegments>
        </>
      )}
      <group rotation={[0, 0, spin]}>
      <mesh geometry={base.carcass} material={base.rubber} castShadow receiveShadow renderOrder={2} />
      {!simple && (
        <>
          {/* steel belts: hidden inside the rubber until the x-ray, and bare where the tread tore off */}
          <mesh geometry={base.beltG} material={base.belt} />
          <mesh geometry={base.beltG2} material={base.belt} rotation={[0, 0, 0.3]} />
          {crackTex && cracks > 0 && (
            <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={3}>
              <cylinderGeometry args={[R0 + 0.0005, R0 + 0.0005, 0.2, 240, 1, true]} />
              <meshBasicMaterial map={crackTex} transparent toneMapped={false} depthTest={xray < 0.5} side={THREE.DoubleSide} />
            </mesh>
          )}
          {base.dotPatch && base.dotMat && <mesh geometry={base.dotPatch} material={base.dotMat} renderOrder={3} />}
        </>
      )}
      {!noRim && <Rim mat={base.rim} dark={base.dark} disc={base.disc} caliper={base.caliper} blur={blur} />}
      </group>
    </group>
  );
};
