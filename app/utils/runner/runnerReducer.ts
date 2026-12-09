/**
 * app/utils/runner/runnerReducer.ts
 *
 * Steps a participant through the ordered blocks and records one BlockResult per viewing.
 * Timestamps are passed in with each action (from performance.now()) so the reducer stays pure
 * and the timing logic can be tested with fake clocks. Actions that need the system clock also carry
 * an ISO string computed by the caller from the same instant.
 */

import type { Block, BlockResult, CommentLikeEvent, LikeDislike, WrittenComment } from '@/app/types';

/** Longest comment a participant can post. */
export const MAX_COMMENT_LENGTH = 500;

interface CurrentViewing {
  blockId: string;
  /** performance.now() when the block appeared */
  startedAt: number;
  startedAtIso: string;
  likeDislike: LikeDislike | null;
  likeDislikeTimeMs: number | null;
  surveyAnswer: string | null;
  /** ms from startedAt to the first survey option touch */
  surveyTimeMs: number | null;
  /** System clock time of the first `playing` event of this viewing */
  videoStartIso: string | null;
  pauseCount: number;
  /** Paused time of pauses that already ended */
  pausedMs: number;
  /** performance.now() of the pause in progress, if any */
  pausedAt: number | null;
  /** ms from startedAt to the first opening of the comments panel */
  commentTimeMs: number | null;
  /** Open time of comment panel visits that already ended */
  commentsOpenMs: number;
  /** performance.now() when the comments panel now showing was opened, if any */
  commentsOpenedAt: number | null;
  commentLikes: CommentLikeEvent[];
  writtenComments: WrittenComment[];
}

export interface RunnerState {
  blocks: Block[];
  index: number;
  current: CurrentViewing | null;
  rows: BlockResult[];
  finished: boolean;
}

export type RunnerAction =
  | { type: 'start'; now: number; iso: string }
  | { type: 'next'; now: number; iso: string }
  | { type: 'previous'; now: number; iso: string }
  /** The video's Like / Dislike is now `choice`; null = the participant took it back. */
  | { type: 'button'; choice: LikeDislike | null; now: number }
  | { type: 'bubble'; option: string; now: number }
  // Video events carry the block id: a late media event must not land on the block shown after it.
  | { type: 'videoPlaying'; blockId: string; iso: string }
  | { type: 'pause'; blockId: string; now: number }
  | { type: 'resume'; blockId: string; now: number }
  | { type: 'commentsOpen'; blockId: string; now: number }
  | { type: 'commentsClose'; blockId: string; now: number }
  | { type: 'commentLike'; blockId: string; comment: number; liked: boolean; own?: boolean; now: number }
  | { type: 'commentWrite'; blockId: string; text: string; now: number };

export function createRunnerState(blocks: Block[]): RunnerState {
  return { blocks, index: 0, current: null, rows: [], finished: false };
}

function stimulusFor(block: Block): string {
  return block.type === 'video' ? block.fileName : block.label;
}

function beginViewing(block: Block, now: number, iso: string): CurrentViewing {
  return {
    blockId: block.id,
    startedAt: now,
    startedAtIso: iso,
    likeDislike: null,
    likeDislikeTimeMs: null,
    surveyAnswer: null,
    surveyTimeMs: null,
    videoStartIso: null,
    pauseCount: 0,
    pausedMs: 0,
    pausedAt: null,
    commentTimeMs: null,
    commentsOpenMs: 0,
    commentsOpenedAt: null,
    commentLikes: [],
    writtenComments: [],
  };
}

function finishViewing(state: RunnerState, now: number, iso: string, swipedUp: 0 | 1): BlockResult[] {
  const { current } = state;
  if (!current) return state.rows;
  const block = state.blocks[state.index];
  return [
    ...state.rows,
    {
      blockId: current.blockId,
      order: state.rows.length + 1,
      stimulus: stimulusFor(block),
      watchTimeMs: Math.round(now - current.startedAt),
      swipedUp,
      likeDislike: current.likeDislike,
      likeDislikeTimeMs: current.likeDislikeTimeMs,
      surveyAnswer: current.surveyAnswer,
      surveyTimeMs: current.surveyTimeMs,
      videoStartAtIso: current.videoStartIso,
      // Videos loop, so the end of watching is when the participant leaves.
      videoEndAtIso: current.videoStartIso ? iso : null,
      pauseCount: current.pauseCount,
      // A pause still running when the participant swipes away counts up to that moment.
      pausedMs: current.pausedMs + (current.pausedAt === null ? 0 : Math.round(now - current.pausedAt)),
      commentTimeMs: current.commentTimeMs,
      // Likewise a comments panel still open counts up to the moment the participant leaves.
      commentsOpenMs:
        current.commentsOpenMs + (current.commentsOpenedAt === null ? 0 : Math.round(now - current.commentsOpenedAt)),
      commentLikes: current.commentLikes,
      writtenComments: current.writtenComments,
      startedAtIso: current.startedAtIso,
    },
  ];
}

export function runnerReducer(state: RunnerState, action: RunnerAction): RunnerState {
  if (state.finished) return state;

  switch (action.type) {
    case 'start':
      if (state.current || state.blocks.length === 0) return state;
      return { ...state, current: beginViewing(state.blocks[0], action.now, action.iso) };

    case 'next': {
      if (!state.current) return state;
      const rows = finishViewing(state, action.now, action.iso, 0);
      const nextIndex = state.index + 1;
      if (nextIndex >= state.blocks.length) {
        return { ...state, rows, current: null, finished: true };
      }
      return {
        ...state,
        rows,
        index: nextIndex,
        current: beginViewing(state.blocks[nextIndex], action.now, action.iso),
      };
    }

    case 'previous': {
      if (!state.current || state.index === 0) return state;
      const rows = finishViewing(state, action.now, action.iso, 1);
      const prevIndex = state.index - 1;
      return {
        ...state,
        rows,
        index: prevIndex,
        current: beginViewing(state.blocks[prevIndex], action.now, action.iso),
      };
    }

    case 'button': {
      // Video response buttons: the session decides the new choice (switching sides, or null when taken
      // back). The data keeps the final choice with the time of the first tap in this viewing; a choice taken
      // back has no time (the database requires both or neither).
      if (!state.current) return state;
      const { current } = state;
      return {
        ...state,
        current: {
          ...current,
          likeDislike: action.choice,
          likeDislikeTimeMs:
            action.choice === null ? null : (current.likeDislikeTimeMs ?? Math.round(action.now - current.startedAt)),
        },
      };
    }

    case 'bubble': {
      // Survey bubbles: the latest choice wins, but the time is of the first touch.
      if (!state.current) return state;
      return {
        ...state,
        current: {
          ...state.current,
          surveyAnswer: action.option,
          surveyTimeMs: state.current.surveyTimeMs ?? Math.round(action.now - state.current.startedAt),
        },
      };
    }

    case 'videoPlaying': {
      // The first playback start only; resuming after a pause or a loop does not move it.
      const { current } = state;
      if (!current || current.blockId !== action.blockId || current.videoStartIso !== null) return state;
      return { ...state, current: { ...current, videoStartIso: action.iso } };
    }

    case 'pause': {
      const { current } = state;
      if (!current || current.blockId !== action.blockId || current.pausedAt !== null) return state;
      return { ...state, current: { ...current, pauseCount: current.pauseCount + 1, pausedAt: action.now } };
    }

    case 'resume': {
      const { current } = state;
      if (!current || current.blockId !== action.blockId || current.pausedAt === null) return state;
      return {
        ...state,
        current: {
          ...current,
          pausedMs: current.pausedMs + Math.round(action.now - current.pausedAt),
          pausedAt: null,
        },
      };
    }

    case 'commentsOpen': {
      const { current } = state;
      if (!current || current.blockId !== action.blockId || current.commentsOpenedAt !== null) return state;
      return {
        ...state,
        current: {
          ...current,
          commentTimeMs: current.commentTimeMs ?? Math.round(action.now - current.startedAt),
          commentsOpenedAt: action.now,
        },
      };
    }

    case 'commentsClose': {
      const { current } = state;
      if (!current || current.blockId !== action.blockId || current.commentsOpenedAt === null) return state;
      return {
        ...state,
        current: {
          ...current,
          commentsOpenMs: current.commentsOpenMs + Math.round(action.now - current.commentsOpenedAt),
          commentsOpenedAt: null,
        },
      };
    }

    case 'commentLike': {
      const { current } = state;
      if (!current || current.blockId !== action.blockId) return state;
      const like: CommentLikeEvent = {
        comment: action.comment,
        ...(action.own ? { own: true } : {}),
        liked: action.liked,
        timeMs: Math.round(action.now - current.startedAt),
      };
      return { ...state, current: { ...current, commentLikes: [...current.commentLikes, like] } };
    }

    case 'commentWrite': {
      const { current } = state;
      const text = action.text.trim().slice(0, MAX_COMMENT_LENGTH);
      if (!current || current.blockId !== action.blockId || !text) return state;
      const written = { text, timeMs: Math.round(action.now - current.startedAt) };
      return { ...state, current: { ...current, writtenComments: [...current.writtenComments, written] } };
    }

    default:
      return state;
  }
}
