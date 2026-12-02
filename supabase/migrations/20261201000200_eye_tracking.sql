-- Eye tracking: when studies.eye_tracking is on, the tablet calibrates each participant with its front
-- camera (MediaPipe Face Landmarker, analysed on the tablet) and records where on each video they looked.
-- Only gaze points are stored, never camera images.
--
-- Only adds columns and replaces submit_run with a version that reads two more optional keys, so code
-- that does not know about eye tracking keeps working against this schema.

alter table public.studies
  add column if not exists eye_tracking boolean not null default false;

-- How far off the participant's calibration check was, in screen widths (0.1 = a tenth of the screen);
-- null when the run has no eye tracking.
alter table public.runs
  add column if not exists gaze_error real;

-- Video blocks: [[t_ms, video_ms, x, y], ...] where t_ms is the time since the block appeared, video_ms the
-- video's own playback position, and x, y the point on the video picture (0-1 from its top-left corner).
-- Moments without a face or looking off the video are left out. null = no eye tracking for this view.
alter table public.block_views
  add column if not exists gaze jsonb;

alter table public.block_views drop constraint if exists block_views_gaze_is_array;
alter table public.block_views add constraint block_views_gaze_is_array
  check (gaze is null or jsonb_typeof(gaze) = 'array');

-- submit_run: unchanged from 20261201000100_comments.sql, except that it stores runs.gaze_error and
-- block_views.gaze. Runs from tablets that do not send them get null.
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
    comment_time_ms, comments_open_ms, gaze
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
    v -> 'gaze'
  from jsonb_array_elements(run -> 'views') as v;

  update public.studies set active_until = greatest(active_until, now() + interval '7 days')
  where id = (run ->> 'study_id')::uuid and active_until > now();

  return run_id;
end;
$$;

revoke all on function public.submit_run(jsonb) from public;
grant execute on function public.submit_run(jsonb) to anon, authenticated;
