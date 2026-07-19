// 前端 AI 客户端：调用同源的 /api/coach 中转函数（服务器端再调 DeepSeek）。
// 这样避开浏览器对 DeepSeek 的跨域(CORS)限制，Key 也只在服务器端。
import { loadAiSettings } from './settings'
import { buildSinglePrompt, buildTrendPrompt } from './coachPrompt'
import type { SessionWithShots } from './domain'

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
