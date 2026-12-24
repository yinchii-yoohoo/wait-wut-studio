// The forward cabin of our A320neo (plane door clip, 21 Dec 2026). Built in code to sit inside the realistic
// A320neo exterior (src/common/a320neo.tsx): metres, nose +x, up +y, LEFT side -z. Door L1 (the one we film) spans
// x 13.28-14.28, y 3.81-5.95 on the left wall; door R1 mirrors it on the right. Measured from the model's fuselage at
// x 13.8: centre y 4.26, half-width 1.91 (outer skin). The lining sits 0.13 m inside the skin.
// Owner rule (GUIDEBOOK s25): same realistic world in every shot, no plain rooms: every surface here gets a material
// with texture and depth (window reveals, bin seams, carpet weave, seat fabric), and real cabin light.
import React, { useMemo } from "react";
import * as THREE from "three";
import SKIN_SECTION from "./skin-section.json";

export const CAB = {
  floor: 3.86,
  cy: 4.26, // fuselage centre height
  r: 1.77, // lining radius
  // the door (door.tsx) and the hole in the lining share this outline: a rounded rectangle on the fuselage curve
  door: { x0: 13.33, x1: 14.23, y0: 3.89, y1: 5.76, rc: 0.16, rIn: 1.74, rOut: 1.93 },
  ceiling: 5.96,
  rowPitch: 0.79,
  row1: 12.35, // front edge of row 1 seats
  rows: 14,
  winY: 4.95, // window centre height (seated eye level)
  winW: 0.23,
  winH: 0.33,
  binBottom: 5.42,
};
/** the door handle (inside), world point: the big lift handle sits a little aft of the door centre */
export const HANDLE = new THREE.Vector3(13.86, 5.0, -1.62);

const rnd = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number], srgb = true) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** fine noise used as a bump map (fabric, carpet, plastic grain) */
const noiseTex = (seed: number, scale: number, repeat: [number, number]) =>
  canvasTex(
    256,
    256,
    (g) => {
      const r = rnd(seed);
      const img = g.createImageData(256, 256);
      for (let i = 0; i < 256 * 256; i++) {
        const v = 128 + (r() - 0.5) * 255 * scale;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    },
    repeat,
    false,
  );

/** the view out of a window at cruise: deep blue sky, a pale horizon, the cloud deck far below */
export const cruiseView = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const W = 256, H = 512;
    t = canvasTex(W, H, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "#2D63B8");
      gr.addColorStop(0.42, "#8DB6E6");
      gr.addColorStop(0.5, "#DCE8F4");
      gr.addColorStop(1, "#C9D6E2");
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      const r = rnd(77);
      // cloud tops: soft white blobs, smaller and flatter toward the horizon
      for (let i = 0; i < 900; i++) {
        const y = H * (0.5 + Math.pow(r(), 0.8) * 0.5);
        const k = (y - H * 0.5) / (H * 0.5);
        const rx = 6 + k * 40 * r(), ry = rx * (0.25 + 0.2 * k);
        g.fillStyle = `rgba(255,255,255,${0.25 + 0.4 * r()})`;
        g.beginPath();
        g.ellipse(r() * W, y, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
        if (r() < 0.3) {
          g.fillStyle = `rgba(150,170,195,${0.15 + 0.2 * r()})`;
          g.beginPath();
          g.ellipse(r() * W, y + ry, rx * 0.8, ry * 0.5, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    });
    return t;
  };
})();

/** the view out of a window on the ground: sky, a hazy horizon, the grey apron */
export const groundView = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    t = canvasTex(256, 512, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 512);
      gr.addColorStop(0, "#6FA3DC");
      gr.addColorStop(0.5, "#D5E2EE");
      gr.addColorStop(0.53, "#A7ABA9");
      gr.addColorStop(1, "#7E7F7C");
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 512);
      g.fillStyle = "rgba(255,255,255,0.55)";
      for (let i = 0; i < 6; i++) g.fillRect(0, 300 + i * 34, 256, 3); // apron markings
    });
    return t;
  };
})();

/** woven fabric: fine diagonal weave in a colour, plus its bump */
const fabric = (base: string, seed: number) => {
  const map = canvasTex(
    256,
    256,
    (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      const r = rnd(seed);
      for (let y = 0; y < 256; y += 2)
        for (let x = 0; x < 256; x += 2) {
          const k = ((x + y) % 8 < 4 ? 0.07 : -0.05) + (r() - 0.5) * 0.08;
          g.fillStyle = k > 0 ? `rgba(255,255,255,${k})` : `rgba(0,0,0,${-k})`;
          g.fillRect(x, y, 2, 2);
        }
    },
    [6, 6],
  );
  return new THREE.MeshStandardMaterial({ map, bumpMap: noiseTex(seed + 7, 0.9, [10, 10]), bumpScale: 0.6, roughness: 0.92 });
};

type Mats = ReturnType<typeof makeMats>;
const makeMats = () => {
  const lining = new THREE.MeshStandardMaterial({ color: "#DCD7CE", roughness: 0.62, bumpMap: noiseTex(3, 0.35, [40, 40]), bumpScale: 0.25 });
  const trim = new THREE.MeshStandardMaterial({ color: "#C9C6BF", roughness: 0.5 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: "#5D6168", roughness: 0.55 });
  const metal = new THREE.MeshStandardMaterial({ color: "#B7BCC2", roughness: 0.32, metalness: 0.85 });
  const carpet = new THREE.MeshStandardMaterial({
    map: canvasTex(
      512,
      512,
      (g) => {
        g.fillStyle = "#343A4A";
        g.fillRect(0, 0, 512, 512);
        const r = rnd(11);
        for (let i = 0; i < 26000; i++) {
          g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.12)";
          g.fillRect(r() * 512, r() * 512, 2, 2);
        }
        // a subtle pattern: small diamonds
        g.strokeStyle = "rgba(120,140,190,0.10)";
        g.lineWidth = 2;
        for (let y = 0; y < 512; y += 64)
          for (let x = 0; x < 512; x += 64) {
            g.beginPath();
            g.moveTo(x + 32, y + 12);
            g.lineTo(x + 52, y + 32);
            g.lineTo(x + 32, y + 52);
            g.lineTo(x + 12, y + 32);
            g.closePath();
            g.stroke();
          }
      },
      [8, 3],
    ),
    bumpMap: noiseTex(12, 1, [30, 12]),
    bumpScale: 1.2,
    roughness: 1,
  });
  const seat = fabric("#22305A", 21);
  const seatAccent = fabric("#1A2547", 23);
  const headrest = fabric("#D9D6CE", 25);
  const glow = new THREE.MeshBasicMaterial({ color: "#FFF4DE" });
  const bluePlastic = new THREE.MeshStandardMaterial({ color: "#2B3550", roughness: 0.4 });
  const liningDouble = lining.clone();
  liningDouble.side = THREE.DoubleSide;
  const revealMat = lining.clone();
  revealMat.side = THREE.DoubleSide;
  return { liningDouble, revealMat, lining, trim, darkTrim, metal, carpet, seat, seatAccent, headrest, glow, bluePlastic };
};

// ---------- the lining: one curved surface per side, with the windows cut out and the door left open ----------

/** is (x, y) inside the door outline (with a margin)? */
export const inDoor = (x: number, y: number, m = 0) => {
  const d = CAB.door;
  const hw = (d.x1 - d.x0) / 2 + m, hh = (d.y1 - d.y0) / 2 + m;
  const lx = Math.abs(x - (d.x0 + d.x1) / 2), ly = Math.abs(y - (d.y0 + d.y1) / 2);
  if (lx > hw || ly > hh) return false;
  const rc = d.rc;
  if (lx <= hw - rc || ly <= hh - rc) return true;
  return (lx - (hw - rc)) ** 2 + (ly - (hh - rc)) ** 2 <= rc * rc;
};

/** a point on the lining at height y on side s (-1 left, +1 right) */
/** the A320neo's real skin half-width at station x and height y, from slices of the model (skin-section.json,
 *  21 Dec; conservative: it never reads wider than the skin). It tapers above the door toward the nose. Everything in
 *  the cabin is clamped `margin` inside it so nothing pokes out. */
const SEC = SKIN_SECTION as { x: number[]; y: number[]; hw: number[][]; top: number[] };
const SKIN = { x: SEC.x, top: SEC.top };
const lerpTab = (xs: number[], ys: number[], x: number) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
};
const rowAt = (i: number, y: number) => lerpTab(SEC.y, SEC.hw[i], y);
export const skinZ = (x: number, y: number, margin = 0.08) => {
  // the narrower of the two neighbouring slices (the skin only narrows toward the nose)
  let i = SEC.x.findIndex((v) => v >= x);
  if (i < 0) i = SEC.x.length - 1;
  const j = Math.max(0, i - 1);
  return Math.max(0, Math.min(rowAt(i, y), rowAt(j, y)) - margin);
};
/** clamp a geometry's vertices (world space after `m`) inside the skin */
export const fitInside = (g: THREE.BufferGeometry, m?: THREE.Matrix4, margin = 0.08) => {
  const p = g.attributes.position as THREE.BufferAttribute;
  const inv = m ? m.clone().invert() : undefined;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (m) v.applyMatrix4(m);
    const top = lerpTab(SKIN.x, SKIN.top, v.x) - margin - 0.04;
    if (v.y > top) v.y = top; // the crown drops toward the nose
    const zm = skinZ(v.x, v.y, margin);
    if (Math.abs(v.z) > zm) v.z = Math.sign(v.z) * zm;
    if (inv) v.applyMatrix4(inv);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
};

export const wallZ = (y: number, s: -1 | 1, r = CAB.r) => s * Math.sqrt(Math.max(0, r * r - (y - CAB.cy) ** 2));

const windowXs = () => {
  // A320 window pitch 0.533 m (21 in); none in the door bays
  const xs: number[] = [];
  for (let x = 12.6; x > -6; x -= 0.533) xs.push(x);
  return xs;
};

/** sidewall: from the floor up to the bins, x from xa to xb, with window holes (alpha) and a door gap */
const Sidewall: React.FC<{ s: -1 | 1; xa: number; xb: number; m: Mats; y0?: number; y1?: number; windows?: boolean }> = ({ s, xa, xb, m, y0 = CAB.floor, y1 = CAB.binBottom + 0.05, windows = true }) => {
  const { geo, mat } = useMemo(() => {
    const nx = Math.ceil((xb - xa) / 0.02), ny = Math.ceil((y1 - y0) / 0.02);
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const x = xa + ((xb - xa) * i) / nx;
        const y = y0 + ((y1 - y0) * j) / ny;
        pos.push(x, y, wallZ(y, s));
        uv.push((x - xa) / (xb - xa), j / ny);
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = xa + ((xb - xa) * (i + 0.5)) / nx;
        const y = y0 + ((y1 - y0) * (j + 0.5)) / ny;
        if (s < 0 && inDoor(x, y)) continue; // the door opening (door L1; the right side stays closed lining)
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1;
        if (s < 0) idx.push(a, b, c, b, e, c);
        else idx.push(a, c, b, b, c, e);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    fitInside(g);
    // window holes: an alpha map in the same u (x) / v (height) space
    const W = 4096, H = 256;
    const alpha = canvasTex(
      W,
      H,
      (c) => {
        c.fillStyle = "#fff";
        c.fillRect(0, 0, W, H);
        c.fillStyle = "#000";
        for (const wx of windows ? windowXs() : []) {
          if (wx < xa || wx > xb) continue;
          const u = ((wx - xa) / (xb - xa)) * W;
          const vC = (1 - (CAB.winY - y0) / (y1 - y0)) * H;
          const hw = (CAB.winW / 2 / (xb - xa)) * W, hh = (CAB.winH / 2 / (y1 - y0)) * H;
          c.beginPath();
          c.ellipse(u, vC, hw, hh, 0, 0, Math.PI * 2);
          c.fill();
        }
      },
      undefined,
      false,
    );
    const mat = m.lining.clone();
    mat.alphaMap = alpha;
    mat.alphaTest = 0.5;
    mat.side = THREE.DoubleSide;
    return { geo: g, mat };
  }, [s, xa, xb, m, y0, y1, windows]);
  return <mesh geometry={geo} material={mat} receiveShadow />;
};

/** window reveal + bright pane behind each window hole (the sky outside) */
/** a real window surround for shots that look out: a moulding lofted from the wall itself, so it follows the curve with no gaps */
const OpenWindow: React.FC<{ x: number; s: -1 | 1; m: Mats }> = ({ x, s, m }) => {
  const geo = useMemo(() => {
    // rings: size against the hole, distance into the cabin (metres)
    const rings: [number, number][] = [[1.20, 0.0005], [1.17, 0.004], [1.06, 0.006], [1.0, 0.003], [0.965, -0.012], [0.93, -0.04], [0.90, -0.085]], A = 72, P: number[] = [], I: number[] = [];
    for (const [k, d] of rings) for (let i = 0; i <= A; i++) { const a = (i / A) * Math.PI * 2, y = CAB.winY + Math.sin(a) * (CAB.winH / 2) * k, z = wallZ(y, s), ny = -(y - CAB.cy) / CAB.r, nz = -z / CAB.r; P.push(x + Math.cos(a) * (CAB.winW / 2) * k, y + ny * d, z + nz * d); }
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < A; i++) { const a = r * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal as THREE.BufferAttribute; for (let r = 0; r < rings.length; r++) { const a = r * (A + 1), b = a + A, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
  }, [x, s]);
  const mat = useMemo(() => { const q = m.revealMat.clone(); q.side = THREE.DoubleSide; return q; }, [m]);
  return <mesh geometry={geo} material={mat} />;
};
const Windows: React.FC<{ s: -1 | 1; xa: number; xb: number; m: Mats; sky: string }> = ({ s, xa, xb, m, sky }) => {
  const { reveal, ring, disc, pane, shade } = useMemo(() => {
    // a short elliptical tunnel (the window reveal moulding) and a flat bezel ring on the lining
    const reveal = new THREE.CylinderGeometry(0.5, 0.46, 0.07, 40, 1, true);
    reveal.rotateX(Math.PI / 2);
    reveal.scale(CAB.winW, CAB.winH, 1);
    reveal.translate(0, 0, -0.035);
    const ring = new THREE.RingGeometry(0.5, 0.56, 40);
    ring.scale(CAB.winW, CAB.winH, 1);
    const disc = new THREE.CircleGeometry(0.46, 40);
    disc.scale(CAB.winW, CAB.winH, 1);
    const pane = new THREE.MeshBasicMaterial({
      map: sky === "cruise" ? cruiseView() : sky === "ground" ? groundView() : canvasTex(64, 128, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, "#BFD9F5");
        gr.addColorStop(0.55, sky === "open" ? "#FFFFFF" : sky);
        gr.addColorStop(1, "#F3F6FA");
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 128);
      }),
      toneMapped: false,
    });
    const shade = new THREE.MeshStandardMaterial({ color: "#E2DED6", roughness: 0.7 });
    return { reveal, ring, disc, pane, shade };
  }, [sky]);
  return (
    <>
      {windowXs()
        .filter((x) => x > xa && x < xb)
        .map((x, i) => {
          if (sky === "open") return <OpenWindow key={i} x={x} s={s} m={m} />;
          const z = wallZ(CAB.winY, s);
          // face into the cabin: the left wall looks +z, the right wall -z; tip with the wall's curve
          const yaw = s < 0 ? 0 : Math.PI;
          const tilt = (sky === "open" ? 1 : -1) * Math.atan2(CAB.winY - CAB.cy, Math.abs(z)); // open = you really look through it, so it has to follow the wall
          const shut = sky !== "open" && (i * 7) % 5 === 0 ? 0.55 : 0; // a few blinds half down
          return (
            <group key={i} position={[x, CAB.winY, z]} rotation={[0, yaw, 0]}>
              <group rotation={[tilt, 0, 0]}>
                <mesh geometry={ring} material={m.trim} position={[0, 0, 0.003]} />
                <mesh geometry={reveal} material={m.revealMat} />
                {sky !== "open" && <mesh geometry={disc} material={pane} position={[0, 0, -0.07]} />}
                {shut > 0 && (
                  <mesh material={shade} position={[0, CAB.winH * 0.46 - (CAB.winH * 0.92 * shut) / 2, -0.03]}>
                    <planeGeometry args={[CAB.winW * 0.92, CAB.winH * 0.92 * shut]} />
                  </mesh>
                )}
              </group>
            </group>
          );
        })}
    </>
  );
};

/** rounded box geometry */
export const rbox = (w: number, h: number, d: number, r: number, seg = 3) => {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.9, bevelSegments: seg, curveSegments: 6 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
};

/** one economy triple seat (x = front edge, side s, outer seat at the wall) */
const SeatGeo = () =>
  useMemo(() => {
    const pan = rbox(0.44, 0.11, 0.46, 0.035);
    const back = rbox(0.44, 0.66, 0.11, 0.04);
    const head = rbox(0.4, 0.2, 0.125, 0.035);
    const arm = rbox(0.05, 0.05, 0.42, 0.02);
    const leg = new THREE.CylinderGeometry(0.018, 0.018, 0.38, 8);
    const beam = new THREE.CylinderGeometry(0.025, 0.025, 1.42, 10);
    const tray = rbox(0.38, 0.02, 0.3, 0.008);
    return { pan, back, head, arm, leg, beam, tray };
  }, []);

const SeatRow: React.FC<{ x: number; s: -1 | 1; m: Mats; g: ReturnType<typeof SeatGeo>; recline?: number }> = ({ x, s, m, g, recline = 0 }) => {
  const zs = [0.5, 0.96, 1.42].map((k) => s * (k - 0.0 + 0.0));
  const fy = CAB.floor;
  return (
    <group position={[x, fy, 0]}>
      {/* frame: legs and beams */}
      {[0.05, 0.38].map((dx, i) => (
        <mesh key={i} geometry={g.beam} material={m.metal} position={[-dx, 0.38, s * 0.95]} rotation={[Math.PI / 2, 0, 0]} />
      ))}
      {[s * 0.62, s * 1.3].map((z, i) => (
        <group key={i}>
          <mesh geometry={g.leg} material={m.metal} position={[-0.08, 0.19, z]} />
          <mesh geometry={g.leg} material={m.metal} position={[-0.36, 0.19, z]} />
        </group>
      ))}
      {zs.map((z, i) => (
        <group key={i} position={[0, 0, z]}>
          <mesh geometry={g.pan} material={m.seat} position={[-0.23, 0.45, 0]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow />
          <group position={[-0.47, 0.48, 0]} rotation={[0, 0, 0.2 + recline]}>
            <mesh geometry={g.back} material={m.seatAccent} position={[0, 0.33, 0]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow />
            <mesh geometry={g.head} material={m.headrest} position={[0.012, 0.6, 0]} rotation={[0, Math.PI / 2, 0]} />
            <mesh geometry={g.tray} material={m.bluePlastic} position={[-0.065, 0.2, 0]} rotation={[0, Math.PI / 2, Math.PI / 2]} />
          </group>
        </group>
      ))}
      {[0.27, 0.73, 1.19, 1.65].map((k, i) => (
        <mesh key={i} geometry={g.arm} material={m.darkTrim} position={[-0.25, 0.62, s * k]} rotation={[0, Math.PI / 2, 0]} />
      ))}
    </group>
  );
};

/** overhead bins on one side (x from xa to xb): one smooth swept profile with its own UVs, so the lid seams,
 *  latches and the passenger service units (reading lights, vents, signs) under them line up along the cabin */
const Bins: React.FC<{ s: -1 | 1; xa: number; xb: number; m: Mats }> = ({ s, xa, xb, m }) => {
  const { geo, cap, mat } = useMemo(() => {
    const len = xb - xa;
    // profile in (inward from the wall, up from the bin bottom), wall -> bottom -> rounded front -> top -> wall
    const prof: [number, number][] = [];
    const bez = (p0: number[], p1: number[], p2: number[], n: number) => {
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        prof.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
      }
    };
    prof.push([0.02, 0]);
    for (let i = 1; i <= 8; i++) prof.push([0.02 + (0.46 * i) / 8, 0]);
    bez([0.48, 0], [0.62, 0.0], [0.625, 0.16], 8);
    bez([0.625, 0.16], [0.62, 0.38], [0.5, 0.46], 10);
    prof.push([0.25, 0.48], [0.02, 0.5]);
    // arc length -> v
    const L = [0];
    for (let i = 1; i < prof.length; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const tot = L[L.length - 1];
    const z0 = wallZ(CAB.binBottom, s);
    const nx = Math.max(2, Math.ceil(len / 0.25));
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const x = xa + (len * i) / nx;
      prof.forEach(([q, h], k) => {
        pos.push(x, CAB.binBottom + h, z0 - s * q);
        uv.push(i / nx, L[k] / tot);
      });
    }
    const np = prof.length;
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < np - 1; k++) {
        const a = i * np + k, b = a + 1, c = a + np, d = c + 1;
        if (s < 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    fitInside(g);
    // end cap at the forward end (the door bay side)
    const sh = new THREE.Shape(prof.map(([q, h]) => new THREE.Vector2(q, h)));
    const cg = new THREE.ShapeGeometry(sh, 8);
    cg.rotateY(s < 0 ? -Math.PI / 2 : -Math.PI / 2);
    cg.scale(1, 1, -s); // inward from the wall (it was mirrored: the left cap stood outside the skin)
    cg.translate(xb, CAB.binBottom, z0);
    fitInside(cg);
    const vS = (L[9] / tot) * 1024, vF = (L[np - 3] / tot) * 1024; // where the bottom ends / the front ends
    const nLids = Math.round(len / 1.06);
    const W = 4096, H = 1024;
    const map = canvasTex(W, H, (c) => {
      c.fillStyle = "#F1EEE8";
      c.fillRect(0, 0, W, H);
      // under the bins: the service-unit strip (v from 0 to vS -> canvas bottom), grey with lights and vents per row
      c.fillStyle = "#C9C5BD";
      c.fillRect(0, H - vS, W, vS);
      const rows = Math.round(len / CAB.rowPitch);
      for (let r = 0; r < rows; r++) {
        const u = ((r + 0.5) / rows) * W;
        c.fillStyle = "#8E8A83";
        c.fillRect(u - 26, H - vS * 0.75, 52, vS * 0.5);
        c.fillStyle = "#F7F3E8";
        for (let k = -1; k <= 1; k++) {
          c.beginPath();
          c.arc(u + k * 14, H - vS * 0.5, 4, 0, Math.PI * 2);
          c.fill();
        }
      }
      // the bin lids on the front: seams and a latch per lid, near the bottom edge of the front
      for (let i = 0; i <= nLids; i++) {
        const u = (i / nLids) * W;
        c.fillStyle = "rgba(60,55,50,0.45)";
        c.fillRect(u - 2, H - vF, 4, vF - vS);
        if (i < nLids) {
          const uc = u + W / nLids / 2;
          c.fillStyle = "#7A766F";
          c.fillRect(uc - 34, H - vS - 60, 68, 16);
        }
      }
      // a soft shadow line where the front meets the bottom
      c.fillStyle = "rgba(0,0,0,0.12)";
      c.fillRect(0, H - vS - 6, W, 6);
    });
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.45, emissive: "#24211C" });
    return { geo: g, cap: cg, mat };
  }, [s, xa, xb]);
  return (
    <group>
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
      <mesh geometry={cap} material={m.trim} />
    </group>
  );
};

/** ceiling: a flat centre panel with two warm light strips, curving down to the bins */
const Ceiling: React.FC<{ xa: number; xb: number; m: Mats }> = ({ xa, xb, m }) => {
  const geo = useMemo(() => {
    const nx = Math.ceil((xb - xa) / 0.1), nz = 16, y = CAB.ceiling;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const x = xa + ((xb - xa) * i) / nx;
      const yc = Math.min(y, lerpTab(SKIN.x, SKIN.top, x) - 0.16);
      const hw = Math.min(1.4, skinZ(x, yc + 0.03, 0.06));
      for (let k = 0; k <= nz; k++) {
        pos.push(x, yc, -hw + (2 * hw * k) / nz);
        uv.push(i / nx, k / nz);
      }
    }
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const a = i * (nz + 1) + k, b = a + 1, c = a + nz + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [xa, xb]);
  return (
    <group>
      <mesh geometry={geo} material={m.liningDouble} receiveShadow />
      {[-1, 1].map((s) => (
        <mesh key={s} material={m.glow} position={[(xa + 13.9) / 2, CAB.ceiling - 0.004, s * 0.4]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[13.9 - xa, 0.04]} />
        </mesh>
      ))}
    </group>
  );
};

/** door surround (the trim frame around the opening) and the flight attendant's jump seat beside it */
const DoorArea: React.FC<{ s: -1 | 1; m: Mats }> = ({ s, m }) => {
  const d = CAB.door;
  return (
    <group>
      {/* threshold plate */}
      <mesh material={m.metal} position={[(d.x0 + d.x1) / 2, d.y0 + 0.006, s * 1.62]}>
        <boxGeometry args={[d.x1 - d.x0, 0.012, 0.3]} />
      </mesh>
      {/* jump seat folded against the forward wall of the door bay */}
      <group position={[d.x1 + 0.35, d.y0 + 1.05, s * 1.45]}>
        <mesh material={m.darkTrim}>
          <boxGeometry args={[0.06, 0.62, 0.44]} />
        </mesh>
        <mesh material={m.seat} position={[0.04, 0.1, 0]}>
          <boxGeometry args={[0.03, 0.38, 0.4]} />
        </mesh>
      </group>
    </group>
  );
};

/** galley at the front right and the lavatory wall at the front left (what you see looking forward) */
const Front: React.FC<{ m: Mats }> = ({ m }) => {
  const cart = useMemo(() => rbox(0.4, 1.0, 0.3, 0.02), []);
  // forward bulkhead: a disc that fits inside the fuselage section, with the cockpit door
  const BX = 15.45;
  const disc = useMemo(() => {
    const g = new THREE.CircleGeometry(1, 64);
    const top = lerpTab(SKIN.x, SKIN.top, BX) - 0.1;
    const bot = CAB.floor - 0.05;
    g.scale(skinZ(BX, 4.2, 0.08), (top - bot) / 2, 1);
    g.rotateY(-Math.PI / 2);
    g.translate(BX, (top + bot) / 2, 0);
    return fitInside(g);
  }, []);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d, 2, 6, 4);
    g.translate(x, y, z);
    return fitInside(g);
  };
  const lavTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const g = c.getContext("2d")!;
    g.fillStyle = "#E4E0D8";
    g.fillRect(0, 0, 256, 512);
    g.strokeStyle = "rgba(0,0,0,0.25)";
    g.lineWidth = 3;
    g.strokeRect(40, 40, 176, 452);
    g.fillStyle = "#8D8A84";
    g.fillRect(180, 250, 22, 60); // handle
    g.fillStyle = "#3C8B4A";
    g.fillRect(96, 70, 64, 18); // vacant indicator
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const lav = useMemo(() => new THREE.MeshStandardMaterial({ map: lavTex, roughness: 0.6 }), [lavTex]);
  const H = CAB.binBottom + 0.08 - CAB.floor;
  const galley = useMemo(() => box(0.8, H, 1.0, 15.0, CAB.floor + H / 2, 1.05), [H]);
  const lavBox = useMemo(() => box(0.8, H, 1.0, 15.0, CAB.floor + H / 2, -1.0), [H]);
  return (
    <group>
      <mesh geometry={disc} material={m.liningDouble} />
      <mesh material={m.darkTrim} position={[BX - 0.01, CAB.floor + 1.0, 0.0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.8, 1.95]} />
      </mesh>
      {/* galley block on the right: below the bin line, the upper lining covers above it */}
      <mesh material={m.metal} geometry={galley} />
      {[0.7, 1.1].map((z, i) => (
        <mesh key={i} geometry={cart} material={m.metal} position={[14.68, CAB.floor + 0.52, z]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      {/* lavatory on the left, its door facing aft */}
      <mesh material={[m.lining, lav, m.lining, m.lining, m.lining, m.lining]} geometry={lavBox} />
    </group>
  );
};

export type CabinProps = { sky?: string; rows?: number; recline?: number[]; /** the scene scale the cabin sits in (lights keep their reach) */ k?: number; /** 0..1 cabin light level (the lights dip when the door goes) */ dim?: number; /** rows left out (the camera sits there) */ skip?: number[] };

/** the forward cabin, for shots in the door bay and looking down the aisle */
export const Cabin: React.FC<CabinProps> = ({ sky = "cruise", rows = CAB.rows, k = 1, dim = 1, skip = [] }) => {
  const kI = Math.pow(k, 1.5) * dim;
  const m = useMemo(makeMats, []);
  const g = SeatGeo();
  const xa = CAB.row1 - rows * CAB.rowPitch - 0.4, xb = 15.45;
  const fw = wallZ(CAB.floor + 0.01, 1);
  return (
    <group>
      <mesh material={m.carpet} position={[(xa + xb) / 2, CAB.floor, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[xb - xa, 2 * fw]} />
      </mesh>
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <Sidewall s={s} xa={xa} xb={xb} m={m} />
          <Windows s={s} xa={xa} xb={xb} m={m} sky={sky} />
          <Bins s={s} xa={xa} xb={CAB.door.x0 - 0.7} m={m} />
          {/* the door bay has no bins: the lining runs up to the ceiling there */}
          <Sidewall s={s} xa={CAB.door.x0 - 0.72} xb={xb} m={m} y0={CAB.binBottom + 0.04} y1={CAB.ceiling + 0.02} windows={false} />
          <DoorArea s={s} m={m} />
          {Array.from({ length: rows }, (_, i) => skip.includes(i) ? null : (
            <SeatRow key={i} x={CAB.row1 - i * CAB.rowPitch} s={s} m={m} g={g} />
          ))}
        </group>
      ))}
      <Ceiling xa={xa} xb={xb} m={m} />
      <Front m={m} />
      {/* cabin light: warm fill from the ceiling strips, plus window light */}
      <hemisphereLight args={["#FFF1DE", "#4A443C", 0.38 * (0.5 + 0.5 * dim)]} />
      {Array.from({ length: 10 }, (_, i) => (
        <pointLight key={i} position={[14.8 - i * 1.6, 5.8, 0]} intensity={1.0 * kI} distance={4 * k} decay={1.5} color="#FFE9CC" />
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <pointLight key={`f${i}`} position={[14.2 - i * 3, 4.9, 0]} intensity={0.8 * kI} distance={4 * k} decay={1.5} color="#FFF1E0" />
      ))}
    </group>
  );
};
