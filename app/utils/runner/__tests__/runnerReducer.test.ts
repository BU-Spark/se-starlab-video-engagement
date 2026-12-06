import type { Block } from '@/app/types';
import { createRunnerState, runnerReducer, type RunnerAction, type RunnerState } from '../runnerReducer';

const blocks: Block[] = [
  { id: 'b1', type: 'instructions', label: 'instruction1', text: 'Hi' },
  { id: 'b2', type: 'video', label: 'video1', videoUrl: '/v.mp4', fileName: 'testvideo1.mp4' },
  { id: 'b3', type: 'survey', label: 'survey1', prompt: 'Q?', options: ['Agree', 'Neutral', 'Disagree'] },
];

const iso = '2026-10-16T00:00:00.000Z';
const run = (actions: RunnerAction[]): RunnerState => actions.reduce(runnerReducer, createRunnerState(blocks));

describe('runnerReducer', () => {
  it('records watch time for each block and finishes after the last one', () => {
    const state = run([
      { type: 'start', now: 1000, iso },
      { type: 'next', now: 3500, iso },
      { type: 'next', now: 9000, iso },
      { type: 'next', now: 12000, iso },
    ]);
    expect(state.finished).toBe(true);
    expect(state.rows.map((r) => [r.blockId, r.order, r.stimulus, r.watchTimeMs])).toEqual([
      ['b1', 1, 'instruction1', 2500],
      ['b2', 2, 'testvideo1.mp4', 5500],
      ['b3', 3, 'survey1', 3000],
    ]);
  });

  it('keeps the final Like/Dislike with its first-tap time; a choice taken back has no time', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'next', now: 1000, iso },
      { type: 'button', choice: 'Dislike', now: 5200 },
      { type: 'button', choice: 'Like', now: 6000 },
      { type: 'next', now: 7000, iso },
      { type: 'button', choice: 'Like', now: 7500 },
      { type: 'button', choice: null, now: 7800 },
      { type: 'next', now: 8000, iso },
    ]);
    expect(state.rows[1]).toMatchObject({ likeDislike: 'Like', likeDislikeTimeMs: 4200 });
    expect(state.rows[2]).toMatchObject({ likeDislike: null, likeDislikeTimeMs: null });
  });

  it('lets survey answers switch but keeps the first-touch time', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'next', now: 0, iso },
      { type: 'next', now: 100, iso },
      { type: 'bubble', option: 'Agree', now: 1100 },
      { type: 'bubble', option: 'Neutral', now: 4000 },
      { type: 'next', now: 5000, iso },
    ]);
    expect(state.rows[2]).toMatchObject({ surveyAnswer: 'Neutral', surveyTimeMs: 1000, watchTimeMs: 4900 });
    expect(state.rows[2]).toMatchObject({ likeDislike: null, likeDislikeTimeMs: null });
  });

  it('marks swipe-up rows and creates a new row for the return viewing', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'next', now: 1000, iso },
      { type: 'next', now: 2000, iso },
      { type: 'previous', now: 2500, iso },
      { type: 'next', now: 4000, iso },
    ]);
    expect(state.index).toBe(2);
    expect(state.rows.map((r) => [r.blockId, r.swipedUp, r.watchTimeMs])).toEqual([
      ['b1', 0, 1000],
      ['b2', 0, 1000],
      ['b3', 1, 500],
      ['b2', 0, 1500],
    ]);
  });

  it('ignores previous on the first block and actions after finishing', () => {
    let state = run([
      { type: 'start', now: 0, iso },
      { type: 'previous', now: 10, iso },
    ]);
    expect(state.rows).toHaveLength(0);
    const finishAll: RunnerAction[] = [
      { type: 'next', now: 1, iso },
      { type: 'next', now: 2, iso },
      { type: 'next', now: 3, iso },
    ];
    state = finishAll.reduce(runnerReducer, state);
    const finished = runnerReducer(state, { type: 'next', now: 99, iso });
    expect(finished).toBe(state);
  });

  it('does nothing before start', () => {
    const initial = createRunnerState(blocks);
    expect(runnerReducer(initial, { type: 'next', now: 5, iso })).toBe(initial);
  });

  it('records when the video first played and when the participant left it', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'next', now: 1000, iso: 'T1' },
      { type: 'videoPlaying', blockId: 'b2', iso: 'T-play' },
      { type: 'videoPlaying', blockId: 'b2', iso: 'T-play-again' }, // resume or loop: ignored
      { type: 'next', now: 9000, iso: 'T-leave' },
      { type: 'next', now: 10000, iso: 'T-end' },
    ]);
    expect(state.rows[0]).toMatchObject({ videoStartAtIso: null, videoEndAtIso: null });
    expect(state.rows[1]).toMatchObject({ videoStartAtIso: 'T-play', videoEndAtIso: 'T-leave' });
    expect(state.rows[2]).toMatchObject({ videoStartAtIso: null, videoEndAtIso: null });
  });

  it('ignores video events for a block that is no longer shown', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'videoPlaying', blockId: 'b2', iso: 'late' },
      { type: 'pause', blockId: 'b2', now: 100 },
      { type: 'next', now: 1000, iso },
    ]);
    expect(state.rows[0]).toMatchObject({ videoStartAtIso: null, pauseCount: 0, pausedMs: 0 });
  });

  it('counts tap pauses and their total time, including one still running when leaving', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'next', now: 1000, iso },
      { type: 'pause', blockId: 'b2', now: 2000 },
      { type: 'pause', blockId: 'b2', now: 2100 }, // already paused
      { type: 'resume', blockId: 'b2', now: 2600 },
      { type: 'resume', blockId: 'b2', now: 2700 }, // not paused
      { type: 'pause', blockId: 'b2', now: 4000 },
      { type: 'next', now: 4300, iso },
    ]);
    expect(state.rows[1]).toMatchObject({ pauseCount: 2, pausedMs: 900 });
  });

  it('records when the comments panel was first opened and how long it stayed open', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'next', now: 1000, iso },
      { type: 'commentsOpen', blockId: 'b2', now: 3000 },
      { type: 'commentsOpen', blockId: 'b2', now: 3100 }, // already open
      { type: 'commentsClose', blockId: 'b2', now: 5000 },
      { type: 'commentsClose', blockId: 'b2', now: 5100 }, // not open
      { type: 'commentsOpen', blockId: 'b2', now: 7000 }, // still open when leaving
      { type: 'next', now: 7500, iso },
    ]);
    expect(state.rows[0]).toMatchObject({ commentTimeMs: null, commentsOpenMs: 0 });
    expect(state.rows[1]).toMatchObject({ commentTimeMs: 2000, commentsOpenMs: 2500 });
  });

  it('records comment likes, unlikes and posted comments with their times', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'next', now: 1000, iso },
      { type: 'commentLike', blockId: 'b2', comment: 0, liked: true, now: 2000 },
      { type: 'commentLike', blockId: 'b2', comment: 0, liked: false, now: 2500 },
      { type: 'commentLike', blockId: 'b2', comment: 0, liked: true, own: true, now: 4500 },
      { type: 'commentWrite', blockId: 'b2', text: '  so true  ', now: 4000 },
      { type: 'commentWrite', blockId: 'b2', text: '   ', now: 4100 }, // blank: ignored
      { type: 'commentLike', blockId: 'b1', comment: 1, liked: true, now: 4200 }, // not shown: ignored
      { type: 'next', now: 5000, iso },
    ]);
    expect(state.rows[0]).toMatchObject({ commentLikes: [], writtenComments: [] });
    expect(state.rows[1]).toMatchObject({
      commentLikes: [
        { comment: 0, liked: true, timeMs: 1000 },
        { comment: 0, liked: false, timeMs: 1500 },
        { comment: 0, own: true, liked: true, timeMs: 3500 },
      ],
      writtenComments: [{ text: 'so true', timeMs: 3000 }],
    });
  });

  it('ignores comment events for a block that is no longer shown', () => {
    const state = run([
      { type: 'start', now: 0, iso },
      { type: 'commentsOpen', blockId: 'b2', now: 100 },
      { type: 'next', now: 1000, iso },
    ]);
    expect(state.rows[0]).toMatchObject({ commentTimeMs: null, commentsOpenMs: 0 });
  });
});
