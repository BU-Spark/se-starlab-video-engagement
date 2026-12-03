/**
 * app/utils/gaze/features.ts
 *
 * Turns one frame of MediaPipe face landmarks into a short list of numbers that change with where the
 * person looks: each iris's position inside its eye, how open each eye is (the lids follow vertical gaze),
 * and the head's position and turn. calibration.ts learns how these numbers map to the screen.
 */

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

// Face Landmarker indices (478-point mesh with irises). "Left"/"right" are the person's own eyes.
const LEFT = { outer: 33, inner: 133, upper: 159, lower: 145, iris: 468 };
const RIGHT = { outer: 263, inner: 362, upper: 386, lower: 374, iris: 473 };
const NOSE_TIP = 1;

/** Number of values featuresFromLandmarks returns. */
export const FEATURE_COUNT = 11;

function eyeFeatures(points: Point3[], eye: typeof LEFT): [number, number, number] {
  const a = points[eye.outer];
  const b = points[eye.inner];
  const width = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
  // The eye's own axes, so a tilted head does not look like a sideways glance.
  const ux = (b.x - a.x) / width;
  const uy = (b.y - a.y) / width;
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const iris = points[eye.iris];
  const dx = iris.x - cx;
  const dy = iris.y - cy;
  const along = (dx * ux + dy * uy) / width;
  const across = (-dx * uy + dy * ux) / width;
  const open = Math.hypot(points[eye.upper].x - points[eye.lower].x, points[eye.upper].y - points[eye.lower].y) / width;
  return [along, across, open];
}

/**
 * Yaw and pitch (radians) from MediaPipe's 4×4 facial transformation matrix (column-major); null when the
 * matrix is missing, in which case the nose position relative to the eyes stands in for head turn.
 */
function headTurn(points: Point3[], matrix?: ArrayLike<number> | null): [number, number] {
  if (matrix && matrix.length >= 16) {
    // Rotation part: r[row][col] = matrix[col * 4 + row].
    const r20 = matrix[2];
    const r21 = matrix[6];
    const r22 = matrix[10];
    const yaw = Math.atan2(-r20, Math.hypot(r21, r22));
    const pitch = Math.atan2(r21, r22);
    return [yaw, pitch];
  }
  const l = points[LEFT.outer];
  const r = points[RIGHT.outer];
  const width = Math.hypot(r.x - l.x, r.y - l.y) || 1e-6;
  const nose = points[NOSE_TIP];
  return [(nose.x - (l.x + r.x) / 2) / width, (nose.y - (l.y + r.y) / 2) / width];
}

/**
 * The features of one frame, or null when the landmarks are incomplete (no face, or a model without irises).
 * Order: left iris along/across, right iris along/across, left/right eye openness, head yaw/pitch,
 * head x/y in the camera image, and face size (closer to the tablet = bigger).
 */
export function featuresFromLandmarks(points: Point3[], matrix?: ArrayLike<number> | null): number[] | null {
  if (points.length < 478) return null;
  const left = eyeFeatures(points, LEFT);
  const right = eyeFeatures(points, RIGHT);
  const [yaw, pitch] = headTurn(points, matrix);
  const l = points[LEFT.outer];
  const r = points[RIGHT.outer];
  const size = Math.hypot(r.x - l.x, r.y - l.y);
  const values = [
    left[0],
    left[1],
    right[0],
    right[1],
    left[2],
    right[2],
    yaw,
    pitch,
    (l.x + r.x) / 2,
    (l.y + r.y) / 2,
    size,
  ];
  return values.every(Number.isFinite) ? values : null;
}
