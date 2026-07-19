-- Birdie Book 数据库初始化
-- 在 Supabase 控制台 → SQL Editor 里整段粘贴运行即可。
-- 所有表启用 RLS，用户只能读写自己的数据。

-- ---------- 枚举 ----------
do $$ begin
  create type club_value as enum (
    'driver','3w','5w','7w',
    '3h','4h','5h',
    '3i','4i','5i','6i','7i','8i','9i',
    'pw','gw','sw','lw'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type ball_flight as enum (
    'straight','draw','fade','hook','slice','pull','push'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type dispersion as enum ('left','center','right');
exception when duplicate_object then null; end $$;

do $$ begin
  create type ai_report_type as enum ('single','trend');
exception when duplicate_object then null; end $$;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_emoji text default '🐣',
  preferences jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- sessions（一次练习）----------
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  played_at timestamptz not null default now(),
  location text,
  duration_min int,
  mood text,
  focus text,
  highlight text,
  improve text,
  weather text,
  total_balls int,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_played_idx
  on public.sessions (user_id, played_at desc);

-- ---------- club_entries（每号杆一条明细）----------
create table if not exists public.club_entries (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  club club_value not null,
  ball_count int,
  target_distance int,
  avg_carry int,
  contact_quality int check (contact_quality between 1 and 5),
  ball_flight ball_flight,
  dispersion dispersion,
  notes text
);
create index if not exists club_entries_session_idx
  on public.club_entries (session_id);
create index if not exists club_entries_user_club_idx
  on public.club_entries (user_id, club);

-- ---------- ai_reports（AI 点评 / 分析，可回看）----------
create table if not exists public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  type ai_report_type not null,
  content text not null,
  model text,
  created_at timestamptz not null default now()
);
create index if not exists ai_reports_user_idx
  on public.ai_reports (user_id, created_at desc);

-- ---------- 新用户自动创建 profile ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.club_entries enable row level security;
alter table public.ai_reports enable row level security;

-- profiles：本人可读写
drop policy if exists "profiles self" on public.profiles;
create policy "profiles self" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- sessions：本人可读写
drop policy if exists "sessions self" on public.sessions;
create policy "sessions self" on public.sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- club_entries：本人可读写
drop policy if exists "club_entries self" on public.club_entries;
create policy "club_entries self" on public.club_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ai_reports：本人可读写
drop policy if exists "ai_reports self" on public.ai_reports;
create policy "ai_reports self" on public.ai_reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
