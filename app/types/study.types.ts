/**
 * app/types/study.types.ts
 *
 * Types shared by the participant tablet app and (later) the researcher website.
 * A Study is what the researcher builds; a RunResult is what one participant session produces.
 */

export interface StudyDisplaySettings {
  /** Show a progress bar for each video along the bottom of the screen */
  videoBar: boolean;
  /** Custom image URL for the left response button. Defaults to a thumbs down. */
  leftIcon?: string;
  /** Custom image URL for the right response button. Defaults to a thumbs up. */
  rightIcon?: string;
  /** Text shown below the left response button (default blank) */
  leftText: string;
  /** Text shown below the right response button (default blank) */
  rightText: string;
}

export interface StudyControlSettings {
  /** Allow swiping back to the previous block */
  swipeUp: boolean;
  /** Show the left/right response buttons over videos */
  responseButtons: boolean;
  /** Allow tapping a video to pause/resume */
  pausing: boolean;
  /** Show a comments button beside each video that opens the video's `comments`. Omitted counts as off. */
  comments?: boolean;
  /**
   * Calibrate the participant's eyes with the front camera before the first block, then record where on
   * each video they look (gaze points only; no camera images are kept). Omitted counts as off.
   */
  eyeTracking?: boolean;
  /** Record the microphone for the whole session (uploaded with the run) */
  audioRecord: boolean;
  /** Record the front camera for the whole session (one file with the audio when both are on) */
  cameraRecord: boolean;
}

interface BaseBlock {
  id: string;
  /** Name used in the data output, e.g. "instruction1" */
  label: string;
  /**
   * Advanced randomization: blocks sharing a randomGroup form a group; the groups trade places as whole
   * units (their inside order is kept) while every block without a group keeps its position.
   */
  randomGroup?: string;
  /** With a randomGroup: the blocks inside that group are also shuffled (true on any block turns it on for the group). */
  shuffleInGroup?: boolean;
  /** With `randomized`, a locked block keeps its position and only the unlocked blocks are shuffled. */
  locked?: boolean;
}

export interface InstructionsBlock extends BaseBlock {
  type: 'instructions';
  text: string;
}

/** A comment the researcher wrote for a video; shown read-only in the comments panel */
export interface VideoComment {
  author: string;
  text: string;
  /** Like count shown next to the comment: a number, or a short form such as "1.2K" (app/utils/counts.ts); omit to hide */
  likes?: number | string;
}

export interface VideoBlock extends BaseBlock {
  type: 'video';
  videoUrl: string;
  fileName: string;
  /**
   * Caption shown over the bottom-left of the video, like a TikTok/Reels post.
   * Both are plain text set per video by the researcher; leave blank or omit to hide.
   */
  title?: string;
  /** Longer caption text under the title. Line breaks are kept; long text is clamped to a few lines. */
  description?: string;
  /** Listed in the comments panel when the study shows comments; omit or empty for "No comments yet" */
  comments?: VideoComment[];
  /** Count shown under the Like button instead of the word "Like" (see app/utils/counts.ts); omit for the word */
  likeCount?: number | string;
  /** Count shown under the Dislike button instead of the word "Dislike"; omit for the word */
  dislikeCount?: number | string;
}

export interface SurveyBlock extends BaseBlock {
  type: 'survey';
  prompt: string;
  options: string[];
}

export type Block = InstructionsBlock | VideoBlock | SurveyBlock;

export interface Study {
  id: string;
  name: string;
  /** Shuffle all blocks (except locked ones). When off, blocks with a randomGroup are shuffled group by group. */
  randomized: boolean;
  display: StudyDisplaySettings;
  controls: StudyControlSettings;
  blocks: Block[];
}

/** The video response buttons: Like is the top (thumbs-up) button, Dislike the bottom one. */
export type LikeDislike = 'Like' | 'Dislike';

/** One row per viewing of a block. Returning to a block creates a new row. */
export interface BlockResult {
  blockId: string;
  /** 1-based position of this row in the session */
  order: number;
  /** Block label, or the video file name for video blocks */
  stimulus: string;
  /** Milliseconds from the block appearing to the participant swiping away */
  watchTimeMs: number;
  /** 1 if the participant left this block by swiping back to the previous one */
  swipedUp: 0 | 1;
  /** Video blocks: Like or Dislike (the first press only); null if neither was pressed */
  likeDislike: LikeDislike | null;
  /** Milliseconds from block start to the Like/Dislike press */
  likeDislikeTimeMs: number | null;
  /** Survey blocks: the option text picked (the last choice wins); null if none */
  surveyAnswer: string | null;
  /** Milliseconds from block start to the first touch on an option */
  surveyTimeMs: number | null;
  /** System clock time the video actually started playing (first `playing` event); null for other blocks */
  videoStartAtIso: string | null;
  /**
   * System clock time the participant left the video. Videos loop, so leaving is the end of watching;
   * null when the video never started playing.
   */
  videoEndAtIso: string | null;
  /** Times the participant tapped to pause this video */
  pauseCount: number;
  /** Total ms the video stayed paused by those taps */
  pausedMs: number;
  /** Milliseconds from block start to the first opening of the comments panel; null if never opened */
  commentTimeMs: number | null;
  /** Total ms the comments panel stayed open during this viewing */
  commentsOpenMs: number;
  /** Likes and unlikes of researcher-written comments during this viewing, in the order they happened */
  commentLikes?: CommentLikeEvent[];
  /** Comments the participant posted during this viewing. Only they see them, for the rest of their session. */
  writtenComments?: WrittenComment[];
  /**
   * Video blocks with eye tracking: where on the video picture the participant looked, as
   * [ms since block start, video position ms, x, y] with x, y 0–1 from the picture's top-left corner.
   */
  gaze?: GazeSample[];
  startedAtIso: string;
}

export type GazeSample = [tMs: number, videoMs: number, x: number, y: number];

/** The participant tapped the heart on a researcher-written comment. */
export interface CommentLikeEvent {
  /**
   * Position of the comment (0 = first): in the video block's comments, or with `own`, in the comments the
   * participant posted on this video during the session
   */
  comment: number;
  /** The participant liked one of their own comments */
  own?: boolean;
  /** true = liked, false = took the like back */
  liked: boolean;
  /** Milliseconds from block start to the tap */
  timeMs: number;
}

/** A comment the participant posted on a video. */
export interface WrittenComment {
  text: string;
  /** Milliseconds from block start to posting it */
  timeMs: number;
}

/** The session's audio/camera recording; the file itself is kept on the tablet until it is uploaded. */
export interface RunRecording {
  mimeType: string;
  /** System clock time the recorder started, to line the recording up with the block timestamps */
  startedAtIso: string;
}

export interface RunResult {
  studyId: string;
  studyName: string;
  participantId: string;
  startedAtIso: string;
  completedAtIso: string;
  /** Block ids in the order this participant saw them (differs per run when randomized) */
  blockOrder: string[];
  rows: BlockResult[];
  /** Present when the study records audio or camera and the recorder ran */
  recording?: RunRecording;
  /** Eye tracking calibration check: mean miss in screen widths. Absent when the run had no eye tracking. */
  gazeError?: number;
}
