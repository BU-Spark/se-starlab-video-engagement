import type { Block } from '@/app/types';
import { orderBlocks } from '../orderBlocks';

const instr = (id: string, randomGroup?: string): Block => ({
  id,
  type: 'instructions',
  label: id,
  text: id,
  randomGroup,
});

// Deterministic "random" source so shuffles are reproducible.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('orderBlocks', () => {
  const blocks = [instr('a'), instr('b', 'g'), instr('c'), instr('d', 'g'), instr('e', 'g'), instr('f')];

  it('keeps the researcher order when nothing is randomized', () => {
    const plain = [instr('a'), instr('b'), instr('c')];
    expect(orderBlocks(plain, false).map((b) => b.id)).toEqual(['a', 'b', 'c']);
  });

  it('only shuffles blocks inside a random group, keeping other positions fixed', () => {
    for (let seed = 1; seed < 20; seed++) {
      const ids = orderBlocks(blocks, false, seeded(seed)).map((b) => b.id);
      expect([ids[0], ids[2], ids[5]]).toEqual(['a', 'c', 'f']);
      expect([ids[1], ids[3], ids[4]]).toEqual(['b', 'd', 'e']); // one group: nothing to trade places with
    }
  });

  it('moves groups as whole units and keeps the order inside each group', () => {
    const grouped = [
      instr('intro'),
      instr('a1', 'A'),
      instr('a2', 'A'),
      instr('b1', 'B'),
      instr('b2', 'B'),
      instr('b3', 'B'),
      instr('end'),
    ];
    const orders = new Set<string>();
    const random = seeded(42); // one generator across runs, like successive participants
    for (let run = 0; run < 30; run++) {
      const ids = orderBlocks(grouped, false, random).map((b) => b.id);
      expect([ids[0], ids[6]]).toEqual(['intro', 'end']);
      expect([
        ['a1', 'a2', 'b1', 'b2', 'b3'],
        ['b1', 'b2', 'b3', 'a1', 'a2'],
      ]).toContainEqual(ids.slice(1, 6));
      orders.add(ids.join(' '));
    }
    expect(orders.size).toBe(2);
  });

  it('actually produces different group orders across seeds', () => {
    const twoGroups = [instr('a'), instr('b', 'g'), instr('c'), instr('d', 'h'), instr('e', 'h'), instr('f')];
    const random = seeded(7);
    const orders = new Set(
      Array.from({ length: 20 }, () =>
        orderBlocks(twoGroups, false, random)
          .map((b) => b.id)
          .join('')
      )
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('also shuffles the blocks inside a group set to shuffle inside, keeping the other group in order', () => {
    const grouped = [
      instr('intro'),
      { ...instr('a1', 'A'), shuffleInGroup: true },
      { ...instr('a2', 'A'), shuffleInGroup: true },
      { ...instr('a3', 'A'), shuffleInGroup: true },
      instr('b1', 'B'),
      instr('b2', 'B'),
      instr('end'),
    ];
    const insideA = new Set<string>();
    const random = seeded(11);
    for (let run = 0; run < 40; run++) {
      const ids = orderBlocks(grouped, false, random).map((b) => b.id);
      expect([ids[0], ids[6]]).toEqual(['intro', 'end']);
      const middle = ids.slice(1, 6);
      // Group B stays together and in order; group A stays together.
      const b = middle.indexOf('b1');
      expect(middle.slice(b, b + 2)).toEqual(['b1', 'b2']);
      const a = middle.filter((id) => id.startsWith('a'));
      expect(middle.join(' ')).toContain(a.join(' '));
      insideA.add(a.join(' '));
    }
    expect(insideA.size).toBeGreaterThan(1);
  });

  it('shuffles a single group inside while every other block stays put', () => {
    const one = [
      instr('intro'),
      ...['v1', 'v2', 'v3', 'v4'].map((id) => ({ ...instr(id, 'V'), shuffleInGroup: true })),
      instr('end'),
    ];
    const orders = new Set<string>();
    for (let seed = 1; seed < 20; seed++) {
      const ids = orderBlocks(one, false, seeded(seed)).map((b) => b.id);
      expect([ids[0], ids[5]]).toEqual(['intro', 'end']);
      expect(ids.slice(1, 5).sort()).toEqual(['v1', 'v2', 'v3', 'v4']);
      orders.add(ids.join(' '));
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('shuffles every block when randomized is on, without losing any', () => {
    const ids = orderBlocks(blocks, true, seeded(7)).map((b) => b.id);
    expect([...ids].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('keeps locked blocks in place when randomized and shuffles the rest among the open positions', () => {
    const withLocks = [
      { ...instr('a'), locked: true },
      instr('b'),
      instr('c'),
      instr('d'),
      { ...instr('e'), locked: true },
    ];
    const orders = new Set<string>();
    for (let seed = 1; seed < 20; seed++) {
      const ids = orderBlocks(withLocks, true, seeded(seed)).map((b) => b.id);
      expect([ids[0], ids[4]]).toEqual(['a', 'e']);
      expect(ids.slice(1, 4).sort()).toEqual(['b', 'c', 'd']);
      orders.add(ids.join(''));
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('does not mutate the input array', () => {
    const copy = [...blocks];
    orderBlocks(blocks, true, seeded(3));
    expect(blocks).toEqual(copy);
  });
});
