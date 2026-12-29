import { act, fireEvent, render, screen } from '@testing-library/react';
import type { FaceFrame, FaceTracker } from '@/app/utils/gaze/faceTracker';
import { CALIBRATION_POINTS, CHECK_POINTS } from '@/app/utils/gaze/calibration';
import { CalibrationScreen, HOLD_MS, MOVE_MS } from '../CalibrationScreen';

/** A tracker that, while running, reports features that encode where the dot is (a perfect eye). */
function fakeTracker() {
  const listeners = new Set<(frame: FaceFrame) => void>();
  const tracker: FaceTracker = {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    rate: () => 15,
    video: document.createElement('video'),
    stop: jest.fn(),
  };
  const emit = (features: number[] | null) => act(() => listeners.forEach((l) => l({ at: 0, features })));
  return { tracker, emit };
}

const dotPosition = () => {
  const dot = screen.getByRole('img').firstElementChild as HTMLElement;
  return { x: parseFloat(dot.style.left) / 100, y: parseFloat(dot.style.top) / 100 };
};

describe('CalibrationScreen', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** Steps through every dot, emitting frames throughout; `see` decides what the camera reports. */
  function runThrough(
    emit: (f: number[] | null) => void,
    see: (dot: { x: number; y: number }, i: number) => number[] | null
  ) {
    const total = CALIBRATION_POINTS.length + CHECK_POINTS.length;
    let i = 0;
    for (let n = 0; n < total; n++) {
      for (let t = 0; t < MOVE_MS + HOLD_MS; t += 100) {
        const dot = screen.queryByRole('img') ? dotPosition() : null;
        if (dot) emit(see(dot, i++));
        act(() => jest.advanceTimersByTime(100));
      }
    }
  }

  it('shows whether a face is seen, runs 13 dots and reports an accurate calibration', () => {
    const { tracker, emit } = fakeTracker();
    const onDone = jest.fn();
    render(<CalibrationScreen tracker={tracker} onDone={onDone} onSkip={jest.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Looking for your face');
    emit([0, 0]);
    expect(screen.getByRole('status')).toHaveTextContent('Face found');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('img', { name: 'Calibration dot 1 of 13' })).toBeInTheDocument();
    runThrough(emit, (dot, i) => [dot.x * 0.3 + Math.sin(i) * 1e-4, dot.y * 0.2 + Math.cos(i) * 1e-4]);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0].error).toBeLessThan(0.05);
  });

  it('offers to try again or continue without eye tracking when no face is seen', () => {
    const { tracker, emit } = fakeTracker();
    const onSkip = jest.fn();
    const onDone = jest.fn();
    render(<CalibrationScreen tracker={tracker} onDone={onDone} onSkip={onSkip} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    runThrough(emit, () => null);
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByText(/could not see your eyes/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue without eye tracking' }));
    expect(onSkip).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('img', { name: 'Calibration dot 1 of 13' })).toBeInTheDocument();
  });
});
