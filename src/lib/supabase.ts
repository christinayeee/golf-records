import { createClient } from '@supabase/supabase-js'

// 清洗 URL：去空格、去结尾斜杠；若误填了带路径的地址（如 .../rest/v1），只取源(origin)。
// 避免 supabase-js 拼接出 `//auth/v1/...` 之类的非法路径导致 “invalid path specified in request URL”。
function cleanUrl(raw?: string): string {
  if (!raw) return ''
  const trimmed = raw.trim().replace(/\/+$/, '')
  try {
    return new URL(trimmed).origin
  } catch {
    return trimmed
  }
}

const url = cleanUrl(import.meta.env.VITE_SUPABASE_URL)
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

// 是否已正确配置（缺失时 App 会显示引导提示，而不是白屏崩溃）
export const isSupabaseConfigured = Boolean(
  url && anonKey && url.startsWith('http') && !url.includes('your-project-ref'),
)

// 即使未配置也创建一个占位 client，避免 import 期崩溃；真正调用时才会失败
export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)
