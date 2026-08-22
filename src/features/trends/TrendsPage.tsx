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
import { format, parseISO } from 'date-fns'
import { PageHeader, Spinner, StatTile, EmptyState, SegTabs, InfoDot } from '@/components/ui'
import { StreakCalendar } from './StreakCalendar'
import { useSessions } from '@/lib/queries'
import { loadWeeklyGoal } from '@/lib/prefs'
import {
  aggregateByClub,
  clubGapping,
  clubTrend,
  mostTrackedClub,
  personalBests,
  recentVolume,
  totals,
  usedClubs,
  weeklyProgress,
} from '@/lib/stats'
import { CLUB_MAP, clubCode, clubLabel } from '@/lib/domain'

const CORAL = '#F27E63'
const SAGE = '#5E9E75'
const GRID = '#FFE7D6'
const TOOLTIP = {
  borderRadius: 16,
  border: 'none',
  boxShadow: '0 8px 24px -12px rgba(242,126,99,.4)',
  fontSize: 12,
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-6 px-1 font-display text-lg font-semibold text-ink">{children}</h2>
}

// 号杆短码徽章
function ClubBadge({ club }: { club: string }) {
  return (
    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-soft/50 text-sm font-bold text-sage-deep">
      {clubCode(club)}
    </div>
  )
}

export function TrendsPage() {
  const { data: sessions, isLoading } = useSessions()
  const clubs = useMemo(() => (sessions ? usedClubs(sessions) : []), [sessions])
  const defaultClub = useMemo(() => (sessions ? mostTrackedClub(sessions) : null), [sessions])
  const [club, setClub] = useState<string | null>(null)
  const [metric, setMetric] = useState<'dist' | 'stability'>('dist')
  const activeClub = club ?? defaultClub ?? clubs[0] ?? null

  if (isLoading) return <Spinner label="正在统计你的进步…" />
  if (!sessions || sessions.length === 0)
    return (
      <>
        <PageHeader title="趋势" subtitle="记录多了，这里就会长出你的进步曲线" />
        <EmptyState mood="sleep" title="还没有数据可以看" subtitle="先去记录几次练习，趋势图就会出现啦～" />
      </>
    )

  const t = totals(sessions)
  const week = weeklyProgress(sessions, loadWeeklyGoal())
  const volume = recentVolume(sessions, 14)
  const trend = activeClub ? clubTrend(sessions, activeClub) : []
  const aggs = aggregateByClub(sessions)
  const gaps = clubGapping(sessions)
  const pbs = personalBests(sessions)

  return (
    <div className="pb-4">
      <PageHeader title="趋势" subtitle="看看你一路以来的成长 🌱" />

      <div className="mt-2 flex gap-3">
        <StatTile value={`${week.count}/${week.goal}`} label="本周练习" emoji="🎯" accent="coral" />
        <StatTile value={t.days} label="练习天数" accent="sage" />
        <StatTile value={t.shots} label="累计杆数" accent="clay" />
      </div>

      {/* 个人纪录 */}
      {pbs.length > 0 && (
        <>
          <SectionTitle>🏅 个人纪录（最远距离）</SectionTitle>
          <div className="card divide-y divide-peach/60 p-1">
            {pbs.map((pb) => (
              <div key={pb.club} className="flex items-center gap-3 px-3 py-2.5">
                <ClubBadge club={pb.club} />
                <div className="flex-1">
                  <div className="text-sm font-bold text-ink">{clubLabel(pb.club)}</div>
                  <div className="text-xs text-ink-soft">{format(parseISO(pb.date), 'yyyy-M-d')}</div>
                </div>
                <div className="font-display text-2xl font-semibold text-coral-deep">
                  {pb.dist}
                  <span className="ml-0.5 font-rounded text-xs text-ink-soft">yd</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 打卡日历 */}
      <SectionTitle>打卡日历</SectionTitle>
      <StreakCalendar sessions={sessions} />

      {/* 号杆趋势（主角）*/}
      <SectionTitle>号杆趋势</SectionTitle>
      <div className="mb-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {clubs.map((c) => (
          <button
            key={c}
            onClick={() => setClub(c)}
            className={`chip shrink-0 whitespace-nowrap border-2 ${
              activeClub === c ? 'border-coral bg-coral text-white' : 'border-peach bg-white text-ink'
            }`}
          >
            {CLUB_MAP[c]?.emoji ?? '🏌️'} {clubLabel(c)}
          </button>
        ))}
      </div>

      <div className="card p-3">
        <SegTabs
          className="mb-3"
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'dist', label: '距离' },
            { value: 'stability', label: '稳定性' },
          ]}
        />
        {trend.length < 2 ? (
          <p className="py-8 text-center text-sm text-ink-soft">
            {activeClub ? clubLabel(activeClub) : '这支杆'} 还需要更多次记录才能画出趋势～
          </p>
        ) : metric === 'dist' ? (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trend} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={12} />
                <YAxis tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} domain={['dataMin - 10', 'dataMax + 10']} />
                <Tooltip contentStyle={TOOLTIP} />
                <Line type="monotone" dataKey="dist" name="平均总距 (yd)" stroke={CORAL} strokeWidth={3} dot={{ r: 4, fill: CORAL }} connectNulls />
                <Line type="monotone" dataKey="carry" name="平均 Carry (yd)" stroke={SAGE} strokeWidth={2.5} strokeDasharray="5 4" dot={{ r: 3, fill: SAGE }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
            <div className="mt-2 flex justify-center gap-4 text-xs font-semibold text-ink-soft">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CORAL }} /> 平均总距</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: SAGE }} /> 平均 Carry</span>
            </div>
          </>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trend} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP} formatter={(v) => [`±${v} yd`, '落点范围']} />
                <Line type="monotone" dataKey="std" name="落点范围 σ" stroke={SAGE} strokeWidth={3} dot={{ r: 4, fill: SAGE }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
            <p className="mt-1 text-center text-xs text-ink-soft">
              落点范围（±yd）越低越稳定，说明这支杆越来越集中 👍
            </p>
          </>
        )}
      </div>

      {/* 号杆一览 */}
      <div className="flex items-center gap-1.5">
        <SectionTitle>各号杆一览</SectionTitle>
        <InfoDot title="这些数字是什么意思？">
          <ul className="space-y-2">
            <li><b>均总距</b>：总距离（Carry + 滚动）的平均值——上球场真正跑多远看它。</li>
            <li><b>最远</b>：这支杆打出过的最远总距离。</li>
            <li><b>Smash</b>：球速 ÷ 杆速，衡量击球效率。一号木理想约 1.5，铁杆略低。越高说明能量传递越好。</li>
            <li><b>落点 ±σ</b>：落点范围，把每杆距离的波动换算成「大概 ± 多少码」，<b>越小越稳定</b>。</li>
          </ul>
        </InfoDot>
      </div>
      <div className="space-y-2">
        {aggs.map((a) => (
          <div key={a.club} className="card p-3">
            <div className="flex items-center gap-3">
              <ClubBadge club={a.club} />
              <div className="flex-1">
                <div className="text-sm font-bold text-ink">{clubLabel(a.club)}</div>
                <div className="text-xs text-ink-soft">{a.count} 杆</div>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
              {[
                { l: '均总距', v: a.avgTotal != null ? `${a.avgTotal}` : a.avgCarry != null ? `${a.avgCarry}` : '—' },
                { l: '最远', v: a.bestTotal != null ? `${a.bestTotal}` : a.bestCarry != null ? `${a.bestCarry}` : '—' },
                { l: 'Smash', v: a.smash != null ? `${a.smash}` : '—' },
                { l: '落点±yd', v: a.carryStd != null ? `±${a.carryStd}` : '—' },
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
          <SectionTitle>号杆间距</SectionTitle>
          <p className="-mt-1 mb-2 px-1 text-xs text-ink-soft">
            相邻两支杆的平均总距离差，理想区间约 <b className="text-sage-deep">10–15yd</b>（下图绿色带）。
          </p>
          <div className="card space-y-2.5 p-3">
            {gaps.map((g) => {
              const tooClose = g.gap < 8
              const tooFar = g.gap > 18
              const color = tooClose ? 'bg-mustard' : tooFar ? 'bg-coral' : 'bg-sage'
              const textColor = tooClose ? 'text-mustard' : tooFar ? 'text-coral-deep' : 'text-sage-deep'
              const MAX = 25
              return (
                <div key={`${g.from}-${g.to}`} className="flex items-center gap-2 text-sm">
                  <span className="w-16 shrink-0 whitespace-nowrap font-semibold text-ink">
                    {clubCode(g.from)}→{clubCode(g.to)}
                  </span>
                  <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-peach/40">
                    {/* 理想区间底纹 10–15 */}
                    <div
                      className="absolute inset-y-0 bg-sage/25"
                      style={{ left: `${(10 / MAX) * 100}%`, width: `${(5 / MAX) * 100}%` }}
                    />
                    <div
                      className={`absolute inset-y-0 left-0 rounded-full ${color}`}
                      style={{ width: `${Math.min(100, (g.gap / MAX) * 100)}%` }}
                    />
                  </div>
                  <span className={`w-12 shrink-0 text-right font-bold ${textColor}`}>{g.gap}yd</span>
                </div>
              )
            })}
            <div className="flex justify-center gap-3 pt-1 text-[11px] font-semibold text-ink-soft">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-mustard" />太近</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sage" />合适</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-coral" />太远</span>
            </div>
          </div>
        </>
      )}

      {/* 近 14 天练球量（次要）*/}
      <SectionTitle>近 14 天练球量</SectionTitle>
      <div className="card p-3">
        <ResponsiveContainer width="100%" height={130}>
          <BarChart data={volume} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9C8574' }} interval={1} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#9C8574' }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={TOOLTIP} formatter={(v) => [`${v} 杆`, '练球量']} />
            <Bar dataKey="shots" fill="#E5B25D" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <p className="mt-1 text-center text-xs text-ink-soft">量只是参考，上面的「距离/稳定性」趋势才更能看出进步 🌱</p>
      </div>
    </div>
  )
}
