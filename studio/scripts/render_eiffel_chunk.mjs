// Usage: node scripts/render_eiffel_chunk.mjs <startFrame> <endFrame> <outputMp4>
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const [aStr, bStr, outPath] = process.argv.slice(2);
const startFrame = Number(aStr);
const endFrame = Number(bStr);

const browserExecutable = fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined;
const inputProps = { post: { msaa: 0, dpr: 0.75 } };
const chromiumOptions = {
  gl: "swangle",
  flags: {
    "enable-unsafe-swiftshader": true,
    "ignore-gpu-blocklist": true,
    "enable-webgl": true,
  },
};

const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  publicDir: path.resolve("public"),
});

const composition = await selectComposition({
  serveUrl,
  id: "EiffelShort",
  inputProps,
  browserExecutable,
  chromiumOptions,
});

let lastPct = -1;
await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  crf: 17,
  frameRange: [startFrame, endFrame],
  outputLocation: path.resolve(outPath),
  inputProps,
  concurrency: 2,
  timeoutInMilliseconds: 180000,
  browserExecutable,
  chromiumOptions,
  onBrowserLog: (l) => {
    if (l.type === "error") console.error(`[browser:${l.type}]`, l.text.slice(0, 300));
  },
  onProgress: ({ progress }) => {
    const pct = Math.floor(progress * 10) * 10;
    if (pct > lastPct) {
      lastPct = pct;
      console.log(`Progress: ${pct}%`);
    }
  },
});

console.log(`Rendered frames ${startFrame}-${endFrame} -> ${outPath}`);
