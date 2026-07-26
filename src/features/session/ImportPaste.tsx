import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, ImagePlus, Sparkles, Trash2, Wand2 } from 'lucide-react'
import { parseShots, type ParseGroup } from '@/lib/parseShots'
import { parseShotsWithAI, parseImageWithVision, AiError } from '@/lib/ai'
import { imageToText } from '@/lib/ocr'
import { useAiHealth, useVisionHealth } from '@/lib/queries'
import { CLUBS, clubLabel, smashFactor, type ShotDraft } from '@/lib/domain'

function groupStats(g: ParseGroup) {
  const carries = g.shots.map((s) => s.carry).filter((v): v is number => v != null)
  const balls = g.shots.map((s) => s.ball_speed).filter((v): v is number => v != null)
  const clubs = g.shots.map((s) => s.club_speed).filter((v): v is number => v != null)
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
  return {
    avgCarry: carries.length ? Math.round(avg(carries)!) : null,
    smash: smashFactor(avg(balls), avg(clubs)),
  }
}

type Busy = null | 'ai' | 'ocr'

export function ImportPaste({ onImport }: { onImport: (shots: ShotDraft[]) => void }) {
  const { data: health } = useAiHealth()
  const { data: visionHealth } = useVisionHealth()
  const aiReady = health !== false
  const visionReady = visionHealth === true
  // 图片：有视觉模型就用视觉，否则用 OCR（OCR 归一还需要 DeepSeek）
  const imageReady = visionReady || aiReady
  const [text, setText] = useState('')
  const [groups, setGroups] = useState<ParseGroup[] | null>(null)
  const [skipped, setSkipped] = useState<string[]>([])
  const [busy, setBusy] = useState<Busy>(null)
  const [ocrPct, setOcrPct] = useState(0)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  function quickParse() {
    setError('')
    const res = parseShots(text)
    setGroups(res.groups)
    setSkipped(res.skipped)
  }

  async function aiParse(raw: string) {
    setError('')
    setBusy('ai')
    try {
      const g = await parseShotsWithAI(raw)
      setGroups(g)
      setSkipped([])
    } catch (e) {
      setError(e instanceof AiError ? e.message : '识别失败，稍后再试或用「快速解析 / 手动」。')
    } finally {
      setBusy(null)
    }
  }

  async function onPickImage(file: File) {
    setError('')
    if (visionReady) {
      // 视觉模型：直接读图，最准
      setBusy('ai')
      try {
        const g = await parseImageWithVision(file)
        setGroups(g)
        setSkipped([])
      } catch (e) {
        setError(e instanceof AiError ? e.message : '图片识别失败，换一张更清晰的图试试。')
      } finally {
        setBusy(null)
      }
      return
    }
    // 回退：端侧 OCR → 文本 → AI 归一
    setBusy('ocr')
    setOcrPct(0)
    try {
      const ocrText = await imageToText(file, setOcrPct)
      setText(ocrText)
      await aiParse(ocrText)
    } catch {
      setError('图片文字识别失败，换一张更清晰的截图，或直接粘贴文本。')
      setBusy(null)
    }
  }

  function setGroupClub(idx: number, club: string) {
    setGroups((gs) => {
      if (!gs) return gs
      const copy = gs.map((g) => ({ ...g, shots: [...g.shots] }))
      copy[idx] = { ...copy[idx], club, shots: copy[idx].shots.map((s) => ({ ...s, club })) }
      return copy
    })
  }
  function removeGroup(idx: number) {
    setGroups((gs) => (gs ? gs.filter((_, i) => i !== idx) : gs))
  }

  const total = groups?.reduce((a, g) => a + g.shots.length, 0) ?? 0

  function confirm() {
    if (!groups) return
    const shots: ShotDraft[] = groups.flatMap((g) => g.shots.map(({ rawClub: _r, ...s }) => s))
    onImport(shots)
    setText('')
    setGroups(null)
    setSkipped([])
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="field-label">粘贴或上传弹道数据（任意格式）</label>
        <textarea
          className="field-input min-h-32 resize-none font-mono text-xs leading-relaxed"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            '把测距仪/模拟器的数据粘进来（列顺序、字段名都不限），点「AI 识别」自动整理成逐杆数据。\n也可以点「图片」上传一张模拟器截图，自动读出数据。'
          }
        />
      </div>

      {!aiReady && (
        <div className="rounded-2xl bg-butter/40 px-4 py-2.5 text-xs text-ink">
          「AI 识别 / 图片」需要先在 Vercel 配好 <b>DEEPSEEK_API_KEY</b>；未配置时可用下面的「快速解析」。
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => aiParse(text)}
          disabled={!text.trim() || !aiReady || busy != null}
          className="btn-primary flex flex-1 items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Sparkles size={17} /> AI 识别
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={!imageReady || busy != null}
          className="btn-ghost flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <ImagePlus size={17} /> 图片{visionReady ? '' : aiReady ? '(OCR)' : ''}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onPickImage(f)
            if (fileRef.current) fileRef.current.value = ''
          }}
        />
      </div>
      <button
        onClick={quickParse}
        disabled={!text.trim() || busy != null}
        className="flex w-full items-center justify-center gap-1.5 rounded-pill bg-white py-2 text-sm font-semibold text-ink-soft shadow-soft active:scale-95 disabled:opacity-50"
      >
        <Wand2 size={15} /> 快速解析（标准格式 · 离线免费）
      </button>

      {busy && (
        <div className="flex items-center justify-center gap-3 rounded-2xl bg-sage-soft/30 py-3 text-sm text-ink">
          <motion.div
            className="h-5 w-5 rounded-full border-2 border-peach border-t-coral"
            animate={{ rotate: 360 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
          />
          {busy === 'ocr' ? `正在识别图片文字…${ocrPct}%` : '小教练正在整理数据…'}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-coral-soft/30 px-4 py-3 text-sm text-coral-deep">{error}</div>
      )}

      {groups && groups.length === 0 && !busy && (
        <div className="rounded-2xl bg-butter/40 px-4 py-3 text-sm text-ink">
          没解析出数据，试试「AI 识别」，或用「手动」模式录入 🐣
        </div>
      )}

      {groups && groups.length > 0 && (
        <>
          <div className="space-y-3">
            {groups.map((g, i) => {
              const st = groupStats(g)
              return (
                <motion.div
                  key={i}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="card p-3"
                >
                  <div className="flex items-center gap-2">
                    <select
                      value={g.club}
                      onChange={(e) => setGroupClub(i, e.target.value)}
                      className="rounded-pill border-2 border-peach bg-white px-3 py-1.5 text-sm font-bold text-ink focus:border-coral focus:outline-none"
                    >
                      {!CLUBS.some((c) => c.value === g.club) && (
                        <option value={g.club}>{g.rawClub}（自定义）</option>
                      )}
                      {CLUBS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex-1 text-xs text-ink-soft">
                      {g.shots.length} 杆
                      {st.avgCarry != null && ` · 均 ${st.avgCarry}yd`}
                      {st.smash != null && ` · Smash ${st.smash}`}
                    </div>
                    <button
                      onClick={() => removeGroup(i)}
                      className="grid h-8 w-8 place-items-center rounded-pill bg-peach/60 active:scale-90"
                    >
                      <Trash2 size={15} className="text-coral-deep" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {g.shots.slice(0, 12).map((s, k) => (
                      <span
                        key={k}
                        className="rounded-md bg-sage-soft/40 px-1.5 py-0.5 text-[11px] font-semibold text-sage-deep"
                      >
                        {s.carry != null ? `${Math.round(s.carry)}` : '—'}
                        {s.ball_flight && s.ball_flight !== 'STRAIGHT' ? '*' : ''}
                      </span>
                    ))}
                  </div>
                  {g.rawClub !== clubLabel(g.club) && !CLUBS.some((c) => c.value === g.club) && (
                    <p className="mt-1 text-[11px] text-ink-soft/70">原始杆名：{g.rawClub}</p>
                  )}
                </motion.div>
              )
            })}
          </div>

          {skipped.length > 0 && (
            <div className="rounded-2xl bg-butter/40 px-4 py-3 text-xs text-ink">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <AlertTriangle size={14} /> {skipped.length} 行没能识别（已跳过）
              </div>
              <div className="max-h-20 overflow-y-auto no-scrollbar text-ink-soft">
                {skipped.slice(0, 5).map((l, i) => (
                  <div key={i} className="truncate">
                    {l}
                  </div>
                ))}
              </div>
            </div>
          )}

          <button onClick={confirm} className="btn-primary w-full">
            加入本次（{total} 杆）
          </button>
        </>
      )}
    </div>
  )
}
