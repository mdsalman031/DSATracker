-- ============================================================
-- 45-Day DSA Tracker — Supabase Schema
-- Run this entire file in Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. Profiles table (public display info, no private email exposed)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  cf_handle text default '',
  bio text default '',
  start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. User progress table (private per user; notes & CF logs stay private)
create table if not exists public.user_progress (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_id text not null,
  day integer not null check (day between 1 and 45),
  source text not null check (source in ('striver', 'codeforces')),
  completed boolean not null default false,
  completed_at timestamptz,
  cf_problem_name text default '',
  cf_problem_url text default '',
  notes text default '',
  updated_at timestamptz not null default now(),
  unique (user_id, problem_id)
);

create index if not exists idx_user_progress_user_id
  on public.user_progress (user_id);

create index if not exists idx_user_progress_completed
  on public.user_progress (user_id, completed)
  where completed = true;

alter table public.user_progress enable row level security;

create policy "Users can view their own progress"
  on public.user_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert their own progress"
  on public.user_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own progress"
  on public.user_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own progress"
  on public.user_progress for delete
  using (auth.uid() = user_id);

-- 3. Trigger to auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_username text;
  raw_display_name text;
begin
  raw_username := coalesce(
    nullif(trim(new.raw_user_meta_data->>'username'), ''),
    split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)
  );
  raw_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    raw_username
  );

  insert into public.profiles (id, username, display_name)
  values (new.id, lower(raw_username), raw_display_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 4. Secure Leaderboard RPC (returns aggregated counts without exposing emails/notes)
create or replace function public.get_leaderboard()
returns table (
  user_id uuid,
  username text,
  display_name text,
  cf_handle text,
  total_solved bigint,
  striver_solved bigint,
  cf_solved bigint,
  days_completed bigint,
  current_streak integer,
  last_active timestamptz
)
language sql
security definer
set search_path = public
as $$
  with day_targets as (
    select
      d as day,
      case
        when d between 1 and 19 then 12
        when d = 40 then 10
        else 11
      end as target_count
    from generate_series(1, 45) as d
  ),
  per_day as (
    select
      up.user_id,
      up.day,
      count(*) filter (where up.completed) as solved_in_day
    from public.user_progress up
    group by up.user_id, up.day
  ),
  completed_days as (
    select
      pd.user_id,
      count(*) as days_done
    from per_day pd
    join day_targets dt on dt.day = pd.day
    where pd.solved_in_day >= dt.target_count
    group by pd.user_id
  ),
  active_dates as (
    select distinct
      up.user_id,
      (up.completed_at at time zone 'UTC')::date as active_date
    from public.user_progress up
    where up.completed = true and up.completed_at is not null
  ),
  streak_groups as (
    select
      user_id,
      active_date,
      active_date - (row_number() over (partition by user_id order by active_date))::int as grp
    from active_dates
  ),
  streaks as (
    select
      user_id,
      count(*)::int as streak_len
    from streak_groups
    where grp in (
      select grp
      from streak_groups sg2
      where sg2.user_id = streak_groups.user_id
        and sg2.active_date >= (current_date - interval '1 day')::date
    )
    group by user_id, grp
  ),
  best_current_streak as (
    select
      user_id,
      max(streak_len)::int as current_streak
    from streaks
    group by user_id
  ),
  totals as (
    select
      up.user_id,
      count(*) filter (where up.completed) as total_solved,
      count(*) filter (where up.completed and up.source = 'striver') as striver_solved,
      count(*) filter (where up.completed and up.source = 'codeforces') as cf_solved,
      max(up.completed_at) filter (where up.completed) as last_active
    from public.user_progress up
    group by up.user_id
  )
  select
    p.id as user_id,
    p.username,
    p.display_name,
    coalesce(p.cf_handle, '') as cf_handle,
    coalesce(t.total_solved, 0) as total_solved,
    coalesce(t.striver_solved, 0) as striver_solved,
    coalesce(t.cf_solved, 0) as cf_solved,
    coalesce(cd.days_done, 0) as days_completed,
    coalesce(bs.current_streak, 0) as current_streak,
    t.last_active
  from public.profiles p
  left join totals t on t.user_id = p.id
  left join completed_days cd on cd.user_id = p.id
  left join best_current_streak bs on bs.user_id = p.id
  order by
    coalesce(t.total_solved, 0) desc,
    coalesce(cd.days_done, 0) desc,
    coalesce(bs.current_streak, 0) desc,
    coalesce(t.last_active, p.created_at) asc;
$$;

grant execute on function public.get_leaderboard() to anon, authenticated;

-- 5. Explicit table & sequence privileges (required on newer Supabase Postgres setups)
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

grant select, insert, update, delete on public.user_progress to authenticated;
grant usage, select on sequence public.user_progress_id_seq to authenticated;

-- 6. Permission-based note sharing (request → accept/reject → view notes)
create table if not exists public.note_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'rejected')) default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id, owner_id),
  check (requester_id <> owner_id)
);

create index if not exists idx_note_requests_owner
  on public.note_requests (owner_id, status);

create index if not exists idx_note_requests_requester
  on public.note_requests (requester_id, status);

alter table public.note_requests enable row level security;

create policy "Users can view their own note requests"
  on public.note_requests for select
  using (auth.uid() = requester_id or auth.uid() = owner_id);

create policy "Users can send note requests"
  on public.note_requests for insert
  with check (auth.uid() = requester_id and status = 'pending');

create policy "Owners can respond to note requests"
  on public.note_requests for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Participants can delete note requests"
  on public.note_requests for delete
  using (auth.uid() = requester_id or auth.uid() = owner_id);

grant select, insert, update, delete on public.note_requests to authenticated;

-- Secure RPC to read another user's notes ONLY when accepted (or own notes)
create or replace function public.get_shared_notes(target_user_id uuid)
returns table (
  problem_id text,
  day integer,
  source text,
  cf_problem_name text,
  cf_problem_url text,
  notes text,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if auth.uid() <> target_user_id and not exists (
    select 1
    from public.note_requests nr
    where nr.requester_id = auth.uid()
      and nr.owner_id = target_user_id
      and nr.status = 'accepted'
  ) then
    raise exception 'Access denied: note sharing request has not been accepted';
  end if;

  return query
  select
    up.problem_id,
    up.day,
    up.source,
    coalesce(up.cf_problem_name, '') as cf_problem_name,
    coalesce(up.cf_problem_url, '') as cf_problem_url,
    coalesce(up.notes, '') as notes,
    up.updated_at
  from public.user_progress up
  where up.user_id = target_user_id
    and (coalesce(trim(up.notes), '') <> '' or coalesce(trim(up.cf_problem_name), '') <> '')
  order by up.day asc, up.problem_id asc;
end;
$$;

grant execute on function public.get_shared_notes(uuid) to authenticated;

-- 7. Public LeetCode-style profile RPC (no emails or private notes exposed)
create or replace function public.get_user_public_profile(target_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p_row public.profiles%rowtype;
  v_total bigint := 0;
  v_striver bigint := 0;
  v_cf bigint := 0;
  v_days_done bigint := 0;
  v_current_streak integer := 0;
  v_max_streak integer := 0;
  v_active_days bigint := 0;
  v_last_active timestamptz;
  v_rank bigint;
  v_heatmap jsonb := '[]'::jsonb;
  v_day_progress jsonb := '[]'::jsonb;
  v_recent jsonb := '[]'::jsonb;
begin
  select * into p_row
  from public.profiles
  where lower(username) = lower(trim(target_username))
  limit 1;

  if p_row.id is null then
    return null;
  end if;

  select
    count(*) filter (where completed),
    count(*) filter (where completed and source = 'striver'),
    count(*) filter (where completed and source = 'codeforces'),
    max(completed_at) filter (where completed)
  into v_total, v_striver, v_cf, v_last_active
  from public.user_progress
  where user_id = p_row.id;

  with day_targets as (
    select
      d as day,
      case
        when d between 1 and 19 then 12
        when d = 40 then 10
        else 11
      end as target_count
    from generate_series(1, 45) as d
  ),
  per_day as (
    select
      up.day,
      count(*) filter (where up.completed) as solved
    from public.user_progress up
    where up.user_id = p_row.id
    group by up.day
  )
  select
    count(*) filter (where pd.solved >= dt.target_count),
    coalesce(
      jsonb_agg(
        jsonb_build_object('day', dt.day, 'solved', coalesce(pd.solved, 0))
        order by dt.day
      ),
      '[]'::jsonb
    )
  into v_days_done, v_day_progress
  from day_targets dt
  left join per_day pd on pd.day = dt.day;

  with active_dates as (
    select distinct (completed_at at time zone 'UTC')::date as active_date
    from public.user_progress
    where user_id = p_row.id and completed = true and completed_at is not null
  ),
  grouped as (
    select
      active_date,
      active_date - (row_number() over (order by active_date))::int as grp
    from active_dates
  ),
  streaks as (
    select
      grp,
      count(*)::int as len,
      max(active_date) as last_date
    from grouped
    group by grp
  )
  select
    coalesce((select count(*) from active_dates), 0),
    coalesce((select max(len) from streaks), 0),
    coalesce(
      (select len from streaks where last_date >= (current_date - interval '1 day')::date order by last_date desc limit 1),
      0
    )
  into v_active_days, v_max_streak, v_current_streak;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_heatmap
  from (
    select
      to_char((completed_at at time zone 'UTC')::date, 'YYYY-MM-DD') as date,
      count(*)::int as count
    from public.user_progress
    where user_id = p_row.id and completed = true and completed_at is not null
    group by 1
    order by 1 asc
  ) t;

  select coalesce(jsonb_agg(row_to_json(r)), '[]'::jsonb)
  into v_recent
  from (
    select
      problem_id,
      day,
      source,
      completed_at
    from public.user_progress
    where user_id = p_row.id and completed = true and completed_at is not null
    order by completed_at desc
    limit 12
  ) r;

  select pos into v_rank
  from (
    select
      user_id,
      row_number() over () as pos
    from public.get_leaderboard()
  ) lb
  where lb.user_id = p_row.id;

  return jsonb_build_object(
    'profile', jsonb_build_object(
      'id', p_row.id,
      'username', p_row.username,
      'display_name', p_row.display_name,
      'cf_handle', coalesce(p_row.cf_handle, ''),
      'bio', coalesce(p_row.bio, ''),
      'start_date', p_row.start_date,
      'created_at', p_row.created_at
    ),
    'stats', jsonb_build_object(
      'total_solved', v_total,
      'striver_solved', v_striver,
      'cf_solved', v_cf,
      'days_completed', v_days_done,
      'current_streak', v_current_streak,
      'max_streak', v_max_streak,
      'total_active_days', v_active_days,
      'last_active', v_last_active,
      'rank', coalesce(v_rank, 0)
    ),
    'heatmap', v_heatmap,
    'day_progress', v_day_progress,
    'recent_activity', v_recent
  );
end;
$$;

grant execute on function public.get_user_public_profile(text) to anon, authenticated;
