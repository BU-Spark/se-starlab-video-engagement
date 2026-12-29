'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { tabletStyles } from '../../../components/TabletScreen';
import { collectDeviceInfo, evaluateDevice, type CheckRow, type DeviceInfo } from '@/app/utils/device/deviceCheck';
import {
  appClockMs,
  evaluateTiming,
  formatTimingReport,
  measureClockOffset,
  measureFrameIntervals,
  measureTimerResolution,
  measureVideoStart,
  timingSamplesCsv,
  TAP_COUNT,
  TIMING_VIDEO_SRC,
  VIDEO_RUNS,
  type ClockOffset,
  type TapSample,
  type TimingResult,
} from '@/app/utils/device/timingTest';
import checkStyles from '../DeviceCheck.module.css';
import styles from './TimingTest.module.css';

const STATUS_TEXT = { ok: 'OK', warn: 'Check', fail: 'Problem', info: '' } as const;
const DEVICE_ROWS = ['Model', 'Android version', 'Browser', 'Refresh rate'];

type Phase =
  | { name: 'intro' }
  | { name: 'measuring'; step: string }
  | { name: 'tapping' }
  | { name: 'done'; result: TimingResult; rows: CheckRow[] };

/** Everything measured before the taps; the taps finish the run. */
type Measured = Omit<TimingResult, 'taps' | 'drift'>;

/**
 * Timing test for researchers: measures how far the session's timestamps can be from what happened on
 * screen on this device. Tester guide: docs/timing-test.md.
 */
export function TimingTest() {
  const [phase, setPhase] = useState<Phase>({ name: 'intro' });
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [taps, setTaps] = useState(0);
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const videoRef = useRef<HTMLVideoElement>(null);
  const targetRef = useRef<HTMLButtonElement>(null);
  const partial = useRef<Measured | null>(null);
  const tapSamples = useRef<TapSample[]>([]);
  // Drift is measured against the first run on this page and the clocks when the page opened.
  const firstClock = useRef<{ clock: ClockOffset; at: number } | null>(null);
  const appVsDeviceAtOpen = useRef(0);

  useEffect(() => {
    appVsDeviceAtOpen.current = appClockMs() - Date.now();
    let live = true;
    collectDeviceInfo().then((info) => {
      if (live) setDevice(info);
    });
    return () => {
      live = false;
    };
  }, []);

  const start = async () => {
    setCopied('idle');
    setPhase({ name: 'measuring', step: 'Timer and screen…' });
    // Let the page paint the progress text before the busy loop.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const timerResolutionMs = measureTimerResolution();
    const frameIntervalsMs = await measureFrameIntervals();
    setPhase({ name: 'measuring', step: 'Clock…' });
    const clock = await measureClockOffset();
    const video = videoRef.current;
    const videoFrameCallback = !!video && typeof video.requestVideoFrameCallback === 'function';
    setPhase({ name: 'measuring', step: `Video start 0 of ${VIDEO_RUNS}…` });
    const videoStartDelaysMs = video
      ? await measureVideoStart(video, VIDEO_RUNS, (done) =>
          setPhase({ name: 'measuring', step: `Video start ${done} of ${VIDEO_RUNS}…` })
        )
      : [];
    partial.current = {
      at: new Date().toISOString(),
      timerResolutionMs,
      frameIntervalsMs,
      videoFrameCallback,
      videoStartDelaysMs,
      clock,
    };
    tapSamples.current = [];
    setTaps(0);
    setPhase({ name: 'tapping' });
  };

  const finish = (samples: TapSample[]) => {
    const measured = partial.current;
    if (!measured) return;
    let drift: TimingResult['drift'] = null;
    if (measured.clock) {
      if (!firstClock.current) firstClock.current = { clock: measured.clock, at: Date.now() };
      else {
        drift = {
          changeMs: measured.clock.offsetMs - firstClock.current.clock.offsetMs,
          appVsDeviceMs: appClockMs() - Date.now() - appVsDeviceAtOpen.current,
          elapsedMin: (Date.now() - firstClock.current.at) / 60000,
        };
      }
    }
    const result: TimingResult = { ...measured, drift, taps: samples };
    setPhase({ name: 'done', result, rows: evaluateTiming(result) });
  };

  const onTap = (e: PointerEvent<HTMLButtonElement>) => {
    const handledAt = performance.now();
    e.preventDefault();
    if (tapSamples.current.length >= TAP_COUNT) return;
    const sample: TapSample = { eventAt: e.timeStamp, handledAt, frameAt: null };
    // Several taps can share a frame, so each one knows its own number and only the last finishes the run.
    const count = tapSamples.current.push(sample);
    // Flash white straight away (not through React) so a slow-motion camera can see the reaction.
    const target = targetRef.current;
    target?.classList.add(styles.flash);
    requestAnimationFrame((frameStart) => {
      sample.frameAt = frameStart;
      setTimeout(() => target?.classList.remove(styles.flash), 120);
      setTaps((shown) => Math.max(shown, count));
      if (count === TAP_COUNT) setTimeout(() => finish(tapSamples.current), 300);
    });
  };

  const deviceRows = device ? evaluateDevice(device).filter((r) => DEVICE_ROWS.includes(r.label)) : [];

  const copy = async () => {
    if (phase.name !== 'done') return;
    try {
      await navigator.clipboard.writeText(
        formatTimingReport(phase.rows, deviceRows, phase.result.at, device?.userAgent ?? navigator.userAgent)
      );
      setCopied('done');
    } catch {
      setCopied('failed');
    }
  };

  const download = () => {
    if (phase.name !== 'done') return;
    const blob = new Blob([timingSamplesCsv(phase.result)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const model = (device?.model || 'device').replace(/[^\w-]+/g, '_');
    link.download = `timing-${model}-${phase.result.at.replace(/[:.]/g, '-')}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const measuring = phase.name === 'measuring';

  return (
    <section className={checkStyles.screen}>
      <header className={checkStyles.header}>
        <div className={checkStyles.logo} aria-hidden="true">
          STAR Lab
        </div>
        <h1 className={checkStyles.title}>Timing test</h1>
        <p className={checkStyles.intro}>
          For researchers. Measures how accurate the session&apos;s timestamps are on this device.
        </p>
      </header>

      {deviceRows.length > 0 && (
        <ul className={checkStyles.list} aria-label="This device">
          {deviceRows.map((row) => (
            <li key={row.label} className={checkStyles.row}>
              <div className={checkStyles.rowMain}>
                <span className={checkStyles.label}>{row.label}</span>
                <span className={checkStyles.value}>{row.value}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {phase.name === 'intro' && (
        <div className={styles.panel}>
          <p className={tabletStyles.message}>
            Takes about a minute. Keep the screen on and this page in front, close other apps, and turn off battery
            saver. Then tap the circle {TAP_COUNT} times when asked.
          </p>
          <button type="button" className={tabletStyles.primaryButton} onClick={start} disabled={!device}>
            {device ? 'Start' : 'Reading this device…'}
          </button>
        </div>
      )}

      {/* Stays mounted while measuring: the browser only reports frames of a video that is on screen. */}
      <div className={styles.panel} hidden={!measuring}>
        <p className={tabletStyles.message} role="status">
          {measuring ? phase.step : ''}
        </p>
        <video
          ref={videoRef}
          className={styles.video}
          src={TIMING_VIDEO_SRC}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-label="Timing test video"
        />
      </div>

      {phase.name === 'tapping' && (
        <div className={styles.panel}>
          <p className={tabletStyles.message} role="status">
            Tap the circle, one tap at a time: {taps} of {TAP_COUNT}
          </p>
          <button
            ref={targetRef}
            type="button"
            className={styles.target}
            aria-label="Tap target"
            onPointerDown={onTap}
          />
        </div>
      )}

      {phase.name === 'done' && (
        <>
          <ul className={checkStyles.list} aria-label="Results">
            {phase.rows.map((row) => (
              <li key={row.label} className={checkStyles.row} data-status={row.status}>
                <div className={checkStyles.rowMain}>
                  <span className={checkStyles.label}>{row.label}</span>
                  <span className={checkStyles.value}>{row.value}</span>
                  {STATUS_TEXT[row.status] && <span className={checkStyles.badge}>{STATUS_TEXT[row.status]}</span>}
                </div>
                {row.hint && <p className={checkStyles.hint}>{row.hint}</p>}
              </li>
            ))}
          </ul>
          <div className={checkStyles.actions}>
            <button type="button" className={tabletStyles.primaryButton} onClick={copy}>
              {copied === 'done' ? 'Copied' : 'Copy report'}
            </button>
            <button type="button" className={tabletStyles.secondaryButton} onClick={download}>
              Download samples (CSV)
            </button>
            <button type="button" className={tabletStyles.secondaryButton} onClick={start}>
              Run again
            </button>
          </div>
          {copied === 'failed' && (
            <p className={`${tabletStyles.message} ${tabletStyles.error}`}>
              Could not copy. Take a screenshot of this page instead.
            </p>
          )}
        </>
      )}

      {!measuring && phase.name !== 'tapping' && (
        <div className={checkStyles.actions}>
          <Link href="/tablet/check" className={`${tabletStyles.secondaryButton} ${checkStyles.linkButton}`}>
            Back to device check
          </Link>
        </div>
      )}
    </section>
  );
}
