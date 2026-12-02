'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalibrationScreen, type CalibrationResult } from '@/app/components/CalibrationScreen';
import { TabletScreen, tabletStyles } from '@/app/components/TabletScreen';
import { startFaceTracker, type FaceTracker } from '@/app/utils/gaze/faceTracker';
import { useGaze, type GazePoint } from '@/app/utils/gaze/useGaze';
import styles from './EyeTrackingTest.module.css';

type Step =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | { kind: 'failed'; message: string }
  | { kind: 'calibrating' }
  | { kind: 'live'; result: CalibrationResult };

/**
 * For researchers: tries eye tracking on this tablet before it is used in a study. After calibrating, a
 * circle follows where the tablet thinks you are looking, with the tracking speed and the measured error.
 */
export function EyeTrackingTest() {
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [tracker, setTracker] = useState<FaceTracker | null>(null);
  const [gaze, setGaze] = useState<GazePoint | null>(null);
  const [rate, setRate] = useState(0);

  useEffect(() => () => tracker?.stop(), [tracker]);
  useEffect(() => {
    if (!tracker) return;
    const timer = setInterval(() => setRate(tracker.rate()), 1000);
    return () => clearInterval(timer);
  }, [tracker]);

  useGaze(tracker, step.kind === 'live' ? step.result.model : null, setGaze);

  const start = async () => {
    setStep({ kind: 'starting' });
    try {
      // Calibration needs the whole screen, like a session.
      await document.documentElement.requestFullscreen?.().catch(() => undefined);
      setTracker(await startFaceTracker());
      setStep({ kind: 'calibrating' });
    } catch (error) {
      setStep({ kind: 'failed', message: error instanceof Error ? error.message : String(error) });
    }
  };

  const stop = () => {
    tracker?.stop();
    setTracker(null);
    setGaze(null);
    void document.exitFullscreen?.().catch(() => undefined);
    setStep({ kind: 'idle' });
  };

  if (step.kind === 'calibrating' && tracker) {
    return <CalibrationScreen tracker={tracker} onDone={(result) => setStep({ kind: 'live', result })} onSkip={stop} />;
  }

  if (step.kind === 'live') {
    const errorPct = Math.round(step.result.error * 100);
    return (
      <div className={styles.live}>
        {[0.1, 0.5, 0.9].flatMap((y) =>
          [0.1, 0.5, 0.9].map((x) => (
            <span key={x + ',' + y} className={styles.mark} style={{ left: x * 100 + '%', top: y * 100 + '%' }} />
          ))
        )}
        {gaze && (
          <span
            className={styles.gaze}
            style={{
              left: Math.min(100, Math.max(0, gaze.x * 100)) + '%',
              top: Math.min(100, Math.max(0, gaze.y * 100)) + '%',
            }}
            aria-hidden="true"
          />
        )}
        <div className={styles.panel} role="status">
          <p>
            Accuracy: off by about <strong>{errorPct}%</strong> of the screen width
          </p>
          <p>
            Tracking speed: <strong>{rate.toFixed(0)}</strong> frames per second
          </p>
          <p>{gaze ? 'Look at the crosses: the circle should land on them.' : 'Face not found'}</p>
          <div className={styles.buttons}>
            <button
              type="button"
              className={tabletStyles.secondaryButton}
              onClick={() => setStep({ kind: 'calibrating' })}
            >
              Calibrate again
            </button>
            <button type="button" className={tabletStyles.secondaryButton} onClick={stop}>
              Finish
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TabletScreen title="Eye tracking test">
      <p className={tabletStyles.message}>
        For researchers. Put the tablet in its stand, sit where a participant would, and calibrate. A circle then shows
        where the tablet thinks you are looking.
      </p>
      {step.kind === 'failed' && <p className={`${tabletStyles.message} ${tabletStyles.error}`}>{step.message}</p>}
      <button type="button" className={tabletStyles.primaryButton} onClick={start} disabled={step.kind === 'starting'}>
        {step.kind === 'starting' ? 'Starting the camera…' : 'Start'}
      </button>
      <Link href="/tablet/check" className={tabletStyles.secondaryButton}>
        Back to device check
      </Link>
    </TabletScreen>
  );
}
