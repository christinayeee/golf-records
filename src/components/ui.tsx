import { motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { Mascot, type MascotMood } from './Mascot'
import { BottomSheet } from './BottomSheet'

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={`card p-4 ${onClick ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

export function SectionTitle({
  children,
  right,
}: {
  children: ReactNode
  right?: ReactNode
}) {
  return (
    <div className="mb-2 mt-4 flex items-center justify-between px-1">
      <h2 className="text-base font-bold text-ink">{children}</h2>
      {right}
    </div>
  )
}

// 单选/多选芯片组
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  columns,
}: {
  options: { value: T; label: string; emoji?: string }[]
  value: T | null
  onChange: (v: T) => void
  columns?: number
}) {
  return (
    <div
      className="flex flex-wrap gap-2"
      style={columns ? { display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))` } : undefined}
    >
      {options.map((o) => {
        const active = value === o.value
        return (
          <motion.button
            key={o.value}
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => onChange(o.value)}
            className={`chip border-2 ${
              active
                ? 'border-coral bg-coral text-white shadow-soft'
                : 'border-peach bg-white text-ink'
            }`}
          >
            {o.emoji && <span className="mr-1">{o.emoji}</span>}
            {o.label}
          </motion.button>
        )
      })}
    </div>
  )
}

// 1-5 星击球质量
export function StarRating({
  value,
  onChange,
  size = 34,
}: {
  value: number | null
  onChange: (v: number) => void
  size?: number
}) {
  return (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = value != null && n <= value
        return (
          <motion.button
            key={n}
            type="button"
            whileTap={{ scale: 0.8 }}
            onClick={() => onChange(n)}
            style={{ fontSize: size }}
            className="leading-none"
            aria-label={`${n} 星`}
          >
            <span className={active ? '' : 'opacity-30 grayscale'}>⭐</span>
          </motion.button>
        )
      })}
    </div>
  )
}

export function EmptyState({
  mood = 'wave',
  title,
  subtitle,
  action,
}: {
  mood?: MascotMood
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-8 py-10 text-center">
      <Mascot mood={mood} size={120} />
      <h3 className="mt-3 text-lg font-bold text-ink">{title}</h3>
      {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10">
      <motion.div
        className="h-10 w-10 rounded-full border-4 border-peach border-t-coral"
        animate={{ rotate: 360 }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
      />
      {label && <p className="text-sm text-ink-soft">{label}</p>}
    </div>
  )
}

export function PageHeader({
  title,
  emoji,
  subtitle,
}: {
  title: string
  emoji?: string
  subtitle?: string
}) {
  return (
    <div className="px-1 pb-2 pt-3">
      <h1 className="font-display text-[28px] font-semibold leading-tight text-ink">
        {title}
        {emoji && <span className="ml-2 align-middle text-2xl">{emoji}</span>}
      </h1>
      {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
    </div>
  )
}

// 大数字统计小卡（编辑风：衬线大数字 + 柔和底）
export function StatTile({
  value,
  label,
  emoji,
  accent = 'coral',
}: {
  value: ReactNode
  label: string
  emoji?: string
  accent?: 'coral' | 'sage' | 'sky' | 'butter' | 'clay'
}) {
  const bg = {
    coral: 'bg-coral-soft/35',
    sage: 'bg-sage-soft/45',
    sky: 'bg-sky/25',
    butter: 'bg-butter/35',
    clay: 'bg-clay/15',
  }[accent]
  return (
    <div className={`flex flex-1 flex-col items-center rounded-3xl ${bg} px-2 py-4`}>
      <div className="font-display text-3xl font-semibold leading-none text-ink">
        {emoji && <span className="mr-1 align-middle text-base">{emoji}</span>}
        {value}
      </div>
      <div className="mt-1.5 text-[11px] font-semibold text-ink-soft">{label}</div>
    </div>
  )
}

// 药丸分段切换（滑动指示，framer layoutId）
export function SegTabs<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={`flex gap-1 rounded-pill bg-peach/50 p-1 ${className}`}>
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className="relative flex-1 rounded-pill px-3 py-1.5 text-sm font-bold"
          >
            {active && (
              <motion.span
                layoutId={`seg-${options.map((x) => x.value).join('-')}`}
                className="absolute inset-0 rounded-pill bg-white shadow-soft"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span className={`relative z-10 ${active ? 'text-coral-deep' : 'text-ink-soft'}`}>
              {o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// 可点 ⓘ，弹出术语解释
export function InfoDot({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
        }}
        className="inline-grid h-4 w-4 place-items-center rounded-full bg-ink-soft/20 text-[10px] font-bold text-ink-soft align-middle"
        aria-label={`${title} 说明`}
      >
        i
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="pb-2 text-sm leading-relaxed text-ink">{children}</div>
      </BottomSheet>
    </>
  )
}

// 落点散布条：在 0..max 轴上画出 [mean-σ, mean+σ] 的范围
export function SpreadBar({
  mean,
  std,
  max,
}: {
  mean: number
  std: number
  max: number
}) {
  const lo = Math.max(0, mean - std)
  const hi = Math.min(max, mean + std)
  const left = (lo / max) * 100
  const width = Math.max(2, ((hi - lo) / max) * 100)
  const center = (mean / max) * 100
  return (
    <div className="relative h-2 w-full rounded-full bg-peach/50">
      <div
        className="absolute h-full rounded-full bg-sage/70"
        style={{ left: `${left}%`, width: `${width}%` }}
      />
      <div
        className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sage-deep"
        style={{ left: `${center}%` }}
      />
    </div>
  )
}
