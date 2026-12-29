// Render several stills with one bundle: node scripts/stills.mjs <Comp> <outdir> <frame,frame,...> [timeline.json]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { execSync } from "node:child_process";
import fs from "node:fs";
const [comp, outdir, list, tlPath] = process.argv.slice(2);
const inputProps = tlPath ? { timeline: JSON.parse(fs.readFileSync(tlPath, "utf8")), music: null, sfx: null, voice: null, bare: process.env.BARE === "1", ...(process.env.STYLE ? { style: process.env.STYLE } : {}) } : undefined;
const chrome = execSync("which google-chrome").toString().trim();
fs.mkdirSync(outdir, { recursive: true });
const serveUrl = await bundle({ entryPoint: "src/index.ts" });
const composition = await selectComposition({ serveUrl, id: comp, inputProps, browserExecutable: chrome, chromiumOptions: { gl: "swangle" }, timeoutInMilliseconds: 180000 });
// a shader that doesn't compile is simply not drawn: say so loudly (29 Dec, the sea vanished from a whole render)
let broken = false; const onBrowserLog = (l) => { if (/Shader Error|ERROR: 0:/.test(l.text)) { broken = true; console.log("SHADER ERROR: " + (l.text.match(/ERROR: .*/) ?? [l.text.slice(0, 200)])[0]); } };
for (const f of list.split(",").map(Number)) {
  const output = `${outdir}/${comp}-${f}.png`;
  await renderStill({ serveUrl, composition, frame: f, output, inputProps, scale: Number(process.env.SCALE ?? 1), onBrowserLog, browserExecutable: chrome, chromiumOptions: { gl: "swangle" }, timeoutInMilliseconds: 180000 });
  console.log(output);
}
// each run makes a ~230 MB webpack bundle in /tmp; delete it so repeated checks don't fill the disk
try {
  const { rmSync } = await import("node:fs");
  rmSync(serveUrl.replace(/^file:\/\//, ""), { recursive: true, force: true });
} catch {}
if (broken) { console.log("FAIL: a shader did not compile, something is missing from the picture"); process.exit(1); }
