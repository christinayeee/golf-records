import { motion } from 'framer-motion'

export type MascotMood = 'happy' | 'cheer' | 'think' | 'sleep' | 'wave'

const FACE: Record<MascotMood, { eyes: string; mouth: string }> = {
  happy: { eyes: 'M0 0', mouth: 'M110 148 Q120 160 130 148' },
  cheer: { eyes: 'M0 0', mouth: 'M108 146 Q120 168 132 146' },
  think: { eyes: 'M0 0', mouth: 'M112 152 Q120 148 128 154' },
  sleep: { eyes: 'M0 0', mouth: 'M112 152 Q120 158 128 152' },
  wave: { eyes: 'M0 0', mouth: 'M110 148 Q120 162 130 148' },
}

interface Props {
  mood?: MascotMood
  size?: number
  float?: boolean
  className?: string
}

// 小球童吉祥物：可根据 mood 变化表情，可漂浮
export function Mascot({ mood = 'happy', size = 120, float = true, className }: Props) {
  const face = FACE[mood]
  const sleeping = mood === 'sleep'
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      className={className}
      animate={float ? { y: [0, -6, 0] } : undefined}
      transition={float ? { duration: 3, repeat: Infinity, ease: 'easeInOut' } : undefined}
      role="img"
      aria-label="Birdie 小球童"
    >
      <ellipse cx="120" cy="214" rx="58" ry="12" fill="#F27E63" opacity="0.15" />
      {/* 小树苗 */}
      <path d="M120 44 C120 24 108 18 100 22 C110 26 112 36 120 44Z" fill="#8FBF9F" />
      <path d="M120 44 C120 24 132 18 140 22 C130 26 128 36 120 44Z" fill="#5E9E75" />
      <rect x="117" y="40" width="6" height="18" rx="3" fill="#5E9E75" />
      {/* 身体 */}
      <circle cx="120" cy="128" r="76" fill="#FFFDF9" stroke="#FFE7D6" strokeWidth="4" />
      <g fill="#FFE7D6">
        <circle cx="86" cy="104" r="5" />
        <circle cx="106" cy="92" r="5" />
        <circle cx="150" cy="94" r="5" />
        <circle cx="168" cy="112" r="5" />
        <circle cx="80" cy="140" r="5" />
        <circle cx="164" cy="150" r="5" />
        <circle cx="98" cy="170" r="5" />
        <circle cx="140" cy="176" r="5" />
      </g>
      <circle cx="86" cy="140" r="12" fill="#FFB9A8" opacity="0.7" />
      <circle cx="154" cy="140" r="12" fill="#FFB9A8" opacity="0.7" />
      {/* 眼睛：睡觉时闭眼 */}
      {sleeping ? (
        <>
          <path d="M92 126 Q100 132 108 126" stroke="#5B4636" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M132 126 Q140 132 148 126" stroke="#5B4636" strokeWidth="4" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx="100" cy="126" r="8" fill="#5B4636" />
          <circle cx="140" cy="126" r="8" fill="#5B4636" />
          <circle cx="102.5" cy="123" r="2.6" fill="#fff" />
          <circle cx="142.5" cy="123" r="2.6" fill="#fff" />
        </>
      )}
      <path d={face.mouth} stroke="#5B4636" strokeWidth="4" strokeLinecap="round" fill="none" />
      {/* 欢呼/挥手：小手举球杆 */}
      {(mood === 'cheer' || mood === 'wave') && (
        <motion.g
          style={{ originX: '190px', originY: '150px' }}
          animate={{ rotate: [0, -18, 0] }}
          transition={{ duration: 0.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="186" y="96" width="6" height="60" rx="3" fill="#9C8574" transform="rotate(20 190 150)" />
          <circle cx="202" cy="100" r="9" fill="#8FBF9F" />
        </motion.g>
      )}
      {sleeping && (
        <text x="170" y="90" fontSize="24" fill="#9C8574" opacity="0.7">z</text>
      )}
    </motion.svg>
  )
}
