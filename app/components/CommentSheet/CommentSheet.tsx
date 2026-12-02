'use client';

import { useLayoutEffect, useRef, useState, type PointerEvent, type SyntheticEvent } from 'react';
import { CommentSheetProps } from './CommentSheet.types';
import styles from './CommentSheet.module.css';

const AVATAR_COLORS = ['#fe2c55', '#2f7cf6', '#2fb84f', '#8e44ad', '#f39c12', '#16a085'];

/** Movement before a touch counts as a drag rather than a tap. */
const TAP_SLOP_PX = 8;
/** A downward drag this long closes the panel… */
const CLOSE_DISTANCE_PX = 80;
/** …and so does a quick flick down (px per ms) of at least FLICK_MIN_PX. */
const CLOSE_FLICK_VELOCITY = 0.5;
const FLICK_MIN_PX = 30;

// While the comments are open the participant stays on this video: touches, swipes, wheel scrolls and taps
// never reach the session (no swipe to another block, no tap-to-pause). Closing comes first.
const stop = (e: SyntheticEvent) => e.stopPropagation();

/** 1234 → "1,234"; 12500 → "12.5K", as on TikTok/Reels. */
export function formatLikes(likes: number): string {
  if (likes < 10_000) return likes.toLocaleString('en-US');
  if (likes < 1_000_000) return +(likes / 1000).toFixed(1) + 'K';
  return +(likes / 1_000_000).toFixed(1) + 'M';
}

interface Drag {
  pointerId: number;
  y: number;
  t: number;
  /** The touch started on a comment list long enough to scroll */
  inList: boolean;
  listScrollTop: number;
  /** Decided once the finger has moved past TAP_SLOP_PX */
  mode: 'pending' | 'scroll' | 'close' | 'none';
}

/**
 * Comments panel in the lower 60% of the video frame, with the researcher-written comments (read-only).
 * The video shrinks into the space above it (see VideoSlide). It closes with the close button, a tap on the
 * video above it, or a swipe down (on a long list, once the list is scrolled back to the top).
 */
export const CommentSheet = ({ comments, onClose }: CommentSheetProps) => {
  const heading = comments.length === 1 ? '1 comment' : `${comments.length} comments`;
  const listRef = useRef<HTMLUListElement>(null);
  // Whether the list is taller than the panel; only then does dragging on it scroll it.
  const [scrollable, setScrollable] = useState(false);
  // How far the panel follows the finger down while it is being swiped closed.
  const [offset, setOffset] = useState(0);
  const drag = useRef<Drag | null>(null);
  // A drag ends with a click on the element under the finger; that click must not count as a tap.
  const dragged = useRef(false);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => setScrollable(list.scrollHeight > list.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [comments]);

  // Gestures are handled here rather than by the browser: the tablet screen turns off the browser's own
  // touch scrolling (touch-action: none), so a long list is scrolled by moving it with the finger too.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    stop(e);
    if (e.isPrimary === false) return; // a second finger
    const list = listRef.current;
    const inList = scrollable && !!list && list.contains(e.target as Node);
    drag.current = {
      pointerId: e.pointerId,
      y: e.clientY,
      t: e.timeStamp,
      inList,
      listScrollTop: list?.scrollTop ?? 0,
      mode: 'pending',
    };
    dragged.current = false;
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    stop(e);
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (d.mode === 'pending') {
      if (Math.abs(dy) <= TAP_SLOP_PX) return;
      // Down from the top of the list (or anywhere else on the panel or video) closes; otherwise the list scrolls.
      d.mode = d.inList && (dy < 0 || d.listScrollTop > 0) ? 'scroll' : dy > 0 ? 'close' : 'none';
      dragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (d.mode === 'scroll' && listRef.current) listRef.current.scrollTop = d.listScrollTop - dy;
    if (d.mode === 'close') setOffset(Math.max(0, dy));
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    stop(e);
    const d = drag.current;
    drag.current = null;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.y;
    const velocity = dy / Math.max(1, e.timeStamp - d.t);
    if (d.mode === 'close' && (dy > CLOSE_DISTANCE_PX || (velocity > CLOSE_FLICK_VELOCITY && dy > FLICK_MIN_PX))) {
      onClose(e.timeStamp);
      return;
    }
    setOffset(0);
  };

  const onPointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    stop(e);
    drag.current = null;
    setOffset(0);
  };

  return (
    <div
      className={styles.backdrop}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onWheel={stop}
      // A tap on the shrunken video above the panel closes it.
      onClick={(e) => {
        stop(e);
        if (dragged.current) {
          dragged.current = false;
          return;
        }
        onClose(e.timeStamp);
      }}
    >
      <div
        className={styles.sheet}
        role="dialog"
        aria-label={heading}
        style={offset ? { transform: `translateY(${offset}px)`, transition: 'none' } : undefined}
        onClick={stop}
      >
        <div className={styles.grabber} aria-hidden="true" />
        <div className={styles.header}>
          <p className={styles.heading}>{heading}</p>
          <button
            type="button"
            className={styles.close}
            aria-label="Close comments"
            onClick={(e) => onClose(e.timeStamp)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>
        {comments.length === 0 ? (
          <p className={styles.empty}>No comments yet</p>
        ) : (
          <ul ref={listRef} className={scrollable ? styles.scrollList : styles.list}>
            {comments.map((comment, i) => (
              <li key={i} className={styles.comment}>
                <span
                  className={styles.avatar}
                  style={{ background: AVATAR_COLORS[i % AVATAR_COLORS.length] }}
                  aria-hidden="true"
                >
                  {comment.author.trim().charAt(0).toUpperCase()}
                </span>
                <div className={styles.body}>
                  <p className={styles.author}>{comment.author}</p>
                  <p className={styles.text}>{comment.text}</p>
                </div>
                {comment.likes !== undefined && (
                  <span className={styles.likes} aria-label={`${comment.likes} likes`}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="m12 21.35-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z"
                        fill="currentColor"
                      />
                    </svg>
                    {formatLikes(comment.likes)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
