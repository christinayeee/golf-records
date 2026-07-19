// AI 设置：只保存「模型选择」在本地（DeepSeek 的 Key 放在服务器端 Vercel 环境变量，前端不接触）。

export interface AiSettings {
  model: string
}

const KEY = 'birdie.ai.settings'

export const MODEL_OPTIONS = [
  {
    value: 'deepseek-v4-flash',
    label: 'DeepSeek V4 Flash',
    hint: '快、便宜，日常点评推荐',
  },
  {
    value: 'deepseek-v4-pro',
    label: 'DeepSeek V4 Pro',
    hint: '更强、分析更深，稍慢一些',
  },
] as const

export const DEFAULT_MODEL = 'deepseek-v4-flash'

// 只接受 deepseek 系列型号；旧版残留的 claude-* 等一律回退到默认，避免把非法型号发给 DeepSeek
function normalizeModel(m?: string): string {
  const v = (m ?? '').trim()
  return v.toLowerCase().startsWith('deepseek') ? v : DEFAULT_MODEL
}

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings>
      return { model: normalizeModel(parsed.model) }
    }
  } catch {
    /* ignore */
  }
  return { model: DEFAULT_MODEL }
}

export function saveAiSettings(s: AiSettings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}
