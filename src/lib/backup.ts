// 数据导出 / 导入（本地 JSON 备份，额外保险）
import { supabase } from './supabase'
import { fetchSessions, getCurrentUserId } from './db'
import type { SessionWithShots, ShotDraft } from './domain'

interface BackupFile {
  app: 'birdie-book'
  version: 2
  exportedAt: string
  sessions: SessionWithShots[]
}

export async function exportBackup(): Promise<void> {
  const sessions = await fetchSessions()
  const data: BackupFile = {
    app: 'birdie-book',
    version: 2,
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
        total_balls: s.shots?.length ?? s.total_balls ?? 0,
      })
      .select()
      .single()
    if (error) throw error
    const shots: ShotDraft[] = (s.shots ?? []).map((e) => ({
      club: e.club,
      shot_no: e.shot_no,
      club_speed: e.club_speed,
      ball_speed: e.ball_speed,
      launch_angle: e.launch_angle,
      side_angle: e.side_angle,
      ball_flight: e.ball_flight,
      carry: e.carry,
      roll: e.roll,
      total_distance: e.total_distance,
      side_carry: e.side_carry ?? null,
      back_spin: e.back_spin ?? null,
      side_spin: e.side_spin ?? null,
      face_angle: e.face_angle ?? null,
      notes: e.notes,
    }))
    if (shots.length) {
      const rows = shots.map((e) => ({ ...e, session_id: session.id, user_id: userId }))
      const { error: e2 } = await supabase.from('shots').insert(rows)
      if (e2) throw e2
    }
    count += 1
  }
  return count
}
