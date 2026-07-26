import { useEffect, useRef, useState } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { upsertMyProfile } from '@/lib/db'

export interface AuthState {
  loading: boolean
  session: AuthSession | null
  userId: string | null
  email: string | null
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [loading, setLoading] = useState(true)
  const upserted = useRef<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // 登录后把自己的 profile（邮箱）写入，供好友按邮箱搜索；每个用户只做一次
  useEffect(() => {
    const uid = session?.user.id
    if (uid && upserted.current !== uid) {
      upserted.current = uid
      upsertMyProfile(session?.user.email ?? null).catch(() => {})
    }
  }, [session])

  return {
    loading,
    session,
    userId: session?.user.id ?? null,
    email: session?.user.email ?? null,
  }
}
