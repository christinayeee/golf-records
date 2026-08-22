// Vercel Edge Function：图片识别（视觉模型）。可选能力——
// 配了 ZHIPU_API_KEY（智谱 GLM-4V，优先）或 GEMINI_API_KEY（Google）才启用；都没配则前端回退端侧 OCR。
// - GET  → { configured: boolean }
// - POST { image(base64,无 data: 前缀), mime, prompt } → { text }（JSON 字符串）| { error }

export const config = { runtime: 'edge' }

function env(name: string): string | undefined {
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[
    name
  ]
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

// 智谱 GLM-4V（OpenAI 兼容格式）
async function callZhipu(
  key: string,
  image: string,
  prompt: string,
): Promise<{ text?: string; error?: string; status?: number }> {
  const model = env('ZHIPU_MODEL') || 'glm-4v-flash'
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
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  return { text: data?.choices?.[0]?.message?.content ?? '' }
}

// Google Gemini
async function callGemini(
  key: string,
  image: string,
  mime: string,
  prompt: string,
): Promise<{ text?: string; error?: string; status?: number }> {
  const model = env('GEMINI_MODEL') || 'gemini-2.0-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: image } }],
        },
      ],
      generationConfig: { response_mime_type: 'application/json', temperature: 0 },
    }),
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

export default async function handler(req: Request): Promise<Response> {
  const zhipu = env('ZHIPU_API_KEY')
  const gemini = env('GEMINI_API_KEY')

  if (req.method === 'GET') return json({ configured: Boolean(zhipu || gemini) })
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)
  if (!zhipu && !gemini)
    return json({ error: '服务器未配置视觉模型（ZHIPU_API_KEY 或 GEMINI_API_KEY），图片识别未启用' }, 500)

  let payload: { image?: string; mime?: string; prompt?: string }
  try {
    payload = await req.json()
  } catch {
    return json({ error: '请求格式不对' }, 400)
  }
  if (!payload.image) return json({ error: '没有收到图片' }, 400)

  const mime = payload.mime || 'image/jpeg'
  const prompt = payload.prompt ?? '请抽取图片中所有每一杆的高尔夫数据，输出 JSON。'

  let out
  try {
    out = zhipu
      ? await callZhipu(zhipu, payload.image, prompt)
      : await callGemini(gemini as string, payload.image, mime, prompt)
  } catch {
    return json({ error: '连不上视觉服务，请稍后再试。' }, 502)
  }

  if (out.error) return json({ error: out.error }, out.status || 502)
  if (!out.text?.trim()) return json({ error: '视觉模型没有读出内容，换一张更清晰的图试试。' }, 502)
  return json({ text: out.text })
}
