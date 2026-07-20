// 前端 AI 客户端：调用同源的 /api/coach 中转函数（服务器端再调 DeepSeek）。
// 这样避开浏览器对 DeepSeek 的跨域(CORS)限制，Key 也只在服务器端。
import { loadAiSettings } from './settings'
import { buildSinglePrompt, buildTrendPrompt } from './coachPrompt'
import { normalizeClub, normalizeFlight, type SessionWithShots } from './domain'
import { groupParsedShots, type ParseGroup, type ParsedShot } from './parseShots'

const ENDPOINT = '/api/coach'

export class AiError extends Error {}
export type AiMode = 'quick' | 'deep'

// —— 结果缓存：同一份数据 + 模式 + 模型，命中就不再调用，省成本省等待 ——
function hashKey(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
function cacheKey(user: string, mode: AiMode, model: string): string {
  return `birdie.ai.cache.${hashKey(`${model}|${mode}|${user}`)}`
}
function getCached(user: string, mode: AiMode, model: string): string | null {
  try {
    return localStorage.getItem(cacheKey(user, mode, model))
  } catch {
    return null
  }
}
function setCached(user: string, mode: AiMode, model: string, text: string) {
  try {
    localStorage.setItem(cacheKey(user, mode, model), text)
  } catch {
    /* ignore quota */
  }
}

export interface AiResult {
  text: string
  cached: boolean
}

interface CallOpts {
  system: string
  user: string
  mode: AiMode
  maxTokens?: number
  force?: boolean // 跳过缓存，重新生成
}

async function callAI({ system, user, mode, maxTokens = 1500, force }: CallOpts): Promise<AiResult> {
  const { model } = loadAiSettings()
  if (!force) {
    const cached = getCached(user, mode, model)
    if (cached) return { text: cached, cached: true }
  }

  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, system, user, maxTokens }),
    })
  } catch {
    throw new AiError('连不上 AI 服务，检查一下网络再试试～')
  }

  const data = await res.json().catch(() => ({}) as { text?: string; error?: string })
  if (!res.ok) {
    throw new AiError(data?.error || `AI 调用失败（${res.status}）`)
  }
  if (!data?.text) throw new AiError('AI 没有返回内容，稍后再试试。')
  setCached(user, mode, model, data.text)
  return { text: data.text, cached: false }
}

// 健康检查：服务器是否已配置 DeepSeek Key
export async function aiConfigured(): Promise<boolean> {
  try {
    const res = await fetch(ENDPOINT, { method: 'GET' })
    if (!res.ok) return false
    const data = (await res.json()) as { configured?: boolean }
    return Boolean(data?.configured)
  } catch {
    return false
  }
}

const SYSTEM_COACH =
  '你是一位温柔又专业的高尔夫教练，正在陪伴一位业余爱好者进步。' +
  '用户提供的是练习场「测距仪/弹道仪」逐杆数据的汇总统计：每支杆的平均/最远 Carry、总距离、' +
  '球速与杆速、Smash Factor(球速/杆速，判断击球效率)、Carry 离散(标准差，判断稳定性)、方向偏移 Side(负偏左正偏右)、' +
  '起飞角、球路分布，以及号杆间距(gapping)。' +
  '请据此给出专业、具体、可执行的中文分析：解读 Smash 效率、起飞条件、方向离散与稳定性、号杆间距是否合理，' +
  '并多给能下次就练的小练习(drill)。语气温暖鼓励，适当使用 emoji，但不要空话套话、不要过度。'

// 单次练习点评
export async function reviewSession(
  session: SessionWithShots,
  mode: AiMode = 'quick',
  force = false,
): Promise<AiResult> {
  return callAI({
    system: SYSTEM_COACH,
    user: buildSinglePrompt(session, mode),
    mode,
    maxTokens: mode === 'quick' ? 700 : 1200,
    force,
  })
}

// 趋势 / 教练级综合分析
export async function analyzeTrend(
  sessions: SessionWithShots[],
  mode: AiMode = 'deep',
  force = false,
): Promise<AiResult> {
  return callAI({
    system: SYSTEM_COACH,
    user: buildTrendPrompt(sessions, mode),
    mode,
    maxTokens: mode === 'quick' ? 800 : 1900,
    force,
  })
}

// ============ 录入智能识别：任意格式文本 → 结构化逐杆 ============

const PARSE_SYSTEM =
  '你是一个高尔夫弹道数据抽取器。用户会给你从各种测距仪/模拟器/截图复制或 OCR 出来的杂乱文本，' +
  '可能列顺序不同、字段名不同（中英文都有）、有缺失、夹带表头/小标题/合计行。' +
  '请只抽取「每一杆」的数据，严格输出 JSON。'

function buildParsePrompt(rawText: string): string {
  return [
    '从下面文本中抽取每一杆的高尔夫数据，输出 JSON 对象，形如：',
    '{"shots":[{"club":"7号铁","club_speed":37.8,"ball_speed":54.4,"launch_angle":33.9,"side_angle":1.5,"ball_flight":"STRAIGHT","carry":102.1,"roll":12.4,"total_distance":114.6}]}',
    '要求：',
    '- 每一杆一个对象；字段全部可选，缺失就省略或设为 null。',
    '- 字段含义：club=球杆名(保留原文)，club_speed=杆速(mph)，ball_speed=球速(mph)，launch_angle=起飞角(度)，' +
      'side_angle=方向偏移Side(度，负=左 正=右)，ball_flight=飞行轨迹(STRAIGHT/DRAW/FADE/HOOK/SLICE/PULL/PUSH)，' +
      'carry=Carry(码)，roll=滚动(码)，total_distance=总距离(码)。',
    '- 距离统一为码(yd)：原文若是米，×1.09361 换算；速度若是 km/h，×0.621371 换成 mph。',
    '- 忽略表头、分组小标题（如「一、7号铁（12杆）」）、合计/平均行。',
    '- 数字只保留数值，不要带单位或百分号。只输出 JSON，不要额外解释。',
    '',
    '文本：',
    rawText,
  ].join('\n')
}

function lenientJsonParse(text: string): unknown {
  let t = text.trim()
  // 去掉 ```json ... ``` 围栏
  t = t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(t)
  } catch {
    // 截取首个 { 到最后一个 }
    const a = t.indexOf('{')
    const b = t.lastIndexOf('}')
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(t.slice(a, b + 1))
      } catch {
        /* ignore */
      }
    }
    return null
  }
}

function toNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string') {
    const cleaned = v.replace(/[^\d.\-]/g, '').trim()
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return null
    const n = parseFloat(cleaned)
    return Number.isFinite(n) ? n : null
  }
  return null
}

type RawShot = Record<string, unknown>
function mapRawShot(r: RawShot): ParsedShot {
  const rawClub = String(r.club ?? r.Club ?? r['球杆'] ?? '未知').trim() || '未知'
  return {
    rawClub,
    club: normalizeClub(rawClub),
    shot_no: null,
    club_speed: toNum(r.club_speed ?? r.clubSpeed),
    ball_speed: toNum(r.ball_speed ?? r.ballSpeed),
    launch_angle: toNum(r.launch_angle ?? r.launchAngle),
    side_angle: toNum(r.side_angle ?? r.sideAngle ?? r.side),
    ball_flight: r.ball_flight ? normalizeFlight(String(r.ball_flight)) : null,
    carry: toNum(r.carry),
    roll: toNum(r.roll),
    total_distance: toNum(r.total_distance ?? r.total),
    notes: null,
  }
}

export async function parseShotsWithAI(rawText: string): Promise<ParseGroup[]> {
  const { model } = loadAiSettings()
  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        system: PARSE_SYSTEM,
        user: buildParsePrompt(rawText),
        maxTokens: 3000,
        responseFormat: 'json',
      }),
    })
  } catch {
    throw new AiError('连不上 AI 服务，检查一下网络再试试～')
  }
  const data = await res.json().catch(() => ({}) as { text?: string; error?: string })
  if (!res.ok) throw new AiError(data?.error || `识别失败（${res.status}）`)
  if (!data?.text) throw new AiError('AI 没有返回内容，稍后再试试。')

  const parsed = lenientJsonParse(data.text) as { shots?: RawShot[] } | RawShot[] | null
  const rawShots = Array.isArray(parsed) ? parsed : (parsed?.shots ?? [])
  const shots = rawShots
    .map(mapRawShot)
    .filter((s) => s.carry != null || s.total_distance != null || s.ball_speed != null)
  if (!shots.length) {
    throw new AiError('没识别出有效的球杆数据，换一段试试，或用「快速解析 / 手动」。')
  }
  return groupParsedShots(shots)
}
