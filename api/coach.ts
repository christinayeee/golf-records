// Vercel Edge Function：AI 教练中转（服务器端调 DeepSeek，避开浏览器 CORS）
// - GET  → { configured: boolean }  健康检查（设置页据此显示「已就绪 / 未配置」）
// - POST { model, system, user, maxTokens } → { text } | { error }
// Key 从服务器环境变量 DEEPSEEK_API_KEY 读取，浏览器不接触。

export const config = { runtime: 'edge' }

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

export default async function handler(req: Request): Promise<Response> {
  const key = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.DEEPSEEK_API_KEY

  if (req.method === 'GET') {
    return json({ configured: Boolean(key) })
  }
  if (req.method !== 'POST') {
    return json({ error: 'Method Not Allowed' }, 405)
  }
  if (!key) {
    return json(
      { error: '服务器还没配置 DEEPSEEK_API_KEY，请在 Vercel 环境变量里添加后重新部署。' },
      500,
    )
  }

  let payload: {
    model?: string
    system?: string
    user?: string
    maxTokens?: number
    responseFormat?: 'json' | 'text'
  }
  try {
    payload = await req.json()
  } catch {
    return json({ error: '请求格式不对' }, 400)
  }

  // 兜底：只接受 deepseek 系列型号，旧客户端缓存里可能残留非法型号（如 claude-*）
  const requested = (payload.model ?? '').trim()
  const model = requested.toLowerCase().startsWith('deepseek')
    ? requested
    : 'deepseek-v4-flash'

  const messages = [
    payload.system ? { role: 'system', content: payload.system } : null,
    { role: 'user', content: payload.user ?? '' },
  ].filter(Boolean)

  let res: Response
  try {
    res = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: payload.maxTokens ?? 1500,
        messages,
        ...(payload.responseFormat === 'json'
          ? { response_format: { type: 'json_object' } }
          : {}),
      }),
    })
  } catch {
    return json({ error: '连不上 DeepSeek 服务，请稍后再试。' }, 502)
  }

  if (!res.ok) {
    let msg = ''
    try {
      const body = (await res.json()) as { error?: { message?: string } }
      msg = body?.error?.message || ''
    } catch {
      /* ignore */
    }
    if (res.status === 401) msg = 'DeepSeek API Key 不正确或已失效。'
    if (res.status === 402) msg = 'DeepSeek 账户余额不足，请充值后再试。'
    if (res.status === 429) msg = 'DeepSeek 有点忙（频率/额度限制），过一会儿再试。'
    return json({ error: msg || `DeepSeek 调用失败（${res.status}）` }, res.status)
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const text = data?.choices?.[0]?.message?.content?.trim() ?? ''
  if (!text) return json({ error: 'AI 没有返回内容，稍后再试试。' }, 502)
  return json({ text })
}
