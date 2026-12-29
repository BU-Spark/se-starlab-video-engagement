import type { Study } from '@/app/types';
import { mediaKey } from '../mediaStore';
import { preloadStudy } from '../preloadStudy';
import { syncMedia } from '../syncMedia';

// IndexedDB stand-in: the files kept on the tablet, by mediaKey.
const mockStore = new Map<string, Blob>();
jest.mock('../mediaStore', () => ({
  ...jest.requireActual('../mediaStore'),
  loadMedia: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  saveMedia: jest.fn(async (key: string, blob: Blob) => {
    mockStore.set(key, blob);
    return key;
  }),
  deleteMedia: jest.fn(async (key: string) => {
    mockStore.delete(key);
  }),
  listMediaKeys: jest.fn(async () => [...mockStore.keys()]),
}));

const okResponse = (size: number) => ({
  ok: true,
  status: 200,
  headers: { get: (h: string) => (h === 'Content-Length' ? String(size) : 'video/mp4') },
  body: null,
  blob: async () => ({ size }),
});

const SIGNED = 'http://127.0.0.1:54321/storage/v1/object/sign/study-media/s/videos/';

beforeEach(() => {
  mockStore.clear();
  let n = 0;
  URL.createObjectURL = jest.fn(() => `blob:${++n}`);
  URL.revokeObjectURL = jest.fn();
  global.fetch = jest.fn(async () => okResponse(10)) as unknown as typeof fetch;
});

test('mediaKey ignores the signature token, which changes on every request', () => {
  expect(mediaKey(SIGNED + 'a.mp4?token=one')).toBe(mediaKey(SIGNED + 'a.mp4?token=two'));
  expect(mediaKey(SIGNED + 'a.mp4?token=one')).not.toBe(mediaKey(SIGNED + 'b.mp4?token=one'));
});

describe('preloadStudy with files kept on the tablet', () => {
  const study: Study = {
    id: 's',
    name: 'S',
    randomized: false,
    display: { videoBar: false, leftText: '', rightText: '' },
    controls: { swipeUp: false, responseButtons: true, pausing: false, audioRecord: false, cameraRecord: false },
    blocks: [
      { id: 'a', type: 'video', label: 'a', videoUrl: SIGNED + 'a.mp4?token=new', fileName: 'a.mp4' },
      { id: 'b', type: 'video', label: 'b', videoUrl: SIGNED + 'b.mp4?token=new', fileName: 'b.mp4' },
    ],
  };

  it('uses a kept file without downloading it, and keeps what it downloads', async () => {
    mockStore.set(mediaKey(SIGNED + 'a.mp4?token=old'), { size: 50 } as Blob);
    const onProgress = jest.fn();
    const media = await preloadStudy(study, onProgress);

    expect(media.size).toBe(2);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(SIGNED + 'b.mp4?token=new', expect.anything());
    expect(mockStore.has(mediaKey(SIGNED + 'b.mp4'))).toBe(true);
    expect(onProgress).toHaveBeenLastCalledWith({ loadedBytes: 60, totalBytes: 60, filesDone: 2, filesTotal: 2 });
  });
});

describe('syncMedia', () => {
  // Study one also has a button icon: downloaded, but not counted as a video.
  const one = {
    id: 'one',
    urls: [SIGNED + 'a.mp4?t=1', SIGNED + 'shared.mp4?t=1', SIGNED + 'icon.png?t=1'],
    videoUrls: [SIGNED + 'a.mp4?t=1', SIGNED + 'shared.mp4?t=1'],
  };
  const two = { id: 'two', urls: [SIGNED + 'shared.mp4?t=2'], videoUrls: [SIGNED + 'shared.mp4?t=2'] };

  it('downloads only missing files and reports each study as it becomes ready', async () => {
    mockStore.set(mediaKey(SIGNED + 'a.mp4'), { size: 1 } as Blob);
    const onStatus = jest.fn();
    await syncMedia([one, two], onStatus, new AbortController().signal, { prune: true });

    expect(global.fetch).toHaveBeenCalledTimes(2); // shared.mp4 once for both studies, and the icon
    expect(onStatus).toHaveBeenNthCalledWith(1, {
      one: { ready: 1, total: 3, videosReady: 1, videos: 2 },
      two: { ready: 0, total: 1, videosReady: 0, videos: 1 },
    });
    expect(onStatus).toHaveBeenLastCalledWith({
      one: { ready: 3, total: 3, videosReady: 2, videos: 2 },
      two: { ready: 1, total: 1, videosReady: 1, videos: 1 },
    });
  });

  it('deletes files of studies that are no longer active only when pruning', async () => {
    mockStore.set(mediaKey(SIGNED + 'old.mp4'), { size: 1 } as Blob);

    await syncMedia([two], jest.fn(), new AbortController().signal, { prune: false });
    expect(mockStore.has(mediaKey(SIGNED + 'old.mp4'))).toBe(true);

    await syncMedia([two], jest.fn(), new AbortController().signal, { prune: true });
    expect([...mockStore.keys()]).toEqual([mediaKey(SIGNED + 'shared.mp4')]);
  });

  it('skips a file that keeps failing and still downloads the rest', async () => {
    global.fetch = jest.fn(async (url: string) =>
      url.includes('a.mp4') ? { ...okResponse(0), ok: false, status: 404 } : okResponse(10)
    ) as unknown as typeof fetch;
    const onStatus = jest.fn();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await syncMedia([one], onStatus, new AbortController().signal, { prune: true });

    expect(onStatus).toHaveBeenLastCalledWith({ one: { ready: 2, total: 3, videosReady: 1, videos: 2 } });
    expect(mockStore.has(mediaKey(SIGNED + 'shared.mp4'))).toBe(true);
  });
});
