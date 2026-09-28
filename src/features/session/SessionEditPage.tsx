import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Spinner } from '@/components/ui'
import { useSession } from '@/lib/queries'
import { updateSessionWithShots, type EditableShot } from '@/lib/db'
import {
  CLUBS,
  FLIGHTS,
  MOODS,
  WEATHERS,
  clubLabel,
  compareClub,
  type SessionWithShots,
} from '@/lib/domain'

// 可编辑的数值字段（与详情页逐杆表一致）
const NUM_FIELDS: { key: keyof EditableShot; label: string }[] = [
  { key: 'club_speed', label: '杆速' },
  { key: 'ball_speed', label: '球速' },
  { key: 'launch_angle', label: '起飞' },
  { key: 'carry', label: 'Carry' },
  { key: 'total_distance', label: '总距' },
  { key: 'side_carry', label: '侧偏' },
  { key: 'side_angle', label: '方向' },
  { key: 'back_spin', label: '倒旋' },
  { key: 'side_spin', label: '侧旋' },
  { key: 'face_angle', label: '杆面' },
]

type Row = {
  key: string
  id?: string
  club: string
  ball_flight: string | null
  roll: number | null // 保留原值，不在此编辑
  f: Record<string, string> // 数值字段 -> 字符串
}

let seq = 0
const newKey = () => `r${seq++}`

function toStr(v: number | null | undefined): string {
  return v == null ? '' : String(v)
}
function toNum(s: string): number | null {
  const t = s.trim()
  if (t === '' || t === '-' || t === '.') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

function rowFromShot(s: SessionWithShots['shots'][number]): Row {
  const f: Record<string, string> = {}
  for (const { key } of NUM_FIELDS) f[key as string] = toStr(s[key as keyof typeof s] as number | null)
  return { key: newKey(), id: s.id, club: s.club, ball_flight: s.ball_flight, roll: s.roll, f }
}
function emptyRow(club: string): Row {
  const f: Record<string, string> = {}
  for (const { key } of NUM_FIELDS) f[key as string] = ''
  return { key: newKey(), club, ball_flight: null, roll: null, f }
}

export function SessionEditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: session, isLoading } = useSession(id)

  const seeded = useRef(false)
  const [playedAt, setPlayedAt] = useState('')
  const [location, setLocation] = useState('')
  const [duration, setDuration] = useState('')
  const [focus, setFocus] = useState('')
  const [mood, setMood] = useState<string | null>(null)
  const [weather, setWeather] = useState<string | null>(null)
  const [highlight, setHighlight] = useState('')
  const [improve, setImprove] = useState('')
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    if (!session || seeded.current) return
    seeded.current = true
    setPlayedAt(format(parseISO(session.played_at), "yyyy-MM-dd'T'HH:mm"))
    setLocation(session.location ?? '')
    setDuration(session.duration_min != null ? String(session.duration_min) : '')
    setFocus(session.focus ?? '')
    setMood(session.mood)
    setWeather(session.weather)
    setHighlight(session.highlight ?? '')
    setImprove(session.improve ?? '')
    setRows(session.shots.map(rowFromShot))
  }, [session])

  // 按球杆分组（保留出现顺序内的原顺序，组顺序按标准排序）
  const groups = useMemo(() => {
    const map = new Map<string, Row[]>()
    for (const r of rows) {
      const arr = map.get(r.club) ?? []
      arr.push(r)
      map.set(r.club, arr)
    }
    return [...map.entries()].sort((a, b) => compareClub(a[0], b[0]))
  }, [rows])

  const save = useMutation({
    mutationFn: async () => {
      const shots: EditableShot[] = []
      // 按组重排 shot_no
      for (const [, list] of groups) {
        let no = 0
        for (const r of list) {
          const hasAny =
            r.ball_flight != null || NUM_FIELDS.some(({ key }) => r.f[key as string].trim() !== '')
          if (!r.id && !hasAny) continue // 跳过空的新行
          no += 1
          const shot: EditableShot = {
            id: r.id,
            club: r.club,
            shot_no: no,
            ball_flight: r.ball_flight,
            roll: r.roll,
            club_speed: toNum(r.f.club_speed),
            ball_speed: toNum(r.f.ball_speed),
            launch_angle: toNum(r.f.launch_angle),
            carry: toNum(r.f.carry),
            total_distance: toNum(r.f.total_distance),
            side_carry: toNum(r.f.side_carry),
            side_angle: toNum(r.f.side_angle),
            back_spin: toNum(r.f.back_spin),
            side_spin: toNum(r.f.side_spin),
            face_angle: toNum(r.f.face_angle),
            notes: null,
          }
          shots.push(shot)
        }
      }
      await updateSessionWithShots(id!, {
        played_at: playedAt ? new Date(playedAt).toISOString() : session!.played_at,
        location: location.trim() || null,
        duration_min: toNum(duration),
        mood,
        focus: focus.trim() || null,
        highlight: highlight.trim() || null,
        improve: improve.trim() || null,
        weather,
      }, shots)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sessions'] })
      qc.invalidateQueries({ queryKey: ['session', id] })
      navigate(`/session/${id}`, { replace: true })
    },
  })

  function setField(key: string, field: string, value: string) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, f: { ...r.f, [field]: value } } : r)))
  }
  function setFlight(key: string, value: string) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ball_flight: value || null } : r)))
  }
  function removeRow(key: string) {
    setRows((rs) => rs.filter((r) => r.key !== key))
  }
  function addRow(club: string) {
    setRows((rs) => [...rs, emptyRow(club)])
  }
  function changeGroupClub(oldClub: string, newClub: string) {
    setRows((rs) => rs.map((r) => (r.club === oldClub ? { ...r, club: newClub } : r)))
  }

  if (isLoading) return <Spinner label="加载中…" />
  if (!session) return <div className="pt-20 text-center text-ink-soft">找不到这次记录 🥲</div>

  const totalShots = rows.length

  return (
    <div className="pb-28">
      {/* 顶栏 */}
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-cream/90 px-4 py-2 backdrop-blur">
        <button
          onClick={() => navigate(-1)}
          className="grid h-10 w-10 place-items-center rounded-pill bg-white shadow-soft active:scale-90"
        >
          <ArrowLeft size={20} className="text-ink" />
        </button>
        <h1 className="flex-1 font-display text-xl font-semibold text-ink">编辑记录</h1>
        <button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="rounded-pill bg-coral px-5 py-2 text-sm font-bold text-white shadow-soft active:scale-95 disabled:opacity-50"
        >
          {save.isPending ? '保存中…' : '保存'}
        </button>
      </div>

      {save.isError && (
        <p className="mt-2 rounded-2xl bg-coral-soft/30 px-4 py-2 text-sm text-coral-deep">
          保存失败了，检查下网络再试～
        </p>
      )}

      {/* 基本信息 */}
      <div className="card mt-3 space-y-3 p-4">
        <div>
          <label className="field-label">时间</label>
          <input type="datetime-local" className="field-input" value={playedAt} onChange={(e) => setPlayedAt(e.target.value)} />
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="field-label">练习场</label>
            <input className="field-input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="地点" />
          </div>
          <div className="w-24">
            <label className="field-label">时长(分)</label>
            <input type="number" inputMode="numeric" className="field-input" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="field-label">本次主题</label>
          <input className="field-input" value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="比如：7 号铁稳定性" />
        </div>
        <div>
          <label className="field-label">心情</label>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => (
              <button
                key={m.value}
                onClick={() => setMood(mood === m.value ? null : m.value)}
                className={`chip border-2 ${mood === m.value ? 'border-coral bg-coral-soft/50' : 'border-peach bg-white'}`}
              >
                {m.emoji} {m.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="field-label">天气</label>
          <div className="flex flex-wrap gap-2">
            {WEATHERS.map((w) => (
              <button
                key={w}
                onClick={() => setWeather(weather === w ? null : w)}
                className={`grid h-10 w-10 place-items-center rounded-pill border-2 text-lg ${weather === w ? 'border-coral bg-coral-soft/50' : 'border-peach bg-white'}`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="field-label">亮点</label>
            <textarea className="field-input min-h-16 resize-none" value={highlight} onChange={(e) => setHighlight(e.target.value)} />
          </div>
          <div className="flex-1">
            <label className="field-label">想改进</label>
            <textarea className="field-input min-h-16 resize-none" value={improve} onChange={(e) => setImprove(e.target.value)} />
          </div>
        </div>
      </div>

      {/* 逐杆编辑 */}
      <h2 className="mb-2 mt-5 px-1 font-display text-lg font-semibold text-ink">逐杆数据（{totalShots} 杆）</h2>
      <div className="space-y-3">
        {groups.map(([club, list]) => (
          <div key={club} className="card p-3">
            <div className="mb-2 flex items-center gap-2">
              <select
                value={club}
                onChange={(e) => changeGroupClub(club, e.target.value)}
                className="rounded-pill border-2 border-peach bg-white px-3 py-1.5 text-sm font-bold text-ink focus:border-coral focus:outline-none"
              >
                {!CLUBS.some((c) => c.value === club) && <option value={club}>{clubLabel(club)}（自定义）</option>}
                {CLUBS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              <span className="text-xs text-ink-soft">{list.length} 杆</span>
            </div>

            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full min-w-[640px] border-collapse text-center text-xs">
                <thead>
                  <tr className="text-ink-soft">
                    <th className="py-1 font-semibold">#</th>
                    {NUM_FIELDS.map((c) => (
                      <th key={c.key as string} className="py-1 font-semibold">{c.label}</th>
                    ))}
                    <th className="py-1 font-semibold">球路</th>
                    <th className="py-1"></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r, i) => (
                    <tr key={r.key}>
                      <td className="py-1 text-ink-soft">{i + 1}</td>
                      {NUM_FIELDS.map((c) => (
                        <td key={c.key as string} className="px-0.5 py-1">
                          <input
                            inputMode="decimal"
                            value={r.f[c.key as string]}
                            onChange={(e) => setField(r.key, c.key as string, e.target.value)}
                            className="w-14 rounded-lg bg-peach/20 px-1 py-1 text-center text-ink focus:bg-white focus:outline focus:outline-1 focus:outline-coral"
                          />
                        </td>
                      ))}
                      <td className="px-0.5 py-1">
                        <select
                          value={r.ball_flight ?? ''}
                          onChange={(e) => setFlight(r.key, e.target.value)}
                          className="w-16 rounded-lg bg-peach/20 px-1 py-1 text-ink focus:bg-white focus:outline focus:outline-1 focus:outline-coral"
                        >
                          <option value="">—</option>
                          {FLIGHTS.map((f) => (
                            <option key={f.key} value={f.key}>{f.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1">
                        <button
                          onClick={() => removeRow(r.key)}
                          className="grid h-7 w-7 place-items-center rounded-pill bg-peach/50 active:scale-90"
                          aria-label="删除这一杆"
                        >
                          <Trash2 size={13} className="text-coral-deep" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              onClick={() => addRow(club)}
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-pill bg-sage-soft/40 py-2 text-sm font-semibold text-sage-deep active:scale-95"
            >
              <Plus size={15} /> 给「{clubLabel(club)}」加一杆
            </button>
          </div>
        ))}

        {/* 添加一支新球杆 */}
        <button
          onClick={() => addRow(CLUBS.find((c) => !groups.some(([g]) => g === c.value))?.value ?? '7i')}
          className="flex w-full items-center justify-center gap-1.5 rounded-blob bg-white py-3 font-semibold text-ink shadow-soft active:scale-95"
        >
          <Plus size={17} /> 添加一支球杆的数据
        </button>
      </div>
    </div>
  )
}
