import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { Mascot } from './Mascot'

const COLORS = ['#FF9F87', '#FFD97D', '#8FBF9F', '#A7D3E8', '#FFB9A8']

// 记录完成时的庆祝弹层：彩纸 + 吉祥物欢呼
export function Celebrate({
  show,
  title = '记录完成啦！',
  subtitle = 'Birdie 为你鼓掌 👏',
  onDone,
}: {
  show: boolean
  title?: string
  subtitle?: string
  onDone?: () => void
}) {
  useEffect(() => {
    if (show && onDone) {
      const t = setTimeout(onDone, 2200)
      return () => clearTimeout(t)
    }
  }, [show, onDone])

  const pieces = Array.from({ length: 28 })

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-cream/80 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDone}
        >
          {/* 彩纸 */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {pieces.map((_, i) => {
              const left = Math.random() * 100
              const delay = Math.random() * 0.3
              const size = 8 + Math.random() * 8
              const color = COLORS[i % COLORS.length]
              const rounded = i % 2 === 0
              return (
                <motion.span
                  key={i}
                  className="absolute top-0"
                  style={{
                    left: `${left}%`,
                    width: size,
                    height: size,
                    background: color,
                    borderRadius: rounded ? '50%' : '3px',
                  }}
                  initial={{ y: -40, opacity: 0, rotate: 0 }}
                  animate={{ y: '100vh', opacity: [0, 1, 1, 0], rotate: 360 }}
                  transition={{ duration: 1.8 + Math.random(), delay, ease: 'easeIn' }}
                />
              )
            })}
          </div>

          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="flex flex-col items-center"
          >
            <Mascot mood="cheer" size={140} float={false} />
            <h2 className="mt-2 text-2xl font-bold text-ink">{title}</h2>
            <p className="mt-1 text-ink-soft">{subtitle}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
