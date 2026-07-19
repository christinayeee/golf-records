import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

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
