import type { FaceTracker } from '@/app/utils/gaze/faceTracker';
import type { GazeModel } from '@/app/utils/gaze/calibration';

export interface CalibrationResult {
  model: GazeModel;
  /** Mean miss on the check dots, in screen widths */
  error: number;
}

export interface CalibrationScreenProps {
  tracker: FaceTracker;
  onDone: (result: CalibrationResult) => void;
  /** Continue without eye tracking (offered when calibration fails) */
  onSkip: () => void;
}
