import type { GazeSampleJson } from '@/app/utils/supabase/database.types';
import { gazeDensity, heatColor, heatmapPixels, sampleWeights } from './gazeDensity';

const peak = (values: Float32Array) => values.indexOf(Math.max(...values));

describe('sampleWeights', () => {
  it('counts each sample for the time until the next, ignoring long gaps', () => {
    const samples: GazeSampleJson[] = [
      [0, 0, 0.5, 0.5],
      [100, 100, 0.5, 0.5],
      [2000, 2000, 0.5, 0.5], // after a 1.9 s gap (looked away)
      [2050, 2050, 0.5, 0.5],
    ];
    const w = sampleWeights(samples);
    expect(w[0]).toBeCloseTo(0.1);
    expect(w[1]).toBeCloseTo(1 / 15);
    expect(w[2]).toBeCloseTo(0.05);
    expect(w[3]).toBeCloseTo(1 / 15);
  });
});

describe('gazeDensity', () => {
  it('peaks where people looked and adds up their time', () => {
    const viewing: GazeSampleJson[] = Array.from({ length: 30 }, (_, i) => [i * 100, i * 100, 0.25, 0.75]);
    const grid = gazeDensity([viewing], { cols: 8, rows: 8, sigma: 0.05 });
    expect(peak(grid.values)).toBe(6 * 8 + 2);
    expect(grid.seconds).toBeCloseTo(29 * 0.1 + 1 / 15);
  });

  it('combines viewings and keeps only the chosen part of the video', () => {
    const early: GazeSampleJson[] = [
      [0, 500, 0.1, 0.1],
      [100, 600, 0.1, 0.1],
    ];
    const late: GazeSampleJson[] = [
      [0, 5000, 0.9, 0.9],
      [100, 5100, 0.9, 0.9],
    ];
    const all = gazeDensity([early, late], { cols: 10, rows: 10, sigma: 0 });
    expect(all.values[11]).toBeGreaterThan(0);
    expect(all.values[99]).toBeGreaterThan(0);
    const lateOnly = gazeDensity([early, late], { cols: 10, rows: 10, sigma: 0, videoRange: [4000, 6000] });
    expect(lateOnly.values[11]).toBe(0);
    expect(lateOnly.values[99]).toBeGreaterThan(0);
  });

  it('ignores points off the picture', () => {
    const grid = gazeDensity([[[0, 0, 1.5, 0.5]]], { cols: 4, rows: 4, sigma: 0 });
    expect(grid.seconds).toBe(0);
  });
});

describe('heatmap colours', () => {
  it('is clear where nobody looked and opaque red at the peak', () => {
    expect(heatColor(0)[3]).toBe(0);
    expect(heatColor(1)).toEqual([230, 30, 30, 230]);
    const grid = gazeDensity([[[0, 0, 0.5, 0.5]]], { cols: 3, rows: 3, sigma: 0 });
    const pixels = heatmapPixels(grid);
    expect([...pixels.slice(16, 20)]).toEqual([230, 30, 30, 230]);
    expect(pixels[3]).toBe(0);
  });
});
