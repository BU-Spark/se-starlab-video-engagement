/**
 * Timing test for the lab tablet: measures, on the device itself, how far the timestamps the session
 * records can be from what really happened on screen. It backs the design doc's millisecond-timestamp
 * requirement; the step-by-step tester guide is docs/timing-test.md.
 *
 * What it measures (all on the performance.now() clock the session uses):
 * - timer resolution;
 * - frame intervals (stutter);
 * - video start: the `playing` event (recorded as video_start_at) versus the moment the next video frame
 *   is due on screen (requestVideoFrameCallback);
 * - touch: the touch's own timestamp (recorded for Like/Dislike and survey times) versus when the page
 *   handled it and when the reaction could first be on screen;
 * - the app clock (performance.timeOrigin + performance.now(), used for every *_at time) versus the
 *   server clock, and how that changes while the page stays open (drift).
 *
 * What it cannot measure: the touch screen's own delay before the browser hears about the touch. That
 * needs a slow-motion camera (see the guide); the tap target flashes white to make that easy.
 *
 * The summary and grading functions are pure so they can be unit tested; the measuring ones need a browser.
 */

import type { CheckRow, CheckStatus } from './deviceCheck';

/** Pass limits, in ms. Proposed in the timing test plan; confirm with the PI. */
export const TIMING_LIMITS = {
  /** performance.now() must resolve at least this finely */
  resolutionMs: 1,
  /** Spread (SD) of a delay: within this it is a stable offset that can be corrected afterwards */
  sdMs: 8,
  /** 95% of delays within one frame at 60 Hz */
  p95Ms: 17,
  /** App clock versus server clock */
  clockOffsetMs: 50,
  /** Change of the app clock versus the server over a session */
  driftMs: 10,
  /** Drift is only graded once the page has been open this long */
  driftMinMinutes: 20,
} as const;

export const VIDEO_RUNS = 20;
export const TAP_COUNT = 30;
export const TIMING_VIDEO_SRC = '/timing/timing-test.mp4';

export interface Stats {
  n: number;
  mean: number;
  sd: number;
  min: number;
  max: number;
  /** 95th percentile of the absolute values */
  p95Abs: number;
}

/** One round trip to /api/time: app-clock times before and after, and the server's time. */
export interface ClockSample {
  sentMs: number;
  receivedMs: number;
  serverMs: number;
}

export interface ClockOffset {
  /** App clock minus server clock */
  offsetMs: number;
  /** ± half the round trip of the sample used */
  uncertaintyMs: number;
  roundTripMs: number;
}

export interface TapSample {
  /** The touch's own timestamp (what the session records) */
  eventAt: number;
  /** performance.now() when the handler ran */
  handledAt: number;
  /** Start of the first frame after the white flash was set: the flash is on screen about one frame later */
  frameAt: number | null;
}

export interface DriftReading {
  /** Change of the app-vs-server offset since the first run on this page */
  changeMs: number;
  /** Change of the app clock versus the device's own clock (Date.now) since the page opened */
  appVsDeviceMs: number;
  elapsedMin: number;
}

export interface TimingResult {
  at: string;
  timerResolutionMs: number | null;
  frameIntervalsMs: number[];
  /** false when the browser has no requestVideoFrameCallback */
  videoFrameCallback: boolean;
  /** Next frame due on screen minus the `playing` event, per run */
  videoStartDelaysMs: number[];
  clock: ClockOffset | null;
  drift: DriftReading | null;
  taps: TapSample[];
}

// ---------------------------------------------------------------------------------------------
// Pure helpers

export function summarize(values: number[]): Stats | null {
  const xs = values.filter((v) => Number.isFinite(v));
  if (!xs.length) return null;
  const n = xs.length;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  const abs = xs.map(Math.abs).sort((a, b) => a - b);
  // Nearest-rank percentile.
  const p95Abs = abs[Math.min(n - 1, Math.ceil(0.95 * n) - 1)];
  return { n, mean, sd, min: Math.min(...xs), max: Math.max(...xs), p95Abs };
}

/** The sample with the shortest round trip tells the most about the offset (as in NTP). */
export function bestClockOffset(samples: ClockSample[]): ClockOffset | null {
  const valid = samples.filter((s) => s.receivedMs >= s.sentMs && Number.isFinite(s.serverMs));
  if (!valid.length) return null;
  const best = valid.reduce((a, b) => (b.receivedMs - b.sentMs < a.receivedMs - a.sentMs ? b : a));
  const roundTripMs = best.receivedMs - best.sentMs;
  return {
    offsetMs: (best.sentMs + best.receivedMs) / 2 - best.serverMs,
    uncertaintyMs: roundTripMs / 2,
    roundTripMs,
  };
}

const ms = (value: number, digits = 1) => `${value.toFixed(digits)} ms`;
const signed = (value: number, digits = 1) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(digits)} ms`;
const spread = (s: Stats) => `${signed(s.mean)} ± ${ms(s.sd)} (95% within ${ms(s.p95Abs)}, n=${s.n})`;

/** Stable is what matters: a steady offset can be subtracted, a wide spread cannot. */
function gradeSpread(s: Stats): CheckStatus {
  if (s.sd <= TIMING_LIMITS.sdMs) return 'ok';
  return s.sd <= TIMING_LIMITS.p95Ms ? 'warn' : 'fail';
}

export const tapDelays = (taps: TapSample[]) => ({
  handled: taps.map((t) => t.handledAt - t.eventAt),
  frame: taps.filter((t) => t.frameAt !== null).map((t) => (t.frameAt as number) - t.eventAt),
});

/** Grades a run. Order matters: it is the order on screen and in the copied report. */
export function evaluateTiming(result: TimingResult): CheckRow[] {
  const rows: CheckRow[] = [];

  const res = result.timerResolutionMs;
  rows.push({
    label: 'Timer resolution',
    value: res === null ? 'Not measured' : res < 0.1 ? `${(res * 1000).toFixed(0)} µs` : ms(res, 2),
    status: res === null ? 'info' : res <= TIMING_LIMITS.resolutionMs ? 'ok' : 'fail',
    hint:
      res !== null && res > TIMING_LIMITS.resolutionMs
        ? 'The browser rounds time too coarsely. Use Chrome.'
        : undefined,
  });

  const frames = summarize(result.frameIntervalsMs);
  if (frames) {
    const hz = 1000 / frames.mean;
    // A frame more than 1.5× the usual interval is a dropped frame.
    const dropped = result.frameIntervalsMs.filter((v) => v > frames.mean * 1.5).length;
    const share = dropped / frames.n;
    rows.push({
      label: 'Frame rate',
      value: `${hz.toFixed(0)} Hz, ${ms(frames.mean)} ± ${ms(frames.sd)}, ${dropped} of ${frames.n} frames late`,
      status: share <= 0.01 ? 'ok' : share <= 0.05 ? 'warn' : 'fail',
      hint: share > 0.01 ? 'Close other apps, turn off battery saver and run again.' : undefined,
    });
  } else {
    rows.push({
      label: 'Frame rate',
      value: 'Not measured',
      status: 'info',
      hint: 'Keep the screen on and the page in front.',
    });
  }

  const video = summarize(result.videoStartDelaysMs);
  rows.push({
    label: 'Video start → on screen',
    value: !result.videoFrameCallback ? 'Not supported' : video ? spread(video) : 'Not measured',
    status: !result.videoFrameCallback ? 'warn' : video ? gradeSpread(video) : 'info',
    hint: !result.videoFrameCallback
      ? 'This browser cannot report when video frames reach the screen. Use Chrome.'
      : video
        ? video.sd <= TIMING_LIMITS.sdMs
          ? `video_start_at is on average ${signed(video.mean, 0)} from the picture moving; subtract it if needed.`
          : 'Video start times vary too much on this device. Close other apps and run again.'
        : 'The test video did not play. Check the connection and run again.',
  });

  const taps = tapDelays(result.taps);
  const handled = summarize(taps.handled);
  rows.push({
    label: 'Touch → handled',
    value: handled ? spread(handled) : 'Not measured',
    status: 'info',
    hint: handled
      ? 'Not in the data: the session records the touch’s own timestamp, not when the page handled it.'
      : 'Tap the circle to measure.',
  });
  const frame = summarize(taps.frame);
  rows.push({
    label: 'Touch → on screen',
    value: frame ? `${spread(frame)}, plus about one frame` : 'Not measured',
    status: frame ? gradeSpread(frame) : 'info',
    hint: frame
      ? 'For the camera check: film the taps at 240 fps; finger-to-flash on video minus this is the touch screen’s own delay.'
      : undefined,
  });

  const clock = result.clock;
  rows.push({
    label: 'App clock vs server',
    value: clock ? `${signed(clock.offsetMs, 0)} (± ${ms(clock.uncertaintyMs, 0)})` : 'Not measured',
    status: !clock
      ? 'info'
      : Math.abs(clock.offsetMs) - clock.uncertaintyMs <= TIMING_LIMITS.clockOffsetMs
        ? 'ok'
        : 'warn',
    hint: !clock
      ? 'Needs the internet. Connect to Wi-Fi and run again.'
      : Math.abs(clock.offsetMs) - clock.uncertaintyMs > TIMING_LIMITS.clockOffsetMs
        ? 'All *_at times are off by about this much. Turn on “Automatic date and time”, then reload this page.'
        : undefined,
  });

  const drift = result.drift;
  const graded = drift !== null && drift.elapsedMin >= TIMING_LIMITS.driftMinMinutes;
  rows.push({
    label: 'Clock drift',
    value: drift
      ? `${signed(drift.changeMs, 0)} in ${drift.elapsedMin.toFixed(0)} min (app vs device clock ${signed(drift.appVsDeviceMs, 0)})`
      : 'First run',
    status: !graded ? 'info' : Math.abs(drift.changeMs) <= TIMING_LIMITS.driftMs ? 'ok' : 'warn',
    hint: !graded
      ? `Leave this page open for ${TIMING_LIMITS.driftMinMinutes}–30 minutes, then tap Run again.`
      : Math.abs(drift.changeMs) > TIMING_LIMITS.driftMs
        ? 'Times late in a long session drift from the start. Keep sessions short or correct by time.'
        : undefined,
  });

  return rows;
}

/** Plain-text report for the results sheet. `device` rows come from the device check. */
export function formatTimingReport(rows: CheckRow[], device: CheckRow[], at: string, userAgent: string): string {
  const mark: Record<CheckStatus, string> = { ok: 'OK  ', warn: 'WARN', fail: 'FAIL', info: '    ' };
  return [
    'STAR Lab timing test',
    at,
    '',
    ...device.map((r) => `      ${r.label}: ${r.value}`),
    '',
    ...rows.map((r) => `${mark[r.status]}  ${r.label}: ${r.value}`),
    '',
    `User agent: ${userAgent}`,
  ].join('\n');
}

/** Every raw measurement, one per line, for analysis in a spreadsheet. */
export function timingSamplesCsv(result: TimingResult): string {
  const lines = ['measure,index,value_ms'];
  const add = (measure: string, values: number[]) =>
    values.forEach((v, i) => lines.push(`${measure},${i + 1},${Number(v.toFixed(3))}`));
  add('frame_interval', result.frameIntervalsMs);
  add('video_start_to_screen', result.videoStartDelaysMs);
  const taps = tapDelays(result.taps);
  add('touch_to_handled', taps.handled);
  add('touch_to_frame', taps.frame);
  if (result.timerResolutionMs !== null) add('timer_resolution', [result.timerResolutionMs]);
  if (result.clock) add('app_clock_minus_server', [result.clock.offsetMs]);
  if (result.drift) add('drift_since_first_run', [result.drift.changeMs]);
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------------------------
// Browser side

/** The app clock every *_at time is built from (see app/utils/runner/clock.ts). */
export const appClockMs = () => performance.timeOrigin + performance.now();

const delay = (msToWait: number) => new Promise((resolve) => setTimeout(resolve, msToWait));

/** Smallest step of performance.now(), from a busy loop of at most 50 ms. */
export function measureTimerResolution(): number | null {
  let smallest = Infinity;
  let last = performance.now();
  const end = last + 50;
  while (true) {
    const now = performance.now();
    if (now > last) {
      smallest = Math.min(smallest, now - last);
      last = now;
    }
    if (now >= end) break;
  }
  return Number.isFinite(smallest) ? smallest : null;
}

/** Intervals between `count` animation frames; empty when the page is hidden or frames stall. */
export function measureFrameIntervals(count = 300): Promise<number[]> {
  if (typeof requestAnimationFrame !== 'function' || document.visibilityState !== 'visible') {
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    const intervals: number[] = [];
    let last = 0;
    const timeout = setTimeout(() => resolve([]), count * 50);
    const tick = (t: number) => {
      if (last) intervals.push(t - last);
      last = t;
      if (intervals.length < count) requestAnimationFrame(tick);
      else {
        clearTimeout(timeout);
        resolve(intervals);
      }
    };
    requestAnimationFrame(tick);
  });
}

/** Round trips to /api/time; the shortest one gives the offset. */
export async function measureClockOffset(samples = 8): Promise<ClockOffset | null> {
  const collected: ClockSample[] = [];
  for (let i = 0; i < samples; i++) {
    try {
      const sentMs = appClockMs();
      const res = await fetch('/api/time?t=' + Math.round(sentMs), { cache: 'no-store' });
      const receivedMs = appClockMs();
      const body = (await res.json()) as { now?: unknown };
      if (res.ok && typeof body.now === 'number') collected.push({ sentMs, receivedMs, serverMs: body.now });
    } catch {
      // Skip this sample.
    }
  }
  return bestClockOffset(collected);
}

function waitFor(target: EventTarget, type: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      target.removeEventListener(type, done);
      resolve(false);
    }, timeoutMs);
    function done() {
      clearTimeout(timer);
      resolve(true);
    }
    target.addEventListener(type, done, { once: true });
  });
}

/**
 * Plays the (muted, visible) test video from the start `runs` times, as a session does with a preloaded
 * video that was paused at its first frame. Each run gives the time from the `playing` event (which the
 * session records as video_start_at) to when the next frame is due on screen; negative means the
 * picture moved before the event arrived.
 */
export async function measureVideoStart(
  video: HTMLVideoElement,
  runs = VIDEO_RUNS,
  onRun?: (done: number) => void
): Promise<number[]> {
  if (typeof video.requestVideoFrameCallback !== 'function') return [];
  if (video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) {
    video.load();
    if (!(await waitFor(video, 'canplaythrough', 15000))) return [];
  }
  const delays: number[] = [];
  for (let i = 0; i < runs; i++) {
    video.pause();
    video.currentTime = 0;
    await waitFor(video, 'seeked', 2000);
    // Let the first frame settle on screen, as it has on a preloaded slide.
    await delay(300);
    const result = await new Promise<number | null>((resolve) => {
      let playingAt: number | null = null;
      let frameAt: number | null = null;
      const timer = setTimeout(() => resolve(null), 3000);
      const finish = () => {
        if (playingAt === null || frameAt === null) return;
        clearTimeout(timer);
        resolve(frameAt - playingAt);
      };
      video.addEventListener(
        'playing',
        (e) => {
          playingAt = e.timeStamp;
          finish();
        },
        { once: true }
      );
      video.requestVideoFrameCallback((now, meta) => {
        frameAt = meta.expectedDisplayTime || now;
        finish();
      });
      video.play().catch(() => {
        clearTimeout(timer);
        resolve(null);
      });
    });
    if (result !== null) delays.push(result);
    onRun?.(i + 1);
  }
  video.pause();
  return delays;
}
