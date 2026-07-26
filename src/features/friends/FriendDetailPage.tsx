import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Card, Spinner, StatTile, EmptyState } from '@/components/ui'
import { Mascot } from '@/components/Mascot'
import { useFriendSessions, useProfile } from '@/lib/queries'
import { aggregateByClub, totals } from '@/lib/stats'
import { clubCode, clubLabel, MOOD_MAP } from '@/lib/domain'

export function FriendDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: profile } = useProfile(id)
  const { data: sessions, isLoading } = useFriendSessions(id)

  const who = profile?.display_name || profile?.email || '球友'
  const t = sessions ? totals(sessions) : null
  const aggs = sessions ? aggregateByClub(sessions) : []

  return (
    <div className="pb-6">
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() => navigate(-1)}
          className="grid h-10 w-10 place-items-center rounded-pill bg-white shadow-soft active:scale-90"
        >
          <ArrowLeft size={20} className="text-ink" />
        </button>
        <div className="flex items-center gap-2">
          <Mascot mood="happy" size={44} float={false} />
          <div>
            <h1 className="font-display text-xl font-semibold leading-tight text-ink">{who}</h1>
            <p className="text-xs text-ink-soft">好友的练球记录（只读）</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !sessions || sessions.length === 0 ? (
        <EmptyState mood="sleep" title="TA 还没有记录" subtitle="等 TA 记录几次练习后再来看看～" />
      ) : (
        <>
          {t && (
            <div className="mt-3 flex gap-3">
              <StatTile value={t.days} label="练习天数" accent="sage" />
              <StatTile value={t.sessions} label="总场次" accent="sky" />
              <StatTile value={t.shots} label="累计杆数" accent="clay" />
            </div>
          )}

          {aggs.length > 0 && (
            <>
              <h2 className="mb-2 mt-6 px-1 font-display text-lg font-semibold text-ink">各号杆一览</h2>
              <div className="space-y-2">
                {aggs.map((a) => (
                  <div key={a.club} className="card flex items-center gap-3 p-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-soft/50 text-sm font-bold text-sage-deep">
                      {clubCode(a.club)}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-bold text-ink">{clubLabel(a.club)}</div>
                      <div className="text-xs text-ink-soft">{a.count} 杆</div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-lg font-semibold text-coral-deep">
                        {a.avgCarry != null ? `${a.avgCarry}` : '—'}
                        <span className="ml-0.5 font-rounded text-xs text-ink-soft">yd</span>
                      </div>
                      <div className="text-[11px] text-ink-soft">均 Carry</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <h2 className="mb-2 mt-6 px-1 font-display text-lg font-semibold text-ink">练习记录</h2>
          <div className="space-y-3">
            {sessions.map((s) => {
              const clubs = [...new Set(s.shots.map((e) => clubLabel(e.club)))]
              return (
                <Card key={s.id}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{s.mood ? (MOOD_MAP[s.mood]?.emoji ?? '🏌️') : '🏌️'}</span>
                      <div>
                        <div className="font-bold text-ink">
                          {format(parseISO(s.played_at), 'M月d日 HH:mm')}
                          {s.weather && <span className="ml-1">{s.weather}</span>}
                        </div>
                        {s.location && <div className="text-xs text-ink-soft">{s.location}</div>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-coral-deep">{s.shots.length} 杆</div>
                      <div className="text-xs text-ink-soft">{clubs.length} 支球杆</div>
                    </div>
                  </div>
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
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
