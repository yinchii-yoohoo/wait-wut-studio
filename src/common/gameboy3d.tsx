// A 1989-style handheld (the original Game Boy's shape, DMG-01), built in code to Nintendo's published size:
// 90 x 148 x 32 mm (Nintendo UK technical data). Our model carries no logos or wordmarks (shape only, guidebook rule),
// and its screen shows plain falling blocks, never real game art.
// Units: METRES, origin at the centre of the case; x right, y up, z out of the front face.
// Props: screen (0 off .. 1 on), blocks (seconds of block play), scorched (0..1 burn and melt of the Gulf War unit),
// ghost (0..1 x-ray: the case fades and the four AA batteries show), batteryLevel (0..1 glow in the batteries).
import React, { useMemo } from "react";
import * as THREE from "three";

const MM = 0.001;
export const GB = { w: 90 * MM, h: 148 * MM, d: 32 * MM };
// key points (metres, model space) for labels and cameras
export const GB_POINTS = {
  screen: new THREE.Vector3(1 * MM, 38 * MM, 15.6 * MM),
  dpad: new THREE.Vector3(-24 * MM, -18 * MM, 16 * MM),
  ab: new THREE.Vector3(21 * MM, -18 * MM, 16 * MM),
  batteries: new THREE.Vector3(0, -30 * MM, -6 * MM),
  link: new THREE.Vector3(-45 * MM, 48 * MM, 2 * MM),
  top: new THREE.Vector3(0, 74 * MM, 0),
};

/** rounded rectangle with its own radius per corner (tl, tr, br, bl), centred on (cx, cy) */
export const roundRect = (w: number, h: number, r: [number, number, number, number], cx = 0, cy = 0) => {
  const s = new THREE.Shape();
  const [tl, tr, br, bl] = r;
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  s.moveTo(x0 + bl, y0);
  s.lineTo(x1 - br, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + br);
  s.lineTo(x1, y1 - tr);
  s.quadraticCurveTo(x1, y1, x1 - tr, y1);
  s.lineTo(x0 + tl, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - tl);
  s.lineTo(x0, y0 + bl);
  s.quadraticCurveTo(x0, y0, x0 + bl, y0);
  return s;
};
// the big rounded bottom-right corner is drawn as a true arc
const caseShape = () => {
  const w = GB.w, h = GB.h, r = 5 * MM, R = 30 * MM;
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - R, y0);
  s.absarc(x1 - R, y0 + R, R, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
};
const bezelShape = () => {
  const s = new THREE.Shape();
  const x0 = -38 * MM, x1 = 38 * MM, y0 = 6 * MM, y1 = 68 * MM, r = 3 * MM, R = 12 * MM;
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - R, y0);
  s.absarc(x1 - R, y0 + R, R, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
};

// ---- materials ----
const noiseTex = (seed: number, size = 256, scale = 1) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (rnd() - 0.5) * 40 * scale;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
};

/** case plastic: light warm grey, fine texture; `scorched` adds soot, browning and blistering from object-space noise */
const casePlastic = (base: string) => {
  const m = new THREE.MeshStandardMaterial({ color: base, roughness: 0.62, metalness: 0, bumpMap: noiseTex(3, 256, 1), bumpScale: 0.00004 });
  m.userData.scorch = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uScorch = m.userData.scorch;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vObj; uniform float uScorch;
float sh21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float svn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(sh21(i), sh21(i+vec2(1,0)), u.x), mix(sh21(i+vec2(0,1)), sh21(i+vec2(1,1)), u.x), u.y); }
float sfbm(vec2 p){ float n = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ n += a * svn(p); p *= 2.1; a *= 0.5; } return n; }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if (uScorch > 0.0) {
  vec2 q = vObj.xy * 60.0 + vObj.z * 30.0;
  float n = sfbm(q);
  // burns come in from the top-left corner and the edges, like the real unit
  float edge = smoothstep(0.03, 0.055, length(vObj.xy - vec2(-0.045, 0.074)) * 0.9 + (1.0 - smoothstep(0.0, 0.006, 0.016 - abs(vObj.z))) * 0.02);
  float burn = clamp((1.0 - edge) * 1.3 + (n - 0.45) * 1.8, 0.0, 1.0) * uScorch;
  // the whole case yellowed by the heat, browner where it burned, black and blistered at the worst corner
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.71, 0.52), uScorch);
  vec3 brown = vec3(0.30, 0.22, 0.13);
  vec3 soot = vec3(0.045, 0.04, 0.035);
  diffuseColor.rgb = mix(diffuseColor.rgb, brown, smoothstep(0.25, 0.6, burn) * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, soot, smoothstep(0.55, 0.85, burn));
}`,
      );
  };
  return m;
};

/** the screen: a 160 x 144 four-shade LCD drawn into a canvas each frame (plain falling blocks) */
const LCD = ["#97A46A", "#748458", "#4B5A3B", "#26301F"]; // lightest -> darkest, the reflective olive LCD
const drawScreen = (c: HTMLCanvasElement, on: number, t: number) => {
  const g = c.getContext("2d")!;
  g.fillStyle = LCD[0];
  g.fillRect(0, 0, 160, 144);
  if (on <= 0.02) return;
  g.globalAlpha = Math.min(1, on);
  // playfield border
  g.fillStyle = LCD[2];
  g.fillRect(36, 0, 4, 144);
  g.fillRect(120, 0, 4, 144);
  // settled rows (deterministic)
  const cell = 8;
  for (let row = 0; row < 5; row++)
    for (let col = 0; col < 10; col++) {
      const k = Math.sin(row * 12.9 + col * 78.2) * 43758.5;
      if (k - Math.floor(k) < 0.22) continue;
      g.fillStyle = LCD[1 + ((row + col) % 3)];
      g.fillRect(40 + col * cell, 144 - (row + 1) * cell, cell - 1, cell - 1);
    }
  // one falling 2x2 block
  const y = ((t * 26) % 104) | 0;
  const x = 40 + (((Math.floor(t * 26 / 104) * 3) % 8) | 0) * cell;
  g.fillStyle = LCD[3];
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.fillRect(x + dx * cell, y + dy * cell, cell - 1, cell - 1);
  // a plain score panel
  g.fillStyle = LCD[2];
  g.fillRect(128, 10, 28, 3);
  g.fillRect(128, 30, 20, 3);
  g.globalAlpha = 1;
};

export type GameBoyProps = {
  screen?: number;
  t?: number;
  scorched?: number;
  ghost?: number;
  batteryLevel?: number;
  rivalLook?: boolean; // a darker generic backlit rival (no brand) for the battery comparison
};

export const GameBoy3D: React.FC<GameBoyProps> = ({ screen = 1, t = 0, scorched = 0, ghost = 0, batteryLevel = 1, rivalLook = false }) => {
  const parts = useMemo(() => {
    const plastic = casePlastic(rivalLook ? "#2C2D31" : "#BEB9AE");
    const backPlastic = casePlastic(rivalLook ? "#26272B" : "#B3AEA4");
    const bezelMat = new THREE.MeshStandardMaterial({ color: "#5B5D6B", roughness: 0.45 });
    const black = new THREE.MeshStandardMaterial({ color: "#1C1C20", roughness: 0.4 });
    const abMat = new THREE.MeshStandardMaterial({ color: "#8E1F4E", roughness: 0.32 });
    const rubber = new THREE.MeshStandardMaterial({ color: "#7C7D85", roughness: 0.85 });
    const glass = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, transmission: 0, transparent: true, opacity: 0.12, metalness: 0 });
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 144;
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    const lcd = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    const led = new THREE.MeshStandardMaterial({ color: "#3A0A0A", emissive: "#FF2020", emissiveIntensity: 0, roughness: 0.3 });
    // case: front shell and back shell (the seam runs around the side)
    const extrude = (shape: THREE.Shape, depth: number, bevel = 1.6 * MM) =>
      new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 24 });
    const front = extrude(caseShape(), 13 * MM);
    front.translate(0, 0, 1.0 * MM);
    const back = extrude(caseShape(), 13 * MM);
    back.translate(0, 0, -14.0 * MM);
    const bezel = extrude(bezelShape(), 0.6 * MM, 0.4 * MM);
    bezel.translate(0, 0, 15.4 * MM);
    // d-pad cross
    const cross = new THREE.Shape();
    const a = 4.2 * MM, L = 12 * MM;
    cross.moveTo(-a, L); cross.lineTo(a, L); cross.lineTo(a, a); cross.lineTo(L, a); cross.lineTo(L, -a); cross.lineTo(a, -a);
    cross.lineTo(a, -L); cross.lineTo(-a, -L); cross.lineTo(-a, -a); cross.lineTo(-L, -a); cross.lineTo(-L, a); cross.lineTo(-a, a); cross.lineTo(-a, L);
    const dpad = extrude(cross, 2.2 * MM, 0.7 * MM);
    dpad.translate(GB_POINTS.dpad.x, GB_POINTS.dpad.y, 15.6 * MM);
    const btn = new THREE.CylinderGeometry(5 * MM, 5.2 * MM, 3 * MM, 40);
    btn.rotateX(Math.PI / 2);
    const pill = new THREE.CapsuleGeometry(1.9 * MM, 8 * MM, 6, 16);
    // speaker slots
    const slot = new THREE.CapsuleGeometry(1.0 * MM, 15 * MM, 4, 12);
    // batteries (x-ray): four AA, 14.5 x 50.5 mm, two by two under the lower back
    const aa = new THREE.CylinderGeometry(7.25 * MM, 7.25 * MM, 50.5 * MM, 32);
    aa.rotateZ(Math.PI / 2);
    const aaMat = new THREE.MeshStandardMaterial({ color: "#2F6FD6", roughness: 0.35, metalness: 0.3, emissive: "#3FC3FF", emissiveIntensity: 0 });
    const capMat = new THREE.MeshStandardMaterial({ color: "#B9BEC4", metalness: 0.9, roughness: 0.25 });
    const cap = new THREE.CylinderGeometry(2.6 * MM, 2.6 * MM, 1.5 * MM, 16);
    cap.rotateZ(Math.PI / 2);
    return { plastic, backPlastic, bezelMat, black, abMat, rubber, glass, canvas, tex, lcd, led, front, back, bezel, dpad, btn, pill, slot, aa, aaMat, capMat, cap };
  }, [rivalLook]);

  drawScreen(parts.canvas, rivalLook ? 0 : screen, t);
  parts.tex.needsUpdate = true;
  parts.led.emissiveIntensity = (rivalLook ? 0 : screen) * 2.2;
  parts.plastic.userData.scorch.value = scorched;
  parts.backPlastic.userData.scorch.value = scorched;
  for (const m of [parts.plastic, parts.backPlastic, parts.bezelMat, parts.black, parts.abMat, parts.rubber, parts.lcd]) {
    m.transparent = ghost > 0.001;
    m.opacity = 1 - 0.8 * ghost;
    m.depthWrite = ghost < 0.3;
  }
  parts.aaMat.emissiveIntensity = 0.6 * batteryLevel * ghost;
  const rivalScreen = rivalLook ? Math.max(0, Math.min(1, screen)) : 0;

  return (
    <group>
      <mesh geometry={parts.front} material={parts.plastic} castShadow receiveShadow />
      <mesh geometry={parts.back} material={parts.backPlastic} castShadow receiveShadow />
      <mesh geometry={parts.bezel} material={parts.bezelMat} />
      {/* two thin coloured lines across the top of the bezel (no lettering) */}
      <mesh position={[-6 * MM, 64.2 * MM, 16.45 * MM]}>
        <planeGeometry args={[58 * MM, 0.5 * MM]} />
        <meshBasicMaterial color="#8E1F4E" />
      </mesh>
      <mesh position={[-6 * MM, 62.8 * MM, 16.45 * MM]}>
        <planeGeometry args={[58 * MM, 0.5 * MM]} />
        <meshBasicMaterial color="#2B3E8C" />
      </mesh>
      {/* the LCD, slightly recessed, under a glossy window */}
      <mesh position={[GB_POINTS.screen.x, GB_POINTS.screen.y - 2 * MM, 16.5 * MM]} material={parts.lcd}>
        <planeGeometry args={[47 * MM, 43 * MM]} />
      </mesh>
      {rivalLook && (
        <mesh position={[GB_POINTS.screen.x, GB_POINTS.screen.y - 2 * MM, 16.55 * MM]}>
          <planeGeometry args={[47 * MM, 43 * MM]} />
          <meshBasicMaterial color="#9FD4FF" transparent opacity={0.85 * rivalScreen} toneMapped={false} />
        </mesh>
      )}
      <mesh position={[0, 37 * MM, 16.75 * MM]} material={parts.glass}>
        <planeGeometry args={[76 * MM, 62 * MM]} />
      </mesh>
      {/* power LED */}
      <mesh position={[-31 * MM, 41 * MM, 16.5 * MM]} material={parts.led}>
        <sphereGeometry args={[1.1 * MM, 16, 12]} />
      </mesh>
      {/* d-pad in its round dish */}
      <mesh position={[GB_POINTS.dpad.x, GB_POINTS.dpad.y, 15.25 * MM]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[15 * MM, 15 * MM, 1 * MM, 48]} />
        <meshStandardMaterial color="#B3AFA6" roughness={0.7} transparent={ghost > 0} opacity={1 - 0.8 * ghost} />
      </mesh>
      <mesh geometry={parts.dpad} material={parts.black} />
      {/* B and A, on a slant */}
      <mesh geometry={parts.btn} material={parts.abMat} position={[13 * MM, -22 * MM, 16.6 * MM]} />
      <mesh geometry={parts.btn} material={parts.abMat} position={[30 * MM, -13 * MM, 16.6 * MM]} />
      {/* select and start */}
      {[-9, 8].map((x, i) => (
        <mesh key={i} geometry={parts.pill} material={parts.rubber} position={[x * MM, -46 * MM, 16.2 * MM]} rotation={[0, 0, Math.PI / 2 + 0.45]} />
      ))}
      {/* speaker slots, bottom right */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} geometry={parts.slot} material={parts.black} position={[(22 + i * 3.6) * MM, (-56 + i * 1.2) * MM, 15.9 * MM]} rotation={[0, 0, 0.5]} />
      ))}
      {/* the cartridge's top edge showing at the back of the top */}
      <mesh position={[0, 73 * MM, -9 * MM]}>
        <boxGeometry args={[57 * MM, 6 * MM, 8 * MM]} />
        <meshStandardMaterial color="#8E8B85" roughness={0.6} transparent={ghost > 0} opacity={1 - 0.8 * ghost} />
      </mesh>
      {/* contrast wheel (left) and volume wheel (right) */}
      <mesh position={[-45.5 * MM, 20 * MM, 2 * MM]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[6 * MM, 6 * MM, 2 * MM, 24]} />
        <meshStandardMaterial color="#6F6D69" roughness={0.8} />
      </mesh>
      <mesh position={[45.5 * MM, 20 * MM, 2 * MM]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[6 * MM, 6 * MM, 2 * MM, 24]} />
        <meshStandardMaterial color="#6F6D69" roughness={0.8} />
      </mesh>
      {/* link port on the left side */}
      <mesh position={[-46 * MM, 48 * MM, 2 * MM]}>
        <boxGeometry args={[1.5 * MM, 9 * MM, 6 * MM]} />
        <meshStandardMaterial color="#1E1E22" roughness={0.6} />
      </mesh>
      {/* four AA batteries inside the lower back (seen in the x-ray view) */}
      {ghost > 0.01 &&
        [
          [-0.0, -14, -6],
          [0.0, -30, -6],
          [0.0, -46, -6],
          [0.0, -62, -6],
        ].slice(0, 4).map(([x, y, z], i) => (
          <group key={i} position={[x * MM, y * MM, z * MM]} rotation={[0, 0, i % 2 ? Math.PI : 0]}>
            <mesh geometry={parts.aa} material={parts.aaMat} />
            <mesh geometry={parts.cap} material={parts.capMat} position={[26 * MM, 0, 0]} />
          </group>
        ))}
    </group>
  );
};
