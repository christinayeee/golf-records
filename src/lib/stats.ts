// 统计与趋势计算：打卡 streak、按号杆聚合、时间序列
import {
  differenceInCalendarDays,
  format,
  isSameDay,
  parseISO,
  startOfDay,
} from 'date-fns'
import { clubOrderIndex, type SessionWithEntries } from './domain'

// 把练习按「自然日」去重，返回排序后的日期字符串集合
export function practiceDays(sessions: SessionWithEntries[]): Set<string> {
  const set = new Set<string>()
  for (const s of sessions) {
    set.add(format(startOfDay(parseISO(s.played_at)), 'yyyy-MM-dd'))
  }
  return set
}

// 当前连续打卡天数（今天或昨天有练即视为「进行中」）
export function currentStreak(sessions: SessionWithEntries[]): number {
  const days = practiceDays(sessions)
  if (days.size === 0) return 0
  const today = startOfDay(new Date())
  // 若今天没练但昨天练了，仍算 streak 未断
  let cursor = today
  if (!days.has(format(today, 'yyyy-MM-dd'))) {
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    if (!days.has(format(yesterday, 'yyyy-MM-dd'))) return 0
    cursor = yesterday
  }
  let streak = 0
  while (days.has(format(cursor, 'yyyy-MM-dd'))) {
    streak += 1
    cursor = new Date(cursor)
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export interface Totals {
  sessions: number
  balls: number
  days: number
  totalMinutes: number
}

export function totals(sessions: SessionWithEntries[]): Totals {
  return {
    sessions: sessions.length,
    balls: sessions.reduce((a, s) => a + (s.total_balls ?? 0), 0),
    days: practiceDays(sessions).size,
    totalMinutes: sessions.reduce((a, s) => a + (s.duration_min ?? 0), 0),
  }
}

// 每号杆聚合：平均 carry、平均击球质量、球数、出现次数
export interface ClubAgg {
  club: string
  avgCarry: number | null
  avgContact: number | null
  balls: number
  entries: number
}

export function aggregateByClub(sessions: SessionWithEntries[]): ClubAgg[] {
  const map = new Map<
    string,
    { carrySum: number; carryN: number; contactSum: number; contactN: number; balls: number; entries: number }
  >()
  for (const s of sessions) {
    for (const e of s.club_entries) {
      const cur =
        map.get(e.club) ??
        { carrySum: 0, carryN: 0, contactSum: 0, contactN: 0, balls: 0, entries: 0 }
      if (e.avg_carry != null) {
        cur.carrySum += e.avg_carry
        cur.carryN += 1
      }
      if (e.contact_quality != null) {
        cur.contactSum += e.contact_quality
        cur.contactN += 1
      }
      cur.balls += e.ball_count ?? 0
      cur.entries += 1
      map.set(e.club, cur)
    }
  }
  return [...map.entries()]
    .map(([club, v]) => ({
      club,
      avgCarry: v.carryN ? Math.round(v.carrySum / v.carryN) : null,
      avgContact: v.contactN ? +(v.contactSum / v.contactN).toFixed(1) : null,
      balls: v.balls,
      entries: v.entries,
    }))
    .sort((a, b) => clubOrderIndex(a.club) - clubOrderIndex(b.club))
}

// 某号杆随时间的 carry / 击球质量序列（用于趋势图）
export interface TrendPoint {
  date: string // yyyy-MM-dd
  label: string // M/d
  carry: number | null
  contact: number | null
}

export function clubTrend(
  sessions: SessionWithEntries[],
  club: string,
): TrendPoint[] {
  const points: TrendPoint[] = []
  const ordered = [...sessions].sort(
    (a, b) => +parseISO(a.played_at) - +parseISO(b.played_at),
  )
  for (const s of ordered) {
    const es = s.club_entries.filter((e) => e.club === club)
    if (!es.length) continue
    const carryVals = es.map((e) => e.avg_carry).filter((v): v is number => v != null)
    const contactVals = es
      .map((e) => e.contact_quality)
      .filter((v): v is number => v != null)
    points.push({
      date: format(parseISO(s.played_at), 'yyyy-MM-dd'),
      label: format(parseISO(s.played_at), 'M/d'),
      carry: carryVals.length
        ? Math.round(carryVals.reduce((a, b) => a + b, 0) / carryVals.length)
        : null,
      contact: contactVals.length
        ? +(contactVals.reduce((a, b) => a + b, 0) / contactVals.length).toFixed(1)
        : null,
    })
  }
  return points
}

// 哪些号杆有过记录（用于趋势页筛选下拉）
export function usedClubs(sessions: SessionWithEntries[]): string[] {
  const set = new Set<string>()
  for (const s of sessions) for (const e of s.club_entries) set.add(e.club)
  return [...set].sort((a, b) => clubOrderIndex(a) - clubOrderIndex(b))
}

// 最近若干天的练球球数（柱状）
export interface DayVolume {
  date: string
  label: string
  balls: number
}

export function recentVolume(
  sessions: SessionWithEntries[],
  days = 14,
): DayVolume[] {
  const today = startOfDay(new Date())
  const out: DayVolume[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const balls = sessions
      .filter((s) => isSameDay(parseISO(s.played_at), d))
      .reduce((a, s) => a + (s.total_balls ?? 0), 0)
    out.push({ date: format(d, 'yyyy-MM-dd'), label: format(d, 'M/d'), balls })
  }
  return out
}

// 距今天数（用于「x 天前」文案）
export function daysAgo(iso: string): number {
  return differenceInCalendarDays(new Date(), parseISO(iso))
}
