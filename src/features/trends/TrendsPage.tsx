import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader, Spinner, StatTile, EmptyState } from '@/components/ui'
import { StreakCalendar } from './StreakCalendar'
import { useSessions } from '@/lib/queries'
import {
  aggregateByClub,
  clubGapping,
  clubTrend,
  currentStreak,
  recentVolume,
  totals,
  usedClubs,
} from '@/lib/stats'
import { CLUB_MAP, clubLabel } from '@/lib/domain'

const CORAL = '#F27E63'
const SAGE = '#5E9E75'
const GRID = '#FFE7D6'

export function TrendsPage() {
  const { data: sessions, isLoading } = useSessions()
  const clubs = useMemo(() => (sessions ? usedClubs(sessions) : []), [sessions])
  const [club, setClub] = useState<string | null>(null)
  const activeClub = club ?? clubs[0] ?? null

  if (isLoading) return <Spinner label="正在统计你的进步…" />
  if (!sessions || sessions.length === 0)
    return (
      <>
        <PageHeader title="趋势" emoji="📈" subtitle="记录多了，这里就会长出你的进步曲线" />
        <EmptyState
          mood="sleep"
          title="还没有数据可以看"
          subtitle="先去记录几次练习，趋势图就会出现啦～"
        />
      </>
    )

  const t = totals(sessions)
  const streak = currentStreak(sessions)
  const volume = recentVolume(sessions, 14)
  const trend = activeClub ? clubTrend(sessions, activeClub) : []
  const aggs = aggregateByClub(sessions)
  const gaps = clubGapping(sessions)

  return (
    <div className="pb-4">
      <PageHeader title="趋势" emoji="📈" subtitle="看看你一路以来的成长 🌱" />

      <div className="mt-2 flex gap-3">
        <StatTile value={`${streak}天`} label="连续打卡" emoji="🔥" accent="coral" />
        <StatTile value={t.days} label="练习天数" emoji="📅" accent="sage" />
        <StatTile value={t.shots} label="累计杆数" emoji="⚪" accent="butter" />
      </div>

      {/* 打卡日历 */}
      <h2 className="mb-2 mt-5 px-1 text-base font-bold text-ink">打卡日历</h2>
      <StreakCalendar sessions={sessions} />

      {/* 近 14 天杆量 */}
      <h2 className="mb-2 mt-5 px-1 text-base font-bold text-ink">近 14 天练球量</h2>
      <div className="card p-3">
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={volume} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9C8574' }} interval={1} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ borderRadius: 16, border: 'none', boxShadow: '0 8px 24px -12px rgba(242,126,99,.4)', fontSize: 12 }}
              formatter={(v) => [`${v} 杆`, '练球量']}
            />
            <Bar dataKey="shots" fill={CORAL} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* 单号杆趋势 */}
      <h2 className="mb-2 mt-5 px-1 text-base font-bold text-ink">号杆趋势</h2>
      <div className="mb-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {clubs.map((c) => (
          <button
            key={c}
            onClick={() => setClub(c)}
            className={`chip shrink-0 border-2 ${
              activeClub === c ? 'border-coral bg-coral text-white' : 'border-peach bg-white text-ink'
            }`}
          >
            {CLUB_MAP[c]?.emoji ?? '🏌️'} {clubLabel(c)}
          </button>
        ))}
      </div>

      <div className="card p-3">
        {trend.length < 2 ? (
          <p className="py-8 text-center text-sm text-ink-soft">
            {activeClub ? clubLabel(activeClub) : '这支杆'} 还需要更多次记录才能画出趋势～
          </p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trend} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 16, border: 'none', boxShadow: '0 8px 24px -12px rgba(242,126,99,.4)', fontSize: 12 }}
                />
                <Line type="monotone" dataKey="carry" name="平均 Carry (yd)" stroke={CORAL} strokeWidth={3} dot={{ r: 4, fill: CORAL }} connectNulls />
                <Line type="monotone" dataKey="total" name="平均总距 (yd)" stroke={SAGE} strokeWidth={3} strokeDasharray="5 4" dot={{ r: 4, fill: SAGE }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
            <div className="mt-2 flex justify-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1 text-ink-soft">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: CORAL }} /> 平均 Carry
              </span>
              <span className="flex items-center gap-1 text-ink-soft">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: SAGE }} /> 平均总距
              </span>
            </div>
          </>
        )}
      </div>

      {/* 号杆一览 */}
      <h2 className="mb-2 mt-5 px-1 text-base font-bold text-ink">各号杆一览</h2>
      <div className="space-y-2">
        {aggs.map((a) => (
          <div key={a.club} className="card p-3">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-soft/50 text-sm font-bold text-sage-deep">
                {clubLabel(a.club).replace(/\s/g, '')}
              </div>
              <div className="flex-1">
                <div className="text-sm font-bold text-ink">{clubLabel(a.club)}</div>
                <div className="text-xs text-ink-soft">{a.count} 杆</div>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
              {[
                { l: '均Carry', v: a.avgCarry != null ? `${a.avgCarry}` : '—' },
                { l: '最远', v: a.bestCarry != null ? `${a.bestCarry}` : '—' },
                { l: 'Smash', v: a.smash != null ? `${a.smash}` : '—' },
                { l: '稳定σ', v: a.carryStd != null ? `${a.carryStd}` : '—' },
              ].map((x) => (
                <div key={x.l} className="rounded-xl bg-peach/30 py-1.5">
                  <div className="text-sm font-bold text-ink">{x.v}</div>
                  <div className="text-[10px] text-ink-soft">{x.l}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 号杆间距 gapping */}
      {gaps.length > 0 && (
        <>
          <h2 className="mb-2 mt-5 px-1 text-base font-bold text-ink">
            号杆间距 <span className="text-xs font-normal text-ink-soft">理想 ~10–15yd</span>
          </h2>
          <div className="card space-y-1.5 p-3">
            {gaps.map((g) => {
              const tooClose = g.gap < 8
              const tooFar = g.gap > 18
              return (
                <div key={`${g.from}-${g.to}`} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0 text-ink">
                    {clubLabel(g.from)}→{clubLabel(g.to)}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-peach/40">
                    <div
                      className={`h-full rounded-full ${tooClose ? 'bg-butter' : tooFar ? 'bg-coral' : 'bg-sage'}`}
                      style={{ width: `${Math.min(100, (g.gap / 25) * 100)}%` }}
                    />
                  </div>
                  <span
                    className={`w-12 shrink-0 text-right font-bold ${
                      tooClose ? 'text-butter' : tooFar ? 'text-coral-deep' : 'text-sage-deep'
                    }`}
                  >
                    {g.gap}yd
                  </span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
