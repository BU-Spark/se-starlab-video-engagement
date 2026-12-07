/**
 * app/utils/supabase/database.types.ts
 *
 * Row shapes of the Supabase tables shared by the researcher website and the tablet app.
 * Hand-written from the schema plus supabase/migrations; replace with
 * `supabase gen types typescript` output once the project is linked.
 */

export type BlockTypeValue = 'instructions' | 'video' | 'survey';

/** public.studies */
export interface StudyRow {
  id: string;
  name: string;
  /** true: every block is shuffled. false: blocks sharing a random_group are shuffled among themselves. */
  randomized: boolean;
  show_video_bar: boolean;
  show_response_buttons: boolean;
  left_button_text: string;
  right_button_text: string;
  /** Storage object path; null means the default thumbs-down icon. */
  left_button_icon_path: string | null;
  /** Storage object path; null means the default thumbs-up icon. */
  right_button_icon_path: string | null;
  allow_swipe_back: boolean;
  allow_pausing: boolean;
  /** Video blocks get a comments button that opens the block's researcher-written comments. */
  show_comments: boolean;
  /** Calibrate each participant's eyes with the front camera and record where on each video they look. */
  eye_tracking: boolean;
  audio_record: boolean;
  camera_record: boolean;
  /** The study is on the tablet while this is in the future; null means deactivated. */
  active_until: string | null;
  created_at: string;
  updated_at: string;
}

/** active_until may be left out: the database default makes a new study active for 7 days. */
export type StudyInsert = Omit<StudyRow, 'created_at' | 'updated_at' | 'active_until'> & {
  active_until?: string | null;
};

/** A researcher-written comment in blocks.comments; `likes` is left out to hide the like count. */
export interface CommentJson {
  author: string;
  text: string;
  /** A whole number, or a short form such as "1.2K" kept as typed. */
  likes?: number | string;
}

/** public.blocks */
export interface BlockRow {
  id: string;
  study_id: string;
  position: number;
  type: BlockTypeValue;
  label: string;
  /** Used only when the study is not randomized; null keeps the block in place. */
  random_group: string | null;
  /** In a fully randomized study, keeps the block at its position. */
  locked: boolean;
  /** By-group randomization: shuffle the blocks inside this block's group (same on every block of the group). */
  shuffle_in_group: boolean;
  /** Shown under the Like / Dislike buttons (video blocks only): "1234" or "1.2K"; null shows the word. */
  like_count: string | null;
  dislike_count: string | null;
  /** Instruction text (instructions blocks only). */
  body: string | null;
  /** Storage object path (video blocks only). */
  video_path: string | null;
  /** Original upload name (video blocks only). */
  file_name: string | null;
  /** Caption heading (video blocks only); null hides it. */
  title: string | null;
  /** Caption body (video blocks only); null hides it. */
  description: string | null;
  /** Comments shown in the tablet's comments panel (video blocks only); null = none. */
  comments: CommentJson[] | null;
  /** Survey question (survey blocks only). */
  prompt: string | null;
  /** Survey response bubbles in display order (survey blocks only). */
  options: string[] | null;
  created_at: string;
}

export type BlockInsert = Omit<BlockRow, 'created_at'>;

/** public.invite_codes — one-time codes researchers give to new researchers (who invited whom). */
export interface InviteRow {
  code: string;
  created_by: string | null;
  created_by_email: string | null;
  created_at: string;
  expires_at: string;
  used_by: string | null;
  used_by_email: string | null;
  used_at: string | null;
}

/** public.runs — one participant session on the tablet. */
export interface RunRow {
  id: string;
  study_id: string;
  participant_id: string;
  started_at: string;
  /** null while the participant has not finished the last block. */
  completed_at: string | null;
  synced_at: string;
  /** Object path in the run-recordings bucket; null when the study does not record. */
  recording_path: string | null;
  /** When the recorder started; set exactly when recording_path is. */
  recording_started_at: string | null;
  /** Eye tracking calibration check: mean miss in screen widths; null when the run had no eye tracking. */
  gaze_error: number | null;
}

/** Private Storage bucket for participant audio/camera recordings (tablet may only upload). */
export const RUN_RECORDINGS_BUCKET = 'run-recordings';

/** public.block_views — one viewing of a block; swiping back creates another row. */
export interface BlockViewRow {
  id: number;
  run_id: string;
  block_id: string;
  view_order: number;
  stimulus: string;
  started_at: string;
  watch_time_ms: number;
  /** Video blocks: 'Like' or 'Dislike' (first press); null if neither was pressed. */
  like_dislike: 'Like' | 'Dislike' | null;
  /** ms from block start to the Like/Dislike press. */
  like_dislike_time_ms: number | null;
  /** Survey blocks: the option picked (last choice wins); null if none. */
  survey_answer: string | null;
  /** ms from block start to the first option touch. */
  survey_time_ms: number | null;
  /** When the video started playing; null for other blocks or if it never played. */
  video_start_at: string | null;
  /** When the participant left the playing video (videos loop). */
  video_end_at: string | null;
  swiped_back: boolean;
  /** Participant tap-to-pause count. */
  pause_count: number;
  /** Total ms paused by those taps. */
  paused_ms: number;
  /** ms from block start to the first time the comments panel was opened; null if never. */
  comment_time_ms: number | null;
  /** Total ms the comments panel stayed open. */
  comments_open_ms: number;
  /** Likes and unlikes of the researcher's comments, in order; null if none (or the run predates them). */
  comment_likes?: CommentLikeJson[] | null;
  /** Comments the participant posted; null if none (or the run predates them). */
  written_comments?: WrittenCommentJson[] | null;
  /**
   * Eye tracking on video blocks: [t_ms, video_ms, x, y] samples, x/y 0–1 on the video picture; null without
   * eye tracking. Left out of list queries (it is large); see listGaze.
   */
  gaze?: GazeSampleJson[] | null;
}

/**
 * A tap on a comment's heart. comment_number counts the video block's comments from 1, as listed in the study;
 * with own = true it counts the participant's own comments on that video from 1 instead.
 */
export interface CommentLikeJson {
  comment_number: number;
  own?: boolean;
  liked: boolean;
  /** ms from block start */
  time_ms: number;
}

/** A comment the participant posted; time_ms is from block start. */
export interface WrittenCommentJson {
  text: string;
  time_ms: number;
}

/** [ms since the block appeared, video playback position in ms, x, y] with x, y 0–1 from the picture's top left. */
export type GazeSampleJson = [number, number, number, number];

/** Argument of public.submit_run(run jsonb): one run with its views, written atomically. */
export interface SubmitRunPayload {
  id: string;
  study_id: string;
  participant_id: string;
  started_at: string;
  completed_at: string | null;
  recording_path: string | null;
  recording_started_at: string | null;
  gaze_error: number | null;
  views: Omit<BlockViewRow, 'id' | 'run_id'>[];
}
