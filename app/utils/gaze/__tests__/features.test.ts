import { FEATURE_COUNT, featuresFromLandmarks, type Point3 } from '../features';

function face(irisShift: number): Point3[] {
  const points: Point3[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const set = (i: number, x: number, y: number) => (points[i] = { x, y, z: 0 });
  // Left eye from 0.30 to 0.40, right eye from 0.60 to 0.70, both at y = 0.40.
  set(33, 0.3, 0.4);
  set(133, 0.4, 0.4);
  set(159, 0.35, 0.39);
  set(145, 0.35, 0.41);
  set(468, 0.35 + irisShift, 0.4);
  set(362, 0.6, 0.4);
  set(263, 0.7, 0.4);
  set(386, 0.65, 0.39);
  set(374, 0.65, 0.41);
  set(473, 0.65 + irisShift, 0.4);
  set(1, 0.5, 0.5);
  return points;
}

describe('featuresFromLandmarks', () => {
  it('reports where each iris sits in its eye, eye openness and head position', () => {
    const f = featuresFromLandmarks(face(0))!;
    expect(f).toHaveLength(FEATURE_COUNT);
    expect(f[0]).toBeCloseTo(0); // left iris centred
    expect(f[4]).toBeCloseTo(0.2); // lids 0.02 apart on a 0.1-wide eye
    expect(f[8]).toBeCloseTo(0.5); // head centred
    expect(f[10]).toBeCloseTo(0.4); // outer corners 0.4 apart
  });

  it('changes when the irises move', () => {
    const centre = featuresFromLandmarks(face(0))!;
    const moved = featuresFromLandmarks(face(0.02))!;
    expect(moved[0]).toBeGreaterThan(centre[0]);
    // The right eye's axis runs the other way (outer to inner is right to left).
    expect(moved[2]).toBeLessThan(centre[2]);
  });

  it('uses the transformation matrix for head turn when there is one', () => {
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const f = featuresFromLandmarks(face(0), identity)!;
    expect(f[6]).toBeCloseTo(0);
    expect(f[7]).toBeCloseTo(0);
  });

  it('returns null without the iris landmarks', () => {
    expect(featuresFromLandmarks(face(0).slice(0, 468))).toBeNull();
  });
});
