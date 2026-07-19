import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { ChipGroup } from '@/components/ui'
import { Celebrate } from '@/components/Celebrate'
import { ClubEntrySheet } from './ClubEntrySheet'
import { createSession } from '@/lib/db'
import {
  BALL_FLIGHT_MAP,
  MOODS,
  WEATHERS,
  clubLabel,
  type ClubEntryDraft,
  type ClubValue,
} from '@/lib/domain'

function localNow(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

const STEP_TITLES = ['今天的练习', '逐杆记录', '收个尾']

export function RecordPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [step, setStep] = useState(1)
  const [playedAt, setPlayedAt] = useState(localNow())
  const [location, setLocation] = useState('')
  const [duration, setDuration] = useState<string>('')
  const [mood, setMood] = useState<string | null>('good')
  const [weather, setWeather] = useState<string | null>(null)
  const [focus, setFocus] = useState('')
  const [highlight, setHighlight] = useState('')
  const [improve, setImprove] = useState('')

  const [entries, setEntries] = useState<ClubEntryDraft[]>([])
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [celebrate, setCelebrate] = useState(false)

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
        entries,
      ),
    onSuccess: (session) => {
      qc.invalidateQueries({ queryKey: ['sessions'] })
      setCelebrate(true)
      setTimeout(() => navigate(`/session/${session.id}`, { replace: true }), 2200)
    },
  })

  const totalBalls = entries.reduce((a, e) => a + (e.ball_count ?? 0), 0)

  function openAdd() {
    setEditingIndex(null)
    setSheetOpen(true)
  }
  function openEdit(i: number) {
    setEditingIndex(i)
    setSheetOpen(true)
  }
  function saveEntry(entry: ClubEntryDraft) {
    setEntries((list) => {
      if (editingIndex == null) return [...list, entry]
      const copy = [...list]
      copy[editingIndex] = entry
      return copy
    })
  }
  function removeEntry(i: number) {
    setEntries((list) => list.filter((_, idx) => idx !== i))
  }

  return (
    <div className="min-h-dvh">
      {/* 顶部：返回 + 步骤进度 */}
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
            <p className="mt-1 text-sm font-bold text-ink">
              {STEP_TITLES[step - 1]}
            </p>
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
                  options={MOODS.map((m) => ({
                    value: m.value,
                    label: m.label,
                    emoji: m.emoji,
                  }))}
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
                        weather === w
                          ? 'border-coral bg-coral-soft/40'
                          : 'border-peach bg-white'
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
              {entries.length === 0 ? (
                <div className="card flex flex-col items-center gap-2 py-8 text-center">
                  <div className="text-4xl">🏌️</div>
                  <p className="font-bold text-ink">还没有记录球杆</p>
                  <p className="text-sm text-ink-soft">
                    点下面的按钮，一支一支把今天练的杆记下来
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {entries.map((e, i) => (
                    <motion.div
                      key={i}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="card flex items-center gap-3 p-3"
                    >
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sage-soft/50 text-lg font-bold text-sage-deep">
                        {clubLabel(e.club).replace(/\s/g, '')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap gap-x-2 text-sm text-ink">
                          {e.ball_count != null && <span>{e.ball_count} 球</span>}
                          {e.avg_carry != null && <span>· {e.avg_carry}m</span>}
                          {e.contact_quality != null && (
                            <span>· {'⭐'.repeat(e.contact_quality)}</span>
                          )}
                        </div>
                        {e.ball_flight && (
                          <div className="text-xs text-ink-soft">
                            {BALL_FLIGHT_MAP[e.ball_flight]?.emoji}{' '}
                            {BALL_FLIGHT_MAP[e.ball_flight]?.label}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => openEdit(i)}
                        className="grid h-9 w-9 place-items-center rounded-pill bg-peach/60 active:scale-90"
                      >
                        <Pencil size={16} className="text-ink-soft" />
                      </button>
                      <button
                        onClick={() => removeEntry(i)}
                        className="grid h-9 w-9 place-items-center rounded-pill bg-peach/60 active:scale-90"
                      >
                        <Trash2 size={16} className="text-coral-deep" />
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}

              <button
                onClick={openAdd}
                className="flex w-full items-center justify-center gap-2 rounded-blob border-2 border-dashed border-coral-soft bg-white/60 py-4 font-bold text-coral-deep active:scale-95"
              >
                <Plus size={20} /> 添加一支球杆
              </button>

              {entries.length > 0 && (
                <p className="text-center text-sm text-ink-soft">
                  已记录 {entries.length} 支杆 · 共 {totalBalls} 球 👏
                </p>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <div className="card flex items-center gap-3 p-4">
                <div className="text-3xl">✨</div>
                <div className="text-sm text-ink">
                  今天练了 <b>{entries.length}</b> 支杆、
                  <b>{totalBalls}</b> 球，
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

      {/* 底部操作栏 */}
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md bg-cream/90 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2 backdrop-blur">
        {step < 3 ? (
          <button
            onClick={() => setStep(step + 1)}
            className="btn-primary w-full"
            disabled={step === 2 && entries.length === 0}
          >
            {step === 2 && entries.length === 0
              ? '先加一支球杆吧'
              : '下一步'}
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

      <ClubEntrySheet
        open={sheetOpen}
        initial={editingIndex != null ? entries[editingIndex] : null}
        usedClubs={entries.map((e) => e.club as ClubValue)}
        onClose={() => setSheetOpen(false)}
        onSave={saveEntry}
      />

      <Celebrate show={celebrate} />
    </div>
  )
}
