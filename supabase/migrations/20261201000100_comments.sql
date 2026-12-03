-- Comments come back as a study setting: when show_comments is on, each video gets a comments button on
-- the tablet that opens a read-only panel with comments the researcher wrote for that video (a name, the
-- comment text and an optional like count). Participants cannot write comments.
--
-- Only adds columns and replaces submit_run with a version that reads two more optional keys, so code
-- that does not know about comments keeps working against this schema.

alter table public.studies
  add column if not exists show_comments boolean not null default false;

-- [{ "author": text, "text": text, "likes"?: int }] in display order; null = no comments.
alter table public.blocks
  add column if not exists comments jsonb;

alter table public.blocks drop constraint if exists blocks_comments_is_array;
alter table public.blocks add constraint blocks_comments_is_array
  check (comments is null or jsonb_typeof(comments) = 'array');

-- Per viewing: ms from block start to the first time the comments panel was opened (null = never),
-- and the total ms the panel stayed open.
alter table public.block_views
  add column if not exists comment_time_ms int4,
  add column if not exists comments_open_ms int4 not null default 0;

-- submit_run: unchanged from 20261130000100_study_activation.sql, except that it stores the two
-- comment columns. Runs from tablets that do not send them get null and 0.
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
    video_start_at, video_end_at, pause_count, paused_ms,
    comment_time_ms, comments_open_ms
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
    coalesce((v ->> 'paused_ms')::int, 0),
    (v ->> 'comment_time_ms')::int,
    coalesce((v ->> 'comments_open_ms')::int, 0)
  from jsonb_array_elements(run -> 'views') as v;

  update public.studies set active_until = greatest(active_until, now() + interval '7 days')
  where id = (run ->> 'study_id')::uuid and active_until > now();

  return run_id;
end;
$$;

revoke all on function public.submit_run(jsonb) from public;
grant execute on function public.submit_run(jsonb) to anon, authenticated;
