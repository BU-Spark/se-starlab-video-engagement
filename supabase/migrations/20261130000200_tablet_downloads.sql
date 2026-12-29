-- How far each tablet is with downloading the videos of the active studies, so the study list on the
-- researcher website can show "5 of 8 videos downloaded". A tablet has no account, so it names itself
-- with a random device_id it keeps in its own storage.
--
-- Each report is a tablet's complete picture: report_downloads replaces all of that tablet's rows, so a
-- study it no longer keeps (deactivated, expired, deleted) disappears from its report. A tablet reports
-- after each finished video and whenever it re-checks its study list (at least every 10 minutes while
-- the list is on screen), so updated_at also shows when the tablet was last seen.

create table if not exists public.tablet_downloads (
  device_id    text not null check (char_length(device_id) between 1 and 64),
  study_id     uuid not null references public.studies (id) on delete cascade,
  videos_ready integer not null check (videos_ready >= 0),
  videos_total integer not null check (videos_total >= 0),
  updated_at   timestamptz not null default now(),
  primary key (device_id, study_id)
);

create index if not exists tablet_downloads_study_id_idx on public.tablet_downloads (study_id);

-- Researchers read; nobody writes directly (the tablet goes through report_downloads).
alter table public.tablet_downloads enable row level security;
drop policy if exists "researchers read tablet downloads" on public.tablet_downloads;
create policy "researchers read tablet downloads" on public.tablet_downloads for select to authenticated
  using (public.is_researcher());

-- downloads: [{ "study_id": uuid, "videos_ready": int, "videos_total": int }, ...]
-- Studies that no longer exist are skipped: one may be deleted while the tablet is downloading it.
create or replace function public.report_downloads(device text, downloads jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(downloads) <> 'array' or jsonb_array_length(downloads) > 500 then
    raise exception 'downloads must be an array of at most 500 studies' using errcode = '22023';
  end if;
  delete from public.tablet_downloads where device_id = device;
  insert into public.tablet_downloads (device_id, study_id, videos_ready, videos_total)
  select device, s.id, least((d ->> 'videos_ready')::int, (d ->> 'videos_total')::int), (d ->> 'videos_total')::int
  from jsonb_array_elements(downloads) as d
  join public.studies s on s.id = (d ->> 'study_id')::uuid
  on conflict (device_id, study_id) do nothing;
end;
$$;

revoke all on function public.report_downloads(text, jsonb) from public;
grant execute on function public.report_downloads(text, jsonb) to anon, authenticated;

-- The study list updates live while a tablet downloads.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tablet_downloads'
    ) then
    alter publication supabase_realtime add table public.tablet_downloads;
  end if;
end $$;
