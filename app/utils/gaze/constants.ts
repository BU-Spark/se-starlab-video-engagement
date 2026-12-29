/**
 * app/utils/gaze/constants.ts
 *
 * Where the tablet gets MediaPipe from. The WebAssembly runtime is served by this app (copied from
 * node_modules by scripts/copy-mediapipe.mjs); the face model comes from Google's MediaPipe model storage
 * and is downloaded with a study's videos (see collectMediaUrls), so sessions never wait for it.
 */

export const MEDIAPIPE_WASM_PATH = '/mediapipe/wasm';

/** Face Landmarker with iris landmarks (478 points), float16, ~3.6 MB. Apache 2.0. */
export const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

/** Face tracking rate: often enough for a heatmap, light enough to leave the tablet free for video. */
export const GAZE_SAMPLES_PER_SECOND = 15;
