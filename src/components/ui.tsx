import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Mascot, type MascotMood } from './Mascot'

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
    <div className="px-1 pb-1 pt-2">
      <h1 className="text-2xl font-bold text-ink">
        {emoji && <span className="mr-2">{emoji}</span>}
        {title}
      </h1>
      {subtitle && <p className="mt-0.5 text-sm text-ink-soft">{subtitle}</p>}
    </div>
  )
}

// 大数字统计小卡
export function StatTile({
  value,
  label,
  emoji,
  accent = 'coral',
}: {
  value: ReactNode
  label: string
  emoji?: string
  accent?: 'coral' | 'sage' | 'sky' | 'butter'
}) {
  const bg = {
    coral: 'bg-coral-soft/40',
    sage: 'bg-sage-soft/50',
    sky: 'bg-sky/30',
    butter: 'bg-butter/40',
  }[accent]
  return (
    <div className={`flex flex-1 flex-col items-center rounded-2xl ${bg} px-2 py-3`}>
      <div className="text-2xl font-bold text-ink">
        {emoji && <span className="mr-1 text-lg">{emoji}</span>}
        {value}
      </div>
      <div className="mt-0.5 text-xs font-semibold text-ink-soft">{label}</div>
    </div>
  )
}
