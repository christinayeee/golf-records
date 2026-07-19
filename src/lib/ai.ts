// 前端 AI 客户端：调用同源的 /api/coach 中转函数（服务器端再调 DeepSeek）。
// 这样避开浏览器对 DeepSeek 的跨域(CORS)限制，Key 也只在服务器端。
import { loadAiSettings } from './settings'
import { buildSinglePrompt, buildTrendPrompt } from './coachPrompt'
import type { SessionWithShots } from './domain'

const ENDPOINT = '/api/coach'

export class AiError extends Error {}

interface CallOpts {
  system: string
  user: string
  maxTokens?: number
}

async function callAI({ system, user, maxTokens = 1500 }: CallOpts): Promise<string> {
  const { model } = loadAiSettings()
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
  return data.text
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
export async function reviewSession(session: SessionWithShots): Promise<string> {
  return callAI({
    system: SYSTEM_COACH,
    user: buildSinglePrompt(session),
    maxTokens: 1100,
  })
}

// 趋势 / 教练级综合分析
export async function analyzeTrend(sessions: SessionWithShots[]): Promise<string> {
  return callAI({
    system: SYSTEM_COACH,
    user: buildTrendPrompt(sessions),
    maxTokens: 1900,
  })
}
