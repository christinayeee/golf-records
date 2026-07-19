import { useMemo, useState } from 'react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  endOfWeek,
} from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { motion } from 'framer-motion'
import type { SessionWithEntries } from '@/lib/domain'
import { practiceDays } from '@/lib/stats'

const WEEK = ['一', '二', '三', '四', '五', '六', '日']
const STAMPS = ['🌸', '🌼', '⭐', '🏌️', '🎯']

export function StreakCalendar({ sessions }: { sessions: SessionWithEntries[] }) {
  const [month, setMonth] = useState(startOfMonth(new Date()))
  const days = useMemo(() => practiceDays(sessions), [sessions])

  const grid = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [month])

  function stampFor(d: Date): string {
    // 依据日期稳定地选一个可爱印章
    return STAMPS[d.getDate() % STAMPS.length]
  }

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          onClick={() => setMonth(addMonths(month, -1))}
          className="grid h-8 w-8 place-items-center rounded-pill bg-peach/50 active:scale-90"
        >
          <ChevronLeft size={18} className="text-ink" />
        </button>
        <span className="font-bold text-ink">{format(month, 'yyyy年 M月')}</span>
        <button
          onClick={() => setMonth(addMonths(month, 1))}
          className="grid h-8 w-8 place-items-center rounded-pill bg-peach/50 active:scale-90"
        >
          <ChevronRight size={18} className="text-ink" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 text-center text-xs font-semibold text-ink-soft">
        {WEEK.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {grid.map((d) => {
          const inMonth = isSameMonth(d, month)
          const practiced = days.has(format(d, 'yyyy-MM-dd'))
          const today = isToday(d)
          return (
            <div
              key={d.toISOString()}
              className={`relative flex aspect-square items-center justify-center rounded-2xl text-sm ${
                today ? 'ring-2 ring-coral' : ''
              } ${
                practiced
                  ? 'bg-coral-soft/40'
                  : inMonth
                    ? 'bg-cream'
                    : 'bg-transparent'
              }`}
            >
              {practiced ? (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                  className="text-lg"
                >
                  {stampFor(d)}
                </motion.span>
              ) : (
                <span
                  className={`${inMonth ? 'text-ink-soft' : 'text-ink-soft/30'}`}
                >
                  {format(d, 'd')}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// 供其它组件复用：判断今天是否已练
export function practicedToday(sessions: SessionWithEntries[]): boolean {
  return sessions.some((s) => isSameDay(new Date(s.played_at), new Date()))
}
