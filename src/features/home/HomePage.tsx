import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Flame, Plus } from 'lucide-react'
import { Mascot } from '@/components/Mascot'
import { Card, EmptyState, Spinner, StatTile } from '@/components/ui'
import { useSessions } from '@/lib/queries'
import { currentStreak, daysAgo, totals } from '@/lib/stats'
import { MOOD_MAP, clubLabel } from '@/lib/domain'
import { format, parseISO } from 'date-fns'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 6) return '夜猫子好呀'
  if (h < 11) return '早上好呀'
  if (h < 14) return '中午好呀'
  if (h < 18) return '下午好呀'
  return '晚上好呀'
}

function agoLabel(iso: string): string {
  const d = daysAgo(iso)
  if (d === 0) return '今天'
  if (d === 1) return '昨天'
  if (d < 7) return `${d} 天前`
  return format(parseISO(iso), 'M月d日')
}

export function HomePage() {
  const navigate = useNavigate()
  const { data: sessions, isLoading } = useSessions()

  const streak = sessions ? currentStreak(sessions) : 0
  const t = sessions ? totals(sessions) : null

  return (
    <div className="pb-4">
      {/* 顶部问候 */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <p className="text-sm text-ink-soft">{greeting()} 🐣</p>
          <h1 className="text-2xl font-bold text-ink">今天也来练几杆吧</h1>
        </div>
        <Mascot mood={streak > 0 ? 'happy' : 'wave'} size={72} />
      </div>

      {/* streak 卡片 */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-3 flex items-center gap-3 rounded-blob bg-gradient-to-r from-coral to-coral-soft p-4 text-white shadow-soft"
      >
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/25">
          <Flame size={30} className="text-white" />
        </div>
        <div className="flex-1">
          <div className="text-2xl font-bold">
            {streak} 天<span className="ml-1 text-sm font-semibold">连续打卡</span>
          </div>
          <div className="text-sm text-white/90">
            {streak > 0 ? '保持住，别断更啦！' : '今天开始，点亮第一天 ✨'}
          </div>
        </div>
      </motion.div>

      {/* 统计 */}
      {t && (
        <div className="mt-3 flex gap-3">
          <StatTile value={t.days} label="练习天数" emoji="📅" accent="sage" />
          <StatTile value={t.sessions} label="总场次" emoji="🏌️" accent="sky" />
          <StatTile value={t.balls} label="累计球数" emoji="⚪" accent="butter" />
        </div>
      )}

      {/* 记录按钮 */}
      <button
        onClick={() => navigate('/record')}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-blob bg-coral py-5 text-lg font-bold text-white shadow-soft-lg active:scale-95 transition-transform"
      >
        <Plus size={24} strokeWidth={2.6} /> 记录本次练习
      </button>

      {/* 历史 */}
      <div className="mb-2 mt-6 flex items-center justify-between px-1">
        <h2 className="text-base font-bold text-ink">练习记录</h2>
        {sessions && sessions.length > 0 && (
          <span className="text-sm text-ink-soft">{sessions.length} 次</span>
        )}
      </div>

      {isLoading ? (
        <Spinner label="正在把记录取回来…" />
      ) : !sessions || sessions.length === 0 ? (
        <EmptyState
          mood="wave"
          title="还没有记录哦"
          subtitle="记录第一次练习，开启你的进步之旅吧！"
          action={
            <Link to="/record" className="btn-primary inline-block">
              去记录第一次 ✨
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const clubs = [...new Set(s.club_entries.map((e) => clubLabel(e.club)))]
            return (
              <Card key={s.id} onClick={() => navigate(`/session/${s.id}`)}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">
                      {s.mood ? MOOD_MAP[s.mood]?.emoji ?? '🏌️' : '🏌️'}
                    </span>
                    <div>
                      <div className="font-bold text-ink">
                        {agoLabel(s.played_at)}
                        {s.weather && <span className="ml-1">{s.weather}</span>}
                      </div>
                      <div className="text-xs text-ink-soft">
                        {format(parseISO(s.played_at), 'HH:mm')}
                        {s.location && ` · ${s.location}`}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-coral-deep">
                      {s.total_balls ?? 0} 球
                    </div>
                    <div className="text-xs text-ink-soft">
                      {s.club_entries.length} 支杆
                    </div>
                  </div>
                </div>
                {s.focus && (
                  <div className="mt-2 rounded-xl bg-butter/30 px-3 py-1.5 text-xs font-semibold text-ink">
                    🎯 {s.focus}
                  </div>
                )}
                {clubs.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {clubs.slice(0, 6).map((c) => (
                      <span
                        key={c}
                        className="rounded-pill bg-sage-soft/50 px-2.5 py-0.5 text-xs font-semibold text-sage-deep"
                      >
                        {c}
                      </span>
                    ))}
                    {clubs.length > 6 && (
                      <span className="text-xs text-ink-soft">+{clubs.length - 6}</span>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
