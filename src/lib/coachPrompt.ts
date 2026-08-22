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
    `平均总距 ${fmt(a.avgTotal, 'yd')}`,
    `最远总距 ${fmt(a.bestTotal, 'yd')}`,
    `平均Carry ${fmt(a.avgCarry, 'yd')}`,
    `球速 ${fmt(a.avgBallSpeed, 'mph')}`,
    `杆速 ${fmt(a.avgClubSpeed, 'mph')}`,
    `Smash ${fmt(a.smash)}`,
    `落点离散σ ${fmt(a.carryStd, 'yd')}`,
    `方向偏移均值 ${fmt(a.avgSide, '°')}(负左正右)`,
  ]
  if (a.avgBackSpin != null) parts.push(`平均倒旋 ${a.avgBackSpin}rpm`)
  if (a.avgSideSpin != null) parts.push(`平均侧旋 ${a.avgSideSpin}rpm(负左正右)`)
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

// 统一的输出格式与置信度要求
const TLDR_RULE =
  '输出格式（务必遵守）：先写「今天最该练的 3 件事」（最多 3 条，每条一句话、可立刻执行，用 - 列表）；' +
  '然后单独一行写 `===`；`===` 之后再写详细分析。'

function confidenceRule(sampleNote: string): string {
  return (
    `数据量说明：${sampleNote}。请做**置信度校准**：当某支杆样本很少（如仅 1 次练习/个位数杆），` +
    '不要下「身体滑/甩」「重心没转移」这类武断的因果判断；把结论表述为「基于目前数据的推测」，' +
    '并提示「多记几次再确认」。数据足够时再给更肯定的判断。'
  )
}

export function buildSinglePrompt(
  session: SessionWithShots,
  mode: 'quick' | 'deep' = 'quick',
): string {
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

  const detail =
    mode === 'quick'
      ? '`===` 之后只用 2-3 句话点出今天的亮点与最该改进的一点，简短即可。'
      : '`===` 之后分「亮点 / 最该改进 / 小练习(drill，怎么做、练几组)」详细展开，控制在 350 字内。'

  return [
    `这是我一次练习场的弹道仪数据（单位：距离 yd，速度 mph，角度 度）。`,
    `【${format(new Date(session.played_at), 'yyyy-MM-dd HH:mm')}】${meta.join(' · ')}`,
    '',
    '各号杆汇总：',
    clubBlocks,
    '',
    notes.length ? notes.join('；') : '',
    '',
    confidenceRule('这只是单独一次练习的数据'),
    TLDR_RULE,
    detail,
    '语气温暖鼓励。',
  ]
    .filter((l) => l !== '')
    .join('\n')
}

export function buildTrendPrompt(
  sessions: SessionWithShots[],
  mode: 'quick' | 'deep' = 'deep',
): string {
  const overall = aggregateByClub(sessions)
  const overallBlock = overall.map(aggLine).join('\n')

  const gaps = clubGapping(sessions)
  const gapBlock = gaps.length
    ? gaps
        .map(
          (g) =>
            `- ${clubLabel(g.from)}(${g.fromDist}yd) → ${clubLabel(g.to)}(${g.toDist}yd)：间距 ${g.gap}yd`,
        )
        .join('\n')
    : '（号杆数量不足，暂无间距数据）'

  // 每次练习按号杆的关键指标，观察随时间变化（总距 / Smash / 落点离散σ）
  const perSession = [...sessions]
    .sort((a, b) => +new Date(a.played_at) - +new Date(b.played_at))
    .map((s) => {
      const aggs = aggregateSessionByClub(s)
      const line = aggs
        .map(
          (a) =>
            `${clubLabel(a.club)} 总距${a.avgTotal ?? a.avgCarry ?? '—'}yd/Smash${a.smash ?? '—'}/σ${a.carryStd ?? '—'}`,
        )
        .join('，')
      return `- ${format(new Date(s.played_at), 'MM-dd')}（${s.shots.length}杆）：${line}`
    })
    .join('\n')

  return [
    `以下是我最近 ${sessions.length} 次练习场的弹道仪数据汇总（距离 yd，速度 mph，角度 度）。`,
    '请像我的私人教练一样做综合趋势分析。**重点看「总距离(distance)」而不是只看 Carry**，并结合下面的逐次数据看「随时间的变化趋势」。',
    '',
    '一、总体各号杆表现（全部数据汇总）：',
    overallBlock,
    '',
    '二、号杆间距（gapping，按总距离；理想相邻间距约 10-15yd）：',
    gapBlock,
    '',
    `三、逐次变化（共 ${sessions.length} 次，从旧到新；关注总距/Smash/落点σ 的走势）：`,
    perSession,
    '',
    confidenceRule(`共 ${sessions.length} 次练习；样本少的号杆请标注为推测`),
    TLDR_RULE,
    mode === 'quick'
      ? '`===` 之后简要给：最明显的趋势变化 + 对成绩影响最大的 2 点改进，简短。'
      : '`===` 之后按这个教练框架分小节详写（每节都尽量拿我的数字和常见基准对比、并量化）：\n' +
        '1）📊 击球效率：各杆 Smash 对比基准（木杆~1.48-1.50、长铁~1.38、中短铁~1.30-1.40），估算“漏掉”多少码；\n' +
        '2）🚀 起飞与旋转：launch/倒旋是否在理想窗口（木杆过旋>3500rpm 丢距离、铁杆倒旋不足难停球），弹道是否高效；\n' +
        '3）🎯 方向与球形：由 side/侧旋/杆面判断我惯用的 miss（推/拉/左曲/右曲）及方向稳定度；\n' +
        '4）📈 趋势解读：逐次的总距/Smash/落点σ 是进步还是退步，**具体说清哪支杆、变化了多少**；\n' +
        '5）📏 号杆间距：指出重叠或过大的缺口是哪两支；\n' +
        '6）🎯 最该改进：按对下场成绩的影响排序 2-3 点，量化；\n' +
        '7）🏋️ 训练计划：2-3 周可执行，写清 drill 怎么做、练几组、可量化的目标数字。',
    '用中文，条理清晰，用我的真实数字说话，鼓励但不敷衍、不说空话。',
  ].join('\n')
}
