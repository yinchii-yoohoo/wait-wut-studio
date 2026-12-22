// Door L1 of our A320neo, built in code so it can move (plane door clip). Replaces the model's own DoorL1 meshes
// (hide them with <A320neo hide={["DoorL1", "DoorHingeL1"]} />). Same frame as cabin.tsx: metres, nose +x, up +y,
// left side -z. The door is a plug: bigger than its doorway, curved with the fuselage, white outside, lined inside,
// with the lift handle, a small viewport, the slide pack (bustle) and girt bar at the bottom, an assist handle.
// Motion (`open` 0..1): 0-0.15 handle lifts; 0.15-0.35 the door comes IN a little and rises; 0.35-1 it swings out and
// forward on its arm, staying parallel to the fuselage. `rip` 0..1 = the disaster version: the door tears away outward.
import React, { useMemo } from "react";
import * as THREE from "three";
import { CAB, wallZ, rbox, cruiseView, groundView, skinZ } from "./cabin";

export const DOOR = CAB.door;
const cx = (DOOR.x0 + DOOR.x1) / 2;
const cyD = (DOOR.y0 + DOOR.y1) / 2;

/** a curved, rounded-corner panel following the fuselage: front (r1), back (r2) and the edge band between */
const curvedPanel = (hw: number, hh: number, rc: number, r1: number, r2: number, nY = 64, nX = 24) => {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const half = (y: number) => {
    // half-width of a rounded rectangle at height y (relative to its centre)
    const ay = Math.abs(y);
    if (ay <= hh - rc) return hw;
    const d = ay - (hh - rc);
    return hw - rc + Math.sqrt(Math.max(0, rc * rc - d * d));
  };
  const P = (lx: number, ly: number, r: number) => {
    const y = cyD + ly;
    return [cx + lx, y, wallZ(y, -1, r)];
  };
  const face = (r: number, flip: boolean) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nY; j++) {
      const ly = -hh + (2 * hh * j) / nY;
      const w = half(ly);
      for (let i = 0; i <= nX; i++) {
        const lx = -w + (2 * w * i) / nX;
        pos.push(...P(lx, ly, r));
        uv.push((lx + hw) / (2 * hw), (ly + hh) / (2 * hh));
      }
    }
    for (let j = 0; j < nY; j++)
      for (let i = 0; i < nX; i++) {
        const a = base + j * (nX + 1) + i, b = a + 1, c = a + nX + 1, d = c + 1;
        if (flip) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
  };
  face(r1, false);
  face(r2, true);
  // edge band: walk the outline
  const outline: [number, number][] = [];
  for (let j = 0; j <= nY; j++) { const ly = -hh + (2 * hh * j) / nY; outline.push([half(ly), ly]); }
  for (let j = nY; j >= 0; j--) { const ly = -hh + (2 * hh * j) / nY; outline.push([-half(ly), ly]); }
  outline.push(outline[0]);
  const base = pos.length / 3;
  for (const [lx, ly] of outline) {
    pos.push(...P(lx, ly, r1), ...P(lx, ly, r2));
    uv.push(0, 0, 1, 1);
  }
  for (let k = 0; k < outline.length - 1; k++) {
    const a = base + 2 * k, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the panel's own origin is the door centre on the inner face, so it can be moved as one
  g.translate(-cx, -cyD, -wallZ(cyD, -1, r1));
  return g;
};

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const useDoorParts = () =>
  useMemo(() => {
    const hw = (DOOR.x1 - DOOR.x0) / 2, hh = (DOOR.y1 - DOOR.y0) / 2;
    const geo = curvedPanel(hw, hh, 0.16, DOOR.rIn, DOOR.rOut - 0.08); // the model's own door skin sits outside this
    // inner lining: soft grey with panel seams, a recessed handle well, placards (no real airline text)
    const inner = tex(512, 1024, (g) => {
      g.fillStyle = "#DCD9D2";
      g.fillRect(0, 0, 512, 1024);
      g.strokeStyle = "rgba(0,0,0,0.18)";
      g.lineWidth = 3;
      g.strokeRect(36, 40, 440, 940);
      g.beginPath();
      g.moveTo(36, 640);
      g.lineTo(476, 640);
      g.stroke();
      // handle well
      g.fillStyle = "#B9B6AF";
      g.beginPath();
      g.roundRect(70, 430, 372, 120, 26);
      g.fill();
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.stroke();
      // placard strip
      g.fillStyle = "#EFEDE7";
      g.fillRect(150, 580, 212, 34);
      g.fillStyle = "#3E434B";
      g.font = "600 20px Inter, sans-serif";
      g.textAlign = "center";
      g.fillText("LIFT TO OPEN", 256, 604);
      // fine grain
      let sd = 331;
      const rs = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = rs() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
        g.fillRect(rs() * 512, rs() * 1024, 2, 2);
      }
    });
    inner.flipY = true;
    // outer paint: white with a thin red-free seam ring and the little door number window
    const outer = tex(256, 512, (g) => {
      g.fillStyle = "#F3F4F5";
      g.fillRect(0, 0, 256, 512);
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.lineWidth = 2;
      g.strokeRect(14, 14, 228, 484);
      g.fillStyle = "#9AA3AD";
      g.fillRect(100, 280, 56, 14); // flush outside handle flap
    });
    const lining = new THREE.MeshStandardMaterial({ map: inner, roughness: 0.62 });
    const paint = new THREE.MeshStandardMaterial({ map: outer, roughness: 0.35, metalness: 0.05 });
    const edge = new THREE.MeshStandardMaterial({ color: "#8B9097", roughness: 0.5, metalness: 0.4 });
    // multi-material: group 0 inner face, group 1 outer face, group 2 edge band
    const nFace = 64 * 24 * 6;
    geo.clearGroups();
    geo.addGroup(0, nFace, 0);
    geo.addGroup(nFace, nFace, 1);
    geo.addGroup(2 * nFace, geo.index!.count - 2 * nFace, 2);
    const handleArm = rbox(0.42, 0.055, 0.05, 0.02);
    const handleGrip = new THREE.CylinderGeometry(0.022, 0.022, 0.16, 12);
    const bustle = rbox(0.66, 0.46, 0.15, 0.05);
    const bustleMat = new THREE.MeshStandardMaterial({ color: "#7D848D", roughness: 0.7 });
    const metal = new THREE.MeshStandardMaterial({ color: "#C3C8CE", roughness: 0.25, metalness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: "#3A3F46", roughness: 0.5 });
    const glass = new THREE.MeshBasicMaterial({ map: cruiseView(), toneMapped: false });
    const red = new THREE.MeshStandardMaterial({ color: "#C8331B", roughness: 0.5, emissive: "#3A0A04" });
    const cap = new THREE.MeshBasicMaterial({ color: "#F4F1EA", side: THREE.BackSide });
    return { cap, geo, lining, paint, edge, handleArm, handleGrip, bustle, bustleMat, metal, dark, glass, red };
  }, []);

const sm = (a: number, b: number, t: number) => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** where the door centre (inner face) is for a given opening; the model's outer skin follows the same pose */
export const doorPose = (open: number, rip = 0, ripSpin = 0) => {
  const inward = sm(0.15, 0.25, open) * (1 - sm(0.3, 0.42, open)); // comes in 14 cm (a little more than the real door, so a phone viewer sees it), then goes back out past the frame
  const rise = sm(0.18, 0.35, open) * 0.08;
  const swing = sm(0.35, 1, open); // out and forward on the arm, door stays parallel
  const zc = wallZ(cyD, -1, DOOR.rIn);
  const out = sm(0, 0.55, swing) * 0.5 + rip * 6; // outward (-z) distance
  const fwd = sm(0.45, 1, swing) * 0.95 + rip * -2.5; // only once the slide pack is clear of the wall
  // the arm carries it forward along the skin; the rip blows it aft
  const position: [number, number, number] = [cx + fwd, cyD + rise + rip * 0.8, zc + 0.14 * inward - out];
  const rotation: [number, number, number] = [rip * ripSpin * 0.6, rip * ripSpin, rip * ripSpin * 0.3];
  return { position, rotation, pivot: [cx, cyD, zc] as [number, number, number] };
};

export type DoorProps = { open?: number; rip?: number; ripSpin?: number; handle?: number; push?: number; glow?: number; /** cut view: the inside of the panel reads as solid */ section?: boolean; /** what the viewport shows */ view?: "cruise" | "ground" };

/** the door, in place in the fuselage. `handle` overrides the handle lift (0..1) when a hand is pulling it */
export const PlaneDoor: React.FC<DoorProps> = ({ open = 0, rip = 0, ripSpin = 0, handle, push = 0, glow = 0, section, view = "cruise" }) => {
  const p = useDoorParts();
  const lift = handle ?? sm(0, 0.15, open);
  const { position: pos0, rotation: rot } = doorPose(open, rip, ripSpin);
  const pos: [number, number, number] = [pos0[0], pos0[1], pos0[2] - push];
  p.edge.emissive.set("#FF8A3D").multiplyScalar(0.5 * glow);
  p.glass.map = view === "ground" ? groundView() : cruiseView();
  p.paint.emissive.set("#FFFFFF").multiplyScalar(0.18 * glow);
  const zc = wallZ(cyD, -1, DOOR.rIn);
  const hz = 0.04; // how far the cabin-side parts stand off the inner face
  // parts sit ON the curved inner face: local z of the face at height ly, and the face's tilt there
  const on = (ly: number, off = 0): { position: [number, number, number]; rotation: [number, number, number] } => {
    const y = cyD + ly;
    const z = wallZ(y, -1, DOOR.rIn) - zc;
    const tilt = Math.asin(Math.min(1, (y - CAB.cy) / DOOR.rIn)); // face normal tips down toward the cabin floor as it climbs
    return { position: [0, ly, z + off * Math.cos(tilt)], rotation: [tilt, 0, 0] };
  };
  return (
    <group position={pos} rotation={rot}>
      <mesh geometry={p.geo} material={[p.lining, p.paint, p.edge]} castShadow receiveShadow />
      {section && <mesh geometry={p.geo} material={p.cap} />}
      {/* viewport: small round window, upper middle */}
      <group {...on(0.62, 0.012)}>
        <mesh material={p.edge}>
          <torusGeometry args={[0.072, 0.007, 8, 40]} />
        </mesh>
        <mesh material={p.glass}>
          <circleGeometry args={[0.072, 32]} />
        </mesh>
      </group>
      {/* arming lever with the red flag window */}
      <group {...on(0.35, 0.02)} position={[-0.28, 0.35, on(0.35, 0.02).position[2]]}>
        <mesh material={p.dark}>
          <boxGeometry args={[0.09, 0.14, 0.02]} />
        </mesh>
        <mesh material={p.red} position={[0, 0.03, 0.012]}>
          <planeGeometry args={[0.06, 0.035]} />
        </mesh>
        <mesh material={p.metal} position={[0, -0.04, 0.03]} rotation={[0, 0, 0.3]}>
          <boxGeometry args={[0.02, 0.09, 0.02]} />
        </mesh>
      </group>
      {/* lift handle: pivot on the aft side of the well, arm lies forward; lifting swings it up */}
      <group {...on(0, hz)}><group position={[0.17, 0, 0]} rotation={[0, 0, -Math.PI * 0.42 * lift]}>
        <mesh geometry={p.handleArm} material={p.metal} position={[-0.19, 0, 0]} castShadow />
        <mesh geometry={p.handleGrip} material={p.dark} position={[-0.36, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]} />
        <mesh material={p.dark}>
          <cylinderGeometry args={[0.035, 0.035, 0.06, 16]} />
        </mesh>
      </group></group>
      {/* slide pack (bustle) across the bottom, and the girt bar under it */}
      <group {...on(-0.6, 0.075)}>
        <mesh geometry={p.bustle} material={p.bustleMat} castShadow receiveShadow />
      </group>
      <mesh material={p.metal} position={[0, -0.86, on(-0.86, 0.1).position[2]]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.014, 0.74, 10]} />
      </mesh>
      {/* assist handle on the door's aft edge */}
      <mesh material={p.metal} position={[-0.38, 0.05, on(0.05, 0.06).position[2]]}>
        <cylinderGeometry args={[0.016, 0.016, 0.4, 10]} />
      </mesh>
    </group>
  );
};

/** world point of the handle grip (closed door) for hands and cameras */
export const handleGrip = (lift = 0) => {
  const zc = wallZ(cyD, -1, DOOR.rIn);
  const a = Math.PI * 0.42 * lift;
  return new THREE.Vector3(cx + 0.17 - 0.36 * Math.cos(a), cyD - 0.36 * Math.sin(-a) * -1, zc + 0.07);
};

/** the doorway: a dark frame lining around the hole so the open door shows depth, not the model's insides */
export const Doorway: React.FC = () => {
  const geo = useMemo(() => {
    // a ring band from the inner lining radius to the skin, around the door outline (slightly bigger)
    const hw = (DOOR.x1 - DOOR.x0) / 2 + 0.005, hh = (DOOR.y1 - DOOR.y0) / 2 + 0.005;
    const g = curvedPanel(hw, hh, 0.16, CAB.r + 0.02, DOOR.rOut - 0.06, 64, 2);
    g.clearGroups();
    const nFace = 64 * 2 * 6;
    g.addGroup(2 * nFace, g.index!.count - 2 * nFace, 0); // only the band
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#A9ACB0", roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }), []);
  // a smooth moulding on the cabin side: it covers the lining's stepped cut edge
  const trim = useMemo(() => {
    const hw = (DOOR.x1 - DOOR.x0) / 2, hh = (DOOR.y1 - DOOR.y0) / 2, N = 40;
    const outline = (o: number) => {
      const w = hw + o, h = hh + o, rc = DOOR.rc + o, pts: [number, number][] = [];
      const arc = (ax: number, ay: number, a0: number) => {
        for (let i = 0; i <= 14; i++) { const a = a0 + (i / 14) * (Math.PI / 2); pts.push([ax + rc * Math.cos(a), ay + rc * Math.sin(a)]); }
      };
      const line = (x0: number, y0: number, x1: number, y1: number) => { for (let i = 1; i < N; i++) pts.push([x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * i) / N]); };
      arc(w - rc, h - rc, 0); line(w - rc, h, -(w - rc), h);
      arc(-(w - rc), h - rc, Math.PI / 2); line(-w, h - rc, -w, -(h - rc));
      arc(-(w - rc), -(h - rc), Math.PI); line(-(w - rc), -h, w - rc, -h);
      arc(w - rc, -(h - rc), Math.PI * 1.5); line(w, -(h - rc), w, h - rc);
      pts.push(pts[0]);
      return pts;
    };
    // a shallow profile across the moulding: [offset from the door outline, height off the lining]
    const prof: [number, number][] = [[-0.012, -0.03], [-0.008, 0.012], [0.035, 0.02], [0.07, 0.012], [0.08, -0.05]];
    const rings = prof.map(([o]) => outline(o));
    const pos: number[] = [], idx: number[] = [], n = rings[0].length, m = prof.length;
    // the wall curve is smooth, the skin clamp is not: spread the clamp over 14 cm (local maximum, then a mean),
    // so the moulding bends smoothly and never sits deeper than the skin allows
    const loop = n - 1, mid = rings[2], curve = (x: number, y: number) => Math.abs(wallZ(y, -1, CAB.r));
    const s: number[] = [0];
    for (let i = 1; i <= loop; i++) s.push(s[i - 1] + Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]));
    const gap = (i: number, j: number) => { const d = Math.abs(s[i] - s[j]); return Math.min(d, s[loop] - d); };
    const near = Array.from({ length: loop }, (_, i) => Array.from({ length: loop }, (_, j) => j).filter((j) => gap(i, j) < 0.14));
    const cut = Array.from({ length: loop }, (_, i) => Math.max(...rings.map((r) => {
      const x = cx + r[i][0], y = cyD + r[i][1];
      return Math.max(0, curve(x, y) - skinZ(x, y, 0.08));
    })));
    const hi = near.map((js) => Math.max(...js.map((j) => cut[j])));
    const depth = near.map((js, i) => {
      let a = 0, w = 0;
      for (const j of js) { const k = (1 - gap(i, j) / 0.14) * (s[j + 1] - s[(j || 1) - 1]); a += k * hi[j]; w += k; }
      return a / w;
    });
    const at = (i: number, k: number) => curve(cx + rings[k][i][0], cyD + rings[k][i][1]) - depth[i % loop];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < m; k++) pos.push(cx + rings[k][i][0], cyD + rings[k][i][1], -(at(i, k) - prof[k][1]));
    for (let i = 0; i < n - 1; i++)
      for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, []);
  const trimMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#BDB9B1", roughness: 0.5, side: THREE.DoubleSide }), []);
  return (
    <group>
      <mesh geometry={geo} material={[mat]} position={[cx, cyD, wallZ(cyD, -1, CAB.r + 0.02)]} />
      <mesh geometry={trim} material={trimMat} />
    </group>
  );
};
