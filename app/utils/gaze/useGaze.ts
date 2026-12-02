'use client';

import { useEffect, useRef } from 'react';
import { predictGaze, type GazeModel } from './calibration';
import type { FaceTracker } from './faceTracker';
import { createGazeSmoother } from './smoothing';

export interface GazePoint {
  /** performance.now() of the camera frame */
  at: number;
  /** Fractions of the screen: x 0 = left edge, 1 = right; y 0 = top, 1 = bottom (may fall outside 0–1) */
  x: number;
  y: number;
}

/**
 * Calls `onGaze` with a smoothed screen position for every camera frame in which the eyes were found,
 * while both a tracker and a calibration are given. Frames without a face are skipped (and reset the
 * smoothing, so the dot does not drift in from where it was before a blink or a look away).
 */
export function useGaze(
  tracker: FaceTracker | null,
  model: GazeModel | null,
  onGaze: (point: GazePoint) => void
): void {
  const callback = useRef(onGaze);
  useEffect(() => {
    callback.current = onGaze;
  });

  useEffect(() => {
    if (!tracker || !model) return;
    const smoother = createGazeSmoother();
    return tracker.subscribe((frame) => {
      if (!frame.features) {
        smoother.reset();
        return;
      }
      const raw = predictGaze(model, frame.features);
      const { x, y } = smoother.next(raw, frame.at);
      callback.current({ at: frame.at, x, y });
    });
  }, [tracker, model]);
}
