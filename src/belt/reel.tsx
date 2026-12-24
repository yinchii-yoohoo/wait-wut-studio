// The seatbelt reel (retractor) for the seatbelt-lock clip, 23 Dec 2026. MILLIMETRES, real size (about 65 x 100 x 85).
// Own build, layout from the makers' patents (US 6155513 lagging weight + hook, US 5622327 ball sensor, US 6722600 ball-type
// tightener, US 10017150 twisting bar through the reel). Axis = z. The lock side faces +z, the belt leaves upwards at +x
// (the front of the car). Turning by +a pulls belt out. Yellow = the parts that lock.
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mulberry } from "../train/track";

export type ReelPose = {
  /** reel turned by this much (radians, + = belt pulled out) */ a?: number;
  /** the little weight lags behind the reel (0..1); the hook swings out with it */ hook?: number;
  /** ball rolled forward (0..1), lever lifted with it */ ball?: number;
  /** bar twisted (radians, free end follows the reel) */ twist?: number;
  /** tightener balls pushed along their tube (0..1), and the flash at the charge (0..1) */ fire?: number; flash?: number;
  /** radius of the belt roll */ roll?: number;
  /** 0..1 fade the reel and belt roll so the bar inside shows */ ghost?: number;
  /** leave the lock-side cover on */ cover?: boolean;
  /** take the spring can and far plate off, to see the tightener: hot gas pushes yellow balls round, they turn the wheel, the belt winds in */ openBack?: boolean;
  /** the belt above the reel hangs loose (0..1) */ loose?: number;
  /** belt pulled past a fixed point, mm (moves the weave) */ pay?: number;
};
export const REEL = { ring0: 26, ring1: 30.5, disc: 22.5, ballAt: new THREE.Vector3(0, -44.6, 33), hookPivot: 16.2, nTeeth: 24, nDisc: 40 };
const TAU = Math.PI * 2;
const ext = (s: THREE.Shape, depth: number, bevel = 0.35, z = 0, seg = 40) => { const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, z + bevel); return g; };
const circle = (r: number, x = 0, y = 0) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
const rrect = (x0: number, y0: number, x1: number, y1: number, r: number) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false); s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false); s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); return s; };
const cyl = (r: number, h: number, z = 0, seg = 48, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, h, seg); g.rotateX(Math.PI / 2); g.translate(0, 0, z + h / 2); return g; };
const lathe = (p: [number, number][], seg = 72) => { const g = new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); return g; };

/** black webbing: a tight diagonal weave with two paler edge lines; u across the width, v along the belt (24 mm per tile) */
export const webbingMaps = () => {
  const W = 512, H = 256, mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const c = mk(), b = mk(), g = c.getContext("2d")!, h = b.getContext("2d")!; const im = g.createImageData(W, H), ib = h.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const rib = (x / 16) % 1, k = Math.floor(x / 16), dia = ((y / 16 + (k % 2 ? 0.5 : 0) + rib * (k % 2 ? -0.5 : 0.5)) % 1 + 1) % 1;
    const v = Math.sin(Math.PI * rib) ** 0.6 * (0.45 + 0.55 * Math.sin(Math.PI * dia) ** 0.7), edge = x < 14 || x > W - 14 ? 0.85 : 1;
    const base = 26 + 30 * v; im.data.set([base * edge, base * 1.03 * edge, base * 1.1 * edge, 255], (y * W + x) * 4); const q = 255 * v; ib.data.set([q, q, q, 255], (y * W + x) * 4);
  }
  g.putImageData(im, 0, 0); h.putImageData(ib, 0, 0);
  const t = (q: HTMLCanvasElement, srgb: boolean) => { const x = new THREE.CanvasTexture(q); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 16; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  return { map: t(c, true), bump: t(b, false) };
};
/** fine scratches and blotches so metal isn't perfect */
const wear = (seed: number) => {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d")!, r = mulberry(seed); g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 260; i++) { const x = r() * N, y = r() * N, s = 10 + r() * 60, q = g.createRadialGradient(x, y, 0, x, y, s), v = r() < 0.5 ? 120 : 165; q.addColorStop(0, `rgba(${v},${v},${v},.12)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(0, 0, N, N); }
  for (let i = 0; i < 1500; i++) { const x = r() * N, y = r() * N, l = 2 + r() * 10, d = (r() - 0.5) * 0.3; g.strokeStyle = `rgba(${r() < 0.5 ? "95,95,95" : "175,175,175"},${0.05 + r() * 0.08})`; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + d * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.02, 0.02); return t;
};
export const useReelMats = () => useMemo(() => {
  const w1 = wear(3), w2 = wear(8), web = webbingMaps();
  const M = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
  return {
    zinc: M({ color: "#B9B7AE", metalness: 1, roughness: 0.6, roughnessMap: w1 }), steel: M({ color: "#D8D8D6", metalness: 1, roughness: 0.42, roughnessMap: w2 }), dark: M({ color: "#77777A", metalness: 1, roughness: 0.5, roughnessMap: w1 }),
    alu: M({ color: "#B9BDC0", metalness: 0.95, roughness: 0.7, roughnessMap: w2 }), white: M({ color: "#C9C5BA", roughness: 0.48, clearcoat: 0.15 }), black: M({ color: "#1C1E21", roughness: 0.55 }), grey: M({ color: "#3A3E43", roughness: 0.6 }),
    yellow: M({ color: "#FFB400", metalness: 0.25, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 }), chrome: M({ color: "#F4F6F8", metalness: 1, roughness: 0.05 }), copper: M({ color: "#D98A4A", metalness: 1, roughness: 0.3 }), wireY: M({ color: "#F2C400", roughness: 0.5 }),
    web, belt: M({ map: web.map, bumpMap: web.bump, bumpScale: 1.4, roughness: 0.72, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color("#8FA0B5") }),
  };
}, []);

let glowT: THREE.Texture | null = null;
const GLOW = () => { if (glowT) return glowT; const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!, q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(0.35, "rgba(255,255,255,.45)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return (glowT = new THREE.CanvasTexture(c)); };
const ratchet = (n: number, r0: number, r1: number, dir: 1 | -1) => { // outer teeth; the steep face looks the way it must be stopped
  const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, st = TAU / n; const P = dir > 0 ? [[a, r0], [a + st * 0.72, r1], [a + st * 0.86, r1]] : [[a, r0], [a + st * 0.14, r1], [a + st * 0.28, r1]]; P.forEach(([q, r], k) => (i === 0 && k === 0 ? s.moveTo(Math.cos(q) * r, Math.sin(q) * r) : s.lineTo(Math.cos(q) * r, Math.sin(q) * r))); } s.closePath(); return s;
};
/** where the balls run: from the charge, up the back, over and down onto the small gear */
export const TUBE = new THREE.CatmullRomCurve3([[-30, -44], [-41, -30], [-43, -8], [-41, 14], [-30, 30], [-12, 34], [6, 27], [15.5, 12], [16.5, 0], [13, -14], [6, -24]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "catmullrom", 0.5);
const COILS = 7;

export const Reel: React.FC<ReelPose> = ({ a = 0, hook = 0, ball = 0, twist = 0, fire = 0, flash = 0, roll = 23, ghost = 0, cover = false, pay = 0, openBack = false, loose = 0 }) => {
  const m = useReelMats();
  const g = useMemo(() => {
    // side plates of the steel frame, with a big hole for the reel
    const side = () => { const s = new THREE.Shape(); s.moveTo(-36, -40); s.lineTo(14, -40); s.absarc(14, -34, 6, -Math.PI / 2, 0, false); s.lineTo(32, -20); s.absarc(0, 0, 37, -0.55, 0.75, false); s.lineTo(20, 36); s.lineTo(-24, 40); s.lineTo(-36, 40); s.closePath(); s.holes.push(circle(27.4)); s.holes.push(circle(2.2, -29, 33)); s.holes.push(circle(2.2, -29, -33)); s.holes.push(circle(3, 8, -33.5)); return s; };
    const back = rrect(-30, -46, 30, 62, 3); back.holes.push(circle(5.5, 0, 53)); back.holes.push(circle(3, -20, -38)); back.holes.push(circle(3, 20, -38));
    { const h = new THREE.Path(); h.moveTo(-15, -14); h.lineTo(-15, 16); h.lineTo(15, 16); h.lineTo(15, -14); h.closePath(); back.holes.push(h); }
    const backG = ext(back, 2.2, 0.4); backG.rotateY(Math.PI / 2); backG.translate(-38, 0, 0);
    // the fixed toothed ring round the lock side, open at the bottom for the ball's lever
    const ring = new THREE.Shape(), A0 = -0.95, A1 = Math.PI + 0.95, n = REEL.nTeeth, st = TAU / n; ring.absarc(0, 0, 36, A0, A1, false);
    for (let q = A1; q > A0 + 0.02; q -= st) { const e = Math.max(A0, q - st); [[q, REEL.ring1], [q - (q - e) * 0.16, REEL.ring0], [q - (q - e) * 0.3, REEL.ring0], [e, REEL.ring1]].forEach(([x, r]) => ring.lineTo(Math.cos(x) * r, Math.sin(x) * r)); } ring.closePath();
    // toothed disc that turns with the reel, with lightening pockets
    const disc = ratchet(REEL.nDisc, 20.4, REEL.disc, 1); for (let i = 0; i < 6; i++) disc.holes.push(circle(2.1, Math.cos(i * 1.047 + 0.4) * 17, Math.sin(i * 1.047 + 0.4) * 17));
    // the weight that lags: a thick steel crescent
    const wt = new THREE.Shape(); wt.absarc(0, 0, 14.6, 1.95, 5.6, false); wt.absarc(0, 0, 7.4, 5.6, 1.95, true); wt.closePath(); wt.holes.push(circle(1.5, Math.cos(3) * 11, Math.sin(3) * 11)); wt.holes.push(circle(1.5, Math.cos(4.5) * 11, Math.sin(4.5) * 11));
    // the hook, drawn round its own pivot, tip along +y when swung out
    const hk = new THREE.Shape(); hk.moveTo(-3.2, -1); hk.absarc(0, 0, 3.4, Math.PI * 1.1, Math.PI * 1.95, false); hk.quadraticCurveTo(4.6, 5, 2.2, 9.6); hk.lineTo(3.6, 13.6); hk.lineTo(-1.4, 11.6); hk.quadraticCurveTo(-4.4, 6, -3.2, -1); hk.holes.push(circle(1.3));
    const tail = new THREE.Shape(); tail.moveTo(-1.6, 0); tail.lineTo(-6.6, -5.4); tail.absarc(-7.6, -4.2, 1.6, -0.9, 2.3, true); tail.lineTo(-2.4, 2.4); tail.closePath();
    // ball sensor: cradle, bowl, lever
    const bowl = lathe([[0, 0], [2, 0.15], [8.2, 3.6], [9, 3.6], [9, -2.2], [0, -2.2]].map(([r, z]) => [r, z] as [number, number]), 48); bowl.rotateX(-Math.PI / 2); // bowl opens to +y
    const lever = new THREE.Shape(); lever.moveTo(-13.5, -1.6); lever.lineTo(3, -1.0); lever.quadraticCurveTo(8.5, -0.6, 10.2, 3.5); lever.lineTo(11.4, 10.4); lever.lineTo(8.2, 12.2); lever.lineTo(7.4, 5.6); lever.quadraticCurveTo(6.6, 2.0, 2, 1.6); lever.lineTo(-13.5, 1.6); lever.absarc(-13.5, 0, 1.6, Math.PI / 2, Math.PI * 1.5, false);
    // spring in its can: a flat spiral ribbon
    const sp: THREE.Vector2[] = []; for (let i = 0; i <= 700; i++) { const u = i / 700, t = u * COILS * TAU, r = 6 + 20 * u ** 0.9; sp.push(new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r)); }
    const pos: number[] = [], idx: number[] = []; sp.forEach((p) => { pos.push(p.x, p.y, 0, p.x, p.y, 9); }); for (let i = 0; i < sp.length - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const spring = new THREE.BufferGeometry(); spring.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); spring.setIndex(idx); spring.computeVertexNormals();
    const gear = new THREE.Shape(); for (let i = 0; i < 11; i++) { const q = (i / 11) * TAU, st2 = TAU / 11; [[q, 9], [q + st2 * 0.18, 12.6], [q + st2 * 0.32, 12.6], [q + st2 * 0.5, 9], [q + st2 * 0.75, 8]].forEach(([x, r], k) => (i === 0 && k === 0 ? gear.moveTo(Math.cos(x) * r, Math.sin(x) * r) : gear.lineTo(Math.cos(x) * r, Math.sin(x) * r))); } gear.closePath();
    // tube cut open along the side that faces the viewer (-z)
    const tubeG = (() => { const n1 = 160, k1 = 22, R = 5.1, p: number[] = [], ix: number[] = []; const fr = TUBE.computeFrenetFrames(n1, false); for (let i = 0; i <= n1; i++) { const c = TUBE.getPointAt((i / n1) * 0.8), tg = TUBE.getTangentAt((i / n1) * 0.8), nn = new THREE.Vector3(-tg.y, tg.x, 0); for (let j = 0; j <= k1; j++) { const cut = i > 14 && i < 150 ? 0.75 : 0, q = -Math.PI / 2 + cut + (j / k1) * (TAU - 2 * cut); p.push(c.x + nn.x * Math.cos(q) * R, c.y + nn.y * Math.cos(q) * R, Math.sin(q) * R); } } void fr; for (let i = 0; i < n1; i++) for (let j = 0; j < k1; j++) { const o = i * (k1 + 1) + j; ix.push(o, o + 1, o + k1 + 1, o + 1, o + k1 + 2, o + k1 + 1); } const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); return q; })();
    const hex = new THREE.Shape(); for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU, r = i % 2 ? 1.35 : 2; if (i) hex.lineTo(Math.cos(q) * r, Math.sin(q) * r); else hex.moveTo(r, 0); } hex.closePath();
    const canS = rrect(-34, -34, 34, 34, 30); canS.holes.push(circle(29));
    const guide = rrect(-27, -5, 27, 5, 3.5); { const h = new THREE.Path(); h.moveTo(-24, -1.6); h.lineTo(-24, 1.6); h.lineTo(24, 1.6); h.lineTo(24, -1.6); h.closePath(); guide.holes.push(h); }
    const guideG = ext(guide, 7, 0.8); guideG.rotateX(-Math.PI / 2); guideG.rotateY(Math.PI / 2);
    return {
      plate1: ext(side(), 2.2, 0.35, 25.6), plate2: ext(side(), 2.2, 0.35, -27.8), back: backG, ring: ext(ring, 5, 0.4, 34), disc: ext(disc, 3, 0.25, 30), hub: lathe([[0, 33], [6.4, 33], [6.4, 36.2], [5.6, 37], [3.2, 37], [3.2, 35.4], [0, 35.4]]), wt: ext(wt, 4.4, 0.5, 33.4), hook: ext(hk, 4, 0.45, 34.4), tail: ext(tail, 1.8, 0.2, 38.2),
      flange: lathe([[13, 22.4], [25.6, 22.4], [26.4, 23.2], [26.4, 24.4], [25.6, 25.2], [6, 25.2], [6, 22.4], [13, 22.4]]), core: lathe([[13.5, -22.4], [13.5, 22.4], [6.6, 22.4], [6.6, -22.4], [13.5, -22.4]]),
      spoke: (() => { const b = new RoundedBoxGeometry(12, 3.4, 2.2, 2, 0.6); b.translate(18, 0, 0); return b; })(), rim: lathe([[23.6, -25], [25.6, -25], [25.6, -22.6], [23.6, -22.6], [23.6, -25]], 90), stitch: new RoundedBoxGeometry(0.5, 1.5, 33, 2, 0.2),
      ribs: new Array(8).fill(0).map((_, i) => { const b = new RoundedBoxGeometry(11, 1.6, 1.4, 2, 0.4); b.translate(19, 0, 25.7); b.rotateZ((i / 8) * TAU); return b; }),
      ball: new THREE.SphereGeometry(5.5, 48, 32), sballs: new THREE.SphereGeometry(4.2, 32, 20), bowl, lever: ext(lever, 4, 0.4, -2), cradle: new RoundedBoxGeometry(27, 6, 15, 4, 1.4), post: new RoundedBoxGeometry(3, 20, 13, 3, 0.8), pin: cyl(1.25, 16, -8),
      spring, can: ext(canS, 13, 0.8, -57), canBack: cyl(29.6, 1.4, -46), gear: ext(gear, 8, 0.3, -4), tube: tubeG, charge: lathe([[0, -14], [6.4, -14], [7, -13], [7, 9], [5.4, 11], [5.4, 15], [0, 15]], 40), plug: new RoundedBoxGeometry(9, 12, 9, 3, 1.4),
      screw: lathe([[0, 2.4], [3.4, 2.2], [4, 1.2], [4, 0], [0, 0]], 28), hex: ext(hex, 0.5, 0, 2.2), guide: guideG, cover: lathe([[0, 43], [30, 43], [34, 41], [36.6, 37], [36.6, 33.4], [35.6, 33.4], [35.6, 37], [33.4, 40], [30, 42], [0, 42]], 80),
    };
  }, []);
  // things that change shape every frame
  const lag = hook * 0.42, hookA = 1.02, hookTurn = -1.18 + 1.12 * hook, ballX = 5.2 * ball, ballY = 5.62 + ball * 2.35, lift = ball * 0.2;
  const bar = useMemo(() => { // splined bar; its free end is turned by `twist`
    const N = 90, K = 72, p: number[] = [], c: number[] = [], ix: number[] = []; const cA = new THREE.Color("#E4E8EB"), cB = new THREE.Color("#FF5A2A");
    for (let i = 0; i <= N; i++) { const u = i / N, z = -26 + 56 * u, end = u < 0.1 || u > 0.9, R = end ? 5.9 : 4.1 + 1.6 * Math.max(0, 1 - Math.min(u - 0.1, 0.9 - u) / 0.05), tw = twist * THREE.MathUtils.smoothstep(u, 0.1, 0.9); for (let j = 0; j <= K; j++) { const q = (j / K) * TAU, r = R + (end ? 0.35 * Math.sign(Math.sin(q * 12)) : 0); p.push(Math.cos(q + tw) * r, Math.sin(q + tw) * r, z); const k = (j % 18) < 5 && !end ? cB : cA; c.push(k.r, k.g, k.b); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const o = i * (K + 1) + j; ix.push(o, o + 1, o + K + 1, o + 1, o + K + 2, o + K + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); q.setIndex(ix); q.computeVertexNormals(); return q;
  }, [twist]);
  const rollG = useMemo(() => { // the wound belt: layered side walls, woven outside
    const n = Math.max(2, Math.round((roll - 13.5) / 1.25)), pts: [number, number][] = []; for (let i = 0; i < n; i++) { const r = 13.5 + ((roll - 13.5) * i) / n, d = (roll - 13.5) / n; pts.push([r + d * 0.1, 21.4], [r + d * 0.5, 21.9], [r + d * 0.9, 21.4], [r + d, 20.9]); }
    const wall = lathe(pts, 90), out = new THREE.CylinderGeometry(roll, roll, 43, 120, 1, true); out.rotateX(Math.PI / 2); return { wall, out };
  }, [roll]);
  const strap = useMemo(() => { // leaves the roll at the front, up through the guide
    const c = new THREE.CatmullRomCurve3([[roll * Math.cos(-0.5), roll * Math.sin(-0.5)], [roll + 0.6, 0], [roll + 0.7, 14], [Math.min(27, roll + 1.4), 34], [27, 50], [27, 58], ...(loose > 0 ? new Array(9).fill(0).map((_, i) => [27 + loose * 9 * Math.sin((i + 1) * 1.25) * Math.min(1, (i + 1) / 2), 66 + i * 15] as [number, number]) : [[27, 72] as [number, number]]), [27, 210]].map(([x, y]) => new THREE.Vector3(x, y, 0))), N = loose > 0 ? 140 : 80, p: number[] = [], uv: number[] = [], ix: number[] = []; let L = 0, q0 = c.getPoint(0);
    for (let i = 0; i <= N; i++) { const q = c.getPoint(i / N); L += q.distanceTo(q0); q0 = q; const tg = c.getTangent(i / N), nx = tg.y, ny = -tg.x; [[-21.5, 0.6], [21.5, 0.6], [21.5, -0.6], [-21.5, -0.6]].forEach(([z, o], j) => { p.push(q.x + nx * o, q.y + ny * o, z); uv.push(j === 1 || j === 2 ? 1 : 0, L / 24); }); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const o = i * 4 + j, k = i * 4 + ((j + 1) % 4); ix.push(o, k, o + 4, k, k + 4, o + 4); }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g2.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g2.setIndex(ix); g2.computeVertexNormals(); return g2;
  }, [roll, loose]);
  const mv = useMemo(() => { const t = m.web.map.clone(), b = m.web.bump.clone(), u = m.belt.clone(), k = m.belt.clone(); u.map = t; u.bumpMap = b; const rm = m.web.map.clone(), rb = m.web.bump.clone(); [rm, rb].forEach((x) => { x.rotation = Math.PI / 2; x.repeat.set(1, 6); x.needsUpdate = true; }); k.map = rm; k.bumpMap = rb; return { t, b, strap: u, roll: k }; }, []); // eslint-disable-line
  mv.t.offset.y = -pay / 24; mv.b.offset.y = -pay / 24; mv.t.needsUpdate = mv.b.needsUpdate = true;
  const gh = useMemo(() => { const a1 = m.alu.clone(), w1 = m.belt.clone(); [a1, w1].forEach((x) => { x.transparent = true; x.depthWrite = false; }); w1.map = null; w1.color.set("#5C6B80"); const s1 = w1.clone(), p1 = m.zinc.clone(); p1.transparent = true; p1.depthWrite = false; return { a1, w1, s1, p1 }; }, []); // eslint-disable-line
  gh.a1.opacity = 1 - 0.82 * ghost; gh.w1.opacity = 1 - 0.88 * ghost; gh.s1.opacity = 1 - 0.8 * ghost; gh.p1.opacity = 1 - 0.7 * ghost;
  const alu = ghost > 0.01 ? gh.a1 : m.alu, wm = ghost > 0.01 ? gh.w1 : m.belt, wr = ghost > 0.01 ? gh.w1 : mv.roll;
  const M = (geometry: THREE.BufferGeometry, material: THREE.Material, p?: Partial<{ position: [number, number, number]; rotation: [number, number, number]; scale: [number, number, number] }>, k?: React.Key) => <mesh key={k} geometry={geometry} material={material} castShadow receiveShadow {...p} />;
  const nb = 13;
  return (
    <group>
      {M(g.plate1, m.zinc)}{openBack ? null : M(g.plate2, m.zinc)}{M(g.back, m.zinc)}{M(g.guide, m.black, { position: [27, 50, 0] })}
      {[[-24, 30], [24, 30]].map(([x, y], i) => <group key={i} position={[x + (i ? 1.5 : -1.5), y - 2, 39]}>{M(g.screw, m.dark)}{M(g.hex, m.black)}</group>)}
      {M(g.ring, m.steel)}
      {/* the reel and everything that turns with it */}
      <group rotation={[0, 0, a]}>
        {M(g.flange, alu)}{openBack ? [0, 1, 2, 3, 4].map((i) => <group key={i} rotation={[0, 0, (i / 5) * TAU]}>{M(g.spoke, m.steel, { position: [0, 0, -23.6] })}</group>) : M(g.flange, alu, { rotation: [Math.PI, 0, 0] })}{M(g.core, alu)}{g.ribs.map((q, i) => M(q, alu, undefined, i))}
        {M(rollG.wall, wm)}{M(rollG.wall, wm, { rotation: [Math.PI, 0, 0] })}{M(rollG.out, wr)}
        {M(g.disc, m.white)}{M(g.hub, m.dark)}
        <group rotation={[0, 0, -lag]}>{M(g.wt, m.steel)}</group>
        <group position={[Math.cos(hookA) * REEL.hookPivot * 0.86, Math.sin(hookA) * REEL.hookPivot * 0.86, 0]} rotation={[0, 0, hookA - Math.PI / 2 + hookTurn]}>{M(g.hook, m.yellow)}{M(g.pin, m.dark, { position: [0, 0, 35], scale: [1, 1, 0.55] })}</group>
      </group>
      <group rotation={[0, 0, a - twist]}><mesh geometry={bar} castShadow><meshStandardMaterial vertexColors metalness={0.75} roughness={0.3} side={THREE.DoubleSide} /></mesh></group>
      {/* ball sensor under the disc */}
      <group position={[0, -50.2, 32]}>
        {M(g.cradle, m.black, { position: [0, -5.6, 0] })}{M(g.bowl, m.white)}{M(g.post, m.black, { position: [-14.8, 5, 0] })}{M(g.pin, m.dark, { position: [-13.5, 12.4, 0] })}
        {M(g.ball, m.chrome, { position: [ballX, ballY, 0] })}
        <group position={[-13.5, 12.4, 0]} rotation={[0, 0, lift]}><group position={[13.5, 0, 0]}>{M(g.lever, m.yellow)}</group></group>
      </group>
      {cover ? M(g.cover, m.black) : null}
      {/* tightener on the far side: charge, tube of balls, small gear */}
      <group position={[0, 0, -36]}>
        {M(g.tube, m.steel)}<group rotation={[0, 0, a]}>{M(g.gear, m.dark)}</group>
        <group position={[-26, -50, 0]} rotation={[0, 0, 0.62]}><group rotation={[-Math.PI / 2, 0, 0]}>{M(g.charge, m.zinc)}</group>{M(g.plug, m.wireY, { position: [0, -18, 0] })}</group>
        {openBack ? (() => { const L = TUBE.getLength(), gap = 8.82 / L, u0 = 0.085 + (fire * 118) / L, end = 0.985, hot: React.ReactNode[] = [];
          for (let k = 0; k < 40; k++) { const u = 0.03 + k * 0.0125; if (u > u0 - 0.02 || fire <= 0) break; const p = TUBE.getPointAt(u), f = 1 - (u0 - u) * 0.6; hot.push(<sprite key={`h${k}`} position={[p.x, p.y, -3]} scale={13}><spriteMaterial map={GLOW()} color={k % 2 ? "#FF7A1E" : "#FFC24A"} opacity={Math.max(0.12, f) * 0.75 * Math.min(1, fire * 12)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>); }
          return <>{new Array(17).fill(0).map((_, i) => { const u = u0 + i * gap; if (u > end) return null; const p = TUBE.getPointAt(u); return M(g.sballs, m.yellow, { position: [p.x, p.y, 0] }, i); })}{hot}</>; })()
          : new Array(nb).fill(0).map((_, i) => { const u = 0.075 + i * 0.0485 + fire * 0.3; if (u > 0.985) return null; const p = TUBE.getPointAt(u); return M(g.sballs, m.alu, { position: [p.x, p.y, 0] }, i); })}
        {flash > 0.01 ? <group position={[-29, -45, 0]}><pointLight color="#FFB25A" intensity={flash * 0.0035} distance={0.2} decay={2} />{[[70, 0.9, "#FF9A3C"], [38, 1, "#FFD38A"], [18, 1, "#FFFFFF"]].map(([r, o, c], i) => <sprite key={i} position={[0, 0, -9]} scale={(r as number) * (0.7 + 0.3 * flash)}><spriteMaterial map={GLOW()} color={c as string} opacity={(o as number) * flash} blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false} toneMapped={false} /></sprite>)}</group> : null}
      </group>
      {openBack ? null : <>{M(g.canBack, m.black)}{M(g.can, m.black)}</>}{openBack ? null : M(g.spring, m.steel, { position: [0, 0, -56], rotation: [0, 0, a * 0.25] })}
      {openBack ? new Array(9).fill(0).map((_, k) => { const y = 60 + ((((k * 16 + pay) % 144) + 144) % 144), n = (y - 66) / 15, x = 27 + (loose > 0 ? loose * 9 * Math.sin((Math.max(-0.6, n) + 1) * 1.25) * Math.min(1, Math.max(0, (n + 1) / 2)) : 0); return M(g.stitch, m.wireY, { position: [x + 0.8, y, 0] }, `s${k}`); }) : null}
      <mesh geometry={strap} material={ghost > 0.01 ? gh.s1 : mv.strap} castShadow={ghost < 0.01} receiveShadow />
    </group>
  );
};
