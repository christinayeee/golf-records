// 把结构化练球数据组织成给 AI 教练的文字 prompt
import {
  clubLabel,
  BALL_FLIGHT_MAP,
  MOOD_MAP,
  type SessionWithEntries,
} from './domain'
import { format } from 'date-fns'

function dispersionLabel(d: string | null): string {
  if (d === 'left') return '偏左'
  if (d === 'right') return '偏右'
  if (d === 'center') return '居中'
  return '未记录'
}

function describeSession(s: SessionWithEntries, index?: number): string {
  const date = format(new Date(s.played_at), 'yyyy-MM-dd HH:mm')
  const header =
    index != null ? `【第 ${index} 次 · ${date}】` : `【${date}】`
  const meta: string[] = []
  if (s.location) meta.push(`地点：${s.location}`)
  if (s.duration_min) meta.push(`时长：${s.duration_min} 分钟`)
  if (s.mood) meta.push(`心情：${MOOD_MAP[s.mood]?.label ?? s.mood}`)
  if (s.focus) meta.push(`本次主题：${s.focus}`)

  const clubLines = [...s.club_entries]
    .map((e) => {
      const parts: string[] = [clubLabel(e.club)]
      if (e.ball_count != null) parts.push(`${e.ball_count} 球`)
      if (e.target_distance != null) parts.push(`目标 ${e.target_distance}m`)
      if (e.avg_carry != null) parts.push(`平均 carry ${e.avg_carry}m`)
      if (e.contact_quality != null)
        parts.push(`击球质量 ${e.contact_quality}/5`)
      if (e.ball_flight)
        parts.push(`球路 ${BALL_FLIGHT_MAP[e.ball_flight]?.label ?? e.ball_flight}`)
      if (e.dispersion) parts.push(`方向 ${dispersionLabel(e.dispersion)}`)
      if (e.notes) parts.push(`备注：${e.notes}`)
      return '  - ' + parts.join('，')
    })
    .join('\n')

  const notes: string[] = []
  if (s.highlight) notes.push(`亮点：${s.highlight}`)
  if (s.improve) notes.push(`想改进：${s.improve}`)

  return [
    header,
    meta.length ? meta.join(' · ') : null,
    clubLines || '  （本次没有逐杆明细）',
    notes.length ? notes.join('；') : null,
  ]
    .filter(Boolean)
    .join('\n')
}

export function buildSinglePrompt(session: SessionWithEntries): string {
  return [
    '请针对我这一次练习场的练球做一段教练点评。',
    '',
    describeSession(session),
    '',
    '请包含：1）今天做得好的地方（具体到号杆/球路）；2）最值得改进的 1-2 点；' +
      '3）下次可以立刻上手的 1-2 个小练习（drill），说明怎么做、练几组。',
    '控制在 250 字以内，语气温暖。',
  ].join('\n')
}

export function buildTrendPrompt(sessions: SessionWithEntries[]): string {
  const ordered = [...sessions].sort(
    (a, b) => +new Date(a.played_at) - +new Date(b.played_at),
  )
  const body = ordered
    .map((s, i) => describeSession(s, i + 1))
    .join('\n\n')

  return [
    `以下是我最近 ${ordered.length} 次练习场的练球记录（按时间从早到晚）。`,
    '请像我的私人教练一样，做一次综合的趋势分析。',
    '',
    body,
    '',
    '请分成清晰的小节：',
    '1）📈 趋势解读：距离、稳定性（击球质量）、球路一致性随时间怎么变化；',
    '2）💪 我的优势：数据里看得出的强项；',
    '3）🎯 最该改进：按优先级列出 2-3 点，并解释原因；',
    '4）🏌️ 训练计划：给出下阶段 2-3 周可执行的练习安排（含具体 drill 和目标）。',
    '用中文，条理清晰，鼓励但不敷衍。',
  ].join('\n')
}
