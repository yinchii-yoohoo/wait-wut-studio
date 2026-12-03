// Stylised twin-engine airliner built in code, with real narrow-body
// proportions (A320-class: length 37.6 m, fuselage Ø 3.95 m, span 35.8 m,
// 25° sweep, 5° dihedral). Scale: 1 unit ≈ 2.6 m. Nose points to +x.
// No real airline livery: white body, navy belly, orange tail (brand colours).
import React, { useMemo } from "react";
import * as THREE from "three";
import { C } from "../brand/brand";

const R = 0.75; // fuselage radius
const NOSE_X = 7.15;
const TAIL_X = -7.15;
const CYL_FRONT = 4.6; // where the nose taper starts
const CYL_BACK = -3.3; // where the tail cone starts

export const AIRLINER = { radius: R, windowY: 0.2, windowXs: [] as number[] };
for (let x = -2.9; x <= 3.9; x += 0.3) AIRLINER.windowXs.push(+x.toFixed(2));

// radius and centre-line height of the fuselage at a given x
export const fuselageAt = (x: number) => {
  if (x > CYL_FRONT) {
    const k = (x - CYL_FRONT) / (NOSE_X - CYL_FRONT);
    return { r: R * Math.pow(Math.max(0, 1 - k * k), 0.55), y: -0.12 * k * k };
  }
  if (x < CYL_BACK) {
    const k = (CYL_BACK - x) / (CYL_BACK - TAIL_X);
    return { r: R * (1 - 0.82 * Math.pow(k, 1.3)), y: 0.42 * k * k };
  }
  return { r: R, y: 0 };
};

const fuselageGeometry = () => {
  const xs: number[] = [];
  for (let i = 0; i <= 140; i++) xs.push(TAIL_X + ((NOSE_X - TAIL_X) * i) / 140);
  const seg = 56;
  const pos: number[] = [];
  const idx: number[] = [];
  const uv: number[] = [];
  xs.forEach((x) => {
    const { r, y } = fuselageAt(x);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push(x, y + Math.cos(a) * r, Math.sin(a) * r);
      uv.push((x - TAIL_X) / (NOSE_X - TAIL_X), j / seg);
    }
  });
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// lofted wing / tail surface with a NACA-style airfoil section
type Loft = { span: number; root: number; tip: number; sweep: number; dihedral: number; thick: number; vertical?: boolean };
const loftGeometry = ({ span, root, tip, sweep, dihedral, thick, vertical }: Loft) => {
  const N = 16;
  const M = 24;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const chord = root + (tip - root) * s;
    const le = -sweep * s;
    const lift = Math.tan(THREE.MathUtils.degToRad(dihedral)) * span * s;
    for (let side = 0; side < 2; side++)
      for (let k = 0; k <= M; k++) {
        const u = side === 0 ? k / M : 1 - k / M;
        const xc = 1 - Math.cos((u * Math.PI) / 2);
        const half = thick * chord * 5 * (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
        const x = le - xc * chord;
        const t = (side === 0 ? 1 : -1) * half;
        if (vertical) pos.push(x, span * s, t);
        else pos.push(x, lift + t, span * s);
        // u = along the span, v = chord position (0..0.5 upper LE->TE, 0.5..1 lower TE->LE)
        uv.push(s, side === 0 ? xc * 0.5 : 1 - xc * 0.5);
      }
  }
  const ring = 2 * (M + 1);
  for (let i = 0; i < N; i++)
    for (let k = 0; k < ring - 1; k++) {
      const a = i * ring + k;
      const b = a + ring;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

const nacelleGeometry = () => {
  const pts = [
    [0.4, 0.0],
    [0.455, 0.05],
    [0.47, 0.25],
    [0.46, 0.9],
    [0.4, 1.45],
    [0.33, 1.7],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 48);
  g.rotateZ(Math.PI / 2); // axis along -x from the intake
  return g;
};

const windowShape = (() => {
  const s = new THREE.Shape();
  const w = 0.11;
  const h = 0.16;
  const r = 0.05;
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
})();


// ---- painted detail (drawn on canvases, so it stays crisp and costs no geometry)
const LEN = NOSE_X - TAIL_X;
const canvasTexture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const FW = 4096;
const FH = 1024;
// world (x, y) on the right (+z) or left (-z) side -> canvas pixels
const fusePx = (x: number, y: number, side: 1 | -1) => {
  const f = fuselageAt(x);
  const a = Math.acos(THREE.MathUtils.clamp((y - f.y) / f.r, -1, 1));
  const v = side > 0 ? a / (Math.PI * 2) : 1 - a / (Math.PI * 2);
  return [((x - TAIL_X) / LEN) * FW, v * FH];
};
const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
// a rectangle given in world units (centre x, centre y, width, height) on one side
const worldRect = (ctx: CanvasRenderingContext2D, side: 1 | -1, cx: number, cy: number, w: number, h: number, rFrac = 0.3) => {
  const [x0, yTop] = fusePx(cx - w / 2, cy + h / 2, side);
  const [x1, yBot] = fusePx(cx + w / 2, cy - h / 2, side);
  const top = Math.min(yTop, yBot);
  const hh = Math.abs(yBot - yTop);
  roundRect(ctx, x0, top, x1 - x0, hh, Math.min(x1 - x0, hh) * rFrac);
};

export const DOORS = [
  { x: 5.05, y: 0.08, w: 0.31, h: 0.72 }, // front passenger door
  { x: -3.55, y: 0.1, w: 0.3, h: 0.7 }, // rear passenger door
  { x: 0.7, y: 0.15, w: 0.2, h: 0.4 }, // over-wing exits
  { x: 1.0, y: 0.15, w: 0.2, h: 0.4 },
];

const fuselageTexture = () =>
  canvasTexture(FW, FH, (ctx) => {
    ctx.fillStyle = "#F7F7F4";
    ctx.fillRect(0, 0, FW, FH);
    // skin panels: faint frame seams and lap joints
    ctx.strokeStyle = "rgba(20,30,50,0.06)";
    ctx.lineWidth = 2;
    for (let x = -6.4; x < 6.6; x += 0.53) {
      const px = ((x - TAIL_X) / LEN) * FW;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, FH);
      ctx.stroke();
    }
    for (const v of [0.06, 0.16, 0.3, 0.7, 0.84, 0.94]) {
      ctx.beginPath();
      ctx.moveTo(0, v * FH);
      ctx.lineTo(FW, v * FH);
      ctx.stroke();
    }
    for (const side of [1, -1] as const) {
      // orange cheatline under the windows (brand colour, not a real airline)
      ctx.fillStyle = "#FF4F28";
      ctx.beginPath();
      const a = fusePx(-3.6, -0.06, side);
      const b = fusePx(5.7, -0.06, side);
      const c = fusePx(5.7, -0.12, side);
      const d = fusePx(-3.6, -0.12, side);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0] + 18, c[1]);
      ctx.lineTo(d[0] - 40, d[1]);
      ctx.closePath();
      ctx.fill();
      // window surrounds (the glass itself is a separate mesh on top)
      for (const x of AIRLINER.windowXs) {
        ctx.fillStyle = "#D5DAE2";
        worldRect(ctx, side, x, AIRLINER.windowY, 0.16, 0.22, 0.45);
        ctx.fill();
        ctx.strokeStyle = "rgba(20,30,50,0.18)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // doors and exits: a thin seam with rounded corners and a handle
      for (const dr of DOORS) {
        ctx.strokeStyle = "#AEB4BE";
        ctx.lineWidth = 4;
        worldRect(ctx, side, dr.x, dr.y, dr.w, dr.h, 0.25);
        ctx.stroke();
        ctx.fillStyle = "#AEB4BE";
        const [hx, hy] = fusePx(dr.x + side * dr.w * 0.28, dr.y - dr.h * 0.05, side);
        ctx.fillRect(hx - 9, hy - 3, 18, 6);
      }
    }
  });

// wing / stabiliser / fin skin: leading-edge band, flaps, ailerons, spoilers
const surfaceTexture = (base: string, line: string, edge: string, moving: number) =>
  canvasTexture(1024, 512, (ctx) => {
    const W = 1024;
    const H = 512;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H * 0.025);
    ctx.fillRect(0, H * 0.975, W, H * 0.025);
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    const seg = (u0: number, u1: number, v: number) => {
      ctx.beginPath();
      ctx.moveTo(u0 * W, v * H);
      ctx.lineTo(u1 * W, v * H);
      ctx.stroke();
    };
    const cut = (u: number, v0: number, v1: number) => {
      ctx.beginPath();
      ctx.moveTo(u * W, v0 * H);
      ctx.lineTo(u * W, v1 * H);
      ctx.stroke();
    };
    const vUp = moving * 0.5;
    const vLo = 1 - moving * 0.5;
    // hinge line of the moving surface (flaps + ailerons / elevator / rudder)
    seg(0.04, 0.92, vUp);
    seg(0.04, 0.92, vLo);
    for (const u of [0.04, 0.4, 0.72, 0.92]) {
      cut(u, vUp, 0.5);
      cut(u, 0.5, vLo);
    }
    if (moving > 0.7) {
      // spoiler panels on the upper surface, ahead of the flaps
      const v = vUp - 0.07;
      seg(0.1, 0.68, v);
      for (let u = 0.1; u <= 0.681; u += 0.0967) cut(u, v, vUp);
    }
  });

const pylonGeometry = () => {
  const sh = new THREE.Shape();
  sh.moveTo(0.15, 0.4);
  sh.lineTo(-1.1, 0.4);
  sh.quadraticCurveTo(-1.6, 0.45, -1.95, 0.64);
  sh.lineTo(-0.95, 0.68);
  sh.quadraticCurveTo(-0.3, 0.6, 0.15, 0.4);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 4, curveSegments: 16 });
  g.translate(0, 0, -0.04);
  return g;
};

const BELLY_CLIP = [new THREE.Plane(new THREE.Vector3(0, -1, 0), -0.36)];

export const Airliner: React.FC<{ highlightWindow?: number; glow?: number }> = ({ highlightWindow = -1, glow = 0 }) => {
  const g = useMemo(
    () => ({
      body: fuselageGeometry(),
      wing: loftGeometry({ span: 6.1, root: 2.35, tip: 0.6, sweep: 2.9, dihedral: 5, thick: 0.13 }),
      winglet: loftGeometry({ span: 0.75, root: 0.55, tip: 0.22, sweep: 0.45, dihedral: 0, thick: 0.1, vertical: true }),
      stab: loftGeometry({ span: 2.4, root: 1.35, tip: 0.5, sweep: 1.3, dihedral: 4, thick: 0.1 }),
      fin: loftGeometry({ span: 2.3, root: 2.2, tip: 0.85, sweep: 1.75, dihedral: 0, thick: 0.1, vertical: true }),
      nacelle: nacelleGeometry(),
      win: new THREE.ShapeGeometry(windowShape, 8),
      pylon: pylonGeometry(),
      skin: fuselageTexture(),
      wingSkin: surfaceTexture("#E9EBEF", "#B9BFC9", "#C9CED6", 0.75),
      stabSkin: surfaceTexture("#E9EBEF", "#B9BFC9", "#C9CED6", 0.7),
      finSkin: surfaceTexture("#FF4F28", "#D63A14", "#FF6A48", 0.68),
    }),
    [],
  );
  const paint = (color: string, rough = 0.32, map?: THREE.Texture) => (
    <meshPhysicalMaterial color={map ? "#FFFFFF" : color} map={map} roughness={rough} metalness={0.05} clearcoat={0.6} clearcoatRoughness={0.25} side={THREE.DoubleSide} />
  );
  const tan5w = Math.tan(THREE.MathUtils.degToRad(5));
  // flap-track fairings ("canoes") under the wing trailing edge
  const canoes = [0.13, 0.42, 0.61, 0.79].map((s) => {
    const chord = 2.35 - 1.75 * s;
    const te = -2.9 * s - chord;
    return { x: te + 0.02, y: tan5w * 6.1 * s - 0.06, z: 6.1 * s, len: 0.32 + chord * 0.12 };
  });
  const winZ = (x: number) => {
    const f = fuselageAt(x);
    const dy = AIRLINER.windowY - f.y;
    return Math.sqrt(Math.max(0, f.r * f.r - dy * dy)) + 0.004;
  };
  const ck = fuselageAt(6.3);
  const tan5 = Math.tan(THREE.MathUtils.degToRad(5));
  return (
    <group>
      <mesh geometry={g.body}>{paint("#F7F7F4", 0.3, g.skin)}</mesh>
      {/* navy belly: a slightly larger shell, clipped to the lower part */}
      <mesh geometry={g.body} scale={[1, 1.006, 1.006]}>
        <meshPhysicalMaterial color={C.navy} roughness={0.35} clearcoat={0.6} clippingPlanes={BELLY_CLIP} side={THREE.DoubleSide} />
      </mesh>
      {/* cockpit windows */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[6.3, ck.y + 0.27, s * ck.r * 0.84]} rotation={[0, s * 1.0, 0]}>
          <planeGeometry args={[0.36, 0.13]} />
          <meshStandardMaterial color="#14203F" roughness={0.05} metalness={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* passenger windows */}
      {AIRLINER.windowXs.map((x, i) =>
        [-1, 1].map((s) => {
          const on = i === highlightWindow && s > 0;
          return (
            <mesh key={`${i}${s}`} geometry={g.win} position={[x, AIRLINER.windowY, s * winZ(x)]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
              <meshPhysicalMaterial color={on ? C.orange : "#22345A"} emissive={C.orange} emissiveIntensity={on ? glow : 0} roughness={0.05} metalness={0.3} clearcoat={1} clearcoatRoughness={0.05} />
            </mesh>
          );
        }),
      )}
      {/* belly fairing */}
      <mesh position={[0.6, -0.6, 0]} scale={[2.3, 0.3, 0.7]}>
        <sphereGeometry args={[1, 40, 24]} />
        {paint(C.navy, 0.35)}
      </mesh>
      {/* wings, winglets, engines, stabilisers: both sides */}
      {[1, -1].map((s) => (
        <group key={s} scale={[1, 1, s]}>
          <group position={[1.75, -0.45, 0.55]}>
            <mesh geometry={g.wing}>{paint("#E9EBEF", 0.4, g.wingSkin)}</mesh>
            {canoes.map((c, k) => (
              <mesh key={k} position={[c.x, c.y, c.z]} scale={[c.len, 0.065, 0.055]}>
                <sphereGeometry args={[1, 24, 12]} />
                {paint("#E3E6EB", 0.4)}
              </mesh>
            ))}
          </group>
          <mesh geometry={g.winglet} position={[1.75 - 2.9 - 0.02, -0.45 + tan5 * 6.1, 0.55 + 6.1]}>
            {paint(C.orange)}
          </mesh>
          <group position={[2.0, -1.0, 2.2]}>
            <mesh geometry={g.nacelle} position={[0.55, 0, 0]}>
              {paint(C.navy, 0.3)}
            </mesh>
            <mesh position={[0.52, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[0.41, 48]} />
              <meshStandardMaterial color="#1A2238" roughness={0.6} metalness={0.4} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0.58, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.12, 0.22, 24]} />
              <meshStandardMaterial color="#C9CCD6" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0.555, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <ringGeometry args={[0.395, 0.46, 48]} />
              <meshStandardMaterial color="#D9DCE3" metalness={0.85} roughness={0.2} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={g.pylon}>{paint("#EEF0F3", 0.38)}</mesh>
            {/* exhaust: dark nozzle and a metal plug cone */}
            <mesh position={[-1.14, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[0.325, 40]} />
              <meshStandardMaterial color="#1A2238" roughness={0.7} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[-1.32, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.19, 0.38, 32]} />
              <meshStandardMaterial color="#9EA4B0" metalness={0.85} roughness={0.3} />
            </mesh>
          </group>
          <mesh geometry={g.stab} position={[-5.1, 0.32, 0.12]}>
            {paint("#E9EBEF", 0.4, g.stabSkin)}
          </mesh>
        </group>
      ))}
      <mesh geometry={g.fin} position={[-4.55, 0.55, 0]}>
        {paint(C.orange, 0.32, g.finSkin)}
      </mesh>
      {/* APU exhaust at the tail tip */}
      <mesh position={[TAIL_X - 0.02, fuselageAt(TAIL_X).y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.08, 0.08, 20]} />
        <meshStandardMaterial color="#5A6070" metalness={0.7} roughness={0.4} />
      </mesh>
    </group>
  );
};
