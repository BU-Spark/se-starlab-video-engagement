/**
 * app/utils/runner/orderBlocks.ts
 *
 * Decides the order a participant sees the blocks in.
 * - randomized: every block is shuffled, except locked blocks, which keep their positions (the unlocked
 *   blocks are shuffled among the remaining positions).
 * - otherwise: blocks that share a randomGroup form a group, and the groups are shuffled as whole units
 *   (A1 A2 · B1 B2 B3 may become B1 B2 B3 · A1 A2); the order inside each group is kept, and every block
 *   without a group stays where the researcher put it.
 */

import type { Block } from '@/app/types';

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Generic so the study builder can preview a shuffle of its own block drafts with exactly the tablet's rules.
export function orderBlocks<T extends Pick<Block, 'locked' | 'randomGroup'>>(
  blocks: T[],
  randomized: boolean,
  random: () => number = Math.random
): T[] {
  if (randomized) {
    const open = blocks.flatMap((block, index) => (block.locked ? [] : [index]));
    const shuffled = shuffle(
      open.map((p) => blocks[p]),
      random
    );
    const result = [...blocks];
    open.forEach((p, i) => {
      result[p] = shuffled[i];
    });
    return result;
  }

  // Groups trade places as whole units; the blocks inside a group keep their order. The groups, in a
  // shuffled order, fill the positions the grouped blocks occupy, one group after another.
  const members = new Map<string, T[]>();
  const slots: number[] = [];
  blocks.forEach((block, index) => {
    if (!block.randomGroup) return;
    slots.push(index);
    members.set(block.randomGroup, [...(members.get(block.randomGroup) ?? []), block]);
  });
  const sequence = shuffle([...members.keys()], random).flatMap((group) => members.get(group)!);
  const result = [...blocks];
  slots.forEach((p, i) => {
    result[p] = sequence[i];
  });
  return result;
}
