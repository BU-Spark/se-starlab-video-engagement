/**
 * app/researcher/_components/gazeDensity.ts
 *
 * Turns gaze samples into a heatmap over a video picture. Pure functions, so the maths is unit-tested.
 * Each sample counts for the time until the next one (capped), so a tablet that tracked faster does not
 * outweigh one that tracked slower: the heatmap shows where people spent their viewing time.
 */

import type { GazeSampleJson } from '@/app/utils/supabase/database.types';

/** A gap longer than this (a blink, a look away) does not count as time spent at the earlier point. */
const MAX_STEP_MS = 250;
/** Weight of a viewing's last sample, and of samples whose next one is missing: one frame at 15 Hz. */
const DEFAULT_STEP_MS = 1000 / 15;

export interface DensityGrid {
  cols: number;
  rows: number;
  /** Seconds of gaze per cell, blurred; row-major */
  values: Float32Array;
  /** Total seconds of gaze that fell on the picture */
  seconds: number;
}

export interface DensityOptions {
  cols: number;
  rows: number;
  /** Blur radius (standard deviation) as a fraction of the picture width; matches tracking accuracy */
  sigma: number;
  /** Only samples whose video position (ms) is in this range */
  videoRange?: [number, number];
}

/** Seconds each sample stands for. `samples` are one viewing's, in time order. */
export function sampleWeights(samples: GazeSampleJson[]): number[] {
  return samples.map((sample, i) => {
    const next = samples[i + 1];
    const step = next ? next[0] - sample[0] : DEFAULT_STEP_MS;
    return (step > 0 && step <= MAX_STEP_MS ? step : DEFAULT_STEP_MS) / 1000;
  });
}

function blur1d(values: Float32Array, cols: number, rows: number, radius: number, horizontal: boolean) {
  const kernelSize = Math.max(1, Math.ceil(radius * 3));
  const kernel = Array.from({ length: kernelSize * 2 + 1 }, (_, i) => {
    const d = i - kernelSize;
    return radius > 0 ? Math.exp((-d * d) / (2 * radius * radius)) : d === 0 ? 1 : 0;
  });
  const sum = kernel.reduce((a, b) => a + b, 0);
  const out = new Float32Array(values.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let total = 0;
      for (let k = -kernelSize; k <= kernelSize; k++) {
        const rr = horizontal ? r : r + k;
        const cc = horizontal ? c + k : c;
        if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
        total += values[rr * cols + cc] * kernel[k + kernelSize];
      }
      out[r * cols + c] = total / sum;
    }
  }
  return out;
}

/** `viewings`: each viewing's samples, in time order. */
export function gazeDensity(viewings: GazeSampleJson[][], options: DensityOptions): DensityGrid {
  const { cols, rows, sigma, videoRange } = options;
  let values = new Float32Array(cols * rows);
  let seconds = 0;
  for (const samples of viewings) {
    const weights = sampleWeights(samples);
    samples.forEach(([, videoMs, x, y], i) => {
      if (videoRange && (videoMs < videoRange[0] || videoMs > videoRange[1])) return;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const c = Math.min(cols - 1, Math.floor(x * cols));
      const r = Math.min(rows - 1, Math.floor(y * rows));
      values[r * cols + c] += weights[i];
      seconds += weights[i];
    });
  }
  const radius = sigma * cols;
  values = blur1d(blur1d(values, cols, rows, radius, true), cols, rows, radius, false);
  return { cols, rows, values, seconds };
}

/** Colour ramp: clear → blue → green → yellow → red, with opacity rising with density. Returns RGBA. */
const STOPS: [at: number, r: number, g: number, b: number][] = [
  [0, 40, 90, 255],
  [0.35, 40, 200, 120],
  [0.65, 255, 220, 40],
  [1, 230, 30, 30],
];

export function heatColor(level: number): [number, number, number, number] {
  const t = Math.max(0, Math.min(1, level));
  let i = 0;
  while (i < STOPS.length - 2 && t > STOPS[i + 1][0]) i++;
  const [a, r0, g0, b0] = STOPS[i];
  const [b, r1, g1, b1] = STOPS[i + 1];
  const f = (t - a) / (b - a || 1);
  // Fades in smoothly from nothing, so the edge of a hotspot is not a hard line.
  const alpha = t < 0.01 ? 0 : Math.round(230 * Math.min(1, Math.sqrt(t / 0.6)));
  return [Math.round(r0 + (r1 - r0) * f), Math.round(g0 + (g1 - g0) * f), Math.round(b0 + (b1 - b0) * f), alpha];
}

/** RGBA pixels (cols × rows) for a canvas, scaled so the densest cell is fully red. */
export function heatmapPixels(grid: DensityGrid): Uint8ClampedArray {
  const max = grid.values.reduce((m, v) => Math.max(m, v), 0);
  const pixels = new Uint8ClampedArray(grid.cols * grid.rows * 4);
  if (!max) return pixels;
  grid.values.forEach((value, i) => pixels.set(heatColor(value / max), i * 4));
  return pixels;
}
