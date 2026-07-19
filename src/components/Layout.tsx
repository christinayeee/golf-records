import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BarChart3, Home, Sparkles, User } from 'lucide-react'

const TABS = [
  { to: '/', label: '记录', Icon: Home, end: true },
  { to: '/trends', label: '趋势', Icon: BarChart3, end: false },
  { to: '/coach', label: '教练', Icon: Sparkles, end: false },
  { to: '/me', label: '我的', Icon: User, end: false },
]

export function Layout() {
  const location = useLocation()
  // 全屏记录流不显示底部导航
  const hideNav = location.pathname.startsWith('/record')

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-cream">
      <main className={`px-4 ${hideNav ? '' : 'pb-28'} pt-2`}>
        <Outlet />
      </main>

      {!hideNav && (
        <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2">
          <div className="flex items-center justify-around rounded-blob bg-white/95 px-2 py-2 shadow-soft-lg backdrop-blur">
            {TABS.map(({ to, label, Icon, end }) => (
              <NavLink key={to} to={to} end={end} className="relative flex-1">
                {({ isActive }) => (
                  <motion.div
                    whileTap={{ scale: 0.85 }}
                    className="flex flex-col items-center gap-0.5 py-1"
                  >
                    {isActive && (
                      <motion.span
                        layoutId="tab-bubble"
                        className="absolute -top-0.5 h-11 w-14 rounded-pill bg-coral-soft/40"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <Icon
                      size={22}
                      className={`relative z-10 ${isActive ? 'text-coral-deep' : 'text-ink-soft'}`}
                      strokeWidth={2.4}
                    />
                    <span
                      className={`relative z-10 text-[11px] font-bold ${
                        isActive ? 'text-coral-deep' : 'text-ink-soft'
                      }`}
                    >
                      {label}
                    </span>
                  </motion.div>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
