import { useEffect, useState } from 'react'
import { BottomSheet } from '@/components/BottomSheet'
import { ChipGroup, StarRating } from '@/components/ui'
import {
  BALL_FLIGHTS,
  CLUBS,
  DISPERSIONS,
  clubLabel,
  type BallFlightValue,
  type ClubEntryDraft,
  type ClubValue,
  type DispersionValue,
} from '@/lib/domain'

const EMPTY: ClubEntryDraft = {
  club: '7i',
  ball_count: null,
  target_distance: null,
  avg_carry: null,
  contact_quality: null,
  ball_flight: null,
  dispersion: null,
  notes: null,
}

export function ClubEntrySheet({
  open,
  initial,
  usedClubs,
  onClose,
  onSave,
}: {
  open: boolean
  initial: ClubEntryDraft | null
  usedClubs: ClubValue[]
  onClose: () => void
  onSave: (entry: ClubEntryDraft) => void
}) {
  const [draft, setDraft] = useState<ClubEntryDraft>(initial ?? EMPTY)

  useEffect(() => {
    if (open) {
      // 新建时默认选一个还没记过的号杆
      if (initial) {
        setDraft(initial)
      } else {
        const firstUnused = CLUBS.find((c) => !usedClubs.includes(c.value))
        setDraft({ ...EMPTY, club: firstUnused?.value ?? '7i' })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function set<K extends keyof ClubEntryDraft>(key: K, val: ClubEntryDraft[K]) {
    setDraft((d) => ({ ...d, [key]: val }))
  }

  function numOrNull(v: string): number | null {
    if (v.trim() === '') return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initial ? `编辑 · ${clubLabel(draft.club)}` : '添加一支球杆'}
    >
      <div className="space-y-4">
        <div>
          <label className="field-label">选择号杆</label>
          <div className="max-h-40 overflow-y-auto rounded-2xl border-2 border-peach bg-white p-2 no-scrollbar">
            <ChipGroup
              options={CLUBS.map((c) => ({
                value: c.value,
                label: c.label,
                emoji: c.emoji,
              }))}
              value={draft.club}
              onChange={(v) => set('club', v)}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="field-label">球数</label>
            <input
              type="number"
              inputMode="numeric"
              className="field-input text-center"
              value={draft.ball_count ?? ''}
              onChange={(e) => set('ball_count', numOrNull(e.target.value))}
              placeholder="20"
            />
          </div>
          <div>
            <label className="field-label">目标距离</label>
            <input
              type="number"
              inputMode="numeric"
              className="field-input text-center"
              value={draft.target_distance ?? ''}
              onChange={(e) => set('target_distance', numOrNull(e.target.value))}
              placeholder="米"
            />
          </div>
          <div>
            <label className="field-label">平均 carry</label>
            <input
              type="number"
              inputMode="numeric"
              className="field-input text-center"
              value={draft.avg_carry ?? ''}
              onChange={(e) => set('avg_carry', numOrNull(e.target.value))}
              placeholder="米"
            />
          </div>
        </div>

        <div>
          <label className="field-label">击球质量</label>
          <StarRating
            value={draft.contact_quality}
            onChange={(v) => set('contact_quality', v)}
          />
        </div>

        <div>
          <label className="field-label">主要球路</label>
          <ChipGroup<BallFlightValue>
            options={BALL_FLIGHTS.map((b) => ({
              value: b.value,
              label: b.label,
              emoji: b.emoji,
            }))}
            value={draft.ball_flight}
            onChange={(v) => set('ball_flight', v)}
          />
        </div>

        <div>
          <label className="field-label">方向散布</label>
          <ChipGroup<DispersionValue>
            options={DISPERSIONS}
            value={draft.dispersion}
            onChange={(v) => set('dispersion', v)}
          />
        </div>

        <div>
          <label className="field-label">小备注（可选）</label>
          <input
            className="field-input"
            value={draft.notes ?? ''}
            onChange={(e) => set('notes', e.target.value || null)}
            placeholder="例如：换了握把、找到节奏了…"
          />
        </div>

        <div className="flex gap-3 pt-1">
          <button className="btn-ghost flex-1" onClick={onClose}>
            取消
          </button>
          <button
            className="btn-primary flex-1"
            onClick={() => {
              onSave(draft)
              onClose()
            }}
          >
            保存这支杆
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
