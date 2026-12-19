import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import fs from "fs";
const buf = fs.readFileSync(process.argv[2]);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
new GLTFLoader().parse(ab, "", (g) => {
  const strip = (n) => n.replace(/^mixamorig\d*:?/, "");
  const scene = g.scene;
  const bones = {};
  scene.traverse((o) => { bones[strip(o.name)] = o; });
  for (const name of process.argv.slice(3)) {
    const clip = g.animations.find((c) => c.name === name);
    const mixer = new THREE.AnimationMixer(scene);
    const a = mixer.clipAction(clip); a.play();
    const N = 120, rows = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * clip.duration;
      a.time = t; mixer.update(0); scene.updateMatrixWorld(true);
      const L = bones.LeftToeBase.getWorldPosition(new THREE.Vector3()), R = bones.RightToeBase.getWorldPosition(new THREE.Vector3()), H = bones.Hips.getWorldPosition(new THREE.Vector3());
      rows.push([t, L.x, L.y, L.z, R.x, R.y, R.z, H.x, H.y, H.z]);
    }
    a.stop();
    console.log(name, clip.duration.toFixed(3), JSON.stringify(rows.map(r=>r.map(v=>+v.toFixed(3)))));
  }
}, (e) => console.error(e));
