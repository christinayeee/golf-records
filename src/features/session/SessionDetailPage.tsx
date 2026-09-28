import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Card, Spinner } from '@/components/ui'
import { Mascot } from '@/components/Mascot'
import { AiBubble } from '@/features/coach/AiBubble'
import { useSession } from '@/lib/queries'
import { deleteSession, saveAiReport } from '@/lib/db'
import { reviewSession, AiError } from '@/lib/ai'
import { loadAiSettings } from '@/lib/settings'
import { aggregateSessionByClub } from '@/lib/stats'
import {
  MOOD_MAP,
  clubLabel,
  flightLabel,
  type SessionWithShots,
  type Shot,
} from '@/lib/domain'

const COLS: { key: keyof Shot; label: string; digits?: number }[] = [
  { key: 'club_speed', label: '杆速' },
  { key: 'ball_speed', label: '球速' },
  { key: 'launch_angle', label: '起飞' },
  { key: 'carry', label: 'Carry', digits: 0 },
  { key: 'total_distance', label: '总距', digits: 0 },
  { key: 'side_carry', label: '侧偏' },
  { key: 'side_angle', label: '方向' },
  { key: 'back_spin', label: '倒旋', digits: 0 },
  { key: 'side_spin', label: '侧旋', digits: 0 },
  { key: 'face_angle', label: '杆面' },
]

function cell(v: number | null | undefined, digits?: number): string {
  if (v == null) return '—'
  return digits === 0 ? String(Math.round(v)) : String(v)
}

function ClubBlock({ session, club }: { session: SessionWithShots; club: string }) {
  const shots = session.shots
    .filter((s) => s.club === club)
    .sort((a, b) => (a.shot_no ?? 0) - (b.shot_no ?? 0))
  const agg = aggregateSessionByClub(session).find((a) => a.club === club)!

  return (
    <Card className="p-3">
      <div className="flex items-center justify-between">
        <span className="font-bold text-ink">{clubLabel(club)}</span>
        <span className="text-xs text-ink-soft">{shots.length} 杆</span>
      </div>
      {/* 汇总 */}
      <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
        {[
          { l: '均总距', v: agg.avgTotal ?? agg.avgCarry ?? '—' },
          { l: '最远', v: agg.bestTotal ?? agg.bestCarry ?? '—' },
          { l: 'Smash', v: agg.smash != null ? `${agg.smash}` : '—' },
          { l: '落点±yd', v: agg.carryStd != null ? `±${agg.carryStd}` : '—' },
        ].map((x) => (
          <div key={x.l} className="rounded-xl bg-coral-soft/25 py-1.5">
            <div className="text-sm font-bold text-ink">{x.v}</div>
            <div className="text-[10px] text-ink-soft">{x.l}</div>
          </div>
        ))}
      </div>
      {/* 逐杆表 */}
      <div className="mt-2 overflow-x-auto no-scrollbar">
        <table className="w-full min-w-[560px] border-collapse text-center text-xs">
          <thead>
            <tr className="text-ink-soft">
              <th className="py-1 font-semibold">#</th>
              {COLS.map((c) => (
                <th key={c.key} className="py-1 font-semibold">
                  {c.label}
                </th>
              ))}
              <th className="py-1 font-semibold">球路</th>
            </tr>
          </thead>
          <tbody>
            {shots.map((s, i) => (
              <tr key={s.id} className={i % 2 ? 'bg-peach/20' : ''}>
                <td className="py-1 text-ink-soft">{s.shot_no ?? i + 1}</td>
                {COLS.map((c) => (
                  <td key={c.key} className="py-1 text-ink">
                    {cell(s[c.key] as number | null, c.digits)}
                  </td>
                ))}
                <td className="py-1 text-ink">
                  {s.ball_flight ? flightLabel(s.ball_flight) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

export function SessionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: session, isLoading } = useSession(id)

  const [review, setReview] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const reviewMutation = useMutation({
    mutationFn: async (s: SessionWithShots) => {
      const { text, cached } = await reviewSession(s)
      if (!cached) {
        await saveAiReport({
          type: 'single',
          content: text,
          model: loadAiSettings().model,
          session_id: s.id,
        })
        qc.invalidateQueries({ queryKey: ['ai_reports'] })
      }
      return text
    },
    onSuccess: (text) => setReview(text),
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteSession(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sessions'] })
      navigate('/', { replace: true })
    },
  })

  if (isLoading) return <Spinner label="加载中…" />
  if (!session)
    return <div className="pt-20 text-center text-ink-soft">找不到这次记录 🥲</div>

  const clubs = aggregateSessionByClub(session).map((a) => a.club)

  return (
    <div className="pb-8">
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() => navigate(-1)}
          className="grid h-10 w-10 place-items-center rounded-pill bg-white shadow-soft active:scale-90"
        >
          <ArrowLeft size={20} className="text-ink" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-ink">
            {format(parseISO(session.played_at), 'M月d日 HH:mm')}
            {session.weather && <span className="ml-1">{session.weather}</span>}
          </h1>
          {session.location && <p className="text-sm text-ink-soft">{session.location}</p>}
        </div>
        <button
          onClick={() => navigate(`/session/${session.id}/edit`)}
          className="grid h-10 w-10 place-items-center rounded-pill bg-white shadow-soft active:scale-90"
          aria-label="编辑"
        >
          <Pencil size={18} className="text-ink" />
        </button>
        <button
          onClick={() => setConfirmDelete(true)}
          className="grid h-10 w-10 place-items-center rounded-pill bg-white shadow-soft active:scale-90"
        >
          <Trash2 size={18} className="text-coral-deep" />
        </button>
      </div>

      {/* 概览 */}
      <div className="mt-3 flex gap-3">
        <div className="flex flex-1 flex-col items-center rounded-2xl bg-coral-soft/40 py-3">
          <div className="text-2xl font-bold text-ink">{session.shots.length}</div>
          <div className="text-xs font-semibold text-ink-soft">总杆数</div>
        </div>
        <div className="flex flex-1 flex-col items-center rounded-2xl bg-sage-soft/50 py-3">
          <div className="text-2xl font-bold text-ink">{clubs.length}</div>
          <div className="text-xs font-semibold text-ink-soft">球杆</div>
        </div>
        <div className="flex flex-1 flex-col items-center rounded-2xl bg-sky/30 py-3">
          <div className="text-2xl font-bold text-ink">{session.duration_min ?? '—'}</div>
          <div className="text-xs font-semibold text-ink-soft">分钟</div>
        </div>
        <div className="flex flex-1 flex-col items-center rounded-2xl bg-butter/40 py-3">
          <div className="text-2xl">
            {session.mood ? MOOD_MAP[session.mood]?.emoji ?? '🙂' : '🙂'}
          </div>
          <div className="text-xs font-semibold text-ink-soft">心情</div>
        </div>
      </div>

      {session.focus && (
        <div className="mt-3 rounded-2xl bg-butter/30 px-4 py-2.5 text-sm font-semibold text-ink">
          🎯 本次主题：{session.focus}
        </div>
      )}

      {/* 逐杆（按球杆分组）*/}
      <h2 className="mb-2 mt-5 px-1 text-base font-bold text-ink">逐杆数据</h2>
      <div className="space-y-3">
        {clubs.length === 0 && (
          <p className="px-1 text-sm text-ink-soft">这次没有逐杆数据。</p>
        )}
        {clubs.map((club) => (
          <ClubBlock key={club} session={session} club={club} />
        ))}
      </div>

      {(session.highlight || session.improve) && (
        <div className="mt-5 space-y-2">
          {session.highlight && (
            <div className="rounded-2xl bg-sage-soft/40 px-4 py-3 text-sm text-ink">
              <b>🌟 亮点：</b>
              {session.highlight}
            </div>
          )}
          {session.improve && (
            <div className="rounded-2xl bg-coral-soft/30 px-4 py-3 text-sm text-ink">
              <b>🎯 想改进：</b>
              {session.improve}
            </div>
          )}
        </div>
      )}

      {/* AI 点评 */}
      <div className="mt-6">
        {!review && !reviewMutation.isPending && (
          <button
            onClick={() => reviewMutation.mutate(session)}
            className="flex w-full items-center justify-center gap-2 rounded-blob bg-gradient-to-r from-sage to-sage-deep py-4 font-bold text-white shadow-soft active:scale-95 transition-transform"
          >
            <Sparkles size={20} /> 让 AI 小教练点评这次
          </button>
        )}
        {reviewMutation.isPending && (
          <div className="card flex items-center gap-3 p-4">
            <Mascot mood="think" size={56} float={false} />
            <p className="text-sm text-ink-soft">小教练正在认真看你的数据…</p>
          </div>
        )}
        {reviewMutation.isError && (
          <p className="mt-2 text-center text-sm text-coral-deep">
            {reviewMutation.error instanceof AiError
              ? reviewMutation.error.message
              : '点评失败，稍后再试试～'}
          </p>
        )}
        {review && <AiBubble title="小教练的点评" content={review} />}
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-8"
          onClick={() => setConfirmDelete(false)}
        >
          <div className="card w-full p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-3xl">🗑️</div>
            <h3 className="mt-2 font-bold text-ink">删除这次记录？</h3>
            <p className="mt-1 text-sm text-ink-soft">删除后就找不回来啦。</p>
            <div className="mt-4 flex gap-3">
              <button className="btn-ghost flex-1" onClick={() => setConfirmDelete(false)}>
                再想想
              </button>
              <button
                className="flex-1 rounded-pill bg-coral-deep px-5 py-2.5 font-semibold text-white active:scale-95"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? '删除中…' : '删除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
