/**
 * app/utils/gaze/faceTracker.ts
 *
 * Runs MediaPipe Face Landmarker on the tablet's front camera and reports eye features (features.ts) a
 * set number of times a second. Nothing leaves the tablet: frames are analysed in the browser and dropped.
 * One tracker serves calibration and the session that follows, so the camera opens once.
 */

import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { FACE_MODEL_URL, GAZE_SAMPLES_PER_SECOND, MEDIAPIPE_WASM_PATH } from './constants';
import { featuresFromLandmarks } from './features';

export interface FaceFrame {
  /** performance.now() when the frame was analysed */
  at: number;
  /** null when no face (or no eyes) were found */
  features: number[] | null;
}

export interface FaceTracker {
  /** Calls `listener` with every analysed frame until the returned function is called. */
  subscribe(listener: (frame: FaceFrame) => void): () => void;
  /** Frames analysed per second over the last few seconds */
  rate(): number;
  /** The camera picture, for a preview (e.g. the device check page) */
  video: HTMLVideoElement;
  stop(): void;
}

export interface StartFaceTrackerOptions {
  /** The face model, e.g. the blob URL of the copy the preloader keeps on the tablet */
  modelUrl?: string;
  samplesPerSecond?: number;
}

async function openCamera(): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Eye tracking needs the camera, which this browser only allows over HTTPS or on localhost.');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      throw new Error('Camera access was blocked. Allow the camera for this site in Chrome’s site settings.');
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      throw new Error('No front camera was found on this device.');
    }
    throw new Error('The camera could not be started: ' + (error instanceof Error ? error.message : String(error)));
  }
}

async function createLandmarker(modelUrl: string): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: modelUrl, delegate },
    runningMode: 'VIDEO' as const,
    numFaces: 1,
    outputFacialTransformationMatrixes: true,
  });
  try {
    return await FaceLandmarker.createFromOptions(fileset, options('GPU'));
  } catch (error) {
    console.warn('[gaze] GPU face tracking unavailable; using the CPU', error);
    return FaceLandmarker.createFromOptions(fileset, options('CPU'));
  }
}

export async function startFaceTracker({
  modelUrl = FACE_MODEL_URL,
  samplesPerSecond = GAZE_SAMPLES_PER_SECOND,
}: StartFaceTrackerOptions = {}): Promise<FaceTracker> {
  const stream = await openCamera();
  let landmarker: FaceLandmarker;
  try {
    landmarker = await createLandmarker(modelUrl);
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error('Eye tracking could not start: ' + (error instanceof Error ? error.message : String(error)));
  }

  // The camera picture plays in a hidden element; browsers only decode video that is in the page.
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  Object.assign(video.style, {
    position: 'fixed',
    width: '1px',
    height: '1px',
    opacity: '0',
    pointerEvents: 'none',
    left: '0',
    top: '0',
  });
  document.body.appendChild(video);
  await video.play().catch(() => undefined);

  const listeners = new Set<(frame: FaceFrame) => void>();
  const recent: number[] = [];
  let lastTimestamp = 0;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const interval = 1000 / samplesPerSecond;

  const tick = () => {
    if (stopped) return;
    const started = performance.now();
    if (!document.hidden && video.readyState >= 2 && listeners.size) {
      // MediaPipe needs strictly increasing timestamps.
      const timestamp = Math.max(started, lastTimestamp + 1);
      lastTimestamp = timestamp;
      let features: number[] | null = null;
      try {
        const result = landmarker.detectForVideo(video, timestamp);
        const points = result.faceLandmarks[0];
        if (points) features = featuresFromLandmarks(points, result.facialTransformationMatrixes?.[0]?.data);
      } catch (error) {
        console.warn('[gaze] Face tracking failed on a frame', error);
      }
      recent.push(started);
      while (recent.length && recent[0] < started - 3000) recent.shift();
      const frame = { at: started, features };
      listeners.forEach((listener) => listener(frame));
    }
    // Keep a steady rate: subtract the time this frame took.
    timer = setTimeout(tick, Math.max(0, interval - (performance.now() - started)));
  };
  tick();

  return {
    video,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    rate() {
      if (recent.length < 2) return 0;
      return ((recent.length - 1) * 1000) / (recent[recent.length - 1] - recent[0]);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      listeners.clear();
      stream.getTracks().forEach((track) => track.stop());
      video.remove();
      landmarker.close();
    },
  };
}
