import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Mascot } from '@/components/Mascot'

// 极简 markdown 渲染：支持 #/##/### 标题、- 列表、**加粗**、空行分段
function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return (
        <b key={i} className="font-bold text-ink">
          {p.slice(2, -2)}
        </b>
      )
    }
    return <span key={i}>{p}</span>
  })
}

function renderMarkdown(md: string): ReactNode {
  const lines = md.split('\n')
  const blocks: ReactNode[] = []
  let list: string[] = []
  let key = 0

  const flushList = () => {
    if (list.length) {
      blocks.push(
        <ul key={`ul-${key++}`} className="my-1.5 space-y-1 pl-1">
          {list.map((item, i) => (
            <li key={i} className="flex gap-2 text-sm text-ink">
              <span className="text-coral">•</span>
              <span>{renderInline(item)}</span>
            </li>
          ))}
        </ul>,
      )
      list = []
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (/^\s*[-*]\s+/.test(line)) {
      list.push(line.replace(/^\s*[-*]\s+/, ''))
      continue
    }
    flushList()
    if (line.trim() === '') continue
    const h = line.match(/^(#{1,3})\s+(.*)$/)
    if (h) {
      blocks.push(
        <h4 key={`h-${key++}`} className="mb-1 mt-3 text-sm font-bold text-coral-deep">
          {renderInline(h[2])}
        </h4>,
      )
      continue
    }
    // 形如 "1）..." "2)..." 的小节标题也加粗一点
    blocks.push(
      <p key={`p-${key++}`} className="my-1.5 text-sm leading-relaxed text-ink">
        {renderInline(line)}
      </p>,
    )
  }
  flushList()
  return blocks
}

export function AiBubble({ title, content }: { title: string; content: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-2"
    >
      <div className="mb-2 flex items-center gap-2">
        <Mascot mood="happy" size={40} float={false} />
        <span className="rounded-pill bg-sage-soft/60 px-3 py-1 text-xs font-bold text-sage-deep">
          {title}
        </span>
      </div>
      <div className="rounded-blob rounded-tl-md bg-white p-4 shadow-soft">
        {renderMarkdown(content)}
      </div>
    </motion.div>
  )
}
