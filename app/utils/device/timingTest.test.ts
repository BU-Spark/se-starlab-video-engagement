import {
  bestClockOffset,
  evaluateTiming,
  formatTimingReport,
  summarize,
  timingSamplesCsv,
  TIMING_LIMITS,
  type TimingResult,
} from './timingTest';

const steady: TimingResult = {
  at: '2026-12-02T15:00:00.000Z',
  timerResolutionMs: 0.1,
  frameIntervalsMs: Array.from({ length: 100 }, () => 16.7),
  videoFrameCallback: true,
  videoStartDelaysMs: [30, 32, 28, 31, 29],
  clock: { offsetMs: 12, uncertaintyMs: 20, roundTripMs: 40 },
  drift: null,
  taps: [
    { eventAt: 1000, handledAt: 1004, frameAt: 1010 },
    { eventAt: 2000, handledAt: 2006, frameAt: 2012 },
  ],
};

const row = (result: TimingResult, label: string) => {
  const found = evaluateTiming(result).find((r) => r.label === label);
  if (!found) throw new Error('No row ' + label);
  return found;
};

describe('summarize', () => {
  it('gives mean, sample SD and the 95th percentile of absolute values', () => {
    const s = summarize([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, -100]);
    expect(s).not.toBeNull();
    expect(s!.n).toBe(20);
    expect(s!.mean).toBeCloseTo(4.5);
    expect(s!.min).toBe(-100);
    expect(s!.max).toBe(19);
    // 19th of 20 sorted absolute values
    expect(s!.p95Abs).toBe(19);
    expect(summarize([5])!.sd).toBe(0);
  });

  it('returns null without finite values', () => {
    expect(summarize([])).toBeNull();
    expect(summarize([NaN, Infinity])).toBeNull();
  });
});

describe('bestClockOffset', () => {
  it('uses the shortest round trip', () => {
    const offset = bestClockOffset([
      { sentMs: 0, receivedMs: 200, serverMs: 50 },
      { sentMs: 1000, receivedMs: 1020, serverMs: 1000 },
    ]);
    expect(offset).toEqual({ offsetMs: 10, uncertaintyMs: 10, roundTripMs: 20 });
  });

  it('ignores impossible samples', () => {
    expect(bestClockOffset([{ sentMs: 10, receivedMs: 5, serverMs: 0 }])).toBeNull();
    expect(bestClockOffset([])).toBeNull();
  });
});

describe('evaluateTiming', () => {
  it('passes a steady device', () => {
    expect(row(steady, 'Timer resolution')).toMatchObject({ status: 'ok', value: '0.10 ms' });
    expect(row(steady, 'Frame rate')).toMatchObject({ status: 'ok' });
    expect(row(steady, 'Frame rate').value).toMatch(/^60 Hz/);
    const video = row(steady, 'Video start → on screen');
    expect(video.status).toBe('ok');
    expect(video.value).toMatch(/^\+30\.0 ms ± 1\.6 ms/);
    expect(video.hint).toMatch(/\+30 ms/);
    expect(row(steady, 'Touch → handled')).toMatchObject({ status: 'info' });
    expect(row(steady, 'Touch → on screen').status).toBe('ok');
    expect(row(steady, 'App clock vs server')).toMatchObject({ status: 'ok', value: '+12 ms (± 20 ms)' });
    expect(row(steady, 'Clock drift')).toMatchObject({ status: 'info', value: 'First run' });
  });

  it('flags spread, dropped frames, a wrong clock and drift', () => {
    const shaky: TimingResult = {
      ...steady,
      timerResolutionMs: 5,
      frameIntervalsMs: [...Array.from({ length: 90 }, () => 16.7), ...Array.from({ length: 10 }, () => 50)],
      videoStartDelaysMs: [0, 60, 10, 80, 5, 70],
      clock: { offsetMs: -900, uncertaintyMs: 15, roundTripMs: 30 },
      drift: { changeMs: 25, appVsDeviceMs: 24, elapsedMin: 30 },
    };
    expect(row(shaky, 'Timer resolution').status).toBe('fail');
    expect(row(shaky, 'Frame rate').status).toBe('fail');
    expect(row(shaky, 'Video start → on screen').status).toBe('fail');
    expect(row(shaky, 'App clock vs server').status).toBe('warn');
    expect(row(shaky, 'Clock drift')).toMatchObject({
      status: 'warn',
      value: '+25 ms in 30 min (app vs device clock +24 ms)',
    });
  });

  it('grades drift only after the page has been open long enough', () => {
    const early = {
      ...steady,
      drift: { changeMs: 40, appVsDeviceMs: 0, elapsedMin: TIMING_LIMITS.driftMinMinutes - 1 },
    };
    expect(row(early, 'Clock drift').status).toBe('info');
  });

  it('says what is missing', () => {
    const empty: TimingResult = {
      ...steady,
      timerResolutionMs: null,
      frameIntervalsMs: [],
      videoFrameCallback: false,
      videoStartDelaysMs: [],
      clock: null,
      taps: [],
    };
    expect(row(empty, 'Video start → on screen')).toMatchObject({ status: 'warn', value: 'Not supported' });
    expect(row(empty, 'App clock vs server').value).toBe('Not measured');
    expect(row(empty, 'Touch → on screen').value).toBe('Not measured');
  });
});

describe('exports', () => {
  it('formats a report and a CSV of every sample', () => {
    const report = formatTimingReport(
      evaluateTiming(steady),
      [{ label: 'Model', value: 'SM-X200', status: 'info' }],
      steady.at,
      'UA'
    );
    expect(report).toContain('Model: SM-X200');
    expect(report).toContain('OK    Timer resolution: 0.10 ms');
    const csv = timingSamplesCsv(steady).trim().split('\n');
    expect(csv[0]).toBe('measure,index,value_ms');
    expect(csv).toContain('video_start_to_screen,1,30');
    expect(csv).toContain('touch_to_handled,2,6');
    expect(csv).toContain('touch_to_frame,1,10');
    expect(csv).toContain('app_clock_minus_server,1,12');
    expect(csv.filter((l) => l.startsWith('frame_interval'))).toHaveLength(100);
  });
});
