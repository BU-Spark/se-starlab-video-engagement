/**
 * app/utils/gaze/gazeBuffer.ts
 *
 * Holds the gaze samples of a session outside React state: they arrive 15 times a second, and putting them
 * in state would re-render the whole session that often while a video plays. Samples are grouped by the
 * viewing they belong to (its startedAtIso, unique per viewing, also when a block is seen twice) and joined
 * onto the session's rows when it ends.
 */

import type { BlockResult, GazeSample } from '@/app/types';

const round3 = (value: number) => Math.round(value * 1000) / 1000;

export class GazeBuffer {
  private readonly byViewing = new Map<string, GazeSample[]>();

  /** `tMs`: since the block appeared; `videoMs`: the video's playback position; x, y: 0–1 on the picture. */
  add(viewing: string, tMs: number, videoMs: number, x: number, y: number) {
    const samples = this.byViewing.get(viewing) ?? [];
    samples.push([Math.round(tMs), Math.round(videoMs), round3(x), round3(y)]);
    this.byViewing.set(viewing, samples);
  }

  /** The rows with each viewing's samples added (rows without samples are returned unchanged). */
  attachTo(rows: BlockResult[]): BlockResult[] {
    return rows.map((row) => {
      const gaze = this.byViewing.get(row.startedAtIso);
      return gaze?.length ? { ...row, gaze } : row;
    });
  }
}
