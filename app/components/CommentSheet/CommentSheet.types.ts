import type { VideoComment } from '@/app/types';

export interface CommentSheetProps {
  comments: VideoComment[];
  /** The close button or a tap above the panel; `timeStamp` is on the performance.now() clock */
  onClose: (timeStamp: number) => void;
}
