// 把逐杆(shot)数据组织成给 AI 教练的文字 prompt（以每支杆的汇总统计为主，省 token 且更专业）
import { clubLabel, flightLabel, MOOD_MAP, type SessionWithShots } from './domain'
import {
  aggregateByClub,
  aggregateSessionByClub,
  clubGapping,
  type ClubAgg,
} from './stats'
import { format } from 'date-fns'

function fmt(n: number | null, unit = ''): string {
  return n == null ? '—' : `${n}${unit}`
}

function aggLine(a: ClubAgg): string {
  const parts = [
    `${clubLabel(a.club)}：${a.count} 杆`,
    `平均Carry ${fmt(a.avgCarry, 'yd')}`,
    `最远 ${fmt(a.bestCarry, 'yd')}`,
    `平均总距 ${fmt(a.avgTotal, 'yd')}`,
    `球速 ${fmt(a.avgBallSpeed, 'mph')}`,
    `杆速 ${fmt(a.avgClubSpeed, 'mph')}`,
    `Smash ${fmt(a.smash)}`,
    `Carry离散(标准差) ${fmt(a.carryStd, 'yd')}`,
    `方向偏移均值 ${fmt(a.avgSide, '°')}(负左正右)`,
  ]
  return '- ' + parts.join('，')
}

function flightDist(session: SessionWithShots, club: string): string {
  const counts = new Map<string, number>()
  for (const s of session.shots)
    if (s.club === club && s.ball_flight)
      counts.set(s.ball_flight, (counts.get(s.ball_flight) ?? 0) + 1)
  if (!counts.size) return ''
  return (
    '（球路分布：' +
    [...counts.entries()].map(([k, v]) => `${flightLabel(k)}×${v}`).join('，') +
    '）'
  )
}

export function buildSinglePrompt(session: SessionWithShots): string {
  const aggs = aggregateSessionByClub(session)
  const meta: string[] = []
  if (session.location) meta.push(`地点：${session.location}`)
  if (session.duration_min) meta.push(`时长：${session.duration_min} 分钟`)
  if (session.mood) meta.push(`心情：${MOOD_MAP[session.mood]?.label ?? session.mood}`)
  if (session.focus) meta.push(`本次主题：${session.focus}`)

  const clubBlocks = aggs
    .map((a) => aggLine(a) + ' ' + flightDist(session, a.club))
    .join('\n')

  const notes: string[] = []
  if (session.highlight) notes.push(`亮点：${session.highlight}`)
  if (session.improve) notes.push(`想改进：${session.improve}`)

  return [
    `这是我一次练习场的弹道仪数据（单位：距离 yd，速度 mph，角度 度）。`,
    `【${format(new Date(session.played_at), 'yyyy-MM-dd HH:mm')}】${meta.join(' · ')}`,
    '',
    '各号杆汇总：',
    clubBlocks,
    '',
    notes.length ? notes.join('；') : '',
    '',
    '请做教练点评：1）今天的亮点（具体到号杆/Smash/方向）；2）最该改进的 1-2 点（结合 Smash 效率、起飞条件、方向离散或稳定性）；' +
      '3）下次能立刻上手的 1-2 个小练习(drill)，说明怎么做、练几组。控制在 300 字内，语气温暖。',
  ]
    .filter((l) => l !== '')
    .join('\n')
}

export function buildTrendPrompt(sessions: SessionWithShots[]): string {
  const overall = aggregateByClub(sessions)
  const overallBlock = overall.map(aggLine).join('\n')

  const gaps = clubGapping(sessions)
  const gapBlock = gaps.length
    ? gaps
        .map(
          (g) =>
            `- ${clubLabel(g.from)}(${g.fromCarry}yd) → ${clubLabel(g.to)}(${g.toCarry}yd)：间距 ${g.gap}yd`,
        )
        .join('\n')
    : '（号杆数量不足，暂无间距数据）'

  // 每次练习按号杆的平均 Carry，观察随时间变化
  const perSession = [...sessions]
    .sort((a, b) => +new Date(a.played_at) - +new Date(b.played_at))
    .map((s) => {
      const aggs = aggregateSessionByClub(s)
      const line = aggs
        .map((a) => `${clubLabel(a.club)} ${a.avgCarry ?? '—'}yd/Smash${a.smash ?? '—'}`)
        .join('，')
      return `- ${format(new Date(s.played_at), 'MM-dd')}（${s.shots.length}杆）：${line}`
    })
    .join('\n')

  return [
    `以下是我最近 ${sessions.length} 次练习场的弹道仪数据汇总（距离 yd，速度 mph，角度 度）。`,
    '请像我的私人教练一样做综合趋势分析。',
    '',
    '一、总体各号杆表现（全部数据汇总）：',
    overallBlock,
    '',
    '二、号杆间距（gapping，理想相邻间距约 10-15yd）：',
    gapBlock,
    '',
    '三、逐次平均 Carry / Smash 变化：',
    perSession,
    '',
    '请分小节输出：',
    '1）📈 趋势解读：距离、Smash 效率、稳定性(Carry 离散)、方向一致性随时间怎么变化；',
    '2）💪 优势：数据里看得出的强项；',
    '3）🎯 最该改进：按优先级 2-3 点，结合 Smash/起飞/方向/gapping 说明原因；',
    '4）🏌️ 训练计划：下阶段 2-3 周可执行的练习安排（含具体 drill 和量化目标）。',
    '用中文，条理清晰，鼓励但不敷衍。',
  ].join('\n')
}
