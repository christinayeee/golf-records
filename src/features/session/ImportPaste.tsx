import { useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, Trash2, Wand2 } from 'lucide-react'
import { parseShots, type ParseGroup } from '@/lib/parseShots'
import { CLUBS, clubLabel, smashFactor, type ShotDraft } from '@/lib/domain'

const SAMPLE = `7号铁|1|37.8|54.4|33.9|1.5|STRAIGHT|102.1|12.4|10.9%|114.6
7号铁|2|40.5|58.3|33.3|-2.7|STRAIGHT|107.4|10.8|9.1%|118.2`

function groupStats(g: ParseGroup) {
  const carries = g.shots.map((s) => s.carry).filter((v): v is number => v != null)
  const balls = g.shots.map((s) => s.ball_speed).filter((v): v is number => v != null)
  const clubs = g.shots.map((s) => s.club_speed).filter((v): v is number => v != null)
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
  const avgBall = avg(balls)
  const avgClub = avg(clubs)
  return {
    avgCarry: carries.length ? Math.round(avg(carries)!) : null,
    smash: smashFactor(avgBall, avgClub),
  }
}

export function ImportPaste({ onImport }: { onImport: (shots: ShotDraft[]) => void }) {
  const [text, setText] = useState('')
  const [groups, setGroups] = useState<ParseGroup[] | null>(null)
  const [skipped, setSkipped] = useState<string[]>([])

  function doParse() {
    const res = parseShots(text)
    setGroups(res.groups)
    setSkipped(res.skipped)
  }

  function setGroupClub(idx: number, club: string) {
    setGroups((gs) => {
      if (!gs) return gs
      const copy = gs.map((g) => ({ ...g, shots: [...g.shots] }))
      copy[idx] = {
        ...copy[idx],
        club,
        shots: copy[idx].shots.map((s) => ({ ...s, club })),
      }
      return copy
    })
  }
  function removeGroup(idx: number) {
    setGroups((gs) => (gs ? gs.filter((_, i) => i !== idx) : gs))
  }

  const total = groups?.reduce((a, g) => a + g.shots.length, 0) ?? 0

  function confirm() {
    if (!groups) return
    const shots: ShotDraft[] = groups.flatMap((g) =>
      g.shots.map(({ rawClub: _raw, ...s }) => s),
    )
    onImport(shots)
    setText('')
    setGroups(null)
    setSkipped([])
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="field-label">粘贴弹道仪数据</label>
        <textarea
          className="field-input min-h-32 resize-none font-mono text-xs leading-relaxed"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`每行一杆，支持 | / Tab / 逗号 / 空格 分隔，会自动按球杆分组。\n例如：\n${SAMPLE}`}
        />
        <p className="mt-1 text-xs text-ink-soft/80">
          列序：球杆 · 杆号 · 杆速 · 球速 · 起飞角 · Side · 飞行轨迹 · Carry · 滚动 · (占比) · 总距离。
          「一、7号铁（12杆）」这类标题行会自动忽略。
        </p>
      </div>

      <div className="flex gap-2">
        <button
          onClick={doParse}
          disabled={!text.trim()}
          className="btn-primary flex flex-1 items-center justify-center gap-2 disabled:opacity-50"
        >
          <Wand2 size={18} /> 解析预览
        </button>
        {!text && (
          <button className="btn-ghost" onClick={() => setText(SAMPLE)}>
            填个示例
          </button>
        )}
      </div>

      {groups && groups.length === 0 && (
        <div className="rounded-2xl bg-butter/40 px-4 py-3 text-sm text-ink">
          没解析出数据，检查一下格式，或用「手动」模式录入 🐣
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
                      {/* 若识别到的杆不在标准表里，保留原始项 */}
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
                  {/* 迷你预览：前几杆的 Carry */}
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
