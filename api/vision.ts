// Vercel Edge Function：图片识别（Google Gemini 视觉）。可选能力——
// 仅当配置了环境变量 GEMINI_API_KEY 才启用；否则前端回退到端侧 OCR。
// - GET  → { configured: boolean }
// - POST { image(base64,无 data: 前缀), mime, prompt } → { text }（JSON 字符串）| { error }

export const config = { runtime: 'edge' }

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

export default async function handler(req: Request): Promise<Response> {
  const key = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.GEMINI_API_KEY
  const model =
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
      ?.GEMINI_MODEL || 'gemini-2.0-flash'

  if (req.method === 'GET') return json({ configured: Boolean(key) })
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)
  if (!key) return json({ error: '服务器未配置 GEMINI_API_KEY（图片识别未启用）' }, 500)

  let payload: { image?: string; mime?: string; prompt?: string }
  try {
    payload = await req.json()
  } catch {
    return json({ error: '请求格式不对' }, 400)
  }
  if (!payload.image) return json({ error: '没有收到图片' }, 400)

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: payload.prompt ?? '请抽取图片中所有每一杆的高尔夫数据，输出 JSON。' },
              { inline_data: { mime_type: payload.mime || 'image/jpeg', data: payload.image } },
            ],
          },
        ],
        generationConfig: { response_mime_type: 'application/json', temperature: 0 },
      }),
    })
  } catch {
    return json({ error: '连不上视觉服务，请稍后再试。' }, 502)
  }

  if (!res.ok) {
    let msg = ''
    try {
      const b = (await res.json()) as { error?: { message?: string } }
      msg = b?.error?.message || ''
    } catch {
      /* ignore */
    }
    return json({ error: msg || `图片识别失败（${res.status}）` }, res.status)
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text.trim()) return json({ error: '视觉模型没有读出内容，换一张更清晰的图试试。' }, 502)
  return json({ text })
}
