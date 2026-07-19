import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Sparkles } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { PageHeader, Spinner, EmptyState, SegTabs } from '@/components/ui'
import { Mascot } from '@/components/Mascot'
import { AiBubble } from './AiBubble'
import { useAiHealth, useAiReports, useSessions } from '@/lib/queries'
import { analyzeTrend, AiError, type AiMode } from '@/lib/ai'
import { saveAiReport } from '@/lib/db'
import { loadAiSettings } from '@/lib/settings'
import type { SessionWithShots } from '@/lib/domain'

const ANALYZE_COUNT = 10

export function CoachPage() {
  const qc = useQueryClient()
  const { data: sessions, isLoading } = useSessions()
  const { data: reports } = useAiReports()
  const { data: health } = useAiHealth()
  const [latest, setLatest] = useState<string | null>(null)
  const [mode, setMode] = useState<AiMode>('quick')
  const keyReady = health !== false // 加载中(undefined)时不拦，避免闪烁

  const analyze = useMutation({
    mutationFn: async ({ list, force }: { list: SessionWithShots[]; force: boolean }) => {
      const { text, cached } = await analyzeTrend(list, mode, force)
      // 命中缓存不重复入库，避免「往期分析」被灌水
      if (!cached) {
        await saveAiReport({ type: 'trend', content: text, model: loadAiSettings().model })
        qc.invalidateQueries({ queryKey: ['ai_reports'] })
      }
      return text
    },
    onSuccess: (text) => setLatest(text),
  })

  if (isLoading) return <Spinner label="加载中…" />

  const recent = (sessions ?? []).slice(0, ANALYZE_COUNT)
  const trendReports = (reports ?? []).filter((r) => r.type === 'trend')

  return (
    <div className="pb-4">
      <PageHeader title="AI 小教练" emoji="🤖" subtitle="用你的数据，给你教练级的分析与建议" />

      {health === false && (
        <div className="mt-3 rounded-2xl bg-butter/40 px-4 py-3 text-sm text-ink">
          AI 还没就绪～需要在部署平台 <b>Vercel</b> 的环境变量里配置
          <code className="mx-1 rounded bg-peach px-1.5 py-0.5 text-xs">DEEPSEEK_API_KEY</code>
          再重新部署。详见
          <Link to="/me" className="mx-1 font-bold text-coral-deep underline">
            我的 → AI 设置
          </Link>
          🐣
        </div>
      )}

      {/* 分析入口 */}
      <div className="mt-4 rounded-blob bg-gradient-to-br from-sage-soft/50 to-sky/30 p-5">
        <div className="flex items-center gap-3">
          <Mascot mood="think" size={64} float={false} />
          <div className="flex-1">
            <h2 className="font-bold text-ink">来一次综合体检？</h2>
            <p className="text-sm text-ink-soft">
              我会分析你最近 {recent.length} 次练习的趋势、优势和该改进的地方，
              再给你一份可执行的训练计划。
            </p>
          </div>
        </div>
        <SegTabs
          className="mt-4"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'quick', label: '⚡ 快速点评' },
            { value: 'deep', label: '🔬 深度体检' },
          ]}
        />
        <button
          onClick={() => analyze.mutate({ list: recent, force: false })}
          disabled={!keyReady || recent.length === 0 || analyze.isPending}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-pill bg-coral py-3.5 font-bold text-white shadow-soft active:scale-95 transition-transform disabled:opacity-50"
        >
          <Sparkles size={20} />
          {analyze.isPending
            ? '小教练正在分析…'
            : recent.length === 0
              ? '先去记录几次练习吧'
              : mode === 'quick'
                ? '开始快速点评'
                : '开始深度体检'}
        </button>
        <p className="mt-2 text-center text-[11px] text-ink-soft/80">
          {mode === 'quick' ? '几句话点出重点，省时省成本' : '完整趋势 + 训练计划，深入但更慢'}
          ·结果会缓存，重复点不重复扣费
        </p>
      </div>

      {analyze.isError && (
        <p className="mt-3 text-center text-sm text-coral-deep">
          {analyze.error instanceof AiError
            ? analyze.error.message
            : '分析失败，稍后再试试～'}
        </p>
      )}

      {analyze.isPending && (
        <div className="mt-4">
          <Spinner label="小教练在翻你的练球本子…" />
        </div>
      )}

      {latest && (
        <div className="mt-4">
          <AiBubble title={mode === 'quick' ? '快速点评' : '深度体检'} content={latest} />
          <button
            onClick={() => analyze.mutate({ list: recent, force: true })}
            disabled={analyze.isPending}
            className="mt-2 flex items-center gap-1.5 px-1 text-xs font-semibold text-ink-soft active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={13} /> 重新生成（不用缓存）
          </button>
        </div>
      )}

      {/* 历史分析 */}
      {trendReports.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 px-1 text-base font-bold text-ink">往期分析</h2>
          <div className="space-y-3">
            {trendReports.map((r) => (
              <ReportCard
                key={r.id}
                date={r.created_at}
                content={r.content}
                hideIfLatest={latest === r.content}
              />
            ))}
          </div>
        </>
      )}

      {keyReady && recent.length === 0 && trendReports.length === 0 && (
        <EmptyState
          mood="wave"
          title="还没有可分析的数据"
          subtitle="记录几次练习后再回来，让小教练大显身手！"
        />
      )}
    </div>
  )
}

function ReportCard({
  date,
  content,
  hideIfLatest,
}: {
  date: string
  content: string
  hideIfLatest?: boolean
}) {
  const [open, setOpen] = useState(false)
  if (hideIfLatest) return null
  return (
    <div className="card p-4">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between"
      >
        <span className="text-sm font-bold text-ink">
          🗓️ {format(parseISO(date), 'M月d日 HH:mm')} 的分析
        </span>
        <span className="text-xs text-coral-deep">{open ? '收起' : '展开'}</span>
      </button>
      {open && (
        <div className="mt-2 border-t border-peach pt-2">
          <AiBubble title="教练级分析" content={content} />
        </div>
      )}
    </div>
  )
}
