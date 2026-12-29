import type { StudySummary } from '@/app/utils/studies';
import type { MediaStatus } from '@/app/utils/preload/syncMedia';

export interface StudySelectScreenProps {
  studies: StudySummary[];
  loading: boolean;
  error?: string | null;
  /** Finished sessions saved on the tablet that have not reached the server yet */
  pendingUploads: number;
  /** How many of each study's files are already downloaded on the tablet */
  mediaStatus?: MediaStatus;
  onSelect: (studyId: string) => void;
  onReload: () => void;
  /** Link to the device check page, shown small at the bottom for researchers */
  deviceCheckHref?: string;
}
