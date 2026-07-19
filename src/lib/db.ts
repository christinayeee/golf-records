// 数据访问层：所有对 Supabase 的读写集中在这里
import { supabase } from './supabase'
import type {
  AiReport,
  AiReportType,
  ClubEntryDraft,
  Session,
  SessionDraft,
  SessionWithEntries,
} from './domain'

function sumBalls(entries: ClubEntryDraft[]): number {
  return entries.reduce((acc, e) => acc + (e.ball_count ?? 0), 0)
}

export async function getCurrentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('未登录')
  return data.user.id
}

// 拉取所有练习（含逐杆明细），按时间倒序
export async function fetchSessions(): Promise<SessionWithEntries[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*, club_entries(*)')
    .order('played_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as SessionWithEntries[]
}

export async function fetchSession(id: string): Promise<SessionWithEntries | null> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*, club_entries(*)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data as SessionWithEntries) ?? null
}

// 新建一次练习 + 逐杆明细
export async function createSession(
  draft: SessionDraft,
  entries: ClubEntryDraft[],
): Promise<Session> {
  const userId = await getCurrentUserId()
  const { data: session, error } = await supabase
    .from('sessions')
    .insert({ ...draft, user_id: userId, total_balls: sumBalls(entries) })
    .select()
    .single()
  if (error) throw error

  if (entries.length) {
    const rows = entries.map((e) => ({
      ...e,
      session_id: session.id,
      user_id: userId,
    }))
    const { error: e2 } = await supabase.from('club_entries').insert(rows)
    if (e2) throw e2
  }
  return session as Session
}

export async function deleteSession(id: string): Promise<void> {
  const { error } = await supabase.from('sessions').delete().eq('id', id)
  if (error) throw error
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
