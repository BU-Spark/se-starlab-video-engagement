import type { BlockResult } from '@/app/types';
import { GazeBuffer } from '../gazeBuffer';

const row = (startedAtIso: string): BlockResult => ({
  blockId: 'b',
  order: 1,
  stimulus: 'v.mp4',
  watchTimeMs: 1000,
  swipedUp: 0,
  likeDislike: null,
  likeDislikeTimeMs: null,
  surveyAnswer: null,
  surveyTimeMs: null,
  videoStartAtIso: null,
  videoEndAtIso: null,
  pauseCount: 0,
  pausedMs: 0,
  commentTimeMs: null,
  commentsOpenMs: 0,
  startedAtIso,
});

it('joins samples onto the viewing they were recorded in, rounded', () => {
  const buffer = new GazeBuffer();
  buffer.add('t1', 66.6, 40.2, 0.12345, 0.98765);
  buffer.add('t2', 10, 0, 0.5, 0.5);
  buffer.add('t1', 133.3, 106.9, 0.2, 0.3);
  const [first, second, third] = buffer.attachTo([row('t1'), row('t2'), row('t3')]);
  expect(first.gaze).toEqual([
    [67, 40, 0.123, 0.988],
    [133, 107, 0.2, 0.3],
  ]);
  expect(second.gaze).toEqual([[10, 0, 0.5, 0.5]]);
  expect(third).not.toHaveProperty('gaze');
});
