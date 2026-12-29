import type { VideoComment } from '@/app/types';

export interface CommentSheetProps {
  comments: VideoComment[];
  /** The close button or a tap above the panel; `timeStamp` is on the performance.now() clock */
  onClose: (timeStamp: number) => void;
  /** Positions (in `comments`) of the comments the participant has liked */
  likedComments?: number[];
  /** Comments the participant posted on this video, oldest first; listed above the others as "You" */
  writtenComments?: string[];
  /** Positions (in `writtenComments`) of the participant's own comments they have liked */
  likedWrittenComments?: number[];
  /**
   * The participant tapped a comment's heart; `timeStamp` is on the performance.now() clock. `own` = one of
   * their own comments, and `comment` is then its position in `writtenComments`.
   */
  onLike?: (comment: number, liked: boolean, timeStamp: number, own: boolean) => void;
  /** The participant posted a comment; `timeStamp` is on the performance.now() clock */
  onPost?: (text: string, timeStamp: number) => void;
}
