// AI 设置：只保存「模型选择」在本地（DeepSeek 的 Key 放在服务器端 Vercel 环境变量，前端不接触）。

export interface AiSettings {
  model: string
}

const KEY = 'birdie.ai.settings'

export const MODEL_OPTIONS = [
  {
    value: 'deepseek-chat',
    label: 'DeepSeek Chat',
    hint: '快、稳，日常点评推荐',
  },
  {
    value: 'deepseek-reasoner',
    label: 'DeepSeek Reasoner',
    hint: '推理更深，但较慢（深度分析可能偏久）',
  },
] as const

export const DEFAULT_MODEL = 'deepseek-chat'

// 只接受 DeepSeek 官方有效型号；旧版残留（deepseek-v4-*、claude-* 等）一律回退到默认，
// 避免把不存在的型号发给 DeepSeek 导致报错或空返回。
const KNOWN_MODELS = new Set(['deepseek-chat', 'deepseek-reasoner'])
function normalizeModel(m?: string): string {
  const v = (m ?? '').trim().toLowerCase()
  return KNOWN_MODELS.has(v) ? v : DEFAULT_MODEL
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
