// Copies MediaPipe's WebAssembly runtime from node_modules into public/, so the tablet loads it from this
// app (and its cache) instead of a CDN. Runs before `npm run dev` and `npm run build`; the copy is not committed.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const to = join(root, 'public/mediapipe/wasm');

mkdirSync(to, { recursive: true });
// FilesetResolver.forVisionTasks() loads the non-module build: vision_wasm_internal.{js,wasm}.
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  copyFileSync(join(from, file), join(to, file));
}
console.log('[mediapipe] copied the WebAssembly runtime to public/mediapipe/wasm');
