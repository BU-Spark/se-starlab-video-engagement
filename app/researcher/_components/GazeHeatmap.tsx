'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BlockRow, RunRow } from '@/app/utils/supabase/database.types';
import { buildGazeCsv, csvFileName, downloadCsv } from './csv';
import { gazeDensity, heatmapPixels } from './gazeDensity';
import Icon from './Icon';
import { listGaze, signPaths, type GazeView } from './study-repository';
import styles from './StudyBuilder.module.css';
import heat from './GazeHeatmap.module.css';

/** Heatmap cells across the picture; the height follows the video's shape. */
const COLS = 64;
/** Blur radius as a fraction of the picture width, about the tracking accuracy on a tablet. */
const SIGMA = 0.035;
/** "Around this moment" covers this much video either side of the current frame. */
const MOMENT_MS = 1000;
/** Runs whose calibration check was off by more than this (in screen widths) can be left out. */
const GOOD_CALIBRATION = 0.1;

type Gaze = GazeView[] | 'loading' | { error: string };

/**
 * Where participants looked on one video, over a frame of it: all eye-tracked runs combined, or one
 * participant's. Gaze is loaded per video only when this section asks for it.
 */
export default function GazeHeatmap({
  supabase,
  blocks,
  runs,
  studyName,
}: {
  supabase: SupabaseClient;
  blocks: BlockRow[];
  runs: RunRow[];
  studyName: string;
}) {
  const videos = useMemo(() => blocks.filter((block) => block.type === 'video' && block.video_path), [blocks]);
  const tracked = useMemo(() => runs.filter((run) => run.gaze_error !== null), [runs]);
  const [blockId, setBlockId] = useState(videos[0]?.id ?? '');
  const [runId, setRunId] = useState('all');
  const [goodOnly, setGoodOnly] = useState(false);
  const [moment, setMoment] = useState(false);
  const [gaze, setGaze] = useState<Record<string, Gaze>>({});
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [videoMs, setVideoMs] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);

  const block = videos.find((b) => b.id === blockId) ?? videos[0];
  const entry = block ? gaze[block.id] : undefined;

  // Load this video's gaze (all tracked runs) and a link to the video, once per video.
  useEffect(() => {
    if (!block || gaze[block.id]) return;
    const id = block.id;
    setGaze((current) => ({ ...current, [id]: 'loading' }));
    listGaze(
      supabase,
      tracked.map((run) => run.id),
      [id]
    ).then(
      (views) => setGaze((current) => ({ ...current, [id]: views })),
      (error) =>
        setGaze((current) => ({
          ...current,
          [id]: { error: error instanceof Error ? error.message : 'Could not load eye tracking data.' },
        }))
    );
  }, [block, gaze, supabase, tracked]);

  useEffect(() => {
    const path = block?.video_path;
    if (!path || videoUrls[path]) return;
    void signPaths(supabase, [path]).then((urls) => setVideoUrls((current) => ({ ...current, ...urls })));
  }, [block, supabase, videoUrls]);

  const runById = useMemo(() => new Map(tracked.map((run) => [run.id, run])), [tracked]);
  const shown = useMemo(() => {
    if (!Array.isArray(entry)) return [];
    return entry.filter((view) => {
      const run = runById.get(view.run_id);
      if (!run) return false;
      if (runId !== 'all' && view.run_id !== runId) return false;
      return !goodOnly || (run.gaze_error ?? Infinity) <= GOOD_CALIBRATION;
    });
  }, [entry, runById, runId, goodOnly]);

  const grid = useMemo(() => {
    if (!size) return null;
    const rows = Math.max(1, Math.round((COLS * size.height) / size.width));
    return gazeDensity(
      shown.map((view) => view.gaze),
      {
        cols: COLS,
        rows,
        sigma: SIGMA,
        ...(moment ? { videoRange: [videoMs - MOMENT_MS, videoMs + MOMENT_MS] as [number, number] } : {}),
      }
    );
  }, [shown, size, moment, videoMs]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context || !grid) return;
    element.width = grid.cols;
    element.height = grid.rows;
    context.putImageData(
      new ImageData(heatmapPixels(grid) as Uint8ClampedArray<ArrayBuffer>, grid.cols, grid.rows),
      0,
      0
    );
  }, [grid]);

  if (!videos.length) return null;
  const participants = new Set(shown.map((view) => view.run_id)).size;
  const url = block?.video_path ? videoUrls[block.video_path] : undefined;

  const downloadGaze = () => {
    if (!Array.isArray(entry) || !block) return;
    downloadCsv(
      csvFileName(studyName, 'gaze_' + block.label),
      buildGazeCsv(blocks, tracked, runId === 'all' ? entry : shown)
    );
  };

  return (
    <section className={heat.section} aria-labelledby="gaze-heading">
      <div className={heat.header}>
        <div>
          <h2 id="gaze-heading">Eye tracking heatmap</h2>
          <p className={heat.subtle}>
            Where participants looked on a video. Red is where they spent the most time; accuracy is roughly a tenth of
            the screen, so read it as regions, not exact spots.
          </p>
        </div>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={!Array.isArray(entry) || !entry.length}
          onClick={downloadGaze}
        >
          <Icon name="arrowDown" size={16} />
          Download gaze CSV
        </button>
      </div>

      {!tracked.length ? (
        <p className={heat.subtle}>
          No runs with eye tracking yet. Turn on Eye tracking in the study settings and run a session.
        </p>
      ) : (
        <>
          <div className={heat.controls}>
            <div className={styles.field}>
              <label htmlFor="gaze-video">Video</label>
              <select
                id="gaze-video"
                value={block?.id}
                onChange={(e) => {
                  setBlockId(e.target.value);
                  setSize(null);
                }}
              >
                {videos.map((video) => (
                  <option key={video.id} value={video.id}>
                    {video.label}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="gaze-run">Participant</label>
              <select id="gaze-run" value={runId} onChange={(e) => setRunId(e.target.value)}>
                <option value="all">All participants</option>
                {tracked.map((run) => (
                  <option key={run.id} value={run.id}>
                    {run.participant_id} ({Math.round((run.gaze_error ?? 0) * 100)}% calibration error)
                  </option>
                ))}
              </select>
            </div>
            <label className={heat.check}>
              <input type="checkbox" checked={goodOnly} onChange={(e) => setGoodOnly(e.target.checked)} />
              Only runs calibrated within {Math.round(GOOD_CALIBRATION * 100)}%
            </label>
            <label className={heat.check}>
              <input type="checkbox" checked={moment} onChange={(e) => setMoment(e.target.checked)} />
              Only around the frame shown (±{MOMENT_MS / 1000} s)
            </label>
          </div>

          <p className={heat.subtle} role="status">
            {entry === 'loading' || entry === undefined
              ? 'Loading eye tracking data…'
              : !Array.isArray(entry)
                ? entry.error
                : participants
                  ? `${participants} participant${participants === 1 ? '' : 's'} · ${(grid?.seconds ?? 0).toFixed(1)} s of gaze on this video${moment ? ' around this frame' : ''}`
                  : 'No gaze recorded on this video for the selected runs.'}
          </p>

          <div className={heat.stage}>
            {url ? (
              <div className={heat.picture}>
                <video
                  key={url}
                  src={url}
                  className={heat.video}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) =>
                    setSize({ width: e.currentTarget.videoWidth, height: e.currentTarget.videoHeight })
                  }
                  onTimeUpdate={(e) => setVideoMs(e.currentTarget.currentTime * 1000)}
                  onSeeked={(e) => setVideoMs(e.currentTarget.currentTime * 1000)}
                />
                <canvas ref={canvas} className={heat.canvas} aria-hidden="true" />
              </div>
            ) : (
              <p className={heat.subtle}>Loading the video…</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
