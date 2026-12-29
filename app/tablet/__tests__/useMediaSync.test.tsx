import { renderHook, waitFor } from '@testing-library/react';
import type { Study } from '@/app/types';
import { syncMedia, type MediaStatus } from '@/app/utils/preload/syncMedia';
import type { StudySummary } from '@/app/utils/studies';
import { useMediaSync } from '../useMediaSync';

const study: Study = {
  id: 's1',
  name: 'Pilot',
  randomized: false,
  display: { videoBar: false, leftText: '', rightText: '' },
  controls: { swipeUp: false, responseButtons: true, pausing: false, audioRecord: false, cameraRecord: false },
  blocks: [{ id: 'a', type: 'video', label: 'a', videoUrl: '/a.mp4', fileName: 'a.mp4' }],
};

const mockReport = jest.fn<Promise<void>, [MediaStatus]>(async () => {});
jest.mock('@/app/utils/studies', () => ({
  studyRepository: {
    getStudy: jest.fn(async () => study),
    reportDownloads: (status: MediaStatus) => mockReport(status),
  },
}));
jest.mock('@/app/utils/preload/syncMedia', () => ({ syncMedia: jest.fn(async () => {}) }));

beforeEach(() => jest.clearAllMocks());

test('the first pass uses the loaded list, never the empty one from before it arrived', async () => {
  // TabletApp: an empty list and sync off until the first load, then both change in one render.
  const { rerender, result } = renderHook(
    ({ studies, enabled }: { studies: StudySummary[]; enabled: boolean }) => useMediaSync(studies, enabled),
    { initialProps: { studies: [] as StudySummary[], enabled: false } }
  );
  rerender({ studies: [{ id: 's1', name: 'Pilot' }], enabled: true });

  await waitFor(() => expect(syncMedia).toHaveBeenCalled());
  // An empty list here would have pruned (deleted) every downloaded video.
  for (const [studies] of jest.mocked(syncMedia).mock.calls) {
    expect(studies).toEqual([{ id: 's1', urls: ['/a.mp4'], videoUrls: ['/a.mp4'] }]);
  }
  await waitFor(() => expect(result.current.studies.s1).toBe(study));
});

test('reports the counts to the researcher website once the files have been counted', async () => {
  const counted = { s1: { ready: 0, total: 1, videosReady: 0, videos: 1 } };
  jest.mocked(syncMedia).mockImplementation(async (_studies, onStatus) => onStatus(counted));
  const { rerender } = renderHook(
    ({ studies, enabled }: { studies: StudySummary[]; enabled: boolean }) => useMediaSync(studies, enabled),
    { initialProps: { studies: [] as StudySummary[], enabled: false } }
  );
  rerender({ studies: [{ id: 's1', name: 'Pilot' }], enabled: true });

  // Nothing is reported before the count: an empty report would say "nothing downloaded".
  await waitFor(() => expect(mockReport).toHaveBeenCalledWith(counted), { timeout: 3000 });
  expect(mockReport).not.toHaveBeenCalledWith({});
});
