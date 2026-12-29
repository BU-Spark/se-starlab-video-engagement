import {
  assessCalibration,
  CALIBRATION_POINTS,
  CHECK_POINTS,
  calibrationError,
  fitCalibration,
  medianPerTarget,
  predictGaze,
  type CalibrationSample,
} from '../calibration';

// A made-up person whose features relate to the screen in a known way, plus noise and a useless feature.
function samplesFor(targets: { x: number; y: number }[], perTarget: number, noise: number): CalibrationSample[] {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  return targets.flatMap((target) =>
    Array.from({ length: perTarget }, () => ({
      target,
      features: [
        0.3 * target.x - 0.1 + noise * random(),
        0.2 * target.y + 0.05 + noise * random(),
        0.1 * target.x + 0.05 * target.y + noise * random(),
        0.5 + noise * random(), // carries no information
      ],
    }))
  );
}

const grid = [0.1, 0.5, 0.9].flatMap((y) => [0.1, 0.5, 0.9].map((x) => ({ x, y })));

describe('calibration', () => {
  it('recovers a linear mapping from features to screen position', () => {
    const model = fitCalibration(samplesFor(grid, 15, 0), 1e-6);
    const p = predictGaze(model, [0.3 * 0.7 - 0.1, 0.2 * 0.25 + 0.05, 0.1 * 0.7 + 0.05 * 0.25, 0.5]);
    expect(p.x).toBeCloseTo(0.7, 3);
    expect(p.y).toBeCloseTo(0.25, 3);
  });

  it('measures the error on separate check dots in screen widths', () => {
    const model = fitCalibration(samplesFor(grid, 15, 0.002));
    const check = samplesFor(
      [
        { x: 0.3, y: 0.3 },
        { x: 0.7, y: 0.7 },
      ],
      10,
      0.002
    );
    const error = calibrationError(model, check, 1.6);
    expect(error).toBeGreaterThan(0);
    expect(error).toBeLessThan(0.08);
  });

  it('a model with no information has a large error', () => {
    const model = fitCalibration(samplesFor(grid, 15, 0.002));
    const wrong: CalibrationSample[] = [{ target: { x: 0.9, y: 0.9 }, features: [-0.07, 0.07, 0.06, 0.5] }];
    expect(calibrationError(model, wrong, 1)).toBeGreaterThan(0.5);
    expect(calibrationError(model, [], 1)).toBe(Infinity);
  });

  it('takes the median of each dot, ignoring a blink', () => {
    const t = { x: 0.5, y: 0.5 };
    const merged = medianPerTarget([
      { target: t, features: [1, 10] },
      { target: t, features: [2, 20] },
      { target: t, features: [99, 30] },
    ]);
    expect(merged).toEqual([{ target: t, features: [2, 20] }]);
  });

  it('needs data', () => {
    expect(() => fitCalibration([])).toThrow('Not enough calibration data.');
  });
});

describe('assessCalibration', () => {
  const samples = (targets: { x: number; y: number }[], noise: number) =>
    targets.flatMap((target) =>
      Array.from({ length: 10 }, (_, i) => ({
        target,
        features: [0.3 * target.x + noise * Math.sin(i * 7 + target.y * 13), 0.2 * target.y + noise * Math.cos(i * 5)],
      }))
    );

  it('accepts an accurate calibration', () => {
    const outcome = assessCalibration(samples(CALIBRATION_POINTS, 0.001), samples(CHECK_POINTS, 0.001), 1.6, {
      total: 100,
      withFace: 95,
    });
    expect(outcome.ok).toBe(true);
  });

  it('rejects one where the face was mostly missing, or the check dots are far off', () => {
    expect(
      assessCalibration(samples(CALIBRATION_POINTS, 0), samples(CHECK_POINTS, 0), 1.6, { total: 100, withFace: 30 })
    ).toEqual({ ok: false, reason: 'no-face', error: null });
    const noisy = assessCalibration(samples(CALIBRATION_POINTS, 0.2), samples(CHECK_POINTS, 0.2), 1.6, {
      total: 100,
      withFace: 100,
    });
    expect(noisy).toMatchObject({ ok: false, reason: 'inaccurate' });
  });
});
