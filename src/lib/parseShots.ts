// 容错解析器：把粘贴的弹道仪逐杆文本解析成按球杆分组的结果。
//
// 期望列序（无表头时按此位置解析，兼容含/不含 杆号、滚动占比）：
//   球杆 | 杆号 | 杆速 | 球速 | 起飞角 | Side | 飞行轨迹 | Carry | 滚动 | (滚动占比) | 总距离
// 解析策略：以「飞行轨迹」文本 token 作为锚点定位，前面是速度/角度、后面是距离，
// 因此无论有没有「杆号」「滚动占比」列都能对齐。分隔符兼容 | / Tab / 逗号 / 多空格。

import { normalizeClub, normalizeFlight, type ShotDraft } from './domain'

export interface ParsedShot extends ShotDraft {
  rawClub: string
}
export interface ParseGroup {
  club: string // 归一化键
  rawClub: string // 原始杆名（首次出现）
  shots: ParsedShot[]
}
export interface ParseResult {
  groups: ParseGroup[]
  count: number
  skipped: string[] // 看起来像数据但没解析成功的行，供用户核对
}

const FLIGHT_RE = /^(STRAIGHT|DRAW|FADE|HOOK|SLICE|PULL|PUSH|直球?|左曲|右曲|拉|推)/i
// 含这些关键字的行判为表头，直接忽略
const HEADER_RE = /杆速|球速|carry|飞行轨迹|总距离|clubspeed|ballspeed|launch|表头/i

function num(s: string | undefined | null): number | null {
  if (s == null) return null
  const t = String(s).replace(/[^\d.\-]/g, '').trim()
  if (t === '' || t === '-' || t === '.') return null
  const n = parseFloat(t)
  return Number.isFinite(n) ? n : null
}

function intOrNull(s: string | undefined): number | null {
  const n = num(s)
  return n == null ? null : Math.round(n)
}

function isFlightToken(s: string): boolean {
  return FLIGHT_RE.test(s.trim())
}

function looksLikeData(line: string): boolean {
  // 含 | 或 至少 4 个逗号/Tab/多空格分段，才算「像数据行」
  if (line.includes('|')) return true
  const seps = (line.match(/\t/g) || []).length + (line.match(/,/g) || []).length
  if (seps >= 4) return true
  if ((line.trim().split(/\s{1,}/).length >= 8)) return true
  return false
}

// 把一行拆成若干「记录」；每条记录再拆成字段数组
function extractRecords(line: string): string[][] {
  const records: string[][] = []
  if (line.includes('|')) {
    // 多条 pipe 记录可能用空白分隔（杆名无空格，可安全按空白切）
    for (const tok of line.trim().split(/\s+/)) {
      if (tok.includes('|')) records.push(tok.split('|'))
    }
    return records
  }
  // 单条记录：Tab → 逗号 → 多空格
  let fields: string[]
  if (line.includes('\t')) fields = line.split('\t')
  else if (line.includes(',')) fields = line.split(',')
  else fields = line.trim().split(/\s{1,}/)
  records.push(fields)
  return records
}

function parseRecord(fields: string[]): ParsedShot | null {
  const f = fields.map((x) => x.trim())
  if (f.length < 6) return null
  const rawClub = f[0]
  // 第一列必须像杆名（非纯数字、非空）
  if (rawClub === '' || /^-?\d+(\.\d+)?$/.test(rawClub)) return null

  let shot_no: number | null = null
  let club_speed: number | null = null
  let ball_speed: number | null = null
  let launch_angle: number | null = null
  let side_angle: number | null = null
  let ball_flight: string | null = null
  let carry: number | null = null
  let roll: number | null = null
  let total_distance: number | null = null

  // 找飞行轨迹锚点
  let flightIdx = -1
  for (let i = 1; i < f.length; i++) {
    if (isFlightToken(f[i])) {
      flightIdx = i
      break
    }
  }

  if (flightIdx >= 2) {
    ball_flight = normalizeFlight(f[flightIdx])
    const pre = f.slice(1, flightIdx).map(num) // 杆名与飞行轨迹之间的数值块
    const n = pre.length
    side_angle = n >= 1 ? pre[n - 1] : null
    launch_angle = n >= 2 ? pre[n - 2] : null
    ball_speed = n >= 3 ? pre[n - 3] : null
    club_speed = n >= 4 ? pre[n - 4] : null
    shot_no = n >= 5 && pre[0] != null ? Math.round(pre[0]) : null
    const post = f.slice(flightIdx + 1).map(num) // 飞行轨迹之后是距离块
    carry = post.length ? post[0] : null
    roll = post.length >= 2 ? post[1] : null
    total_distance = post.length ? post[post.length - 1] : null
  } else {
    // 没有飞行轨迹 token：按固定列序解析（需要足够列）
    if (f.length < 9) return null
    shot_no = intOrNull(f[1])
    club_speed = num(f[2])
    ball_speed = num(f[3])
    launch_angle = num(f[4])
    side_angle = num(f[5])
    ball_flight = f[6] && !/^-?\d/.test(f[6]) ? normalizeFlight(f[6]) : null
    carry = num(f[7])
    roll = num(f[8])
    total_distance = num(f[f.length - 1])
  }

  // 至少要有一个有意义的距离/速度，否则视为无效
  if (carry == null && total_distance == null && ball_speed == null) return null

  return {
    rawClub,
    club: normalizeClub(rawClub),
    shot_no,
    club_speed,
    ball_speed,
    launch_angle,
    side_angle,
    ball_flight,
    carry,
    roll,
    total_distance,
    side_carry: null,
    back_spin: null,
    side_spin: null,
    face_angle: null,
    notes: null,
  }
}

// 把一批 ParsedShot 按（归一化后的）球杆分组，保留首次出现顺序。
// 供 AI 识别路径复用同一套预览分组结构。
export function groupParsedShots(shots: ParsedShot[]): ParseGroup[] {
  const groups: ParseGroup[] = []
  const byClub = new Map<string, ParseGroup>()
  for (const shot of shots) {
    let g = byClub.get(shot.club)
    if (!g) {
      g = { club: shot.club, rawClub: shot.rawClub, shots: [] }
      byClub.set(shot.club, g)
      groups.push(g)
    }
    g.shots.push(shot)
  }
  return groups
}

export function parseShots(text: string): ParseResult {
  const groups: ParseGroup[] = []
  const byClub = new Map<string, ParseGroup>()
  const skipped: string[] = []
  let count = 0

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '') continue
    if (HEADER_RE.test(line) && !line.includes('|')) continue // 表头行忽略

    let anyParsed = false
    for (const rec of extractRecords(line)) {
      const shot = parseRecord(rec)
      if (shot) {
        anyParsed = true
        count += 1
        let g = byClub.get(shot.club)
        if (!g) {
          g = { club: shot.club, rawClub: shot.rawClub, shots: [] }
          byClub.set(shot.club, g)
          groups.push(g)
        }
        g.shots.push(shot)
      }
    }
    // 像数据却没解析出来 → 记入 skipped 供核对（章节标题等安静忽略）
    if (!anyParsed && looksLikeData(line)) skipped.push(line)
  }

  return { groups, count, skipped }
}
