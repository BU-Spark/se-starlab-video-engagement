'use client';

import { useEffect, useRef, useState } from 'react';
import type { Study } from '@/app/types';
import { studyRepository, type StudySummary } from '@/app/utils/studies';
import { collectMediaUrls } from '@/app/utils/preload/preloadStudy';
import { syncMedia, type MediaStatus, type StudyMedia } from '@/app/utils/preload/syncMedia';

export interface MediaSync {
  /** Per study: how many of its files are on the tablet. */
  status: MediaStatus;
  /** The studies as the last pass loaded them, so a ready study starts without asking the server again. */
  studies: Record<string, Study>;
}

async function syncOnce(
  summaries: StudySummary[],
  onStudies: (studies: Record<string, Study>) => void,
  onStatus: (status: MediaStatus) => void,
  signal: AbortSignal
) {
  const loaded = await Promise.all(
    summaries.map((summary) =>
      studyRepository.getStudy(summary.id).catch((error) => {
        console.warn('[tablet] Could not prepare ' + summary.name + ' for download', error);
        return null;
      })
    )
  );
  if (signal.aborted) return;
  const studies = loaded.filter((study): study is Study => study !== null);
  onStudies(Object.fromEntries(studies.map((study) => [study.id, study])));
  const media = studies.map(
    (study): StudyMedia => ({
      id: study.id,
      urls: collectMediaUrls(study),
      videoUrls: study.blocks.flatMap((block) => (block.type === 'video' ? [block.videoUrl] : [])),
    })
  );
  await syncMedia(media, onStatus, signal, { prune: studies.length === summaries.length });
}

/**
 * While `enabled`, keeps the listed studies' files downloaded on the tablet and deletes those of studies
 * that left the list. `studies` must be the list as loaded from the server: an empty list deletes everything.
 * A new list waits for the current pass to finish instead of cancelling a half-done download.
 * Turning `enabled` off (a session starts) stops at once, so downloads never compete with playback.
 */
export function useMediaSync(studies: StudySummary[], enabled: boolean): MediaSync {
  // null until the first pass has counted the files: reporting before that would say "nothing downloaded".
  const [status, setStatus] = useState<MediaStatus | null>(null);
  const [loaded, setLoaded] = useState<Record<string, Study>>({});
  const latest = useRef(studies);
  const requestSync = useRef<() => void>(() => {});

  // Declared before the effect below so the list is current when a pass starts: effects run in order,
  // and a pass that read the previous (empty) list would delete every downloaded file.
  useEffect(() => {
    latest.current = studies;
    requestSync.current();
  }, [studies]);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let running = false;
    let pending = true;
    const run = async () => {
      if (running) return;
      running = true;
      while (pending && !controller.signal.aborted) {
        pending = false;
        await syncOnce(latest.current, setLoaded, setStatus, controller.signal).catch((error) =>
          console.warn('[tablet] Background download stopped', error)
        );
      }
      running = false;
    };
    requestSync.current = () => {
      pending = true;
      void run();
    };
    void run();
    return () => {
      controller.abort();
      requestSync.current = () => {};
    };
  }, [enabled]);

  // Each pass and each finished video is reported; a burst of changes is sent once it settles.
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => {
      studyRepository
        .reportDownloads?.(status)
        .catch((error) => console.warn('[tablet] Could not report downloads to the researcher website', error));
    }, 1500);
    return () => clearTimeout(timer);
  }, [status]);

  return { status: status ?? {}, studies: loaded };
}
