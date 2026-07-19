-- Birdie Book 数据库初始化
-- 在 Supabase 控制台 → SQL Editor 里整段粘贴运行即可。
-- 所有表启用 RLS，用户只能读写自己的数据。
-- 数据以「逐杆(shot)」为粒度，对应测距仪/弹道仪输出。距离单位：码(yd)，速度：mph，角度：度。

-- ---------- 枚举 ----------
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
  total_balls int,          -- 本次总杆数（由 shots 汇总）
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_played_idx
  on public.sessions (user_id, played_at desc);

-- ---------- shots（逐杆明细，弹道仪数据）----------
create table if not exists public.shots (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  club text not null,           -- 归一化后的球杆键或原始杆名，如 '7i' / 'driver' / '5h'
  shot_no int,                  -- 该杆在本组中的序号（可空）
  club_speed numeric,           -- 杆速 mph
  ball_speed numeric,           -- 球速 mph
  launch_angle numeric,         -- 起飞角 度
  side_angle numeric,           -- 方向偏移 Side（负=偏左，正=偏右）度
  ball_flight text,             -- 飞行轨迹 STRAIGHT / FADE / DRAW / HOOK / SLICE / PULL / PUSH …
  carry numeric,                -- Carry 码
  roll numeric,                 -- 滚动距离 码
  total_distance numeric,       -- 总距离 码
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists shots_session_idx on public.shots (session_id);
create index if not exists shots_user_club_idx on public.shots (user_id, club);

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
alter table public.shots enable row level security;
alter table public.ai_reports enable row level security;

drop policy if exists "profiles self" on public.profiles;
create policy "profiles self" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "sessions self" on public.sessions;
create policy "sessions self" on public.sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "shots self" on public.shots;
create policy "shots self" on public.shots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ai_reports self" on public.ai_reports;
create policy "ai_reports self" on public.ai_reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
