import { Suspense } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, Home, Sparkles, User } from 'lucide-react'
import GooeyDock from '@/components/ui/gooey-dock'
import { Spinner } from '@/components/ui'

const TABS = [
  { to: '/', label: '记录', icon: Home, match: (p: string) => p === '/' || p.startsWith('/session') },
  { to: '/trends', label: '趋势', icon: BarChart3, match: (p: string) => p.startsWith('/trends') },
  { to: '/coach', label: '教练', icon: Sparkles, match: (p: string) => p.startsWith('/coach') },
  { to: '/me', label: '我的', icon: User, match: (p: string) => p.startsWith('/me') },
]

export function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  // 全屏记录流不显示底部导航
  const hideNav = location.pathname.startsWith('/record')

  const activeIndex = Math.max(
    0,
    TABS.findIndex((t) => t.match(location.pathname)),
  )

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-cream">
      <main className={`px-4 ${hideNav ? '' : 'pb-28'} pt-2`}>
        {/* Suspense 放在导航内部，切 tab 时底部 GooeyDock 保持挂载（gooey 动画不中断） */}
        <Suspense
          fallback={
            <div className="grid min-h-[60vh] place-items-center">
              <Spinner />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      {!hideNav && (
        <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2">
          <div className="rounded-blob bg-white/95 px-2 py-2 shadow-soft-lg backdrop-blur">
            <GooeyDock
              activeIndex={activeIndex}
              items={TABS.map((t) => ({
                icon: t.icon,
                label: t.label,
                onClick: () => navigate(t.to),
              }))}
            />
          </div>
        </nav>
      )}
    </div>
  )
}
