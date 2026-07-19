import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Plus, Target } from 'lucide-react'
import { Mascot } from '@/components/Mascot'
import { Card, EmptyState, Spinner, StatTile } from '@/components/ui'
import { useSessions } from '@/lib/queries'
import { daysAgo, totals, weeklyProgress } from '@/lib/stats'
import { loadWeeklyGoal } from '@/lib/prefs'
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

  const t = sessions ? totals(sessions) : null
  const week = sessions ? weeklyProgress(sessions, loadWeeklyGoal()) : null
  const pct = week ? Math.min(100, (week.count / week.goal) * 100) : 0

  return (
    <div className="pb-4">
      {/* 顶部问候 */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <p className="text-sm text-ink-soft">{greeting()} 🐣</p>
          <h1 className="font-display text-[26px] font-semibold text-ink">今天也来练几杆吧</h1>
        </div>
        <Mascot mood={week?.done ? 'cheer' : 'happy'} size={72} />
      </div>

      {/* 周目标卡（正向、无断更负罪感）*/}
      {week && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 rounded-blob bg-gradient-to-br from-coral to-coral-soft p-4 text-white shadow-soft"
        >
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/25">
              <Target size={26} className="text-white" />
            </div>
            <div className="flex-1">
              <div className="font-display text-2xl font-semibold leading-none">
                本周 {week.count}/{week.goal} 次
              </div>
              <div className="mt-1 text-sm text-white/90">
                {week.done
                  ? '本周目标达成，太棒啦！🎉'
                  : `再练 ${week.remaining} 次就达标 · 高尔夫不必天天练，稳步就好`}
              </div>
            </div>
          </div>
          {/* 进度条 */}
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/30">
            <motion.div
              className="h-full rounded-full bg-white"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            />
          </div>
        </motion.div>
      )}

      {/* 统计 */}
      {t && (
        <div className="mt-3 flex gap-3">
          <StatTile value={t.days} label="练习天数" emoji="📅" accent="sage" />
          <StatTile value={t.sessions} label="总场次" emoji="🏌️" accent="sky" />
          <StatTile value={t.shots} label="累计杆数" emoji="⚪" accent="butter" />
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
        <h2 className="font-display text-lg font-semibold text-ink">练习记录</h2>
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
            const clubs = [...new Set(s.shots.map((e) => clubLabel(e.club)))]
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
                    <div className="font-bold text-coral-deep">{s.shots.length} 杆</div>
                    <div className="text-xs text-ink-soft">{clubs.length} 支球杆</div>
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
