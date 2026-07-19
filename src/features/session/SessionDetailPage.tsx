import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Sparkles, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Card, Spinner } from '@/components/ui'
import { Mascot } from '@/components/Mascot'
import { AiBubble } from '@/features/coach/AiBubble'
import { useSession } from '@/lib/queries'
import { deleteSession, saveAiReport } from '@/lib/db'
import { reviewSession, AiError } from '@/lib/anthropic'
import { loadAiSettings } from '@/lib/settings'
import {
  BALL_FLIGHT_MAP,
  MOOD_MAP,
  clubLabel,
  type SessionWithEntries,
} from '@/lib/domain'

function dispLabel(d: string | null) {
  return d === 'left' ? '偏左' : d === 'right' ? '偏右' : d === 'center' ? '居中' : '—'
}

export function SessionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: session, isLoading } = useSession(id)

  const [review, setReview] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const reviewMutation = useMutation({
    mutationFn: async (s: SessionWithEntries) => {
      const text = await reviewSession(s)
      await saveAiReport({
        type: 'single',
        content: text,
        model: loadAiSettings().model,
        session_id: s.id,
      })
      return text
    },
    onSuccess: (text) => {
      setReview(text)
      qc.invalidateQueries({ queryKey: ['ai_reports'] })
    },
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
    return (
      <div className="pt-20 text-center text-ink-soft">找不到这次记录 🥲</div>
    )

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
          {session.location && (
            <p className="text-sm text-ink-soft">{session.location}</p>
          )}
        </div>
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
          <div className="text-2xl font-bold text-ink">{session.total_balls ?? 0}</div>
          <div className="text-xs font-semibold text-ink-soft">球数</div>
        </div>
        <div className="flex flex-1 flex-col items-center rounded-2xl bg-sage-soft/50 py-3">
          <div className="text-2xl font-bold text-ink">
            {session.club_entries.length}
          </div>
          <div className="text-xs font-semibold text-ink-soft">球杆</div>
        </div>
        <div className="flex flex-1 flex-col items-center rounded-2xl bg-sky/30 py-3">
          <div className="text-2xl font-bold text-ink">
            {session.duration_min ?? '—'}
          </div>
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

      {/* 逐杆明细 */}
      <h2 className="mb-2 mt-5 px-1 text-base font-bold text-ink">逐杆记录</h2>
      <div className="space-y-3">
        {session.club_entries.length === 0 && (
          <p className="px-1 text-sm text-ink-soft">这次没有逐杆明细。</p>
        )}
        {session.club_entries.map((e) => (
          <Card key={e.id} className="p-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-ink">{clubLabel(e.club)}</span>
              {e.contact_quality != null && (
                <span className="text-sm">{'⭐'.repeat(e.contact_quality)}</span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-xl bg-peach/40 py-1.5">
                <div className="font-bold text-ink">{e.ball_count ?? '—'}</div>
                <div className="text-xs text-ink-soft">球数</div>
              </div>
              <div className="rounded-xl bg-peach/40 py-1.5">
                <div className="font-bold text-ink">{e.target_distance ?? '—'}</div>
                <div className="text-xs text-ink-soft">目标 m</div>
              </div>
              <div className="rounded-xl bg-peach/40 py-1.5">
                <div className="font-bold text-ink">{e.avg_carry ?? '—'}</div>
                <div className="text-xs text-ink-soft">carry m</div>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {e.ball_flight && (
                <span className="rounded-pill bg-sage-soft/50 px-2.5 py-1 font-semibold text-sage-deep">
                  {BALL_FLIGHT_MAP[e.ball_flight]?.emoji}{' '}
                  {BALL_FLIGHT_MAP[e.ball_flight]?.label}
                </span>
              )}
              {e.dispersion && (
                <span className="rounded-pill bg-sky/30 px-2.5 py-1 font-semibold text-ink">
                  方向 {dispLabel(e.dispersion)}
                </span>
              )}
            </div>
            {e.notes && (
              <p className="mt-2 text-sm text-ink-soft">📝 {e.notes}</p>
            )}
          </Card>
        ))}
      </div>

      {/* 心得 */}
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

      {/* 删除确认 */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-8"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            className="card w-full p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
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
