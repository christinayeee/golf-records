// 数据访问层：所有对 Supabase 的读写集中在这里
import { supabase } from './supabase'
import type {
  AiReport,
  AiReportType,
  Profile,
  Session,
  SessionDraft,
  SessionWithShots,
  ShotDraft,
} from './domain'

export async function getCurrentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('未登录')
  return data.user.id
}

// 拉取「我自己」的所有练习（含逐杆明细），按时间倒序。
// 注意：RLS 现在允许读好友数据，所以这里必须按 user_id 过滤，避免混入好友记录。
export async function fetchSessions(): Promise<SessionWithShots[]> {
  const userId = await getCurrentUserId()
  return fetchSessionsForUser(userId)
}

// 拉取指定用户（自己或好友）的练习
export async function fetchSessionsForUser(userId: string): Promise<SessionWithShots[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*, shots(*)')
    .eq('user_id', userId)
    .order('played_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as SessionWithShots[]
}

// ---- 好友 ----

// 登录后 upsert 自己的 profile（邮箱可被好友搜索到）
export async function upsertMyProfile(email: string | null): Promise<void> {
  const { data } = await supabase.auth.getUser()
  const user = data.user
  if (!user) return
  await supabase.from('profiles').upsert(
    {
      id: user.id,
      email: email ?? user.email ?? null,
      display_name: (user.user_metadata?.name as string) ?? null,
    },
    { onConflict: 'id' },
  )
}

export async function searchProfileByEmail(email: string): Promise<Profile | null> {
  const me = await getCurrentUserId()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, display_name')
    .ilike('email', email.trim())
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data || data.id === me) return null
  return data as Profile
}

export async function addFriend(friendId: string): Promise<void> {
  const me = await getCurrentUserId()
  const { error } = await supabase
    .from('friendships')
    .upsert({ user_id: me, friend_id: friendId }, { onConflict: 'user_id,friend_id' })
  if (error) throw error
}

export async function removeFriend(friendId: string): Promise<void> {
  const me = await getCurrentUserId()
  // 任一方向的关系行都删掉
  const { error } = await supabase
    .from('friendships')
    .delete()
    .or(
      `and(user_id.eq.${me},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${me})`,
    )
  if (error) throw error
}

// 我的好友（任一方向的关系都算），返回对方 profile 列表
export async function fetchFriends(): Promise<Profile[]> {
  const me = await getCurrentUserId()
  const { data, error } = await supabase
    .from('friendships')
    .select('user_id, friend_id')
    .or(`user_id.eq.${me},friend_id.eq.${me}`)
  if (error) throw error
  const ids = new Set<string>()
  for (const row of data ?? []) {
    const other = row.user_id === me ? row.friend_id : row.user_id
    if (other !== me) ids.add(other)
  }
  if (ids.size === 0) return []
  const { data: profiles, error: e2 } = await supabase
    .from('profiles')
    .select('id, email, display_name')
    .in('id', [...ids])
  if (e2) throw e2
  return (profiles ?? []) as Profile[]
}

export async function fetchProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, display_name')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data as Profile) ?? null
}

export async function fetchSession(id: string): Promise<SessionWithShots | null> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*, shots(*)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data as SessionWithShots) ?? null
}

// 新建一次练习 + 逐杆明细
export async function createSession(
  draft: SessionDraft,
  shots: ShotDraft[],
): Promise<Session> {
  const userId = await getCurrentUserId()
  const { data: session, error } = await supabase
    .from('sessions')
    .insert({ ...draft, user_id: userId, total_balls: shots.length })
    .select()
    .single()
  if (error) throw error

  if (shots.length) {
    const rows = shots.map((s) => ({
      ...s,
      session_id: session.id,
      user_id: userId,
    }))
    const { error: e2 } = await supabase.from('shots').insert(rows)
    if (e2) throw e2
  }
  return session as Session
}

export async function deleteSession(id: string): Promise<void> {
  const { error } = await supabase.from('sessions').delete().eq('id', id)
  if (error) throw error
}

// 编辑历史：更新场次基本信息 + 逐杆数据（带 id 的更新，无 id 的新增，缺失的删除）
export type EditableShot = ShotDraft & { id?: string }

export async function updateSessionWithShots(
  id: string,
  patch: Partial<SessionDraft>,
  shots: EditableShot[],
): Promise<void> {
  const userId = await getCurrentUserId()

  const { error: e0 } = await supabase
    .from('sessions')
    .update({ ...patch, total_balls: shots.length })
    .eq('id', id)
  if (e0) throw e0

  // 删除被移除的逐杆
  const { data: existing, error: e1 } = await supabase
    .from('shots')
    .select('id')
    .eq('session_id', id)
  if (e1) throw e1
  const keep = new Set(shots.map((s) => s.id).filter(Boolean) as string[])
  const toDelete = (existing ?? []).map((r) => r.id).filter((rid) => !keep.has(rid))
  if (toDelete.length) {
    const { error: e2 } = await supabase.from('shots').delete().in('id', toDelete)
    if (e2) throw e2
  }

  // 更新已有 + 新增（用 upsert，按 id 冲突则更新）
  if (shots.length) {
    const rows = shots.map(({ id: sid, ...s }) => ({
      id: sid ?? crypto.randomUUID(),
      session_id: id,
      user_id: userId,
      ...s,
    }))
    const { error: e3 } = await supabase.from('shots').upsert(rows)
    if (e3) throw e3
  }
}

// AI 报告
export async function saveAiReport(input: {
  type: AiReportType
  content: string
  model: string | null
  session_id?: string | null
}): Promise<AiReport> {
  const userId = await getCurrentUserId()
  const { data, error } = await supabase
    .from('ai_reports')
    .insert({
      user_id: userId,
      type: input.type,
      content: input.content,
      model: input.model,
      session_id: input.session_id ?? null,
    })
    .select()
    .single()
  if (error) throw error
  return data as AiReport
}

export async function fetchAiReports(): Promise<AiReport[]> {
  const { data, error } = await supabase
    .from('ai_reports')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as AiReport[]
}
