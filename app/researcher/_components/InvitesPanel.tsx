'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { InviteRow } from '@/app/utils/supabase/database.types';
import Icon from './Icon';
import { SIGNUP_PATH, formatInviteCode } from './auth';
import { formatDateTime } from './format';
import { createInvite, listInvites, revokeInvite } from './study-repository';
import styles from './StudyBuilder.module.css';
import page from './ResearcherPages.module.css';

type Status = 'unused' | 'used' | 'expired';

function statusOf(invite: InviteRow, now = Date.now()): Status {
  if (invite.used_at) return 'used';
  return new Date(invite.expires_at).getTime() > now ? 'unused' : 'expired';
}

function signupLink(code: string): string {
  return window.location.origin + SIGNUP_PATH + '?code=' + formatInviteCode(code);
}

/** Copies text; falls back to a prompt where the clipboard is not available (plain-HTTP previews). */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copy this:', text);
    return false;
  }
}

/**
 * Invite codes on the studies page: create a one-time code for a new researcher and see the team's
 * access trail (who invited whom, and which codes are still waiting).
 */
export default function InvitesPanel({
  supabase,
  createRequests = 0,
}: {
  supabase: SupabaseClient;
  /** Goes up by one each time the page's "Invite researcher" button is clicked: create a code and show it. */
  createRequests?: number;
}) {
  const freshBox = useRef<HTMLDivElement>(null);
  const [invites, setInvites] = useState<InviteRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setInvites(await listInvites(supabase));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load the invite codes.');
    }
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const code = await createInvite(supabase);
      setFresh(code);
      await load();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create an invite code.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(code: string) {
    setError(null);
    try {
      await revokeInvite(supabase, code);
      if (fresh === code) setFresh(null);
      await load();
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : 'Could not revoke the invite code.');
    }
  }

  async function copyAndSay(key: string, text: string) {
    if (await copy(text)) {
      setCopied(key);
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 1800);
    }
  }

  // The page's "Invite researcher" button: same as "Create invite code" here.
  const handledRequests = useRef(createRequests);
  useEffect(() => {
    if (createRequests === handledRequests.current) return;
    handledRequests.current = createRequests;
    void create();
    // create() only changes state; it is the same function each render for this purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createRequests]);

  // Bring a new code into view and draw the eye to it.
  useEffect(() => {
    if (!fresh) return;
    const box = freshBox.current;
    box?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    box?.animate?.([{ boxShadow: '0 0 0 4px #9fd3b0' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1600 });
  }, [fresh]);

  const freshInvite = fresh ? invites?.find((invite) => invite.code === fresh) : undefined;

  return (
    <section id="invites" className={page.invites} aria-labelledby="invites-heading">
      <div className={page.invitesHeader}>
        <div>
          <h2 id="invites-heading">Invite researchers</h2>
          <p className={page.subtle}>
            New researchers need a one-time invite code to create an account. Each code works once and expires after 7
            days.
          </p>
        </div>
        <button type="button" className={styles.primaryButton} disabled={busy} onClick={() => void create()}>
          <Icon name="plus" size={16} />
          {busy ? 'Creating…' : 'Create invite code'}
        </button>
      </div>

      {error && (
        <div className={styles.saveError} role="alert">
          <Icon name="info" size={17} />
          <p>{error}</p>
        </div>
      )}

      {fresh && (
        <div ref={freshBox} className={page.freshInvite} role="status">
          <span className={page.freshLabel}>New invite code</span>
          <code className={page.freshCode}>{formatInviteCode(fresh)}</code>
          <span className={page.subtle}>
            Send the code or the sign-up link to the new researcher
            {freshInvite ? '. It expires ' + formatDateTime(freshInvite.expires_at) + '.' : '.'}
          </span>
          <span className={page.actionGroup}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => void copyAndSay('code', formatInviteCode(fresh))}
            >
              {copied === 'code' ? 'Copied' : 'Copy code'}
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => void copyAndSay('link', signupLink(fresh))}
            >
              {copied === 'link' ? 'Copied' : 'Copy sign-up link'}
            </button>
          </span>
        </div>
      )}

      {invites === null ? (
        !error && <p className={page.subtle}>Loading invite codes…</p>
      ) : invites.length === 0 ? (
        <p className={page.subtle}>No invite codes yet.</p>
      ) : (
        <div className={page.tableCard}>
          <table className={page.table}>
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Invited by</th>
                <th scope="col">Created</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className={styles.srOnly}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {invites.map((invite) => {
                const status = statusOf(invite);
                return (
                  <tr key={invite.code}>
                    <td data-label="Code">
                      <code className={page.inviteCode}>{formatInviteCode(invite.code)}</code>
                    </td>
                    <td data-label="Invited by">{invite.created_by_email ?? 'A former researcher'}</td>
                    <td data-label="Created">{formatDateTime(invite.created_at)}</td>
                    <td data-label="Status">
                      {status === 'used' ? (
                        <>
                          <span className={page.okBadge}>Used</span>
                          <div className={page.subtle}>
                            by {invite.used_by_email ?? 'a deleted account'} · {formatDateTime(invite.used_at)}
                          </div>
                        </>
                      ) : status === 'unused' ? (
                        <>
                          <span className={page.badge}>Waiting</span>
                          <div className={page.subtle}>expires {formatDateTime(invite.expires_at)}</div>
                        </>
                      ) : (
                        <span className={page.expiredBadge}>Expired</span>
                      )}
                    </td>
                    <td className={page.actions}>
                      {status === 'unused' && (
                        <span className={page.actionGroup}>
                          <button
                            type="button"
                            className={page.linkButton}
                            onClick={() => void copyAndSay(invite.code, signupLink(invite.code))}
                          >
                            {copied === invite.code ? 'Copied' : 'Copy link'}
                          </button>
                          <button type="button" className={page.dangerLink} onClick={() => void revoke(invite.code)}>
                            Revoke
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
      )}
    </section>
  );
}
