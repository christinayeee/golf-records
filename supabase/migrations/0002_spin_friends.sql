-- Birdie Book 迁移 0002：新增旋转/杆面字段 + 好友功能
-- 在 Supabase → SQL Editor 里整段粘贴运行（可在已有数据上安全执行）。

-- ========== ② shots 新增字段 ==========
alter table public.shots
  add column if not exists side_carry numeric,   -- 侧向偏差 Side Carry（码，负=左 正=右）
  add column if not exists back_spin numeric,     -- 倒旋 back spin（rpm）
  add column if not exists side_spin numeric,     -- 侧旋 side spin（rpm，负=左 正=右）
  add column if not exists face_angle numeric;    -- 杆面角 face angle（度，负=左 正=右）

-- ========== ④ 好友：profiles（可按邮箱搜索）==========
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);
create index if not exists profiles_email_idx on public.profiles (lower(email));

alter table public.profiles enable row level security;

-- 已登录用户都可 select profiles（用于按邮箱搜索加好友；只含 id/邮箱/昵称）
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles
  for select using (auth.role() = 'authenticated');

drop policy if exists "profiles self insert" on public.profiles;
create policy "profiles self insert" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- ========== ④ 好友：friendships（单条即双向可见）==========
create table if not exists public.friendships (
  user_id uuid not null references auth.users(id) on delete cascade,   -- 发起方
  friend_id uuid not null references auth.users(id) on delete cascade, -- 被加方
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);
alter table public.friendships enable row level security;

-- 能看到「与自己相关」的好友关系（任一方向）
drop policy if exists "friendships visible" on public.friendships;
create policy "friendships visible" on public.friendships
  for select using (auth.uid() = user_id or auth.uid() = friend_id);

-- 只能以自己为发起方添加好友
drop policy if exists "friendships insert" on public.friendships;
create policy "friendships insert" on public.friendships
  for insert with check (auth.uid() = user_id);

-- 任一方都可删除该关系
drop policy if exists "friendships delete" on public.friendships;
create policy "friendships delete" on public.friendships
  for delete using (auth.uid() = user_id or auth.uid() = friend_id);

-- ========== 帮助函数：判断两人是否好友（任一方向存在关系行）==========
create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as
'select exists (
   select 1 from public.friendships f
   where (f.user_id = a and f.friend_id = b)
      or (f.user_id = b and f.friend_id = a)
 )';

-- ========== 更新 sessions / shots 可见性：自己 + 好友可读，仅自己可写 ==========
-- sessions
drop policy if exists "sessions self" on public.sessions;
drop policy if exists "sessions read self or friend" on public.sessions;
create policy "sessions read self or friend" on public.sessions
  for select using (auth.uid() = user_id or public.are_friends(auth.uid(), user_id));
drop policy if exists "sessions write self" on public.sessions;
create policy "sessions write self" on public.sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- shots
drop policy if exists "shots self" on public.shots;
drop policy if exists "shots read self or friend" on public.shots;
create policy "shots read self or friend" on public.shots
  for select using (auth.uid() = user_id or public.are_friends(auth.uid(), user_id));
drop policy if exists "shots write self" on public.shots;
create policy "shots write self" on public.shots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ========== 回填：把已注册用户补进 profiles（可反复运行）==========
-- 让老用户的邮箱也能被搜索到加好友；新用户登录时会自动写入。
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do update set email = excluded.email;
