import type { LikeDislike, StudyControlSettings, StudyDisplaySettings, VideoComment } from '@/app/types';

export interface VideoSlideProps {
  /** Preloaded object URL (falls back to the network URL if preloading was skipped) */
  src: string;
  /** Only the visible slide plays; neighbours stay paused and ready */
  active: boolean;
  display: StudyDisplaySettings;
  controls: StudyControlSettings;
  leftIconSrc?: string;
  rightIconSrc?: string;
  /** Caption heading from the video block; hidden when blank */
  title?: string;
  /** Caption body from the video block; hidden when blank */
  description?: string;
  /** Researcher-written comments listed in the comments panel (shown when `controls.comments` is on) */
  comments?: VideoComment[];
  /** The participant opened the comments panel; `timeStamp` is on the performance.now() clock */
  onCommentsOpen?: (timeStamp: number) => void;
  /** The participant closed the comments panel; `timeStamp` is on the performance.now() clock */
  onCommentsClose?: (timeStamp: number) => void;
  /** Positions (in `comments`) of the comments the participant has liked this session */
  likedComments?: number[];
  /** Comments the participant posted on this video this session, oldest first */
  writtenComments?: string[];
  /** Positions (in `writtenComments`) of the participant's own comments they have liked */
  likedWrittenComments?: number[];
  /** The participant tapped a comment's heart (`own` = one of their own); `timeStamp` is on the performance.now() clock */
  onCommentLike?: (comment: number, liked: boolean, timeStamp: number, own: boolean) => void;
  /** The participant posted a comment; `timeStamp` is on the performance.now() clock */
  onCommentPost?: (text: string, timeStamp: number) => void;
  /** Like or Dislike while one is chosen during this viewing; the participant can switch or take it back */
  response: LikeDislike | null;
  /** Shown under the Like button instead of the word (a number or "1.2K"); the participant's like adds 1 to a number */
  likeCount?: number | string;
  /** Shown under the Dislike button instead of the word */
  dislikeCount?: number | string;
  /** `timeStamp` is the touch time on the performance.now() clock */
  onButton: (choice: LikeDislike, timeStamp: number) => void;
  /** The active video started playing (`playing` event); `timeStamp` is on the performance.now() clock */
  onVideoStart?: (timeStamp: number) => void;
  /** The participant tapped to pause; `timeStamp` is on the performance.now() clock */
  onPause?: (timeStamp: number) => void;
  /** Playback resumed after the participant's pause; `timeStamp` is on the performance.now() clock */
  onResume?: (timeStamp: number) => void;
  /** Sound off; shared across slides by the session. Kept inside the slide when not given. */
  muted?: boolean;
  /** The participant pressed the sound button (or the browser blocked autoplay with sound) */
  onMutedChange?: (muted: boolean) => void;
  /** Volume 0–1 from the volume bar; shared across slides by the session. Kept inside the slide when not given. */
  volume?: number;
  onVolumeChange?: (volume: number) => void;
}
