// 领域模型：球杆（含归一化）、飞行轨迹、心情、逐杆(shot) 数据类型
// 单位约定：距离 = 码(yd)，速度 = mph，角度 = 度

export interface ClubDef {
  value: string // 规范键
  label: string // 中文简称
  emoji: string
  group: '木杆' | '铁木杆' | '铁杆' | '挖起杆'
  aliases: string[] // 用于从弹道仪杆名归一化（小写、去空格后匹配）
}

// 规范球杆表（含常见中英文别名）
export const CLUBS: ClubDef[] = [
  { value: 'driver', label: '一号木', emoji: '🏌️', group: '木杆', aliases: ['driver', '1w', '一号木', '1号木', 'dr'] },
  { value: '3w', label: '三号木', emoji: '🌲', group: '木杆', aliases: ['3w', '三号木', '3号木', 'w3'] },
  { value: '5w', label: '五号木', emoji: '🌲', group: '木杆', aliases: ['5w', '五号木', '5号木', 'w5'] },
  { value: '7w', label: '七号木', emoji: '🌲', group: '木杆', aliases: ['7w', '七号木', '7号木', 'w7'] },
  { value: '2h', label: '2 号铁木', emoji: '🪵', group: '铁木杆', aliases: ['2h', '2hybrid', '2号hybrid', '二号铁木', '2号铁木', '2号杂'] },
  { value: '3h', label: '3 号铁木', emoji: '🪵', group: '铁木杆', aliases: ['3h', '3hybrid', '3号hybrid', '三号铁木', '3号铁木', '3号杂'] },
  { value: '4h', label: '4 号铁木', emoji: '🪵', group: '铁木杆', aliases: ['4h', '4hybrid', '4号hybrid', '四号铁木', '4号铁木', '4号杂'] },
  { value: '5h', label: '5 号铁木', emoji: '🪵', group: '铁木杆', aliases: ['5h', '5hybrid', '5号hybrid', '五号铁木', '5号铁木', '5号杂'] },
  { value: '6h', label: '6 号铁木', emoji: '🪵', group: '铁木杆', aliases: ['6h', '6hybrid', '6号hybrid', '6号铁木', '6号杂'] },
  { value: '3i', label: '3 号铁', emoji: '⛳', group: '铁杆', aliases: ['3i', '3号铁', '3铁', 'i3'] },
  { value: '4i', label: '4 号铁', emoji: '⛳', group: '铁杆', aliases: ['4i', '4号铁', '4铁', 'i4'] },
  { value: '5i', label: '5 号铁', emoji: '⛳', group: '铁杆', aliases: ['5i', '5号铁', '5铁', 'i5'] },
  { value: '6i', label: '6 号铁', emoji: '⛳', group: '铁杆', aliases: ['6i', '6号铁', '6铁', 'i6'] },
  { value: '7i', label: '7 号铁', emoji: '⛳', group: '铁杆', aliases: ['7i', '7号铁', '7铁', 'i7'] },
  { value: '8i', label: '8 号铁', emoji: '⛳', group: '铁杆', aliases: ['8i', '8号铁', '8铁', 'i8'] },
  { value: '9i', label: '9 号铁', emoji: '⛳', group: '铁杆', aliases: ['9i', '9号铁', '9铁', 'i9'] },
  { value: 'pw', label: 'P 杆', emoji: '🥅', group: '挖起杆', aliases: ['pw', 'p杆', 'p', 'pitching', 'pitchingwedge'] },
  { value: 'gw', label: 'G 杆', emoji: '🥅', group: '挖起杆', aliases: ['gw', 'g杆', 'aw', 'a杆', 'gap', 'gapwedge'] },
  { value: 'sw', label: 'S 杆', emoji: '🏖️', group: '挖起杆', aliases: ['sw', 's杆', '沙杆', 'sand', 'sandwedge'] },
  { value: 'lw', label: 'L 杆', emoji: '🏖️', group: '挖起杆', aliases: ['lw', 'l杆', 'lob', 'lobwedge'] },
]

export const CLUB_MAP: Record<string, ClubDef> = Object.fromEntries(
  CLUBS.map((c) => [c.value, c]),
)

// alias（小写去空格）→ 规范键
const ALIAS_MAP: Record<string, string> = (() => {
  const m: Record<string, string> = {}
  for (const c of CLUBS) {
    m[c.value.toLowerCase()] = c.value
    for (const a of c.aliases) m[a.toLowerCase().replace(/\s+/g, '')] = c.value
  }
  return m
})()

// 把任意杆名归一化成规范键；识别不了则返回原始文本（保留自定义杆）
export function normalizeClub(raw: string): string {
  const key = raw.trim().toLowerCase().replace(/\s+/g, '')
  return ALIAS_MAP[key] ?? raw.trim()
}

export function clubLabel(value: string): string {
  return CLUB_MAP[value]?.label ?? value
}

// 紧凑短码（用于小徽章，避免中文换行）：driver→Dr、5h→5H、7i→7i、pw→PW…
const CODE_MAP: Record<string, string> = {
  driver: 'Dr', '3w': '3W', '5w': '5W', '7w': '7W',
  '2h': '2H', '3h': '3H', '4h': '4H', '5h': '5H', '6h': '6H',
  '3i': '3i', '4i': '4i', '5i': '5i', '6i': '6i', '7i': '7i', '8i': '8i', '9i': '9i',
  pw: 'PW', gw: 'GW', sw: 'SW', lw: 'LW',
}
export function clubCode(value: string): string {
  if (CODE_MAP[value]) return CODE_MAP[value]
  // 自定义杆名：取前 3 个字符
  return value.length > 3 ? value.slice(0, 3) : value
}

export function clubEmoji(value: string): string {
  return CLUB_MAP[value]?.emoji ?? '🏌️'
}

// 排序：规范杆按标准顺序，自定义杆排到最后（按字母）
export function clubOrderIndex(value: string): number {
  const i = CLUBS.findIndex((c) => c.value === value)
  return i === -1 ? 999 : i
}

export function compareClub(a: string, b: string): number {
  const ia = clubOrderIndex(a)
  const ib = clubOrderIndex(b)
  if (ia !== ib) return ia - ib
  return a.localeCompare(b)
}

// ---- 飞行轨迹（文本，弹道仪原样存，显示时映射）----
export interface FlightDef {
  key: string // 归一化大写英文
  label: string
  emoji: string
  good: boolean
}
export const FLIGHTS: FlightDef[] = [
  { key: 'STRAIGHT', label: '直球', emoji: '🎯', good: true },
  { key: 'DRAW', label: '小左曲 draw', emoji: '↩️', good: true },
  { key: 'FADE', label: '小右曲 fade', emoji: '↪️', good: true },
  { key: 'HOOK', label: '左曲 hook', emoji: '⤴️', good: false },
  { key: 'SLICE', label: '右曲 slice', emoji: '⤵️', good: false },
  { key: 'PULL', label: '拉 pull', emoji: '⬅️', good: false },
  { key: 'PUSH', label: '推 push', emoji: '➡️', good: false },
]
const FLIGHT_MAP: Record<string, FlightDef> = Object.fromEntries(
  FLIGHTS.map((f) => [f.key, f]),
)

export function normalizeFlight(raw: string | null | undefined): string | null {
  if (!raw) return null
  const k = raw.trim().toUpperCase().replace(/\s+/g, '')
  // 兼容中文
  const zh: Record<string, string> = {
    直: 'STRAIGHT', 直球: 'STRAIGHT', 左曲: 'HOOK', 右曲: 'SLICE',
    拉: 'PULL', 推: 'PUSH',
  }
  if (zh[raw.trim()]) return zh[raw.trim()]
  return FLIGHT_MAP[k] ? k : raw.trim().toUpperCase()
}

export function flightLabel(key: string | null): string {
  if (!key) return '—'
  return FLIGHT_MAP[key]?.label ?? key
}
export function flightEmoji(key: string | null): string {
  if (!key) return ''
  return FLIGHT_MAP[key]?.emoji ?? '🏌️'
}

// ---- 心情 / 天气 ----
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
export const WEATHERS = ['☀️', '⛅', '☁️', '🌧️', '💨', '🌡️'] as const

// 单位文案
export const UNIT = { dist: 'yd', speed: 'mph', angle: '°' } as const

// ---- 数据实体类型 ----
export interface Session {
  id: string
  user_id: string
  played_at: string
  location: string | null
  duration_min: number | null
  mood: string | null
  focus: string | null
  highlight: string | null
  improve: string | null
  weather: string | null
  total_balls: number | null // 总杆数
  created_at: string
}

export interface Shot {
  id: string
  session_id: string
  user_id: string
  club: string
  shot_no: number | null
  club_speed: number | null
  ball_speed: number | null
  launch_angle: number | null
  side_angle: number | null // 方向角/发射方向 Side/Launch Dir（度，负左正右）
  ball_flight: string | null
  carry: number | null
  roll: number | null
  total_distance: number | null
  side_carry: number | null // 侧向偏差 Side Carry（码，负左正右）
  back_spin: number | null // 倒旋（rpm）
  side_spin: number | null // 侧旋（rpm，负左正右）
  face_angle: number | null // 杆面角（度，负左正右）
  notes: string | null
}

export interface SessionWithShots extends Session {
  shots: Shot[]
}

export interface Profile {
  id: string
  email: string | null
  display_name: string | null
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

// 新建时用（未落库）
export type ShotDraft = Omit<Shot, 'id' | 'session_id' | 'user_id'>
export type SessionDraft = Omit<
  Session,
  'id' | 'user_id' | 'created_at' | 'total_balls'
>

// Smash Factor = 球速 / 杆速
export function smashFactor(ballSpeed: number | null, clubSpeed: number | null): number | null {
  if (ballSpeed == null || clubSpeed == null || clubSpeed === 0) return null
  return +(ballSpeed / clubSpeed).toFixed(2)
}
