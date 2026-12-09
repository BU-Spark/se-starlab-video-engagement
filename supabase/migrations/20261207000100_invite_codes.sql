-- Researcher sign-up with invite codes.
--
-- A researcher creates a one-time code on the website (create_invite) and passes it on. The new
-- researcher signs up with email, password and that code; the code is checked here, inside the
-- database, while Supabase Auth creates the account:
--   * no valid, unused, unexpired code → the account is not created at all;
--   * a valid code → it is used up, and the account goes on the researchers list with who invited it.
-- invite_codes keeps the trail of who gave access to whom.
--
-- Supabase Auth must allow sign-ups for this (local: [auth] enable_signup = true in config.toml;
-- cloud: Authentication → Sign In / Providers → "Allow new users to sign up" ON). The check below is
-- what keeps strangers out. Accounts added in the SQL editor (not through Supabase Auth) are not checked.

create table if not exists public.invite_codes (
  -- Stored without the dash and in capitals ("K7Q2M9XD"); shown as "K7Q2-M9XD".
  code             text primary key check (code ~ '^[A-Z0-9]{8}$'),
  created_by       uuid references auth.users (id) on delete set null,
  created_by_email text,
  created_at       timestamptz not null default now(),
  expires_at       timestamptz not null default now() + interval '7 days',
  used_by          uuid references auth.users (id) on delete set null,
  used_by_email    text,
  used_at          timestamptz
);

alter table public.invite_codes enable row level security;

-- Every researcher sees every invite (the team's access trail); changes go through the functions below.
drop policy if exists "researchers read invites" on public.invite_codes;
create policy "researchers read invites" on public.invite_codes for select to authenticated
  using (public.is_researcher());

-- Who invited each researcher (null for researchers added before invite codes).
alter table public.researchers add column if not exists invited_by uuid references auth.users (id) on delete set null;
alter table public.researchers add column if not exists invite_code text;

-- "k7q2-m9xd " → "K7Q2M9XD"
create or replace function public.normalize_invite_code(input text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(coalesce(input, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- A new code from the signed-in researcher. No 0/O or 1/I/L, so it can be read out loud.
create or replace function public.create_invite()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  new_code text;
begin
  if not public.is_researcher() then
    raise exception 'Only researchers can create invite codes.' using errcode = '42501';
  end if;
  loop
    select string_agg(substr(alphabet, 1 + (get_byte(b, i) % length(alphabet)), 1), '')
    into new_code
    from (select extensions.gen_random_bytes(8) as b) r, generate_series(0, 7) as i;
    exit when not exists (select 1 from public.invite_codes where code = new_code);
  end loop;
  insert into public.invite_codes (code, created_by, created_by_email)
  values (new_code, auth.uid(), (select email from auth.users where id = auth.uid()));
  return new_code;
end;
$$;

-- An unused invite can be taken back.
create or replace function public.revoke_invite(invite text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_researcher() then
    raise exception 'Only researchers can revoke invite codes.' using errcode = '42501';
  end if;
  delete from public.invite_codes where code = public.normalize_invite_code(invite) and used_at is null;
end;
$$;

-- For the sign-up page (not signed in yet): who a still-valid code is from; null when it is not valid.
create or replace function public.invite_info(invite text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(created_by_email, 'a researcher')
  from public.invite_codes
  where code = public.normalize_invite_code(invite) and used_at is null and expires_at > now();
$$;

-- Runs inside Supabase Auth's sign-up. Raising an error cancels the new account.
create or replace function public.use_invite_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  invite public.invite_codes;
begin
  -- Only sign-ups through Supabase Auth need a code; the SQL editor and local seed data do not.
  if session_user <> 'supabase_auth_admin' then
    return new;
  end if;
  select * into invite from public.invite_codes
  where code = public.normalize_invite_code(new.raw_user_meta_data ->> 'invite_code')
  for update;
  if not found or invite.used_at is not null or invite.expires_at <= now() then
    raise exception 'A valid invite code is required to create a researcher account.' using errcode = 'P0001';
  end if;
  update public.invite_codes set used_by = new.id, used_by_email = new.email, used_at = now()
  where code = invite.code;
  insert into public.researchers (user_id, email, invited_by, invite_code)
  values (new.id, new.email, invite.created_by, invite.code)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists use_invite_on_signup on auth.users;
create trigger use_invite_on_signup after insert on auth.users
  for each row execute function public.use_invite_on_signup();

revoke all on function public.create_invite() from public;
revoke all on function public.revoke_invite(text) from public;
revoke all on function public.invite_info(text) from public;
revoke all on function public.use_invite_on_signup() from public;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.revoke_invite(text) to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;
