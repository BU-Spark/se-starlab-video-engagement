'use client';

import { useLayoutEffect, useRef } from 'react';

/**
 * Slides cards to their new places when a list is reordered (the "FLIP" technique): call `remember()`
 * just before the state change that reorders them, and give each card `ref={cardRef(id)}`. After the
 * render, every card that moved is animated from where it was. `order` is that reordering state.
 */
export function useCardFlip(order: unknown, duration = 550) {
  const cards = useRef(new Map<string, HTMLElement>());
  const before = useRef<Map<string, DOMRect> | null>(null);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    for (const [id, element] of cards.current) {
      const start = from.get(id);
      if (!start || typeof element.animate !== 'function') continue;
      const end = element.getBoundingClientRect();
      const dx = start.left - end.left;
      const dy = start.top - end.top;
      if (!dx && !dy) continue;
      element.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        duration,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      });
    }
  }, [order, duration]);

  return {
    remember() {
      before.current = new Map([...cards.current].map(([id, element]) => [id, element.getBoundingClientRect()]));
    },
    cardRef: (id: string) => (element: HTMLElement | null) => {
      if (element) cards.current.set(id, element);
      else cards.current.delete(id);
    },
  };
}

/** Grey tints, each with a slightly different hue, and a darker text colour; one per random group. */
const GROUP_TINTS = [
  { background: '#ebe7e1', border: '#c9bfb2', text: '#5e4b36' }, // warm grey
  { background: '#dde6ee', border: '#aebfcf', text: '#33506b' }, // blue grey
  { background: '#e2e9da', border: '#b6c5a5', text: '#46592f' }, // sage grey
  { background: '#ece1ea', border: '#ccb3c7', text: '#61415a' }, // mauve grey
  { background: '#efe7d5', border: '#d4c49c', text: '#69552a' }, // sand grey
  { background: '#d9e9e5', border: '#a7c7bf', text: '#2f5f56' }, // teal grey
];

/** The tint of a group: by its place among all group names (sorted), so every view colours it the same. */
export function groupTint(group: string, allGroups: string[]) {
  const sorted = [...new Set(allGroups)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const index = Math.max(0, sorted.indexOf(group));
  return GROUP_TINTS[index % GROUP_TINTS.length];
}
