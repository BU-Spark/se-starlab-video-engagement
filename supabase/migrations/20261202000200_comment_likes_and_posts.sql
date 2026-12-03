-- Participants can like the researcher's comments and post their own. Posted comments are seen only by
-- that participant during their session; both are stored per block view for the researcher.
--
-- Only adds columns and replaces submit_run with a version that reads two more optional keys, so code
-- that does not know about them keeps working against this schema.

-- [{"comment_number": 1, "liked": true, "time_ms": 2350}, ...]: every heart tap in order (liked = false takes a
-- like back). comment_number counts the block's comments from 1. null = none.
alter table public.block_views
  add column if not exists comment_likes jsonb;

-- [{"text": "...", "time_ms": 5230}, ...]: comments the participant posted, in order. null = none.
alter table public.block_views
  add column if not exists written_comments jsonb;

alter table public.block_views drop constraint if exists block_views_comment_likes_is_array;
alter table public.block_views add constraint block_views_comment_likes_is_array
  check (comment_likes is null or jsonb_typeof(comment_likes) = 'array');

alter table public.block_views drop constraint if exists block_views_written_comments_is_array;
alter table public.block_views add constraint block_views_written_comments_is_array
  check (written_comments is null or jsonb_typeof(written_comments) = 'array');

-- submit_run: unchanged from 20261202000100_fix_null_gaze.sql, except that it stores the two new columns.
-- A JSON null (or a missing key) is stored as SQL NULL.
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
    id, study_id, participant_id, started_at, completed_at, synced_at, recording_path, recording_started_at,
    gaze_error
  )
  values (
    run_id,
    (run ->> 'study_id')::uuid,
    run ->> 'participant_id',
    (run ->> 'started_at')::timestamptz,
    (run ->> 'completed_at')::timestamptz,
    now(),
    run ->> 'recording_path',
    (run ->> 'recording_started_at')::timestamptz,
    (run ->> 'gaze_error')::real
  )
  on conflict (id) do nothing;

  if not found then
    return run_id; -- already stored by an earlier attempt
  end if;

  insert into public.block_views (
    run_id, block_id, view_order, stimulus, started_at, watch_time_ms,
    like_dislike, like_dislike_time_ms, survey_answer, survey_time_ms, swiped_back,
    video_start_at, video_end_at, pause_count, paused_ms,
    comment_time_ms, comments_open_ms, gaze, comment_likes, written_comments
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
    coalesce((v ->> 'comments_open_ms')::int, 0),
    nullif(v -> 'gaze', 'null'::jsonb),
    nullif(v -> 'comment_likes', 'null'::jsonb),
    nullif(v -> 'written_comments', 'null'::jsonb)
  from jsonb_array_elements(run -> 'views') as v;

  update public.studies set active_until = greatest(active_until, now() + interval '7 days')
  where id = (run ->> 'study_id')::uuid and active_until > now();

  return run_id;
end;
$$;

revoke all on function public.submit_run(jsonb) from public;
grant execute on function public.submit_run(jsonb) to anon, authenticated;
