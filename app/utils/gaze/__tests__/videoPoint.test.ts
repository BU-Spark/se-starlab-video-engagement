import { toVideoPoint } from '../videoPoint';

// A portrait screen box 800×1280 showing a landscape 1920×1080 video.
const box = { left: 0, top: 0, width: 800, height: 1280 };
const picture = { width: 1920, height: 1080 };

describe('toVideoPoint', () => {
  it('cover: the picture is cropped at the sides, so the box centre is the picture centre', () => {
    expect(toVideoPoint({ x: 400, y: 640 }, box, picture, 'cover')).toEqual({ x: 0.5, y: 0.5 });
    // Height fills the box: the top edge is the picture's top edge.
    expect(toVideoPoint({ x: 400, y: 0 }, box, picture, 'cover')).toEqual({ x: 0.5, y: 0 });
    // The box's left edge is well inside the picture (the sides are cropped).
    const left = toVideoPoint({ x: 0, y: 640 }, box, picture, 'cover')!;
    expect(left.x).toBeCloseTo(0.5 - 800 / (1920 * (1280 / 1080)) / 2);
    // Outside the box: not on the visible picture.
    expect(toVideoPoint({ x: -10, y: 640 }, box, picture, 'cover')).toBeNull();
  });

  it('contain: the picture is letterboxed, so the bars above and below are not on it', () => {
    // Shown 800×450, centred vertically: from y = 415 to 865.
    expect(toVideoPoint({ x: 0, y: 415 }, box, picture, 'contain')).toEqual({ x: 0, y: 0 });
    expect(toVideoPoint({ x: 800, y: 865 }, box, picture, 'contain')).toEqual({ x: 1, y: 1 });
    expect(toVideoPoint({ x: 400, y: 200 }, box, picture, 'contain')).toBeNull();
  });

  it('accounts for where the box is on screen', () => {
    expect(toVideoPoint({ x: 500, y: 740 }, { ...box, left: 100, top: 100 }, picture, 'cover')).toEqual({
      x: 0.5,
      y: 0.5,
    });
  });

  it('returns null before the video size is known', () => {
    expect(toVideoPoint({ x: 1, y: 1 }, box, { width: 0, height: 0 }, 'cover')).toBeNull();
  });
});
