'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import GazeHeatmap from './GazeHeatmap';
import Icon from './Icon';
import ResearcherShell from './ResearcherShell';
import {
  buildRecordingsZip,
  buildRunsCsv,
  buildRunsZip,
  csvFileName,
  downloadBlob,
  downloadCsv,
  downloadZip,
  recordingFileName,
  zipFileName,
} from './csv';
import type { BlockViewRow, CommentLikeJson, RunRow } from '@/app/utils/supabase/database.types';
import { formatClock, formatDateTime, formatDuration, formatMs } from './format';
import {
  deleteRunData,
  downloadRecording,
  getStudy,
  getSupabase,
  listBlockViews,
  listRuns,
  recordingUrl,
  type LoadedStudy,
} from './study-repository';
import styles from './StudyBuilder.module.css';
import page from './ResearcherPages.module.css';

/**
 * The comments still liked when the participant left the video, as "#1, #3" (counted from 1, as in the study);
 * their own comments as "own #1".
 */
function likedCommentsText(likes: CommentLikeJson[] | null | undefined): string {
  const liked = new Set<string>();
  for (const like of likes ?? []) {
    const key = (like.own ? 'own #' : '#') + like.comment_number;
    if (like.liked) liked.add(key);
    else liked.delete(key);
  }
  // The study's comments first, then the participant's own, each in number order.
  const order = (key: string) => (key.startsWith('own') ? 100000 : 0) + Number(key.slice(key.indexOf('#') + 1));
  return liked.size ? [...liked].sort((a, b) => order(a) - order(b)).join(', ') : '—';
}

type Filter = 'all' | 'completed' | 'incomplete';

/** A delete waiting for the researcher to confirm it: whole runs, or only their recordings. */
interface PendingDelete {
  ids: string[];
  what: 'runs' | 'recordings';
}

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; loaded: LoadedStudy; runs: RunRow[] }
  | { status: 'error'; message: string };

export default function RunData({ studyId }: { studyId: string }) {
  const [supabase] = useState(getSupabase);
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [views, setViews] = useState<Record<string, BlockViewRow[] | 'loading' | { error: string }>>({});
  const [downloading, setDownloading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    setState({ status: 'loading' });
    setViews({});
    try {
      const [loaded, runs] = await Promise.all([getStudy(supabase, studyId), listRuns(supabase, studyId)]);
      setState(loaded ? { status: 'ready', loaded, runs } : { status: 'missing' });
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not load data.' });
    }
  }, [supabase, studyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const runs = useMemo(() => {
    if (state.status !== 'ready') return [];
    return state.runs.filter((run) =>
      filter === 'all' ? true : filter === 'completed' ? !!run.completed_at : !run.completed_at
    );
  }, [state, filter]);

  const blockById = useMemo(
    () => new Map(state.status === 'ready' ? state.loaded.blocks.map((block) => [block.id, block]) : []),
    [state]
  );

  async function viewsFor(runIds: string[]): Promise<BlockViewRow[]> {
    const cached = runIds.flatMap((id) => {
      const entry = views[id];
      return Array.isArray(entry) ? entry : [];
    });
    const missing = runIds.filter((id) => !Array.isArray(views[id]));
    if (!missing.length || !supabase) return cached;
    const fetched = await listBlockViews(supabase, missing);
    const grouped: Record<string, BlockViewRow[]> = Object.fromEntries(missing.map((id) => [id, []]));
    for (const view of fetched) grouped[view.run_id]?.push(view);
    setViews((current) => ({ ...current, ...grouped }));
    return [...cached, ...fetched];
  }

  async function toggle(run: RunRow) {
    if (open === run.id) {
      setOpen(null);
      return;
    }
    setOpen(run.id);
    if (Array.isArray(views[run.id])) return;
    setViews((current) => ({ ...current, [run.id]: 'loading' }));
    try {
      await viewsFor([run.id]);
    } catch (error) {
      setViews((current) => ({
        ...current,
        [run.id]: { error: error instanceof Error ? error.message : 'Could not load block views.' },
      }));
    }
  }

  async function openRecording(run: RunRow) {
    if (!supabase || !run.recording_path) return;
    setActionError(null);
    // Opened before the await so the browser does not treat it as an unrequested pop-up.
    const tab = window.open('', '_blank');
    try {
      const url = await recordingUrl(supabase, run.recording_path);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (error) {
      tab?.close();
      setActionError(error instanceof Error ? error.message : 'Could not open the recording.');
    }
  }

  /** Saves the participant's camera/microphone recordings: one file as itself, several as one zip. */
  async function saveRecordings(targets: RunRow[], key: string) {
    if (!supabase || state.status !== 'ready') return;
    const withRecording = targets.filter((run) => run.recording_path);
    if (!withRecording.length) return;
    setDownloading(key);
    setActionError(null);
    try {
      if (withRecording.length === 1) {
        const [run] = withRecording;
        downloadBlob(recordingFileName(run), await downloadRecording(supabase, run.recording_path!));
      } else {
        const files = [];
        for (const run of withRecording) {
          const blob = await downloadRecording(supabase, run.recording_path!);
          files.push({ run, data: new Uint8Array(await blob.arrayBuffer()) });
        }
        downloadZip(zipFileName(state.loaded.study.name, 'recordings'), buildRecordingsZip(files));
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not download the recordings.');
    } finally {
      setDownloading(null);
    }
  }

  async function download(target: RunRow[] | 'all', key: string, format: 'csv' | 'zip' = 'csv') {
    if (state.status !== 'ready') return;
    const selected = target === 'all' ? runs : target;
    setDownloading(key);
    setActionError(null);
    try {
      const rows = await viewsFor(selected.map((run) => run.id));
      const { study, blocks } = state.loaded;
      const suffix =
        target === 'all'
          ? filter === 'all'
            ? 'all_runs'
            : filter + '_runs'
          : selected[0].participant_id + '_' + selected[0].started_at.slice(0, 10);
      if (format === 'zip')
        downloadZip(zipFileName(study.name, suffix), buildRunsZip(study, blocks, selected, rows, suffix));
      else downloadCsv(csvFileName(study.name, suffix), buildRunsCsv(study, blocks, selected, rows));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not prepare the CSV.');
    } finally {
      setDownloading(null);
    }
  }

  async function confirmDelete() {
    if (!supabase || !pendingDelete || state.status !== 'ready') return;
    const { ids, what } = pendingDelete;
    const targets = state.runs.filter((run) => ids.includes(run.id));
    setDeleting(true);
    setActionError(null);
    try {
      await deleteRunData(supabase, targets, what);
      setState((current) =>
        current.status !== 'ready'
          ? current
          : {
              ...current,
              runs:
                what === 'runs'
                  ? current.runs.filter((run) => !ids.includes(run.id))
                  : current.runs.map((run) =>
                      ids.includes(run.id) ? { ...run, recording_path: null, recording_started_at: null } : run
                    ),
            }
      );
      if (what === 'runs') {
        setSelected((current) => new Set([...current].filter((id) => !ids.includes(id))));
        if (open && ids.includes(open)) setOpen(null);
      }
      setPendingDelete(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not delete.');
    } finally {
      setDeleting(false);
    }
  }

  /** "Delete 3 runs and their data?" / "Delete the recording of P01?" */
  function deleteQuestion({ ids, what }: PendingDelete): string {
    const one = ids.length === 1 ? allRuns.find((run) => run.id === ids[0]) : undefined;
    const subject = one ? one.participant_id : ids.length + ' runs';
    return what === 'runs'
      ? 'Delete ' + (one ? 'the run of ' + subject : subject) + ' with all data and recordings? This cannot be undone.'
      : 'Delete the recording' + (one ? '' : 's') + ' of ' + subject + '? The data is kept. This cannot be undone.';
  }

  const study = state.status === 'ready' ? state.loaded.study : null;
  const allRuns = state.status === 'ready' ? state.runs : [];
  const selectedRuns = runs.filter((run) => selected.has(run.id));
  const selectedRecordings = selectedRuns.filter((run) => run.recording_path);
  const allShownSelected = runs.length > 0 && selectedRuns.length === runs.length;
  const confirmBox = (target: PendingDelete) => (
    <div role="group" aria-label="Confirm deletion" className={styles.deleteConfirmation}>
      <span>{deleteQuestion(target)}</span>
      <button type="button" disabled={deleting} onClick={() => setPendingDelete(null)}>
        Cancel
      </button>
      <button type="button" className={styles.confirmDelete} disabled={deleting} onClick={() => void confirmDelete()}>
        {deleting
          ? 'Deleting…'
          : target.what === 'runs'
            ? 'Delete'
            : 'Delete recording' + (target.ids.length > 1 ? 's' : '')}
      </button>
    </div>
  );
  const lastSync = allRuns.reduce<string | null>(
    (latest, run) => (!latest || run.synced_at > latest ? run.synced_at : latest),
    null
  );

  return (
    <ResearcherShell active="data" crumbs={['Studies', study?.name ?? 'Study', 'Saved data']}>
      <div className={styles.pageHeading}>
        <div>
          <h1>
            {study?.name ?? 'Study data'}
            <span>.</span>
          </h1>
          {state.status === 'ready' && (
            <p>
              {allRuns.length +
                ' run' +
                (allRuns.length === 1 ? '' : 's') +
                ' · ' +
                allRuns.filter((run) => run.completed_at).length +
                ' completed · last sync ' +
                formatDateTime(lastSync)}
            </p>
          )}
        </div>
        <div className={styles.headingActions}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => void load()}
            disabled={!supabase || state.status === 'loading'}
          >
            Refresh
          </button>
          {study && (
            <Link href={'/researcher/studies/' + study.id + '/edit'} className={styles.secondaryButton}>
              {state.status === 'ready' && state.runs.length ? 'View study' : 'Edit study'}
            </Link>
          )}
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={!runs.length || downloading !== null}
            onClick={() => void download('all', 'zip', 'zip')}
          >
            {downloading === 'zip' ? 'Preparing…' : 'Download ZIP (' + runs.length + ')'}
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={!runs.length || downloading !== null}
            onClick={() => void download('all', 'all')}
          >
            <Icon name="arrowDown" size={16} />
            {downloading === 'all' ? 'Preparing…' : 'Download CSV (' + runs.length + ')'}
          </button>
        </div>
      </div>

      {!supabase ? (
        <div className={page.emptyPanel}>
          <h2>Supabase is not configured</h2>
        </div>
      ) : state.status === 'loading' ? (
        <div className={page.emptyPanel} role="status">
          <p>Loading runs…</p>
        </div>
      ) : state.status === 'missing' ? (
        <div className={page.emptyPanel}>
          <h2>Study not found</h2>
          <Link href="/researcher/studies" className={styles.secondaryButton}>
            Back to list
          </Link>
        </div>
      ) : state.status === 'error' ? (
        <div className={styles.saveError} role="alert">
          <Icon name="info" size={17} />
          <p>{state.message}</p>
        </div>
      ) : (
        <>
          <div className={page.toolbar}>
            <div className={styles.segmented} role="group" aria-label="Filter runs">
              {(
                [
                  ['all', 'All'],
                  ['completed', 'Completed'],
                  ['incomplete', 'Incomplete'],
                ] as [Filter, string][]
              ).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                  {label}
                </button>
              ))}
            </div>
            {selectedRuns.length > 0 && (
              <span className={page.actionGroup}>
                <span className={page.subtle}>{selectedRuns.length} selected</span>
                {selectedRecordings.length > 0 && (
                  <button
                    type="button"
                    className={page.linkButton}
                    disabled={downloading !== null}
                    onClick={() => void saveRecordings(selectedRecordings, 'recordings')}
                  >
                    {downloading === 'recordings'
                      ? 'Preparing…'
                      : 'Download recordings (' + selectedRecordings.length + ')'}
                  </button>
                )}
                {selectedRecordings.length > 0 && (
                  <button
                    type="button"
                    className={page.dangerLink}
                    disabled={deleting}
                    onClick={() =>
                      setPendingDelete({ ids: selectedRecordings.map((run) => run.id), what: 'recordings' })
                    }
                  >
                    Delete recordings ({selectedRecordings.length})
                  </button>
                )}
                <button
                  type="button"
                  className={page.dangerLink}
                  disabled={deleting}
                  onClick={() => setPendingDelete({ ids: selectedRuns.map((run) => run.id), what: 'runs' })}
                >
                  Delete runs ({selectedRuns.length})
                </button>
                <button type="button" className={page.linkButton} onClick={() => setSelected(new Set())}>
                  Clear
                </button>
              </span>
            )}
          </div>
          {pendingDelete && pendingDelete.ids.length > 1 && confirmBox(pendingDelete)}
          {actionError && (
            <div className={styles.saveError} role="alert">
              <Icon name="info" size={17} />
              <p>{actionError}</p>
            </div>
          )}
          {runs.length === 0 ? (
            <div className={page.emptyPanel}>
              <h2>{allRuns.length ? 'No runs match this filter' : 'No runs yet'}</h2>
            </div>
          ) : (
            <div className={page.tableCard}>
              <table className={page.table}>
                <thead>
                  <tr>
                    <th scope="col">
                      <input
                        type="checkbox"
                        aria-label="Select all shown runs"
                        checked={allShownSelected}
                        onChange={() => setSelected(allShownSelected ? new Set() : new Set(runs.map((run) => run.id)))}
                      />
                    </th>
                    <th scope="col">Participant</th>
                    <th scope="col">Started</th>
                    <th scope="col">Status</th>
                    <th scope="col">Duration</th>
                    <th scope="col">Synced</th>
                    <th scope="col">
                      <span className={styles.srOnly}>Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => {
                    const entry = views[run.id];
                    return (
                      <Fragment key={run.id}>
                        <tr>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={'Select the run of ' + run.participant_id}
                              checked={selected.has(run.id)}
                              onChange={() =>
                                setSelected((current) => {
                                  const next = new Set(current);
                                  if (next.has(run.id)) next.delete(run.id);
                                  else next.add(run.id);
                                  return next;
                                })
                              }
                            />
                          </td>
                          <td data-label="Participant">
                            <span className={page.primaryCell}>{run.participant_id}</span>
                          </td>
                          <td data-label="Started">{formatDateTime(run.started_at)}</td>
                          <td data-label="Status">
                            {run.completed_at ? (
                              <span className={page.okBadge}>Completed</span>
                            ) : (
                              <span className={page.badge}>Incomplete</span>
                            )}
                          </td>
                          <td data-label="Duration">{formatDuration(run.started_at, run.completed_at)}</td>
                          <td data-label="Synced">{formatDateTime(run.synced_at)}</td>
                          <td className={`${page.actions} ${page.wrapActions}`}>
                            <span className={page.actionGroup}>
                              <button
                                type="button"
                                className={page.linkButton}
                                aria-expanded={open === run.id}
                                aria-controls={'views-' + run.id}
                                onClick={() => void toggle(run)}
                              >
                                Inspect {open === run.id ? '▴' : '▾'}
                              </button>
                              <button
                                type="button"
                                className={page.linkButton}
                                disabled={downloading !== null}
                                onClick={() => void download([run], run.id)}
                              >
                                {downloading === run.id ? 'Preparing…' : 'Download CSV'}
                              </button>
                              {run.recording_path && (
                                <button
                                  type="button"
                                  className={page.linkButton}
                                  title="Watch the participant's camera recording in a new tab"
                                  onClick={() => void openRecording(run)}
                                >
                                  Watch recording
                                </button>
                              )}
                              {run.recording_path && (
                                <button
                                  type="button"
                                  className={page.linkButton}
                                  disabled={downloading !== null}
                                  onClick={() => void saveRecordings([run], 'rec-' + run.id)}
                                >
                                  {downloading === 'rec-' + run.id ? 'Preparing…' : 'Download recording'}
                                </button>
                              )}
                              {run.recording_path && (
                                <button
                                  type="button"
                                  className={page.dangerLink}
                                  disabled={deleting}
                                  onClick={() => setPendingDelete({ ids: [run.id], what: 'recordings' })}
                                >
                                  Delete recording
                                </button>
                              )}
                              <button
                                type="button"
                                className={page.dangerLink}
                                disabled={deleting}
                                onClick={() => setPendingDelete({ ids: [run.id], what: 'runs' })}
                              >
                                Delete
                              </button>
                            </span>
                          </td>
                        </tr>
                        {pendingDelete?.ids.length === 1 && pendingDelete.ids[0] === run.id && (
                          <tr>
                            <td colSpan={7}>{confirmBox(pendingDelete)}</td>
                          </tr>
                        )}
                        {open === run.id && (
                          <tr className={page.detailRow} id={'views-' + run.id}>
                            <td colSpan={7}>
                              {entry === 'loading' || entry === undefined ? (
                                <p className={page.subtle}>Loading block views…</p>
                              ) : !Array.isArray(entry) ? (
                                <p className={styles.fieldError}>{entry.error}</p>
                              ) : entry.length === 0 ? (
                                <p className={page.subtle}>This run has no block views.</p>
                              ) : (
                                <div className={page.innerScroll}>
                                  <table className={page.innerTable}>
                                    <thead>
                                      <tr>
                                        <th scope="col">#</th>
                                        <th scope="col">Block</th>
                                        <th scope="col">Stimulus</th>
                                        <th scope="col">Watch time</th>
                                        <th scope="col">Like / dislike</th>
                                        <th scope="col">Survey answer</th>
                                        <th scope="col">Swiped back</th>
                                        <th scope="col">Video start</th>
                                        <th scope="col">Video end</th>
                                        <th scope="col">Paused</th>
                                        <th scope="col">Comments</th>
                                        <th scope="col">Liked comments</th>
                                        <th scope="col">Wrote</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {entry.map((view) => (
                                        <tr key={view.id}>
                                          <td>{view.view_order}</td>
                                          <td>{blockById.get(view.block_id)?.label ?? '—'}</td>
                                          <td>{view.stimulus}</td>
                                          <td>{formatMs(view.watch_time_ms)}</td>
                                          <td>
                                            {view.like_dislike
                                              ? view.like_dislike + ' · ' + formatMs(view.like_dislike_time_ms)
                                              : '—'}
                                          </td>
                                          <td>
                                            {view.survey_answer
                                              ? view.survey_answer + ' · ' + formatMs(view.survey_time_ms)
                                              : '—'}
                                          </td>
                                          <td>{view.swiped_back ? 'Yes' : 'No'}</td>
                                          <td>{formatClock(view.video_start_at)}</td>
                                          <td>{formatClock(view.video_end_at)}</td>
                                          <td>
                                            {view.pause_count
                                              ? view.pause_count + '× · ' + formatMs(view.paused_ms)
                                              : '—'}
                                          </td>
                                          <td>
                                            {view.comment_time_ms !== null && view.comment_time_ms !== undefined
                                              ? 'Opened at ' +
                                                formatMs(view.comment_time_ms) +
                                                ' · ' +
                                                formatMs(view.comments_open_ms ?? 0) +
                                                ' open'
                                              : '—'}
                                          </td>
                                          <td>{likedCommentsText(view.comment_likes)}</td>
                                          <td className={styles.wroteCell}>
                                            {view.written_comments?.length
                                              ? view.written_comments.map((c, i) => (
                                                  <p key={i}>
                                                    “{c.text}” · {formatMs(c.time_ms)}
                                                  </p>
                                                ))
                                              : '—'}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {(state.loaded.study.eye_tracking || state.runs.some((run) => run.gaze_error !== null)) && (
            <GazeHeatmap
              supabase={supabase}
              blocks={state.loaded.blocks}
              runs={state.runs}
              studyName={state.loaded.study.name}
            />
          )}
        </>
      )}
    </ResearcherShell>
  );
}
