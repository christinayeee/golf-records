// 浏览器直连 Claude API（用用户自己的 Key）。
// 使用 anthropic-dangerous-direct-browser-access 允许从前端直接调用。
import { loadAiSettings } from './settings'
import { buildSinglePrompt, buildTrendPrompt } from './coachPrompt'
import type { SessionWithShots } from './domain'

const API_URL = 'https://api.anthropic.com/v1/messages'

export class AiError extends Error {}

interface CallOpts {
  system: string
  user: string
  maxTokens?: number
}

async function callClaude({ system, user, maxTokens = 1400 }: CallOpts): Promise<string> {
  const { apiKey, model } = loadAiSettings()
  if (!apiKey.trim()) {
    throw new AiError('还没有填写 Claude API Key，去「我的 → AI 设置」填一下就能用啦 🐣')
  }

  let res: Response
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    })
  } catch {
    throw new AiError('连不上 AI 服务，检查一下网络再试试～')
  }

  if (!res.ok) {
    let detail = ''
    try {
      const body = await res.json()
      detail = body?.error?.message || ''
    } catch {
      /* ignore */
    }
    if (res.status === 401) {
      throw new AiError('API Key 不正确或已失效，去 AI 设置里更新一下吧。')
    }
    if (res.status === 429) {
      throw new AiError('AI 有点忙（额度或频率限制），过一会儿再试试～')
    }
    throw new AiError(detail || `AI 调用失败（${res.status}）`)
  }

  const data = await res.json()
  const text: string = (data?.content ?? [])
    .filter((b: { type: string }) => b.type === 'text')
    .map((b: { text: string }) => b.text)
    .join('\n')
    .trim()

  if (!text) throw new AiError('AI 没有返回内容，稍后再试试。')
  return text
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
  return callClaude({
    system: SYSTEM_COACH,
    user: buildSinglePrompt(session),
    maxTokens: 1100,
  })
}

// 趋势 / 教练级综合分析
export async function analyzeTrend(sessions: SessionWithShots[]): Promise<string> {
  return callClaude({
    system: SYSTEM_COACH,
    user: buildTrendPrompt(sessions),
    maxTokens: 1900,
  })
}
