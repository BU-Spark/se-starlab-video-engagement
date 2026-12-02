/**
 * app/utils/gaze/videoPoint.ts
 *
 * Where a point on the screen falls on a video's picture. The <video> element's box is not the picture:
 * with object-fit: cover the picture is cropped to fill the box, with contain it is letterboxed inside it.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The point (screen pixels) as fractions of the video picture (0–1 from its top-left corner), or null when
 * it falls outside the part of the picture that is visible.
 */
export function toVideoPoint(
  point: { x: number; y: number },
  box: Box,
  picture: { width: number; height: number },
  fit: 'cover' | 'contain'
): { x: number; y: number } | null {
  if (!box.width || !box.height || !picture.width || !picture.height) return null;
  const scale =
    fit === 'cover'
      ? Math.max(box.width / picture.width, box.height / picture.height)
      : Math.min(box.width / picture.width, box.height / picture.height);
  const shownWidth = picture.width * scale;
  const shownHeight = picture.height * scale;
  // object-position defaults to the centre.
  const left = box.left + (box.width - shownWidth) / 2;
  const top = box.top + (box.height - shownHeight) / 2;
  const x = (point.x - left) / shownWidth;
  const y = (point.y - top) / shownHeight;
  // Visible part of the picture, as fractions (cover crops it to the box).
  const minX = Math.max(0, (box.left - left) / shownWidth);
  const maxX = Math.min(1, (box.left + box.width - left) / shownWidth);
  const minY = Math.max(0, (box.top - top) / shownHeight);
  const maxY = Math.min(1, (box.top + box.height - top) / shownHeight);
  if (x < minX || x > maxX || y < minY || y > maxY) return null;
  return { x, y };
}
