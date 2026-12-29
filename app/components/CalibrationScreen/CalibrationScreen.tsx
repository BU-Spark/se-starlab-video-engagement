'use client';

import { useEffect, useRef, useState } from 'react';
import {
  assessCalibration,
  CALIBRATION_POINTS,
  CHECK_POINTS,
  type CalibrationSample,
} from '@/app/utils/gaze/calibration';
import { TabletScreen, tabletStyles } from '../TabletScreen';
import { CalibrationScreenProps } from './CalibrationScreen.types';
import styles from './CalibrationScreen.module.css';

/** The dot glides to the next spot… */
export const MOVE_MS = 400;
/** …then waits; frames from the first SETTLE_MS are skipped while the eyes catch up. */
export const HOLD_MS = 1500;
export const SETTLE_MS = 600;

type Step = { kind: 'intro' } | { kind: 'running'; index: number } | { kind: 'failed'; noFace: boolean };

const POINTS = [...CALIBRATION_POINTS, ...CHECK_POINTS];

/**
 * "Follow the dot": the participant looks at 13 dots in turn (about 25 seconds). The first nine teach the
 * tablet how this person's eyes map to the screen; the last four check how well that worked.
 */
export const CalibrationScreen = ({ tracker, onDone, onSkip }: CalibrationScreenProps) => {
  const [step, setStep] = useState<Step>({ kind: 'intro' });
  const [faceSeen, setFaceSeen] = useState(false);
  // Frames are collected while `collecting` points at the dot being looked at.
  const collecting = useRef<{ x: number; y: number; check: boolean } | null>(null);
  const samples = useRef<CalibrationSample[]>([]);
  const checks = useRef<CalibrationSample[]>([]);
  const frames = useRef({ total: 0, withFace: 0 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(
    () =>
      tracker.subscribe((frame) => {
        setFaceSeen(frame.features !== null);
        const target = collecting.current;
        if (!target) return;
        frames.current.total += 1;
        if (!frame.features) return;
        frames.current.withFace += 1;
        (target.check ? checks : samples).current.push({
          features: frame.features,
          target: { x: target.x, y: target.y },
        });
      }),
    [tracker]
  );

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const start = () => {
    samples.current = [];
    checks.current = [];
    frames.current = { total: 0, withFace: 0 };
    timers.current.forEach(clearTimeout);
    timers.current = [];
    POINTS.forEach((point, index) => {
      const shownAt = index * (MOVE_MS + HOLD_MS);
      const check = index >= CALIBRATION_POINTS.length;
      timers.current.push(
        setTimeout(() => setStep({ kind: 'running', index }), shownAt),
        setTimeout(() => (collecting.current = { ...point, check }), shownAt + MOVE_MS + SETTLE_MS),
        setTimeout(() => (collecting.current = null), shownAt + MOVE_MS + HOLD_MS)
      );
    });
    timers.current.push(
      setTimeout(
        () => {
          const outcome = assessCalibration(
            samples.current,
            checks.current,
            window.innerHeight / window.innerWidth,
            frames.current
          );
          if (outcome.ok) onDone({ model: outcome.model, error: outcome.error });
          else setStep({ kind: 'failed', noFace: outcome.reason === 'no-face' });
        },
        POINTS.length * (MOVE_MS + HOLD_MS)
      )
    );
    setStep({ kind: 'running', index: 0 });
  };

  if (step.kind === 'running') {
    const point = POINTS[step.index];
    return (
      <div className={styles.stage} role="img" aria-label={`Calibration dot ${step.index + 1} of ${POINTS.length}`}>
        <span
          key={step.index}
          className={styles.dot}
          style={{ left: point.x * 100 + '%', top: point.y * 100 + '%', animationDelay: MOVE_MS + 'ms' }}
        />
      </div>
    );
  }

  if (step.kind === 'failed') {
    return (
      <TabletScreen title="Let’s try that again">
        <p className={tabletStyles.message}>
          {step.noFace
            ? 'The camera could not see your eyes clearly. Face the tablet, make sure your face is well lit, and keep your head still.'
            : 'The eye tracking was not accurate enough. Keep your head still and follow each dot with your eyes.'}
        </p>
        <button type="button" className={tabletStyles.primaryButton} onClick={start}>
          Try again
        </button>
        <button type="button" className={tabletStyles.secondaryButton} onClick={onSkip}>
          Continue without eye tracking
        </button>
      </TabletScreen>
    );
  }

  return (
    <TabletScreen title="Follow the dot">
      <p className={tabletStyles.message}>
        A dot will appear in different places. Look at it until it moves on. Keep your head still and only move your
        eyes.
      </p>
      <p className={faceSeen ? styles.faceFound : styles.faceMissing} role="status">
        {faceSeen ? 'Face found' : 'Looking for your face…'}
      </p>
      <button type="button" className={tabletStyles.primaryButton} onClick={start}>
        Start
      </button>
    </TabletScreen>
  );
};
