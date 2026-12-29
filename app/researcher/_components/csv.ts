import type { BlockRow, BlockViewRow, GazeSampleJson, RunRow, StudyRow } from '@/app/utils/supabase/database.types';
import { createZip, type ZipEntry } from './zip';

/** Long-format export: one row per block view, every row self-describing (study, participant, run). */
export const CSV_COLUMNS = [
  'study_name',
  'study_id',
  'participant_id',
  'run_id',
  'run_started_at',
  'run_completed_at',
  'view_order',
  'block_label',
  'block_type',
  'stimulus',
  'view_started_at',
  'watch_time_ms',
  'like_dislike',
  'like_dislike_time_ms',
  'survey_answer',
  'survey_time_ms',
  'video_start_at',
  'video_end_at',
  'swiped_back',
  'pause_count',
  'paused_ms',
  'comment_time_ms',
  'comments_open_ms',
  'comment_likes',
  'written_comments',
  'recording_path',
  'recording_started_at',
  'gaze_error',
] as const;

type Cell = string | number | boolean | null | undefined;

export function csvCell(value: Cell): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  return /[",\r\n]/.test(text) || /^\s|\s$/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export function buildRunsCsv(
  study: Pick<StudyRow, 'id' | 'name'>,
  blocks: Pick<BlockRow, 'id' | 'label' | 'type'>[],
  runs: RunRow[],
  views: BlockViewRow[]
): string {
  const blockById = new Map(blocks.map((block) => [block.id, block]));
  const viewsByRun = new Map<string, BlockViewRow[]>();
  for (const view of views) viewsByRun.set(view.run_id, [...(viewsByRun.get(view.run_id) ?? []), view]);
  const lines = [CSV_COLUMNS.join(',')];
  for (const run of runs) {
    const runViews = [...(viewsByRun.get(run.id) ?? [])].sort((a, b) => a.view_order - b.view_order);
    for (const view of runViews) {
      const block = blockById.get(view.block_id);
      const row: Record<(typeof CSV_COLUMNS)[number], Cell> = {
        study_name: study.name,
        study_id: study.id,
        participant_id: run.participant_id,
        run_id: run.id,
        run_started_at: run.started_at,
        run_completed_at: run.completed_at,
        view_order: view.view_order,
        block_label: block?.label,
        block_type: block?.type,
        stimulus: view.stimulus,
        view_started_at: view.started_at,
        watch_time_ms: view.watch_time_ms,
        like_dislike: view.like_dislike,
        like_dislike_time_ms: view.like_dislike_time_ms,
        survey_answer: view.survey_answer,
        survey_time_ms: view.survey_time_ms,
        video_start_at: view.video_start_at,
        video_end_at: view.video_end_at,
        swiped_back: view.swiped_back,
        pause_count: view.pause_count,
        paused_ms: view.paused_ms,
        comment_time_ms: view.comment_time_ms,
        comments_open_ms: view.comments_open_ms,
        // JSON, so any text a participant typed stays unambiguous in one cell.
        comment_likes: view.comment_likes?.length ? JSON.stringify(view.comment_likes) : null,
        written_comments: view.written_comments?.length ? JSON.stringify(view.written_comments) : null,
        recording_path: run.recording_path,
        recording_started_at: run.recording_started_at,
        gaze_error: run.gaze_error,
      };
      lines.push(CSV_COLUMNS.map((column) => csvCell(row[column])).join(','));
    }
  }
  return lines.join('\r\n') + '\r\n';
}

const slug = (value: string) => value.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'study';

/** Eye tracking export: one row per gaze sample of the given views. */
export const GAZE_CSV_COLUMNS = [
  'participant_id',
  'run_id',
  'gaze_error',
  'block_label',
  'view_order',
  't_ms',
  'video_ms',
  'x',
  'y',
] as const;

export function buildGazeCsv(
  blocks: Pick<BlockRow, 'id' | 'label'>[],
  runs: Pick<RunRow, 'id' | 'participant_id' | 'gaze_error'>[],
  views: { run_id: string; block_id: string; view_order: number; gaze: GazeSampleJson[] }[]
): string {
  const blockById = new Map(blocks.map((block) => [block.id, block]));
  const runById = new Map(runs.map((run) => [run.id, run]));
  const lines = [GAZE_CSV_COLUMNS.join(',')];
  for (const view of views) {
    const run = runById.get(view.run_id);
    if (!run) continue;
    const prefix = [run.participant_id, run.id, run.gaze_error, blockById.get(view.block_id)?.label, view.view_order]
      .map(csvCell)
      .join(',');
    for (const [t, videoMs, x, y] of view.gaze) lines.push(prefix + ',' + [t, videoMs, x, y].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

export function csvFileName(studyName: string, suffix: string): string {
  return slug(studyName) + '_' + slug(suffix) + '.csv';
}

/** The BOM lets Excel detect UTF-8 (e.g. Chinese labels). */
const BOM = '﻿';

/**
 * Zip with the combined CSV of the given runs plus one CSV per run under runs/.
 * Run files are named participant + start time, so repeated participant IDs stay distinct.
 */
export function buildRunsZip(
  study: Pick<StudyRow, 'id' | 'name'>,
  blocks: Pick<BlockRow, 'id' | 'label' | 'type'>[],
  runs: RunRow[],
  views: BlockViewRow[],
  suffix: string
): Uint8Array {
  const encoder = new TextEncoder();
  const entry = (name: string, csv: string): ZipEntry => ({ name, data: encoder.encode(BOM + csv) });
  return createZip([
    entry(csvFileName(study.name, suffix), buildRunsCsv(study, blocks, runs, views)),
    ...runs.map((run) =>
      entry(
        'runs/' + slug(run.participant_id) + '_' + slug(run.started_at.replace(/\.\d+/, '')) + '.csv',
        buildRunsCsv(study, blocks, [run], views)
      )
    ),
  ]);
}

export function zipFileName(studyName: string, suffix: string): string {
  return slug(studyName) + '_' + slug(suffix) + '.zip';
}

/** "P01_2026-12-06T14-03-22Z.webm": participant + session start, with the recording's own file type. */
export function recordingFileName(run: Pick<RunRow, 'participant_id' | 'started_at' | 'recording_path'>): string {
  const extension = run.recording_path?.split('.').pop() || 'webm';
  // The database may write "2026-12-06 14:03:22.12+00:00"; the file name always gets "2026-12-06T14-03-22Z".
  const started = new Date(run.started_at);
  const time = isNaN(started.getTime())
    ? slug(run.started_at)
    : started
        .toISOString()
        .replace(/\.\d+Z$/, 'Z')
        .replace(/:/g, '-');
  return slug(run.participant_id) + '_' + time + '.' + extension;
}

/** The participants' recordings in one zip, under recordings/ (stored, not compressed: video does not shrink). */
export function buildRecordingsZip(files: { run: RunRow; data: Uint8Array }[]): Uint8Array {
  return createZip(files.map(({ run, data }) => ({ name: 'recordings/' + recordingFileName(run), data })));
}

export function downloadBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadCsv(fileName: string, csv: string) {
  downloadBlob(fileName, new Blob([BOM + csv], { type: 'text/csv;charset=utf-8' }));
}

export function downloadZip(fileName: string, zip: Uint8Array) {
  downloadBlob(fileName, new Blob([zip as BlobPart], { type: 'application/zip' }));
}
