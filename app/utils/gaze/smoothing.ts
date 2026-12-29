/**
 * app/utils/gaze/smoothing.ts
 *
 * One Euro filter (Casiez et al. 2012): smooths jitter when the gaze is still and follows quickly when it
 * moves. Times are in milliseconds.
 */

export interface OneEuroOptions {
  /** Smoothing at rest (Hz); lower = smoother */
  minCutoff?: number;
  /** How much faster movement loosens the smoothing */
  beta?: number;
}

const alpha = (cutoffHz: number, dtSeconds: number) => {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSeconds);
};

export class OneEuroFilter {
  private x: number | null = null;
  private dx = 0;
  private t = 0;
  constructor(private readonly options: Required<OneEuroOptions>) {}

  filter(value: number, at: number): number {
    if (this.x === null) {
      this.x = value;
      this.t = at;
      return value;
    }
    const dt = Math.max(1e-3, (at - this.t) / 1000);
    this.t = at;
    const rawSpeed = (value - this.x) / dt;
    this.dx += alpha(1, dt) * (rawSpeed - this.dx);
    const cutoff = this.options.minCutoff + this.options.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset() {
    this.x = null;
    this.dx = 0;
  }
}

/** Smooths an x/y gaze point (screen fractions). */
export function createGazeSmoother({ minCutoff = 1.5, beta = 2 }: OneEuroOptions = {}) {
  const x = new OneEuroFilter({ minCutoff, beta });
  const y = new OneEuroFilter({ minCutoff, beta });
  return {
    next: (point: { x: number; y: number }, at: number) => ({ x: x.filter(point.x, at), y: y.filter(point.y, at) }),
    reset: () => {
      x.reset();
      y.reset();
    },
  };
}
