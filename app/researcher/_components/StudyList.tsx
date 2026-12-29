'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Icon from './Icon';
import InvitesPanel from './InvitesPanel';
import ResearcherShell from './ResearcherShell';
import { formatDateTime } from './format';
import { downloadSummary, isActive } from './study-model';
import {
  deleteStudy,
  duplicateStudy,
  getSupabase,
  listStudies,
  listTabletDownloads,
  setStudyActive,
  watchTabletDownloads,
  type StudySummary,
  type TabletDownload,
} from './study-repository';
import styles from './StudyBuilder.module.css';
import page from './ResearcherPages.module.css';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; studies: StudySummary[] }
  | { status: 'error'; message: string };

export default function StudyList() {
  const router = useRouter();
  const [supabase] = useState(getSupabase);
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  // "?saved=Study name" after saving in the builder: say so once, then tidy the address.
  const [savedName, setSavedName] = useState<string | null>(null);
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('saved');
    if (name === null) return;
    setSavedName(name);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  // Each click on "Invite researcher" asks the invites section below to create a code and show it.
  const [inviteRequests, setInviteRequests] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // null until loaded, or when the reports cannot be read: the list then just leaves the counts out.
  const [downloads, setDownloads] = useState<TabletDownload[] | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    setState({ status: 'loading' });
    try {
      setState({ status: 'ready', studies: await listStudies(supabase) });
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not load studies.' });
    }
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  // Tablet download counts, updated live while a tablet downloads.
  useEffect(() => {
    if (!supabase) return;
    const loadDownloads = () =>
      listTabletDownloads(supabase).then(setDownloads, (error) => {
        console.warn('Could not load tablet downloads', error);
        setDownloads(null);
      });
    void loadDownloads();
    return watchTabletDownloads(supabase, () => void loadDownloads());
  }, [supabase]);

  async function duplicate(study: StudySummary) {
    if (!supabase) return;
    setBusyId(study.id);
    setActionError(null);
    try {
      const copy = await duplicateStudy(supabase, study.id);
      router.push('/researcher/studies/' + copy.id + '/edit');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not duplicate the study.');
      setBusyId(null);
    }
  }

  async function toggleActive(study: StudySummary, active: boolean) {
    if (!supabase) return;
    setTogglingId(study.id);
    setActionError(null);
    try {
      const { active_until } = await setStudyActive(supabase, study.id, active);
      setState((current) =>
        current.status === 'ready'
          ? {
              ...current,
              studies: current.studies.map((row) => (row.id === study.id ? { ...row, active_until } : row)),
            }
          : current
      );
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not change the study.');
    } finally {
      setTogglingId(null);
    }
  }

  async function remove(study: StudySummary) {
    if (!supabase) return;
    setBusyId(study.id);
    setActionError(null);
    try {
      await deleteStudy(supabase, study.id);
      setConfirmDelete(null);
      await load();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not delete the study.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ResearcherShell active="list" crumbs={['Studies']}>
      <div className={styles.pageHeading}>
        <div>
          <h1>
            Studies<span>.</span>
          </h1>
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
          {supabase && (
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setInviteRequests((count) => count + 1)}
            >
              Invite researcher
            </button>
          )}
          <Link href="/researcher/studies/new" className={styles.primaryButton}>
            <Icon name="plus" size={16} />
            Create new
          </Link>
        </div>
      </div>

      {savedName !== null && (
        <div className={styles.saveSuccess} role="status">
          <Icon name="save" size={17} />
          <p>{savedName ? '“' + savedName + '” is saved.' : 'The study is saved.'}</p>
          <button type="button" className={styles.secondaryButton} onClick={() => setSavedName(null)}>
            OK
          </button>
        </div>
      )}
      {!supabase ? (
        <div className={page.emptyPanel}>
          <h2>Supabase is not configured</h2>
        </div>
      ) : state.status === 'loading' ? (
        <div className={page.emptyPanel} role="status">
          <p>Loading studies…</p>
        </div>
      ) : state.status === 'error' ? (
        <div className={styles.saveError} role="alert">
          <Icon name="info" size={17} />
          <p>{state.message}</p>
        </div>
      ) : state.studies.length === 0 ? (
        <div className={page.emptyPanel}>
          <h2>No studies yet</h2>
          <Link href="/researcher/studies/new" className={styles.primaryButton}>
            <Icon name="plus" size={16} />
            Create a study
          </Link>
        </div>
      ) : (
        <>
          {actionError && (
            <div className={styles.saveError} role="alert">
              <Icon name="info" size={17} />
              <p>{actionError}</p>
            </div>
          )}
          <div className={page.tableCard}>
            <table className={page.table}>
              <thead>
                <tr>
                  <th scope="col">Study</th>
                  <th scope="col">Tablet</th>
                  <th scope="col">Blocks</th>
                  <th scope="col">Runs</th>
                  <th scope="col">Last sync</th>
                  <th scope="col">Updated</th>
                  <th scope="col">
                    <span className={styles.srOnly}>Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.studies.map((study) => {
                  const hasRuns = study.runCount > 0;
                  const active = isActive(study.active_until);
                  const reports = downloads?.filter((report) => report.study_id === study.id) ?? [];
                  const lastReport = reports.reduce<string | null>(
                    (latest, report) => (!latest || report.updated_at > latest ? report.updated_at : latest),
                    null
                  );
                  return (
                    <tr key={study.id}>
                      <td data-label="Study">
                        <Link href={'/researcher/studies/' + study.id + '/edit'} className={page.primaryCell}>
                          {study.name}
                        </Link>
                      </td>
                      <td data-label="Tablet">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          aria-label={'Show ' + study.name + ' on the tablet'}
                          className={page.switch}
                          disabled={togglingId !== null}
                          title={
                            active
                              ? 'On the tablet, which keeps its videos downloaded. Saving, activating or a participant run keeps it on for another week.'
                              : 'Not on the tablet; its downloaded videos are removed. Activate it before a session.'
                          }
                          onClick={() => void toggleActive(study, !active)}
                        >
                          <span className={page.switchTrack} aria-hidden="true">
                            <span className={page.switchThumb} />
                          </span>
                          {togglingId === study.id
                            ? active
                              ? 'Deactivating…'
                              : 'Activating…'
                            : active
                              ? 'Active'
                              : 'Inactive'}
                        </button>
                        {active && <div className={page.subtle}>until {formatDateTime(study.active_until)}</div>}
                        {active && downloads && (
                          <div
                            className={page.subtle}
                            title={lastReport ? 'Last reported by a tablet ' + formatDateTime(lastReport) : undefined}
                          >
                            {downloadSummary(reports)}
                          </div>
                        )}
                      </td>
                      <td data-label="Blocks">{study.blockCount}</td>
                      <td data-label="Runs">
                        {study.runCount}
                        {study.runCount > 0 && (
                          <span className={page.subtle}> · {study.completedRunCount} completed</span>
                        )}
                      </td>
                      <td data-label="Last sync">{formatDateTime(study.lastSyncedAt)}</td>
                      <td data-label="Updated">{formatDateTime(study.updated_at)}</td>
                      <td className={page.actions}>
                        {confirmDelete === study.id ? (
                          <span role="group" aria-label={'Confirm deleting ' + study.name} className={page.actionGroup}>
                            <button type="button" className={page.linkButton} onClick={() => setConfirmDelete(null)}>
                              Cancel
                            </button>
                            <button
                              type="button"
                              className={page.dangerLink}
                              disabled={busyId === study.id}
                              onClick={() => void remove(study)}
                            >
                              {busyId === study.id
                                ? 'Deleting…'
                                : hasRuns
                                  ? 'Delete study + ' + study.runCount + ' run' + (study.runCount === 1 ? '' : 's')
                                  : 'Delete permanently'}
                            </button>
                          </span>
                        ) : (
                          <span className={page.actionGroup}>
                            <Link href={'/researcher/studies/' + study.id + '/edit'} className={page.linkButton}>
                              Edit
                            </Link>
                            <Link href={'/researcher/studies/' + study.id + '/data'} className={page.linkButton}>
                              View data
                            </Link>
                            <button
                              type="button"
                              className={page.linkButton}
                              disabled={busyId !== null}
                              aria-label={'Duplicate ' + study.name}
                              onClick={() => void duplicate(study)}
                            >
                              {busyId === study.id ? 'Duplicating…' : 'Duplicate'}
                            </button>
                            <button
                              type="button"
                              className={page.dangerLink}
                              disabled={busyId !== null}
                              title={hasRuns ? 'Also deletes its participant runs and recordings.' : undefined}
                              aria-label={'Delete ' + study.name}
                              onClick={() => setConfirmDelete(study.id)}
                            >
                              Delete
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {supabase && <InvitesPanel supabase={supabase} createRequests={inviteRequests} />}
    </ResearcherShell>
  );
}
