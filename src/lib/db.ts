// 数据访问层：所有对 Supabase 的读写集中在这里
import { supabase } from './supabase'
import type {
  AiReport,
  AiReportType,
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

// 拉取所有练习（含逐杆明细），按时间倒序
export async function fetchSessions(): Promise<SessionWithShots[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*, shots(*)')
    .order('played_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as SessionWithShots[]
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
