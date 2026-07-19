// 数据导出 / 导入（本地 JSON 备份，额外保险）
import { supabase } from './supabase'
import { fetchSessions, getCurrentUserId } from './db'
import type { ClubEntryDraft, SessionWithEntries } from './domain'

interface BackupFile {
  app: 'birdie-book'
  version: 1
  exportedAt: string
  sessions: SessionWithEntries[]
}

export async function exportBackup(): Promise<void> {
  const sessions = await fetchSessions()
  const data: BackupFile = {
    app: 'birdie-book',
    version: 1,
    exportedAt: new Date().toISOString(),
    sessions,
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `birdie-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

// 导入：把备份里的练习追加到当前账号（生成新 id）
export async function importBackup(file: File): Promise<number> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<BackupFile>
  if (parsed.app !== 'birdie-book' || !Array.isArray(parsed.sessions)) {
    throw new Error('这不是有效的 Birdie 备份文件')
  }
  const userId = await getCurrentUserId()
  let count = 0
  for (const s of parsed.sessions) {
    const { data: session, error } = await supabase
      .from('sessions')
      .insert({
        user_id: userId,
        played_at: s.played_at,
        location: s.location,
        duration_min: s.duration_min,
        mood: s.mood,
        focus: s.focus,
        highlight: s.highlight,
        improve: s.improve,
        weather: s.weather,
        total_balls: s.total_balls,
      })
      .select()
      .single()
    if (error) throw error
    const entries: ClubEntryDraft[] = s.club_entries ?? []
    if (entries.length) {
      const rows = entries.map((e) => ({
        session_id: session.id,
        user_id: userId,
        club: e.club,
        ball_count: e.ball_count,
        target_distance: e.target_distance,
        avg_carry: e.avg_carry,
        contact_quality: e.contact_quality,
        ball_flight: e.ball_flight,
        dispersion: e.dispersion,
        notes: e.notes,
      }))
      const { error: e2 } = await supabase.from('club_entries').insert(rows)
      if (e2) throw e2
    }
    count += 1
  }
  return count
}
