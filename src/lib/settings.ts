// AI 设置：保存在本地 localStorage（Claude API Key 不上云，最私密）

export interface AiSettings {
  apiKey: string
  model: string
}

const KEY = 'birdie.ai.settings'

export const MODEL_OPTIONS = [
  {
    value: 'claude-opus-4-8',
    label: 'Claude Opus 4.8',
    hint: '最聪明的教练，分析最细致（成本略高）',
  },
  {
    value: 'claude-sonnet-5',
    label: 'Claude Sonnet 5',
    hint: '聪明又均衡，日常点评推荐',
  },
  {
    value: 'claude-haiku-4-5-20251001',
    label: 'Claude Haiku 4.5',
    hint: '又快又省，轻量点评够用',
  },
] as const

export const DEFAULT_MODEL = 'claude-sonnet-5'

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings>
      return {
        apiKey: parsed.apiKey ?? '',
        model: parsed.model || DEFAULT_MODEL,
      }
    }
  } catch {
    /* ignore */
  }
  return { apiKey: '', model: DEFAULT_MODEL }
}

export function saveAiSettings(s: AiSettings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}

export function hasApiKey(): boolean {
  return loadAiSettings().apiKey.trim().length > 0
}
