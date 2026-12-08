// Render several stills with one bundle: node scripts/stills.mjs <Comp> <outdir> <frame,frame,...>
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { execSync } from "node:child_process";
import fs from "node:fs";
const [comp, outdir, list] = process.argv.slice(2);
const chrome = execSync("which google-chrome").toString().trim();
fs.mkdirSync(outdir, { recursive: true });
const serveUrl = await bundle({ entryPoint: "src/index.ts" });
const composition = await selectComposition({ serveUrl, id: comp, browserExecutable: chrome, chromiumOptions: { gl: "swangle" } });
for (const f of list.split(",").map(Number)) {
  const output = `${outdir}/${comp}-${f}.png`;
  await renderStill({ serveUrl, composition, frame: f, output, browserExecutable: chrome, chromiumOptions: { gl: "swangle" } });
  console.log(output);
}
