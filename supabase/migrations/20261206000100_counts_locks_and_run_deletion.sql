-- Researcher tools:
--   1. blocks.locked: in a fully randomized study, a locked block keeps its position for every participant
--      and only the unlocked blocks are shuffled (app/utils/runner/orderBlocks.ts).
--   2. blocks.like_count / dislike_count: the counts shown under a video's Like and Dislike buttons, as the
--      researcher typed them: a whole number ("12500") or a short form ("1.2K", "3M"). Null shows the word.
--   3. delete_runs / clear_recordings: researchers delete a participant's session (its block views go with
--      it) or only its recording. The website removes the recording files from Storage first, then calls
--      these, so a recording is never left behind for a run that is gone.

alter table public.blocks add column if not exists locked boolean not null default false;
alter table public.blocks add column if not exists like_count text;
alter table public.blocks add column if not exists dislike_count text;

alter table public.blocks drop constraint if exists blocks_like_count_format;
alter table public.blocks add constraint blocks_like_count_format
  check (like_count is null or like_count ~ '^([0-9]{1,9}|[0-9]{1,4}(\.[0-9]{1,2})?[KMB])$');
alter table public.blocks drop constraint if exists blocks_dislike_count_format;
alter table public.blocks add constraint blocks_dislike_count_format
  check (dislike_count is null or dislike_count ~ '^([0-9]{1,9}|[0-9]{1,4}(\.[0-9]{1,2})?[KMB])$');

-- Returns how many runs were deleted.
create or replace function public.delete_runs(run_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted integer;
begin
  if not public.is_researcher() then
    raise exception 'Only researchers can delete participant data.' using errcode = '42501';
  end if;
  delete from public.runs where id = any (run_ids);
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

-- Keeps the runs and their data; forgets the recording. Returns how many runs changed.
create or replace function public.clear_recordings(run_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  changed integer;
begin
  if not public.is_researcher() then
    raise exception 'Only researchers can delete recordings.' using errcode = '42501';
  end if;
  update public.runs set recording_path = null, recording_started_at = null
  where id = any (run_ids) and recording_path is not null;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.delete_runs(uuid[]) from public;
revoke all on function public.clear_recordings(uuid[]) from public;
grant execute on function public.delete_runs(uuid[]) to authenticated;
grant execute on function public.clear_recordings(uuid[]) to authenticated;
