import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ClipboardPaste, Pencil } from 'lucide-react'
import { ChipGroup } from '@/components/ui'
import { Celebrate } from '@/components/Celebrate'
import { ImportPaste } from './ImportPaste'
import { ManualShotGrid } from './ManualShotGrid'
import { createSession } from '@/lib/db'
import { detectNewPBs, type NewPB } from '@/lib/stats'
import {
  compareClub,
  clubLabel,
  MOODS,
  WEATHERS,
  type SessionWithShots,
  type ShotDraft,
} from '@/lib/domain'

function localNow(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

const STEP_TITLES = ['今天的练习', '导入数据', '收个尾']

export function RecordPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [step, setStep] = useState(1)
  const [playedAt, setPlayedAt] = useState(localNow())
  const [location, setLocation] = useState('')
  const [duration, setDuration] = useState('')
  const [mood, setMood] = useState<string | null>('good')
  const [weather, setWeather] = useState<string | null>(null)
  const [focus, setFocus] = useState('')
  const [highlight, setHighlight] = useState('')
  const [improve, setImprove] = useState('')

  const [shots, setShots] = useState<ShotDraft[]>([])
  const [mode, setMode] = useState<'paste' | 'manual'>('paste')
  const [celebrate, setCelebrate] = useState(false)
  const [pbs, setPbs] = useState<NewPB[]>([])

  const mutation = useMutation({
    mutationFn: () =>
      createSession(
        {
          played_at: new Date(playedAt).toISOString(),
          location: location.trim() || null,
          duration_min: duration ? Number(duration) : null,
          mood,
          focus: focus.trim() || null,
          highlight: highlight.trim() || null,
          improve: improve.trim() || null,
          weather,
        },
        shots,
      ),
    onSuccess: (session) => {
      // 用旧缓存的历史记录判断是否破了个人纪录
      const prior = qc.getQueryData<SessionWithShots[]>(['sessions']) ?? []
      const newPBs = detectNewPBs(prior, shots)
      setPbs(newPBs)
      qc.invalidateQueries({ queryKey: ['sessions'] })
      setCelebrate(true)
      const wait = newPBs.length ? 3400 : 2200
      setTimeout(() => navigate(`/session/${session.id}`, { replace: true }), wait)
    },
  })

  const grouped = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of shots) map.set(s.club, (map.get(s.club) ?? 0) + 1)
    return [...map.entries()].sort((a, b) => compareClub(a[0], b[0]))
  }, [shots])

  function append(newShots: ShotDraft[]) {
    setShots((cur) => [...cur, ...newShots])
  }

  return (
    <div className="min-h-dvh">
      <div className="sticky top-0 z-30 -mx-4 bg-cream/90 px-4 pb-2 pt-2 backdrop-blur">
        <div className="flex items-center gap-3">
          <button
            onClick={() => (step === 1 ? navigate(-1) : setStep(step - 1))}
            className="grid h-10 w-10 place-items-center rounded-pill bg-white shadow-soft active:scale-90"
          >
            <ArrowLeft size={20} className="text-ink" />
          </button>
          <div className="flex-1">
            <div className="flex gap-1.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    n <= step ? 'bg-coral' : 'bg-peach'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1 text-sm font-bold text-ink">{STEP_TITLES[step - 1]}</p>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
          className="space-y-5 pb-32 pt-3"
        >
          {step === 1 && (
            <>
              <div>
                <label className="field-label">什么时候练的</label>
                <input
                  type="datetime-local"
                  className="field-input"
                  value={playedAt}
                  onChange={(e) => setPlayedAt(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">练习场（可选）</label>
                <input
                  className="field-input"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="例如：城南练习场"
                />
              </div>
              <div>
                <label className="field-label">练了多久（分钟，可选）</label>
                <input
                  type="number"
                  inputMode="numeric"
                  className="field-input"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="60"
                />
              </div>
              <div>
                <label className="field-label">今天的心情</label>
                <ChipGroup
                  options={MOODS.map((m) => ({ value: m.value, label: m.label, emoji: m.emoji }))}
                  value={mood}
                  onChange={setMood}
                />
              </div>
              <div>
                <label className="field-label">天气（可选）</label>
                <div className="flex gap-2">
                  {WEATHERS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWeather(weather === w ? null : w)}
                      className={`grid h-11 w-11 place-items-center rounded-2xl border-2 text-xl active:scale-90 ${
                        weather === w ? 'border-coral bg-coral-soft/40' : 'border-peach bg-white'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="field-label">本次主题 / 目标（可选）</label>
                <input
                  className="field-input"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  placeholder="例如：练 7 号铁稳定性、改上杆节奏"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              {/* 已加入的杆 */}
              {shots.length > 0 && (
                <div className="card p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-ink">
                      已加入 {shots.length} 杆
                    </span>
                    <button
                      onClick={() => setShots([])}
                      className="text-xs font-semibold text-coral-deep"
                    >
                      清空
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {grouped.map(([club, n]) => (
                      <span
                        key={club}
                        className="rounded-pill bg-sage-soft/50 px-2.5 py-1 text-xs font-semibold text-sage-deep"
                      >
                        {clubLabel(club)} ×{n}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 模式切换 */}
              <div className="flex gap-2 rounded-pill bg-peach/50 p-1">
                <button
                  onClick={() => setMode('paste')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-pill py-2 text-sm font-bold transition-colors ${
                    mode === 'paste' ? 'bg-white text-coral-deep shadow-soft' : 'text-ink-soft'
                  }`}
                >
                  <ClipboardPaste size={16} /> 粘贴导入
                </button>
                <button
                  onClick={() => setMode('manual')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-pill py-2 text-sm font-bold transition-colors ${
                    mode === 'manual' ? 'bg-white text-coral-deep shadow-soft' : 'text-ink-soft'
                  }`}
                >
                  <Pencil size={16} /> 手动
                </button>
              </div>

              {mode === 'paste' ? (
                <ImportPaste onImport={append} />
              ) : (
                <ManualShotGrid onAdd={append} />
              )}
            </>
          )}

          {step === 3 && (
            <>
              <div className="card flex items-center gap-3 p-4">
                <div className="text-3xl">✨</div>
                <div className="text-sm text-ink">
                  今天记录了 <b>{shots.length}</b> 杆、涉及 <b>{grouped.length}</b> 支球杆，
                  {duration && (
                    <>
                      用时 <b>{duration}</b> 分钟，
                    </>
                  )}
                  辛苦啦！
                </div>
              </div>
              <div>
                <label className="field-label">今天的亮点 🌟（可选）</label>
                <textarea
                  className="field-input min-h-20 resize-none"
                  value={highlight}
                  onChange={(e) => setHighlight(e.target.value)}
                  placeholder="哪一杆最满意？找到什么感觉？"
                />
              </div>
              <div>
                <label className="field-label">想改进的地方 🎯（可选）</label>
                <textarea
                  className="field-input min-h-20 resize-none"
                  value={improve}
                  onChange={(e) => setImprove(e.target.value)}
                  placeholder="哪里还不顺？下次想重点练什么？"
                />
              </div>
              <p className="text-center text-xs text-ink-soft/80">
                写得越具体，AI 小教练的分析越到位哦～
              </p>
              {mutation.isError && (
                <p className="text-center text-sm text-coral-deep">
                  保存失败：{(mutation.error as Error).message}
                </p>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md bg-cream/90 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2 backdrop-blur">
        {step < 3 ? (
          <button
            onClick={() => setStep(step + 1)}
            className="btn-primary w-full disabled:opacity-50"
            disabled={step === 2 && shots.length === 0}
          >
            {step === 2 && shots.length === 0 ? '先导入或添加几杆吧' : '下一步'}
          </button>
        ) : (
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="btn-primary w-full disabled:opacity-60"
          >
            {mutation.isPending ? '保存中…' : '完成，记录这次练习 🎉'}
          </button>
        )}
      </div>

      <Celebrate show={celebrate} pbs={pbs} />
    </div>
  )
}
