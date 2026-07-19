// AI 设置：只保存「模型选择」在本地（DeepSeek 的 Key 放在服务器端 Vercel 环境变量，前端不接触）。

export interface AiSettings {
  model: string
}

const KEY = 'birdie.ai.settings'

export const MODEL_OPTIONS = [
  {
    value: 'deepseek-chat',
    label: 'DeepSeek Chat (V3)',
    hint: '通用、快、便宜，日常点评推荐',
  },
  {
    value: 'deepseek-reasoner',
    label: 'DeepSeek Reasoner (R1)',
    hint: '推理更强、分析更深，稍慢一些',
  },
] as const

export const DEFAULT_MODEL = 'deepseek-chat'

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings>
      return { model: parsed.model || DEFAULT_MODEL }
    }
  } catch {
    /* ignore */
  }
  return { model: DEFAULT_MODEL }
}

export function saveAiSettings(s: AiSettings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}
