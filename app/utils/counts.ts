/**
 * app/utils/counts.ts
 *
 * Like counts the researcher types in the study builder: a whole number ("1234", "12,500") or a short
 * form as social apps show it ("1K", "1.2K", "3.4M", "1B").
 *
 * - A whole number is kept as a number. The tablet shows it like TikTok (9,876 / 12.5K / 3M) and adds the
 *   participant's own like to it.
 * - A short form is kept as typed (suffix upper-cased) and shown exactly like that; the participant's own
 *   like does not change it, just as one more like does not visibly change "1.2K" on TikTok.
 */

/** What the builder accepts, after commas are removed. */
const COUNT_PATTERN = /^(\d{1,9}|\d{1,4}(\.\d{1,2})?[KMB])$/i;

export const COUNT_HINT = 'Use a number like 1234, 1.2K or 3M, or leave blank.';

/** Typed text → stored count: a number, a short form such as "1.2K", null when blank, undefined when invalid. */
export function parseCount(input: string): number | string | null | undefined {
  const text = input.trim().replace(/,/g, '');
  if (!text) return null;
  if (!COUNT_PATTERN.test(text)) return undefined;
  return /^\d+$/.test(text) ? Number(text) : text.toUpperCase();
}

/** 987 → "987", 9876 → "9,876", 12500 → "12.5K", 3000000 → "3M". */
export function formatLikes(likes: number): string {
  if (likes < 10_000) return likes.toLocaleString('en-US');
  if (likes < 1_000_000) return +(likes / 1000).toFixed(1) + 'K';
  return +(likes / 1_000_000).toFixed(1) + 'M';
}

/** The label shown on the tablet; `plusOne` adds the participant's own like to a whole number. */
export function countLabel(count: number | string, plusOne = false): string {
  if (typeof count === 'number') return formatLikes(count + (plusOne ? 1 : 0));
  if (/^\d+$/.test(count)) return formatLikes(Number(count) + (plusOne ? 1 : 0));
  return count;
}
