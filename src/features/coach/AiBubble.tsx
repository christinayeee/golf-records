import { motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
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
      <AiBody content={content} />
    </motion.div>
  )
}

// 拆分 TL;DR（=== 之前）与详情（=== 之后，可折叠）
function AiBody({ content }: { content: string }) {
  const [open, setOpen] = useState(false)
  const parts = content.split(/^\s*={3,}\s*$/m)
  const tldr = parts[0].trim()
  const details = parts.slice(1).join('\n').trim()

  return (
    <div className="rounded-blob rounded-tl-md bg-white p-4 shadow-soft">
      {renderMarkdown(tldr)}
      {details && (
        <>
          <button
            onClick={() => setOpen((o) => !o)}
            className="mt-2 flex w-full items-center justify-center gap-1 rounded-pill bg-peach/50 py-2 text-xs font-bold text-coral-deep active:scale-95"
          >
            {open ? '收起详细分析' : '展开详细分析'}
            <ChevronDown
              size={14}
              className={`transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>
          {open && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-2 overflow-hidden border-t border-peach pt-2"
            >
              {renderMarkdown(details)}
            </motion.div>
          )}
        </>
      )}
    </div>
  )
}
