// Vercel Serverless Function（Node）：AI 教练中转（服务器端调 DeepSeek，避开浏览器 CORS）
// 用 Node runtime + maxDuration 60，避免 Edge 网关 ~25s 就 504（深度分析可能更久）。
// - GET  → { configured: boolean }  健康检查
// - POST { model, system, user, maxTokens, responseFormat } → { text } | { error }
// Key 从服务器环境变量 DEEPSEEK_API_KEY 读取，浏览器不接触。

export const config = { maxDuration: 60 }

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'

type Req = {
  method?: string
  body?: unknown
}
type Res = {
  status: (code: number) => Res
  json: (body: unknown) => void
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const key = process.env.DEEPSEEK_API_KEY

  if (req.method === 'GET') {
    res.status(200).json({ configured: Boolean(key) })
    return
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }
  if (!key) {
    res
      .status(500)
      .json({ error: '服务器还没配置 DEEPSEEK_API_KEY，请在 Vercel 环境变量里添加后重新部署。' })
    return
  }

  let payload: {
    model?: string
    system?: string
    user?: string
    maxTokens?: number
    responseFormat?: 'json' | 'text'
  }
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : ((req.body ?? {}) as never)
  } catch {
    res.status(400).json({ error: '请求格式不对' })
    return
  }

  // 只接受 DeepSeek 官方有效型号；其余（旧缓存里的 deepseek-v4-*、claude-* 等）一律回退，
  // 避免把不存在的型号发给 DeepSeek 导致报错或空返回。
  const requested = (payload.model ?? '').trim().toLowerCase()
  const model = requested === 'deepseek-reasoner' ? 'deepseek-reasoner' : 'deepseek-chat'

  const messages = [
    payload.system ? { role: 'system', content: payload.system } : null,
    { role: 'user', content: payload.user ?? '' },
  ].filter(Boolean)

  // 55s 主动中断，留出余量给平台返回，超时给出友好提示
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 55_000)

  let r: Awaited<ReturnType<typeof fetch>>
  try {
    r = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        max_tokens: payload.maxTokens ?? 1500,
        messages,
        ...(payload.responseFormat === 'json'
          ? { response_format: { type: 'json_object' } }
          : {}),
      }),
      signal: controller.signal,
    })
  } catch (e) {
    clearTimeout(timer)
    const aborted = e instanceof Error && e.name === 'AbortError'
    res
      .status(aborted ? 504 : 502)
      .json({
        error: aborted
          ? 'AI 生成超时了 🕐 试试「快速点评」（更短更快），或用 deepseek-chat 型号后重试。'
          : '连不上 DeepSeek 服务，请稍后再试。',
      })
    return
  }
  clearTimeout(timer)

  if (!r.ok) {
    let msg = ''
    try {
      const body = (await r.json()) as { error?: { message?: string } }
      msg = body?.error?.message || ''
    } catch {
      /* ignore */
    }
    if (r.status === 401) msg = 'DeepSeek API Key 不正确或已失效。'
    if (r.status === 402) msg = 'DeepSeek 账户余额不足，请充值后再试。'
    if (r.status === 429) msg = 'DeepSeek 有点忙（频率/额度限制），过一会儿再试。'
    res.status(r.status).json({ error: msg || `DeepSeek 调用失败（${r.status}）` })
    return
  }

  const data = (await r.json()) as {
    choices?: {
      finish_reason?: string
      message?: { content?: string; reasoning_content?: string }
    }[]
  }
  const choice = data?.choices?.[0]
  let text = (choice?.message?.content ?? '').trim()
  // deepseek-reasoner 有时把内容放 reasoning_content，或推理吃光 token 导致 content 为空
  if (!text) text = (choice?.message?.reasoning_content ?? '').trim()
  if (!text) {
    const fr = choice?.finish_reason ?? '未知'
    const hint =
      fr === 'length'
        ? '（生成被截断）试试「快速点评」，或在「我的」把模型换成 deepseek-chat。'
        : `（原因：${fr}）建议在「我的」把模型换成 deepseek-chat 再试。`
    res.status(502).json({ error: `AI 没有返回内容${hint}` })
    return
  }
  res.status(200).json({ text })
}
