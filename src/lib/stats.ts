// 统计与趋势：打卡 streak、逐杆聚合、号杆趋势、号杆间距(gapping)
import {
  differenceInCalendarDays,
  format,
  isSameDay,
  isSameWeek,
  parseISO,
  startOfDay,
} from 'date-fns'
import { compareClub, smashFactor, type SessionWithShots, type Shot } from './domain'

// ---- 数值小工具 ----
function mean(xs: number[]): number | null {
  if (!xs.length) return null
  return xs.reduce((a, b) => a + b, 0) / xs.length
}
function std(xs: number[]): number | null {
  if (xs.length < 2) return null
  const m = mean(xs)!
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)
  return Math.sqrt(v)
}
function nums(shots: Shot[], key: keyof Shot): number[] {
  return shots.map((s) => s[key]).filter((v): v is number => typeof v === 'number')
}

// ---- 打卡 ----
export function practiceDays(sessions: SessionWithShots[]): Set<string> {
  const set = new Set<string>()
  for (const s of sessions) set.add(format(startOfDay(parseISO(s.played_at)), 'yyyy-MM-dd'))
  return set
}

export function currentStreak(sessions: SessionWithShots[]): number {
  const days = practiceDays(sessions)
  if (days.size === 0) return 0
  const today = startOfDay(new Date())
  let cursor = today
  if (!days.has(format(today, 'yyyy-MM-dd'))) {
    const y = new Date(today)
    y.setDate(y.getDate() - 1)
    if (!days.has(format(y, 'yyyy-MM-dd'))) return 0
    cursor = y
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
  shots: number
  days: number
  totalMinutes: number
}
export function totals(sessions: SessionWithShots[]): Totals {
  return {
    sessions: sessions.length,
    shots: sessions.reduce((a, s) => a + s.shots.length, 0),
    days: practiceDays(sessions).size,
    totalMinutes: sessions.reduce((a, s) => a + (s.duration_min ?? 0), 0),
  }
}

// ---- 逐杆聚合（按号杆）----
export interface ClubAgg {
  club: string
  count: number
  avgCarry: number | null
  bestCarry: number | null
  avgTotal: number | null
  bestTotal: number | null
  avgBallSpeed: number | null
  avgClubSpeed: number | null
  smash: number | null
  carryStd: number | null // 稳定性：越小越稳
  avgSide: number | null // 方向偏移：负偏左、正偏右
  avgBackSpin: number | null // 平均倒旋 rpm
  avgSideSpin: number | null // 平均侧旋 rpm（负左正右）
}

// 一杆的「距离」：优先总距离，没有则退回 Carry
function shotDist(shot: Shot): number | null {
  return shot.total_distance ?? shot.carry ?? null
}

function aggShots(club: string, shots: Shot[]): ClubAgg {
  const carries = nums(shots, 'carry')
  const totalsArr = nums(shots, 'total_distance')
  const ball = nums(shots, 'ball_speed')
  const clubSp = nums(shots, 'club_speed')
  const avgBall = mean(ball)
  const avgClub = mean(clubSp)
  return {
    club,
    count: shots.length,
    avgCarry: carries.length ? Math.round(mean(carries)!) : null,
    bestCarry: carries.length ? Math.round(Math.max(...carries)) : null,
    avgTotal: totalsArr.length ? Math.round(mean(totalsArr)!) : null,
    bestTotal: totalsArr.length ? Math.round(Math.max(...totalsArr)) : null,
    avgBallSpeed: avgBall != null ? +avgBall.toFixed(1) : null,
    avgClubSpeed: avgClub != null ? +avgClub.toFixed(1) : null,
    smash: smashFactor(avgBall, avgClub),
    carryStd: carries.length >= 2 ? +std(carries)!.toFixed(1) : null,
    avgSide: mean(nums(shots, 'side_angle')) != null ? +mean(nums(shots, 'side_angle'))!.toFixed(1) : null,
    avgBackSpin: mean(nums(shots, 'back_spin')) != null ? Math.round(mean(nums(shots, 'back_spin'))!) : null,
    avgSideSpin: mean(nums(shots, 'side_spin')) != null ? Math.round(mean(nums(shots, 'side_spin'))!) : null,
  }
}

export function aggregateByClub(sessions: SessionWithShots[]): ClubAgg[] {
  const byClub = new Map<string, Shot[]>()
  for (const s of sessions)
    for (const shot of s.shots) {
      const arr = byClub.get(shot.club) ?? []
      arr.push(shot)
      byClub.set(shot.club, arr)
    }
  return [...byClub.entries()]
    .map(([club, shots]) => aggShots(club, shots))
    .sort((a, b) => compareClub(a.club, b.club))
}

// 单支杆在一次练习内的聚合（用于详情页分组）
export function aggregateSessionByClub(session: SessionWithShots): ClubAgg[] {
  const byClub = new Map<string, Shot[]>()
  for (const shot of session.shots) {
    const arr = byClub.get(shot.club) ?? []
    arr.push(shot)
    byClub.set(shot.club, arr)
  }
  return [...byClub.entries()]
    .map(([club, shots]) => aggShots(club, shots))
    .sort((a, b) => compareClub(a.club, b.club))
}

// ---- 号杆趋势（按场次）----
export interface TrendPoint {
  date: string
  label: string
  dist: number | null // 距离（总距优先，退回 Carry）——距离趋势主线
  carry: number | null
  total: number | null
  smash: number | null
  std: number | null // 落点离散 σ（越低越稳）
}
export function clubTrend(sessions: SessionWithShots[], club: string): TrendPoint[] {
  const ordered = [...sessions].sort(
    (a, b) => +parseISO(a.played_at) - +parseISO(b.played_at),
  )
  const out: TrendPoint[] = []
  for (const s of ordered) {
    const shots = s.shots.filter((e) => e.club === club)
    if (!shots.length) continue
    const a = aggShots(club, shots)
    out.push({
      date: format(parseISO(s.played_at), 'yyyy-MM-dd'),
      label: format(parseISO(s.played_at), 'M/d'),
      dist: a.avgTotal ?? a.avgCarry,
      carry: a.avgCarry,
      total: a.avgTotal,
      smash: a.smash,
      std: a.carryStd,
    })
  }
  return out
}

// 本周练习进度（周一为一周起点）
export interface WeeklyProgress {
  count: number
  goal: number
  done: boolean
  remaining: number
}
export function weeklyProgress(sessions: SessionWithShots[], goal: number): WeeklyProgress {
  const now = new Date()
  const days = new Set<string>()
  for (const s of sessions) {
    const d = parseISO(s.played_at)
    if (isSameWeek(d, now, { weekStartsOn: 1 })) {
      days.add(format(startOfDay(d), 'yyyy-MM-dd'))
    }
  }
  const count = days.size
  return { count, goal, done: count >= goal, remaining: Math.max(0, goal - count) }
}

// 个人纪录：每号杆历史最远「距离」（总距离优先，含日期）
export interface PersonalBest {
  club: string
  dist: number
  date: string
}
export function personalBests(sessions: SessionWithShots[]): PersonalBest[] {
  const best = new Map<string, PersonalBest>()
  for (const s of sessions) {
    for (const shot of s.shots) {
      const d = shotDist(shot)
      if (d == null) continue
      const cur = best.get(shot.club)
      if (!cur || d > cur.dist) {
        best.set(shot.club, { club: shot.club, dist: Math.round(d), date: s.played_at })
      }
    }
  }
  return [...best.values()].sort((a, b) => compareClub(a.club, b.club))
}

// 与「历史纪录」比较，找出某批草稿杆里刷新的 PB（用于保存后的庆祝）
export interface NewPB {
  club: string
  dist: number
  prev: number | null
}
export function detectNewPBs(
  priorSessions: SessionWithShots[],
  draftShots: { club: string; carry: number | null; total_distance?: number | null }[],
): NewPB[] {
  const prior = new Map<string, number>()
  for (const pb of personalBests(priorSessions)) prior.set(pb.club, pb.dist)

  const draftMax = new Map<string, number>()
  for (const s of draftShots) {
    const d = s.total_distance ?? s.carry
    if (d == null) continue
    const c = Math.round(d)
    if (!draftMax.has(s.club) || c > draftMax.get(s.club)!) draftMax.set(s.club, c)
  }

  const out: NewPB[] = []
  for (const [club, dist] of draftMax) {
    const prev = prior.get(club) ?? null
    if (prev == null || dist > prev) out.push({ club, dist, prev })
  }
  return out.sort((a, b) => b.dist - a.dist)
}

// 出现场次最多的号杆（趋势图默认选它，好让默认视图数据最丰富）
export function mostTrackedClub(sessions: SessionWithShots[]): string | null {
  const count = new Map<string, number>()
  for (const s of sessions) {
    const seen = new Set(s.shots.map((e) => e.club))
    for (const c of seen) count.set(c, (count.get(c) ?? 0) + 1)
  }
  let best: string | null = null
  let max = 0
  for (const [c, n] of count) if (n > max) ((max = n), (best = c))
  return best
}

export function usedClubs(sessions: SessionWithShots[]): string[] {
  const set = new Set<string>()
  for (const s of sessions) for (const e of s.shots) set.add(e.club)
  return [...set].sort(compareClub)
}

// 号杆间距：相邻两支杆的平均「总距离」差（基于全部数据；缺总距时退回 Carry）
export interface Gap {
  from: string
  to: string
  fromDist: number
  toDist: number
  gap: number
}
export function clubGapping(sessions: SessionWithShots[]): Gap[] {
  const dist = (a: ClubAgg) => a.avgTotal ?? a.avgCarry
  const aggs = aggregateByClub(sessions)
    .filter((a) => dist(a) != null)
    .sort((a, b) => dist(b)! - dist(a)!) // 由远到近
  const gaps: Gap[] = []
  for (let i = 0; i < aggs.length - 1; i++) {
    gaps.push({
      from: aggs[i].club,
      to: aggs[i + 1].club,
      fromDist: dist(aggs[i])!,
      toDist: dist(aggs[i + 1])!,
      gap: dist(aggs[i])! - dist(aggs[i + 1])!,
    })
  }
  return gaps
}

// 最近若干天的杆量（柱状）
export interface DayVolume {
  date: string
  label: string
  shots: number
}
export function recentVolume(sessions: SessionWithShots[], days = 14): DayVolume[] {
  const today = startOfDay(new Date())
  const out: DayVolume[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const shots = sessions
      .filter((s) => isSameDay(parseISO(s.played_at), d))
      .reduce((a, s) => a + s.shots.length, 0)
    out.push({ date: format(d, 'yyyy-MM-dd'), label: format(d, 'M/d'), shots })
  }
  return out
}

export function daysAgo(iso: string): number {
  return differenceInCalendarDays(new Date(), parseISO(iso))
}
