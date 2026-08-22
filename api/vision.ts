// Vercel Serverless Function（Node）：图片识别（视觉模型）。可选能力——
// 配了 ZHIPU_API_KEY（智谱 GLM-4V，优先）或 GEMINI_API_KEY（Google）才启用；都没配则前端回退端侧 OCR。
// Node runtime + maxDuration 60，避免 Edge 网关过早 504。
// - GET  → { configured: boolean }
// - POST { image(base64,无 data: 前缀), mime, prompt } → { text } | { error }

export const config = { maxDuration: 60 }

type Req = { method?: string; body?: unknown }
type Res = { status: (code: number) => Res; json: (body: unknown) => void }

type Out = { text?: string; error?: string; status?: number }

async function callZhipu(key: string, image: string, prompt: string, signal: AbortSignal): Promise<Out> {
  const model = process.env.ZHIPU_MODEL || 'glm-4v-flash'
  const res = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            // 智谱 GLM-4V 接收「纯 base64 字符串」（不带 data: 前缀）
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ],
    }),
    signal,
  })
  if (!res.ok) {
    let msg = ''
    try {
      const b = (await res.json()) as { error?: { message?: string } }
      msg = b?.error?.message || ''
    } catch {
      /* ignore */
    }
    return { error: msg || `智谱识别失败（${res.status}）`, status: res.status }
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  return { text: data?.choices?.[0]?.message?.content ?? '' }
}

async function callGemini(
  key: string,
  image: string,
  mime: string,
  prompt: string,
  signal: AbortSignal,
): Promise<Out> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: image } }] }],
      generationConfig: { response_mime_type: 'application/json', temperature: 0 },
    }),
    signal,
  })
  if (!res.ok) {
    let msg = ''
    try {
      const b = (await res.json()) as { error?: { message?: string } }
      msg = b?.error?.message || ''
    } catch {
      /* ignore */
    }
    return { error: msg || `图片识别失败（${res.status}）`, status: res.status }
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  return { text }
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const zhipu = process.env.ZHIPU_API_KEY
  const gemini = process.env.GEMINI_API_KEY

  if (req.method === 'GET') {
    res.status(200).json({ configured: Boolean(zhipu || gemini) })
    return
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }
  if (!zhipu && !gemini) {
    res
      .status(500)
      .json({ error: '服务器未配置视觉模型（ZHIPU_API_KEY 或 GEMINI_API_KEY），图片识别未启用' })
    return
  }

  let payload: { image?: string; mime?: string; prompt?: string }
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : ((req.body ?? {}) as never)
  } catch {
    res.status(400).json({ error: '请求格式不对' })
    return
  }
  if (!payload.image) {
    res.status(400).json({ error: '没有收到图片' })
    return
  }

  const mime = payload.mime || 'image/jpeg'
  const prompt = payload.prompt ?? '请抽取图片中所有每一杆的高尔夫数据，输出 JSON。'

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 55_000)
  let out: Out
  try {
    out = zhipu
      ? await callZhipu(zhipu, payload.image, prompt, controller.signal)
      : await callGemini(gemini as string, payload.image, mime, prompt, controller.signal)
  } catch (e) {
    clearTimeout(timer)
    const aborted = e instanceof Error && e.name === 'AbortError'
    res
      .status(aborted ? 504 : 502)
      .json({ error: aborted ? '图片识别超时了，换张更清晰/更小的图再试。' : '连不上视觉服务，请稍后再试。' })
    return
  }
  clearTimeout(timer)

  if (out.error) {
    res.status(out.status || 502).json({ error: out.error })
    return
  }
  if (!out.text?.trim()) {
    res.status(502).json({ error: '视觉模型没有读出内容，换一张更清晰的图试试。' })
    return
  }
  res.status(200).json({ text: out.text })
}
