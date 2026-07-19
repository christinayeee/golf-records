// 领域模型：号杆、球路、方向散布、心情等常量与类型

export type ClubValue =
  | 'driver'
  | '3w'
  | '5w'
  | '7w'
  | '3h'
  | '4h'
  | '5h'
  | '3i'
  | '4i'
  | '5i'
  | '6i'
  | '7i'
  | '8i'
  | '9i'
  | 'pw'
  | 'gw'
  | 'sw'
  | 'lw'

export interface ClubDef {
  value: ClubValue
  label: string // 中文简称
  emoji: string
  group: '木杆' | '铁木杆' | '铁杆' | '挖起杆'
}

// 练习场以全挥杆球杆为主（不含推杆）
export const CLUBS: ClubDef[] = [
  { value: 'driver', label: '一号木', emoji: '🏌️', group: '木杆' },
  { value: '3w', label: '三号木', emoji: '🌲', group: '木杆' },
  { value: '5w', label: '五号木', emoji: '🌲', group: '木杆' },
  { value: '7w', label: '七号木', emoji: '🌲', group: '木杆' },
  { value: '3h', label: '三号铁木', emoji: '🪵', group: '铁木杆' },
  { value: '4h', label: '四号铁木', emoji: '🪵', group: '铁木杆' },
  { value: '5h', label: '五号铁木', emoji: '🪵', group: '铁木杆' },
  { value: '3i', label: '3 号铁', emoji: '⛳', group: '铁杆' },
  { value: '4i', label: '4 号铁', emoji: '⛳', group: '铁杆' },
  { value: '5i', label: '5 号铁', emoji: '⛳', group: '铁杆' },
  { value: '6i', label: '6 号铁', emoji: '⛳', group: '铁杆' },
  { value: '7i', label: '7 号铁', emoji: '⛳', group: '铁杆' },
  { value: '8i', label: '8 号铁', emoji: '⛳', group: '铁杆' },
  { value: '9i', label: '9 号铁', emoji: '⛳', group: '铁杆' },
  { value: 'pw', label: 'P 杆', emoji: '🥅', group: '挖起杆' },
  { value: 'gw', label: 'G 杆', emoji: '🥅', group: '挖起杆' },
  { value: 'sw', label: 'S 杆', emoji: '🏖️', group: '挖起杆' },
  { value: 'lw', label: 'L 杆', emoji: '🏖️', group: '挖起杆' },
]

export const CLUB_MAP: Record<string, ClubDef> = Object.fromEntries(
  CLUBS.map((c) => [c.value, c]),
)

export function clubLabel(value: string): string {
  return CLUB_MAP[value]?.label ?? value
}

export function clubOrderIndex(value: string): number {
  const i = CLUBS.findIndex((c) => c.value === value)
  return i === -1 ? 999 : i
}

// 球路（形状 / 常见失误）
export type BallFlightValue =
  | 'straight'
  | 'draw'
  | 'fade'
  | 'hook'
  | 'slice'
  | 'pull'
  | 'push'

export interface BallFlightDef {
  value: BallFlightValue
  label: string
  emoji: string
  good: boolean // 是否属于「理想/可控」球路
}

export const BALL_FLIGHTS: BallFlightDef[] = [
  { value: 'straight', label: '直球', emoji: '🎯', good: true },
  { value: 'draw', label: '小左曲 draw', emoji: '↩️', good: true },
  { value: 'fade', label: '小右曲 fade', emoji: '↪️', good: true },
  { value: 'hook', label: '左曲 hook', emoji: '⤴️', good: false },
  { value: 'slice', label: '右曲 slice', emoji: '⤵️', good: false },
  { value: 'pull', label: '拉 pull（偏左）', emoji: '⬅️', good: false },
  { value: 'push', label: '推 push（偏右）', emoji: '➡️', good: false },
]

export const BALL_FLIGHT_MAP: Record<string, BallFlightDef> = Object.fromEntries(
  BALL_FLIGHTS.map((b) => [b.value, b]),
)

// 方向散布
export type DispersionValue = 'left' | 'center' | 'right'
export const DISPERSIONS: { value: DispersionValue; label: string; emoji: string }[] = [
  { value: 'left', label: '偏左', emoji: '👈' },
  { value: 'center', label: '居中', emoji: '👌' },
  { value: 'right', label: '偏右', emoji: '👉' },
]

// 心情
export interface MoodDef {
  value: string
  emoji: string
  label: string
}
export const MOODS: MoodDef[] = [
  { value: 'great', emoji: '🤩', label: '超棒' },
  { value: 'good', emoji: '😊', label: '不错' },
  { value: 'ok', emoji: '🙂', label: '还行' },
  { value: 'meh', emoji: '😮‍💨', label: '一般' },
  { value: 'tough', emoji: '😵‍💫', label: '有点难' },
]
export const MOOD_MAP: Record<string, MoodDef> = Object.fromEntries(
  MOODS.map((m) => [m.value, m]),
)

// 天气
export const WEATHERS = ['☀️', '⛅', '☁️', '🌧️', '💨', '🌡️'] as const

// 击球质量：1-5 星
export const CONTACT_MAX = 5

// ---- 数据实体类型（对应数据库表）----

export interface Session {
  id: string
  user_id: string
  played_at: string // ISO
  location: string | null
  duration_min: number | null
  mood: string | null
  focus: string | null
  highlight: string | null
  improve: string | null
  weather: string | null
  total_balls: number | null
  created_at: string
}

export interface ClubEntry {
  id: string
  session_id: string
  user_id: string
  club: ClubValue
  ball_count: number | null
  target_distance: number | null
  avg_carry: number | null
  contact_quality: number | null // 1-5
  ball_flight: BallFlightValue | null
  dispersion: DispersionValue | null
  notes: string | null
}

export interface SessionWithEntries extends Session {
  club_entries: ClubEntry[]
}

export type AiReportType = 'single' | 'trend'
export interface AiReport {
  id: string
  user_id: string
  session_id: string | null
  type: AiReportType
  content: string
  model: string | null
  created_at: string
}

// 新建时用的草稿类型（未落库）
export type ClubEntryDraft = Omit<ClubEntry, 'id' | 'session_id' | 'user_id'>
export type SessionDraft = Omit<
  Session,
  'id' | 'user_id' | 'created_at' | 'total_balls'
>
