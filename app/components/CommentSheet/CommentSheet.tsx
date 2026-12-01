'use client';

import { useLayoutEffect, useRef, useState, type PointerEvent, type SyntheticEvent } from 'react';
import { CommentSheetProps } from './CommentSheet.types';
import styles from './CommentSheet.module.css';

const AVATAR_COLORS = ['#fe2c55', '#2f7cf6', '#2fb84f', '#8e44ad', '#f39c12', '#16a085'];

// Swipes and wheel scrolls anywhere on the panel move between blocks, as over the video, except on a
// comment list long enough to scroll: those scroll the list. Taps on the panel never pause the video.
const stop = (e: SyntheticEvent) => e.stopPropagation();

/** 1234 → "1,234"; 12500 → "12.5K", as on TikTok/Reels. */
export function formatLikes(likes: number): string {
  if (likes < 10_000) return likes.toLocaleString('en-US');
  if (likes < 1_000_000) return +(likes / 1000).toFixed(1) + 'K';
  return +(likes / 1_000_000).toFixed(1) + 'M';
}

/** TikTok/Reels-style panel over the lower part of the video with the researcher-written comments. Read-only. */
export const CommentSheet = ({ comments, onClose }: CommentSheetProps) => {
  const heading = comments.length === 1 ? '1 comment' : `${comments.length} comments`;
  const listRef = useRef<HTMLUListElement>(null);
  // Whether the list is taller than the panel; only then do its swipes scroll it instead of the session.
  const [scrollable, setScrollable] = useState(false);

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

  // A long list scrolls by dragging, done here rather than by the browser: the tablet screen turns off the
  // browser's own touch scrolling (touch-action: none) so its swipes stay under the app's control.
  const drag = useRef<{ pointerId: number; y: number; scrollTop: number } | null>(null);
  const keepInList = scrollable
    ? {
        onPointerDown: (e: PointerEvent<HTMLUListElement>) => {
          stop(e);
          if (e.isPrimary === false) return; // a second finger
          drag.current = { pointerId: e.pointerId, y: e.clientY, scrollTop: e.currentTarget.scrollTop };
        },
        onPointerMove: (e: PointerEvent<HTMLUListElement>) => {
          stop(e);
          const start = drag.current;
          if (!start || start.pointerId !== e.pointerId) return;
          e.currentTarget.scrollTop = start.scrollTop - (e.clientY - start.y);
        },
        onPointerUp: (e: PointerEvent<HTMLUListElement>) => {
          stop(e);
          drag.current = null;
        },
        onPointerCancel: (e: PointerEvent<HTMLUListElement>) => {
          stop(e);
          drag.current = null;
        },
        onPointerLeave: () => {
          drag.current = null;
        },
        onWheel: stop,
      }
    : {};

  return (
    <div
      className={styles.backdrop}
      // A tap above the panel closes it (and does not pause the video). A swipe there is not a tap: the
      // session moves to the next block, which closes the panel.
      onClick={(e) => {
        stop(e);
        onClose(e.timeStamp);
      }}
    >
      <div className={styles.sheet} role="dialog" aria-label={heading} onClick={stop}>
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
          <ul ref={listRef} className={scrollable ? styles.scrollList : styles.list} {...keepInList}>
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
