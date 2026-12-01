/**
 * app/utils/studies/StudyRepository.ts
 *
 * Everything the tablet app needs from the cloud. The UI only talks to this interface,
 * so swapping the mock for Supabase/FastAPI later means writing one new implementation.
 */

import type { RunResult, Study } from '@/app/types';
import type { MediaStatus } from '@/app/utils/preload/syncMedia';

export interface StudySummary {
  id: string;
  name: string;
}

export interface StudyRepository {
  /** The studies a session can be started for (with Supabase: the active ones). */
  listStudies(): Promise<StudySummary[]>;
  /**
   * Calls onChange whenever a study is saved, activated, deactivated or deleted on the researcher
   * website; returns a function that stops listening. Optional: without it the list refreshes on focus.
   */
  watchStudies?(onChange: () => void): () => void;
  /**
   * Tells the researcher website how many videos of each listed study this tablet has downloaded.
   * `status` is the complete picture: studies left out are no longer kept on this tablet.
   */
  reportDownloads?(status: MediaStatus): Promise<void>;
  getStudy(id: string): Promise<Study>;
  /**
   * Uploads one completed session, with its audio/camera recording when there is one.
   * Rejects if the upload failed so the caller can queue it and retry with the same arguments.
   */
  submitRun(run: RunResult, recording?: Blob | null): Promise<void>;
}
