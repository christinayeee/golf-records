import { useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, Trash2 } from 'lucide-react'
import { CLUBS, FLIGHTS, clubLabel, type ShotDraft } from '@/lib/domain'

type Row = {
  club_speed: string
  ball_speed: string
  launch_angle: string
  side_angle: string
  ball_flight: string
  carry: string
  roll: string
  total_distance: string
}

const EMPTY_ROW: Row = {
  club_speed: '',
  ball_speed: '',
  launch_angle: '',
  side_angle: '',
  ball_flight: '',
  carry: '',
  roll: '',
  total_distance: '',
}

const FIELDS: { key: keyof Row; label: string }[] = [
  { key: 'carry', label: 'Carry' },
  { key: 'total_distance', label: '总距' },
  { key: 'ball_speed', label: '球速' },
  { key: 'club_speed', label: '杆速' },
  { key: 'launch_angle', label: '起飞角' },
  { key: 'side_angle', label: 'Side' },
  { key: 'roll', label: '滚动' },
]

function n(s: string): number | null {
  if (s.trim() === '') return null
  const v = Number(s)
  return Number.isFinite(v) ? v : null
}

export function ManualShotGrid({ onAdd }: { onAdd: (shots: ShotDraft[]) => void }) {
  const [club, setClub] = useState('7i')
  const [rows, setRows] = useState<Row[]>([{ ...EMPTY_ROW }])

  function setCell(i: number, key: keyof Row, val: string) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, [key]: val } : r)))
  }
  function addRow() {
    setRows((rs) => [...rs, { ...EMPTY_ROW }])
  }
  function removeRow(i: number) {
    setRows((rs) => (rs.length === 1 ? rs : rs.filter((_, idx) => idx !== i)))
  }

  function commit() {
    const shots: ShotDraft[] = rows
      .map((r, idx) => ({
        club,
        shot_no: idx + 1,
        club_speed: n(r.club_speed),
        ball_speed: n(r.ball_speed),
        launch_angle: n(r.launch_angle),
        side_angle: n(r.side_angle),
        ball_flight: r.ball_flight || null,
        carry: n(r.carry),
        roll: n(r.roll),
        total_distance: n(r.total_distance),
        side_carry: null,
        back_spin: null,
        side_spin: null,
        face_angle: null,
        notes: null,
      }))
      // 至少填了 Carry 或 总距 才算有效
      .filter((s) => s.carry != null || s.total_distance != null)
    if (!shots.length) return
    onAdd(shots)
    setRows([{ ...EMPTY_ROW }])
  }

  const validCount = rows.filter((r) => r.carry.trim() || r.total_distance.trim()).length

  return (
    <div className="space-y-3">
      <div>
        <label className="field-label">选择号杆</label>
        <select
          value={club}
          onChange={(e) => setClub(e.target.value)}
          className="field-input"
        >
          {CLUBS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {rows.map((r, i) => (
          <motion.div
            key={i}
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="card p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-ink-soft">第 {i + 1} 杆</span>
              <button
                onClick={() => removeRow(i)}
                className="grid h-7 w-7 place-items-center rounded-pill bg-peach/60 active:scale-90"
              >
                <Trash2 size={14} className="text-coral-deep" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {FIELDS.map(({ key, label }) => (
                <div key={key}>
                  <label className="mb-0.5 block text-center text-[10px] font-semibold text-ink-soft">
                    {label}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={r[key]}
                    onChange={(e) => setCell(i, key, e.target.value)}
                    className="w-full rounded-xl border-2 border-peach bg-white px-1 py-2 text-center text-sm focus:border-coral focus:outline-none"
                  />
                </div>
              ))}
              <div>
                <label className="mb-0.5 block text-center text-[10px] font-semibold text-ink-soft">
                  球路
                </label>
                <select
                  value={r.ball_flight}
                  onChange={(e) => setCell(i, 'ball_flight', e.target.value)}
                  className="w-full rounded-xl border-2 border-peach bg-white px-1 py-2 text-center text-xs focus:border-coral focus:outline-none"
                >
                  <option value="">—</option>
                  {FLIGHTS.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <button
        onClick={addRow}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-coral-soft bg-white/60 py-3 font-bold text-coral-deep active:scale-95"
      >
        <Plus size={18} /> 再加一杆
      </button>

      <button onClick={commit} disabled={validCount === 0} className="btn-primary w-full disabled:opacity-50">
        加入本次（{validCount} 杆 · {clubLabel(club)}）
      </button>
    </div>
  )
}
