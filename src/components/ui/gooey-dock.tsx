import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'

export interface GooeyDockItem {
  icon: LucideIcon
  label: string
  onClick?: () => void
}

// 液态果冻底部导航：
// - 底层两颗珊瑚色 blob（一快一慢跟随选中项），被 SVG goo 滤镜黏成拉伸的液体，
//   静止时合并成一颗水滴落在选中项下方。
// - 图标层在上方、不受滤镜，保持清晰；选中项图标上浮 + 弹跳变色。
export default function GooeyDock({
  items,
  activeIndex,
}: {
  items: GooeyDockItem[]
  activeIndex: number
}) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = rowRef.current
    if (!el) return
    const update = () => setWidth(el.clientWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const n = items.length
  const cell = width / n
  const centerX = (i: number) => cell * (i + 0.5)
  const BLOB = 46 // 水滴直径
  const activeX = centerX(activeIndex) - BLOB / 2

  return (
    <div className="relative">
      {/* SVG goo 滤镜定义（不占空间） */}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <filter id="birdie-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"
              result="goo"
            />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>
      </svg>

      <div ref={rowRef} className="relative flex items-stretch">
        {/* 液体指示层（在图标下方） */}
        {width > 0 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ filter: 'url(#birdie-goo)' }}
          >
            {/* 慢跟随的尾巴 blob */}
            <motion.span
              className="absolute rounded-full bg-coral-soft"
              style={{ width: BLOB, height: BLOB, top: 2 }}
              animate={{ x: activeX }}
              transition={{ type: 'spring', stiffness: 180, damping: 18 }}
            />
            {/* 主 blob（快跟随），带一小截「垂到底」的水滴颈 */}
            <motion.span
              className="absolute rounded-full bg-coral"
              style={{ width: BLOB, height: BLOB, top: 2 }}
              animate={{ x: activeX }}
              transition={{ type: 'spring', stiffness: 520, damping: 30 }}
            />
            <motion.span
              className="absolute rounded-full bg-coral"
              style={{ width: BLOB * 0.7, height: BLOB * 0.7, top: BLOB * 0.55 }}
              animate={{ x: activeX + BLOB * 0.15 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            />
          </div>
        )}

        {/* 图标层 */}
        {items.map((item, i) => {
          const active = i === activeIndex
          const Icon = item.icon
          return (
            <button
              key={i}
              type="button"
              onClick={item.onClick}
              className="relative z-10 flex flex-1 flex-col items-center gap-0.5 py-1.5"
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <motion.span
                animate={active ? { y: -8, scale: 1.12 } : { y: 0, scale: 1 }}
                whileTap={{ scale: 0.82 }}
                transition={{ type: 'spring', stiffness: 500, damping: 16 }}
                className="grid place-items-center"
              >
                <Icon
                  size={22}
                  strokeWidth={2.4}
                  className={active ? 'text-white' : 'text-ink-soft'}
                />
              </motion.span>
              <motion.span
                animate={{
                  color: active ? '#F27E63' : '#9C8574',
                  y: active ? -2 : 0,
                }}
                className="text-[11px] font-bold"
              >
                {item.label}
              </motion.span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
