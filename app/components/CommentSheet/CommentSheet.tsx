'use client';

import { useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent, type SyntheticEvent } from 'react';
import { MAX_COMMENT_LENGTH } from '@/app/utils/runner';
import { CommentSheetProps } from './CommentSheet.types';
import styles from './CommentSheet.module.css';

// Earthy tones that sit with the tablet's brown and stone theme.
const AVATAR_COLORS = ['#b5653f', '#5f7a8c', '#6f8a55', '#8a5f7a', '#b8913f', '#4f8077'];

const HEART =
  'm12 21.35-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z';
const HEART_OUTLINE =
  'M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3m-4.4 15.55-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05';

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
 * Comments panel in the lower 60% of the video frame, with the researcher-written comments. The participant can
 * like them (tap the heart again to take it back) and post their own, which only they see, listed first as "You".
 * The video shrinks into the space above it (see VideoSlide). It closes with the close button, a tap on the
 * video above it, or a swipe down (on a long list, once the list is scrolled back to the top).
 */
export const CommentSheet = ({
  comments,
  onClose,
  likedComments = [],
  writtenComments = [],
  likedWrittenComments = [],
  onLike,
  onPost,
}: CommentSheetProps) => {
  const count = comments.length + writtenComments.length;
  const heading = count === 1 ? '1 comment' : `${count} comments`;
  const [draft, setDraft] = useState('');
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
  }, [comments, writtenComments]);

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

  const toggleLike = (index: number, timeStamp: number, own: boolean) => {
    // A drag that ends on a heart is not a tap on it.
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    const liked = (own ? likedWrittenComments : likedComments).includes(index);
    onLike?.(index, !liked, timeStamp, own);
  };

  const post = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onPost?.(text, e.timeStamp);
    setDraft('');
    // Show the new comment, which is listed first.
    if (listRef.current) listRef.current.scrollTop = 0;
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
        {count === 0 ? (
          <p className={styles.empty}>No comments yet</p>
        ) : (
          <ul ref={listRef} className={scrollable ? styles.scrollList : styles.list}>
            {writtenComments
              .map((text, index) => ({ text, index }))
              .reverse()
              .map(({ text, index }) => {
                const liked = likedWrittenComments.includes(index);
                return (
                  <li key={'you-' + index} className={styles.comment}>
                    <span className={`${styles.avatar} ${styles.you}`} aria-hidden="true">
                      Y
                    </span>
                    <div className={styles.body}>
                      <p className={styles.author}>You</p>
                      <p className={styles.text}>{text}</p>
                    </div>
                    <button
                      type="button"
                      className={`${styles.like} ${liked ? styles.liked : ''}`}
                      aria-label="Like your comment"
                      aria-pressed={liked}
                      onClick={(e) => toggleLike(index, e.timeStamp, true)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d={liked ? HEART : HEART_OUTLINE} fill="currentColor" />
                      </svg>
                      {liked && <span aria-label="1 like">1</span>}
                    </button>
                  </li>
                );
              })}
            {comments.map((comment, i) => {
              const liked = likedComments.includes(i);
              const likes = comment.likes === undefined ? undefined : comment.likes + (liked ? 1 : 0);
              return (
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
                  <button
                    type="button"
                    className={`${styles.like} ${liked ? styles.liked : ''}`}
                    aria-label={'Like comment by ' + comment.author}
                    aria-pressed={liked}
                    onClick={(e) => toggleLike(i, e.timeStamp, false)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={liked ? HEART : HEART_OUTLINE} fill="currentColor" />
                    </svg>
                    {likes !== undefined && <span aria-label={`${likes} likes`}>{formatLikes(likes)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <form className={styles.compose} onSubmit={post}>
          <input
            className={styles.input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add comment…"
            aria-label="Add comment"
            maxLength={MAX_COMMENT_LENGTH}
            enterKeyHint="send"
            autoComplete="off"
          />
          <button type="submit" className={styles.post} disabled={!draft.trim()}>
            Post
          </button>
        </form>
      </div>
    </div>
  );
};
