-- Active studies: the tablet lists only these and keeps their videos downloaded, so a session starts
-- without waiting. A study is active while active_until is in the future. Saving a study or pressing
-- Activate on the researcher site sets it to 7 days from now, and each participant run pushes it out
-- again; Deactivate sets it to null. A study nobody saves or runs for a week drops off the tablet by
-- itself, and the tablet deletes its downloaded videos. Nothing runs on a schedule: the date is
-- compared with the current time whenever someone reads it.
--
-- The 7 days must match ACTIVE_DAYS in app/researcher/_components/study-model.ts.

alter table public.studies
  add column if not exists active_until timestamptz default now() + interval '7 days';

-- Existing studies start active, so nothing disappears from the tablet when this is applied.
update public.studies set active_until = now() + interval '7 days' where active_until is null;

-- The tablet listens for study changes (Realtime) and downloads new videos right after a save.
-- Blocks too: a save updates the studies row before it writes the blocks.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'studies'
    ) then
      alter publication supabase_realtime add table public.studies;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'blocks'
    ) then
      alter publication supabase_realtime add table public.blocks;
    end if;
  end if;
end $$;

-- submit_run: unchanged from 20261102000400_delete_study.sql, except that a run keeps an active
-- study active for another 7 days. A run that reaches an inactive study does not reactivate it.
create or replace function public.submit_run(run jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  run_id uuid := (run ->> 'id')::uuid;
begin
  -- The researcher deleted this study while the run was waiting on the tablet: drop the run.
  if not exists (select 1 from public.studies where id = (run ->> 'study_id')::uuid) then
    return null;
  end if;

  insert into public.runs (
    id, study_id, participant_id, started_at, completed_at, synced_at, recording_path, recording_started_at
  )
  values (
    run_id,
    (run ->> 'study_id')::uuid,
    run ->> 'participant_id',
    (run ->> 'started_at')::timestamptz,
    (run ->> 'completed_at')::timestamptz,
    now(),
    run ->> 'recording_path',
    (run ->> 'recording_started_at')::timestamptz
  )
  on conflict (id) do nothing;

  if not found then
    return run_id; -- already stored by an earlier attempt
  end if;

  insert into public.block_views (
    run_id, block_id, view_order, stimulus, started_at, watch_time_ms,
    like_dislike, like_dislike_time_ms, survey_answer, survey_time_ms, swiped_back,
    video_start_at, video_end_at, pause_count, paused_ms
  )
  select
    run_id,
    (v ->> 'block_id')::uuid,
    (v ->> 'view_order')::int,
    v ->> 'stimulus',
    (v ->> 'started_at')::timestamptz,
    (v ->> 'watch_time_ms')::int,
    v ->> 'like_dislike',
    (v ->> 'like_dislike_time_ms')::int,
    v ->> 'survey_answer',
    (v ->> 'survey_time_ms')::int,
    coalesce((v ->> 'swiped_back')::boolean, false),
    (v ->> 'video_start_at')::timestamptz,
    (v ->> 'video_end_at')::timestamptz,
    coalesce((v ->> 'pause_count')::int, 0),
    coalesce((v ->> 'paused_ms')::int, 0)
  from jsonb_array_elements(run -> 'views') as v;

  update public.studies set active_until = greatest(active_until, now() + interval '7 days')
  where id = (run ->> 'study_id')::uuid and active_until > now();

  return run_id;
end;
$$;

revoke all on function public.submit_run(jsonb) from public;
grant execute on function public.submit_run(jsonb) to anon, authenticated;
