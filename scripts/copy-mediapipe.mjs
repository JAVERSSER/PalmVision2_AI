// Copies MediaPipe's WASM runtime from node_modules into public/ so the hand
// scanner loads it from our own domain (no third-party CDN, version always
// matches the installed @mediapipe/tasks-vision). Runs on install, dev and build.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const src = join("node_modules", "@mediapipe", "tasks-vision", "wasm");
const dest = join("public", "mediapipe", "wasm");

if (!existsSync(src)) {
  console.warn("[copy-mediapipe] @mediapipe/tasks-vision not installed, skipping");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  copyFileSync(join(src, file), join(dest, file));
}
console.log("[copy-mediapipe] copied WASM runtime to public/mediapipe/wasm");
