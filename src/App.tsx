import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { Spinner } from '@/components/ui'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useAuth } from '@/features/auth/useAuth'
import { AuthPage } from '@/features/auth/AuthPage'
import { SetupNeeded } from '@/features/auth/SetupNeeded'
import { HomePage } from '@/features/home/HomePage'
import { RecordPage } from '@/features/session/RecordPage'
import { SessionDetailPage } from '@/features/session/SessionDetailPage'

// 图表较重，按需加载，减小首屏体积
const TrendsPage = lazy(() =>
  import('@/features/trends/TrendsPage').then((m) => ({ default: m.TrendsPage })),
)
const CoachPage = lazy(() =>
  import('@/features/coach/CoachPage').then((m) => ({ default: m.CoachPage })),
)
const MePage = lazy(() =>
  import('@/features/me/MePage').then((m) => ({ default: m.MePage })),
)
const FriendsPage = lazy(() =>
  import('@/features/friends/FriendsPage').then((m) => ({ default: m.FriendsPage })),
)
const FriendDetailPage = lazy(() =>
  import('@/features/friends/FriendDetailPage').then((m) => ({ default: m.FriendDetailPage })),
)
const SessionEditPage = lazy(() =>
  import('@/features/session/SessionEditPage').then((m) => ({ default: m.SessionEditPage })),
)

export default function App() {
  const { loading, session } = useAuth()

  if (!isSupabaseConfigured) return <SetupNeeded />

  if (loading)
    return (
      <div className="grid min-h-dvh place-items-center bg-cream">
        <Spinner label="Birdie 醒来中…" />
      </div>
    )

  if (!session) return <AuthPage />

  // 注意：Suspense 边界放在 Layout 内部（包住 Outlet），这样切换 tab 时底部
  // GooeyDock 始终挂载、gooey 过渡动画不会因懒加载而中断。
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/record" element={<RecordPage />} />
        <Route path="/session/:id" element={<SessionDetailPage />} />
        <Route path="/session/:id/edit" element={<SessionEditPage />} />
        <Route path="/trends" element={<TrendsPage />} />
        <Route path="/coach" element={<CoachPage />} />
        <Route path="/me" element={<MePage />} />
        <Route path="/friends" element={<FriendsPage />} />
        <Route path="/friend/:id" element={<FriendDetailPage />} />
      </Route>
    </Routes>
  )
}
