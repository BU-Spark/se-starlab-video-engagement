/**
 * app/utils/preload/syncMedia.ts
 *
 * Background download for the study list: keeps every active study's videos and icons in mediaStore,
 * so picking a study starts the session without a download screen. Files are fetched one at a time,
 * which keeps the tablet responsive. Files no active study uses any more are deleted.
 */

import { downloadOnce } from './preloadStudy';
import { deleteMedia, listMediaKeys, mediaKey, saveMedia } from './mediaStore';

export interface StudyMedia {
  id: string;
  /** Every media URL the study's session needs (collectMediaUrls): videos and button icons. */
  urls: string[];
  /** The videos among `urls`, which are what researchers see counted. */
  videoUrls: string[];
}

/**
 * Per study: files on the tablet out of all it needs (ready/total; the study is ready when they match),
 * and the same for its videos alone (videosReady/videos), which is what the tablet and researchers see.
 */
export type MediaStatus = Record<string, { ready: number; total: number; videosReady: number; videos: number }>;

const MAX_ATTEMPTS = 3;

async function download(url: string, signal: AbortSignal): Promise<Blob> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await downloadOnce(
        url,
        () => {},
        () => {},
        signal
      );
    } catch (error) {
      if (signal.aborted || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}

/**
 * Downloads the missing files of `studies`, reporting progress through onStatus.
 * With `prune`, files that none of `studies` uses are deleted; pass it only when `studies` is the
 * complete list of active studies, or files of a study that failed to load would be removed.
 */
export async function syncMedia(
  studies: StudyMedia[],
  onStatus: (status: MediaStatus) => void,
  signal: AbortSignal,
  { prune }: { prune: boolean }
): Promise<void> {
  let stored: Set<string>;
  try {
    stored = new Set(await listMediaKeys());
  } catch {
    return; // No IndexedDB (private window, old browser): sessions download as before.
  }
  // Counted from the files on the tablet each time, so a file shared by several studies counts for each.
  const count = (urls: string[]) => {
    const keys = new Set(urls.map(mediaKey));
    return { ready: [...keys].filter((key) => stored.has(key)).length, total: keys.size };
  };
  const report = () =>
    onStatus(
      Object.fromEntries(
        studies.map((study) => {
          const files = count(study.urls);
          const videos = count(study.videoUrls);
          return [study.id, { ...files, videosReady: videos.ready, videos: videos.total }];
        })
      )
    );
  report();

  for (const study of studies) {
    for (const url of study.urls) {
      if (signal.aborted) return;
      const key = mediaKey(url);
      if (stored.has(key)) continue;
      try {
        await saveMedia(key, await download(url, signal));
        stored.add(key);
      } catch (error) {
        if (signal.aborted) return;
        // Try the next file; the session download screen gets another chance at this one.
        console.warn('[tablet] Could not keep ' + key + ' on the tablet', error);
        continue;
      }
      report();
    }
  }

  if (!prune || signal.aborted) return;
  const used = new Set(studies.flatMap((study) => study.urls.map(mediaKey)));
  for (const key of stored) {
    if (!used.has(key)) await deleteMedia(key).catch(() => undefined);
  }
}
