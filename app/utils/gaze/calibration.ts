/**
 * app/utils/gaze/calibration.ts
 *
 * Learns where on the screen a person looks from their eye features (features.ts), using the frames
 * collected while they looked at known dots. Ridge regression: a straight-line fit with a little
 * resistance to extreme weights, so a handful of dots gives a stable mapping.
 * Screen positions are fractions of the screen: x 0 = left edge, 1 = right; y 0 = top, 1 = bottom.
 */

export interface CalibrationSample {
  features: number[];
  /** Where the dot was, as fractions of the screen */
  target: { x: number; y: number };
}

export interface GazeModel {
  mean: number[];
  scale: number[];
  weightsX: number[];
  weightsY: number[];
  interceptX: number;
  interceptY: number;
}

/** Larger = smoother but less responsive fit. Features are standardised, so this is unit-free. */
const RIDGE = 1;

/** Solves A·x = b (A square) by Gaussian elimination with partial pivoting. */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    const p = m[col][col] || 1e-12;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const f = m[row][col] / p;
      if (f) for (let k = col; k <= n; k++) m[row][k] -= f * m[col][k];
    }
  }
  return m.map((row, i) => row[n] / (row[i] || 1e-12));
}

function standardise(model: Pick<GazeModel, 'mean' | 'scale'>, features: number[]): number[] {
  return features.map((value, i) => (value - model.mean[i]) / model.scale[i]);
}

export function fitCalibration(samples: CalibrationSample[], ridge = RIDGE): GazeModel {
  if (samples.length < 2) throw new Error('Not enough calibration data.');
  const n = samples[0].features.length;
  const mean = Array.from({ length: n }, (_, i) => samples.reduce((sum, s) => sum + s.features[i], 0) / samples.length);
  const scale = mean.map((m, i) => {
    const variance = samples.reduce((sum, s) => sum + (s.features[i] - m) ** 2, 0) / samples.length;
    return Math.sqrt(variance) || 1;
  });
  const rows = samples.map((s) => standardise({ mean, scale }, s.features));
  const interceptX = samples.reduce((sum, s) => sum + s.target.x, 0) / samples.length;
  const interceptY = samples.reduce((sum, s) => sum + s.target.y, 0) / samples.length;
  // Normal equations (XᵀX + λI)·w = Xᵀy, once per screen axis.
  const xtx = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => rows.reduce((sum, row) => sum + row[i] * row[j], 0) + (i === j ? ridge : 0))
  );
  const xty = (target: (s: CalibrationSample) => number, intercept: number) =>
    Array.from({ length: n }, (_, i) =>
      rows.reduce((sum, row, k) => sum + row[i] * (target(samples[k]) - intercept), 0)
    );
  return {
    mean,
    scale,
    weightsX: solve(
      xtx,
      xty((s) => s.target.x, interceptX)
    ),
    weightsY: solve(
      xtx,
      xty((s) => s.target.y, interceptY)
    ),
    interceptX,
    interceptY,
  };
}

export function predictGaze(model: GazeModel, features: number[]): { x: number; y: number } {
  const row = standardise(model, features);
  const dot = (w: number[]) => row.reduce((sum, value, i) => sum + value * w[i], 0);
  return { x: model.interceptX + dot(model.weightsX), y: model.interceptY + dot(model.weightsY) };
}

/**
 * Mean distance between predicted gaze and the dots, in screen widths (0.1 = a tenth of the screen's width).
 * `aspect` is the screen's height / width, so vertical misses count in the same units.
 */
export function calibrationError(model: GazeModel, samples: CalibrationSample[], aspect: number): number {
  if (!samples.length) return Infinity;
  const total = samples.reduce((sum, s) => {
    const p = predictGaze(model, s.features);
    return sum + Math.hypot(p.x - s.target.x, (p.y - s.target.y) * aspect);
  }, 0);
  return total / samples.length;
}

/** Averages the features of the frames collected for each dot, so one blink or twitch cannot pull the fit. */
export function medianPerTarget(samples: CalibrationSample[]): CalibrationSample[] {
  const groups = new Map<string, CalibrationSample[]>();
  for (const s of samples) {
    const key = s.target.x + ',' + s.target.y;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.values()].map((group) => ({
    target: group[0].target,
    features: group[0].features.map((_, i) => {
      const values = group.map((s) => s.features[i]).sort((a, b) => a - b);
      const mid = values.length >> 1;
      return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
    }),
  }));
}

/** The dots: a 3×3 grid inset from the edges to learn from, then four in between to check the result. */
export const CALIBRATION_POINTS = [0.1, 0.5, 0.9].flatMap((y) => [0.1, 0.5, 0.9].map((x) => ({ x, y })));
export const CHECK_POINTS = [
  { x: 0.3, y: 0.3 },
  { x: 0.7, y: 0.3 },
  { x: 0.3, y: 0.7 },
  { x: 0.7, y: 0.7 },
];

/** A calibration whose check is off by more than this (in screen widths) is not used. */
export const MAX_CALIBRATION_ERROR = 0.15;
/** Fewer frames with a face than this share means the camera could not see the participant well. */
const MIN_FACE_SHARE = 0.6;

export type CalibrationOutcome =
  | { ok: true; model: GazeModel; error: number }
  | { ok: false; reason: 'no-face' | 'inaccurate'; error: number | null };

/**
 * Fits on the calibration dots and checks on the check dots. `frames` counts every analysed frame while
 * the dots were shown, `faceFrames` those that found a face.
 */
export function assessCalibration(
  samples: CalibrationSample[],
  checks: CalibrationSample[],
  aspect: number,
  frames: { total: number; withFace: number }
): CalibrationOutcome {
  const dotsSeen = new Set(samples.map((s) => s.target.x + ',' + s.target.y)).size;
  if (!frames.total || frames.withFace / frames.total < MIN_FACE_SHARE || dotsSeen < CALIBRATION_POINTS.length - 1) {
    return { ok: false, reason: 'no-face', error: null };
  }
  const model = fitCalibration(samples);
  const error = calibrationError(model, medianPerTarget(checks), aspect);
  return error <= MAX_CALIBRATION_ERROR ? { ok: true, model, error } : { ok: false, reason: 'inaccurate', error };
}
