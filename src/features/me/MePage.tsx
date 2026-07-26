import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CheckCircle2, ChevronRight, Download, ExternalLink, LogOut, Minus, Plus, Sparkles, Target, Upload, Users } from 'lucide-react'
import { PageHeader } from '@/components/ui'
import { Mascot } from '@/components/Mascot'
import { useAuth } from '@/features/auth/useAuth'
import { useAiHealth } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import {
  DEFAULT_MODEL,
  MODEL_OPTIONS,
  loadAiSettings,
  saveAiSettings,
} from '@/lib/settings'
import { exportBackup, importBackup } from '@/lib/backup'
import { loadWeeklyGoal, saveWeeklyGoal } from '@/lib/prefs'

export function MePage() {
  const { email } = useAuth()
  const qc = useQueryClient()
  const { data: health } = useAiHealth()
  const initial = loadAiSettings()

  const isPreset = MODEL_OPTIONS.some((m) => m.value === initial.model)
  const [model, setModel] = useState(initial.model || DEFAULT_MODEL)
  const [custom, setCustom] = useState(isPreset ? '' : initial.model)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState<string>('')
  const [weeklyGoal, setWeeklyGoal] = useState(loadWeeklyGoal())
  const fileRef = useRef<HTMLInputElement>(null)

  function changeGoal(delta: number) {
    setWeeklyGoal((g) => {
      const next = Math.min(14, Math.max(1, g + delta))
      saveWeeklyGoal(next)
      return next
    })
  }

  function save() {
    const chosen = custom.trim() || model
    saveAiSettings({ model: chosen })
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
  }

  async function doExport() {
    setBusy('导出中…')
    try {
      await exportBackup()
    } catch (e) {
      alert('导出失败：' + (e as Error).message)
    } finally {
      setBusy('')
    }
  }

  async function doImport(file: File) {
    setBusy('导入中…')
    try {
      const n = await importBackup(file)
      qc.invalidateQueries({ queryKey: ['sessions'] })
      alert(`导入成功，新增 ${n} 次练习 🎉`)
    } catch (e) {
      alert('导入失败：' + (e as Error).message)
    } finally {
      setBusy('')
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="pb-4">
      <PageHeader title="我的" emoji="🐣" />

      {/* 账号 */}
      <div className="mt-2 flex items-center gap-3 rounded-blob bg-white p-4 shadow-soft">
        <Mascot mood="happy" size={64} float={false} />
        <div className="min-w-0">
          <div className="font-bold text-ink">Birdie 用户</div>
          <div className="truncate text-sm text-ink-soft">{email}</div>
        </div>
      </div>

      {/* 好友 */}
      <Link
        to="/friends"
        className="mt-3 flex items-center gap-3 rounded-blob bg-white p-4 shadow-soft active:scale-[0.99] transition-transform"
      >
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky/30">
          <Users size={22} className="text-ink" />
        </div>
        <div className="flex-1">
          <div className="font-bold text-ink">好友</div>
          <div className="text-xs text-ink-soft">用邮箱加球友，互相看练球记录</div>
        </div>
        <ChevronRight size={18} className="text-ink-soft" />
      </Link>

      {/* 周练习目标 */}
      <h2 className="mb-2 mt-6 flex items-center gap-2 px-1 font-display text-lg font-semibold text-ink">
        <Target size={18} className="text-coral-deep" /> 周练习目标
      </h2>
      <div className="card flex items-center justify-between p-4">
        <div>
          <div className="text-sm font-bold text-ink">每周练 {weeklyGoal} 次</div>
          <div className="text-xs text-ink-soft">高尔夫不必天天练，定个舒服的节奏就好 🌱</div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => changeGoal(-1)}
            className="grid h-9 w-9 place-items-center rounded-pill bg-peach/60 active:scale-90 disabled:opacity-40"
            disabled={weeklyGoal <= 1}
          >
            <Minus size={18} className="text-ink" />
          </button>
          <span className="w-6 text-center font-display text-2xl font-semibold text-coral-deep">
            {weeklyGoal}
          </span>
          <button
            onClick={() => changeGoal(1)}
            className="grid h-9 w-9 place-items-center rounded-pill bg-peach/60 active:scale-90 disabled:opacity-40"
            disabled={weeklyGoal >= 14}
          >
            <Plus size={18} className="text-ink" />
          </button>
        </div>
      </div>

      {/* AI 设置 */}
      <h2 className="mb-2 mt-6 flex items-center gap-2 px-1 text-base font-bold text-ink">
        <Sparkles size={18} className="text-coral-deep" /> AI 教练设置
      </h2>
      <div className="card space-y-4 p-4">
        {/* 引擎 + 就绪状态 */}
        <div className="flex items-center justify-between rounded-2xl bg-sage-soft/30 px-4 py-3">
          <div>
            <div className="text-sm font-bold text-ink">AI 引擎：DeepSeek 🐋</div>
            <div className="text-xs text-ink-soft">
              {health === undefined
                ? '检测中…'
                : health
                  ? '服务器已配置 Key，随时可用'
                  : '尚未就绪，见下方提示'}
            </div>
          </div>
          {health && <CheckCircle2 size={22} className="text-sage-deep" />}
        </div>

        {health === false && (
          <div className="rounded-2xl bg-butter/40 px-4 py-3 text-xs leading-relaxed text-ink">
            AI 由服务器统一调用，需要在部署平台 <b>Vercel</b> 配置密钥：
            <ol className="mt-1 list-decimal space-y-0.5 pl-4">
              <li>
                去
                <a
                  href="https://platform.deepseek.com/api_keys"
                  target="_blank"
                  rel="noreferrer"
                  className="mx-1 inline-flex items-center gap-0.5 font-semibold text-coral-deep"
                >
                  DeepSeek 平台 <ExternalLink size={10} />
                </a>
                建一个 API Key
              </li>
              <li>
                Vercel → 项目 → Settings → Environment Variables，加
                <code className="mx-1 rounded bg-peach px-1 py-0.5">DEEPSEEK_API_KEY</code>
              </li>
              <li>Deployments → Redeploy</li>
            </ol>
          </div>
        )}

        {/* 型号选择 */}
        <div>
          <label className="field-label">教练模型</label>
          <div className="space-y-2">
            {MODEL_OPTIONS.map((m) => {
              const active = !custom.trim() && model === m.value
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    setModel(m.value)
                    setCustom('')
                  }}
                  className={`flex w-full items-start gap-3 rounded-2xl border-2 p-3 text-left transition-colors ${
                    active ? 'border-coral bg-coral-soft/20' : 'border-peach bg-white'
                  }`}
                >
                  <span
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                      active ? 'border-coral bg-coral' : 'border-peach'
                    }`}
                  >
                    {active && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-ink">{m.label}</span>
                    <span className="block text-xs text-ink-soft">{m.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <input
            className="field-input mt-2 text-sm"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="或自定义型号名（如 deepseek-v4-flash）"
          />
        </div>

        <button onClick={save} className="btn-primary w-full">
          {saved ? '已保存 ✓' : '保存设置'}
        </button>
      </div>

      {/* 数据备份 */}
      <h2 className="mb-2 mt-6 px-1 text-base font-bold text-ink">数据备份</h2>
      <div className="card space-y-2 p-4">
        <button
          onClick={doExport}
          disabled={!!busy}
          className="flex w-full items-center gap-3 rounded-2xl bg-sage-soft/40 px-4 py-3 text-left font-semibold text-ink active:scale-95 disabled:opacity-60"
        >
          <Download size={20} className="text-sage-deep" />
          导出全部数据（JSON）
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={!!busy}
          className="flex w-full items-center gap-3 rounded-2xl bg-sky/25 px-4 py-3 text-left font-semibold text-ink active:scale-95 disabled:opacity-60"
        >
          <Upload size={20} className="text-ink" />
          从备份导入
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) doImport(f)
          }}
        />
        {busy && <p className="text-center text-sm text-ink-soft">{busy}</p>}
      </div>

      {/* 退出 */}
      <button
        onClick={() => supabase.auth.signOut()}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-blob bg-white py-3.5 font-semibold text-coral-deep shadow-soft active:scale-95"
      >
        <LogOut size={18} /> 退出登录
      </button>

      <p className="mt-6 text-center text-xs text-ink-soft/70">
        Birdie Book · 陪你把每一杆都练成进步 🌱
      </p>
    </div>
  )
}
