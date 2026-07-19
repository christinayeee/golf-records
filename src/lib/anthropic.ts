// 浏览器直连 Claude API（用用户自己的 Key）。
// 使用 anthropic-dangerous-direct-browser-access 允许从前端直接调用。
import { loadAiSettings } from './settings'
import { buildSinglePrompt, buildTrendPrompt } from './coachPrompt'
import type { SessionWithEntries } from './domain'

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
  '你会用中文、鼓励的语气，但给出的建议要具体、专业、可执行。' +
  '基于用户练习场的击球数据（号杆、球数、目标距离、平均 carry、击球质量 1-5 星、球路、方向散布、心情、心得）做分析，' +
  '避免空话套话，多给可以下次就练的小练习（drill）。适当使用 emoji 让语气亲切，但不要过度。'

// 单次练习点评
export async function reviewSession(session: SessionWithEntries): Promise<string> {
  return callClaude({
    system: SYSTEM_COACH,
    user: buildSinglePrompt(session),
    maxTokens: 1000,
  })
}

// 趋势 / 教练级综合分析
export async function analyzeTrend(sessions: SessionWithEntries[]): Promise<string> {
  return callClaude({
    system: SYSTEM_COACH,
    user: buildTrendPrompt(sessions),
    maxTokens: 1800,
  })
}
