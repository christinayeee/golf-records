import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, ExternalLink, Eye, EyeOff, KeyRound, LogOut, Upload } from 'lucide-react'
import { PageHeader } from '@/components/ui'
import { Mascot } from '@/components/Mascot'
import { useAuth } from '@/features/auth/useAuth'
import { supabase } from '@/lib/supabase'
import {
  DEFAULT_MODEL,
  MODEL_OPTIONS,
  loadAiSettings,
  saveAiSettings,
} from '@/lib/settings'
import { exportBackup, importBackup } from '@/lib/backup'

export function MePage() {
  const { email } = useAuth()
  const qc = useQueryClient()
  const initial = loadAiSettings()

  const [apiKey, setApiKey] = useState(initial.apiKey)
  const [model, setModel] = useState(initial.model || DEFAULT_MODEL)
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState<string>('')
  const fileRef = useRef<HTMLInputElement>(null)

  function save() {
    saveAiSettings({ apiKey: apiKey.trim(), model })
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

      {/* AI 设置 */}
      <h2 className="mb-2 mt-6 flex items-center gap-2 px-1 text-base font-bold text-ink">
        <KeyRound size={18} className="text-coral-deep" /> AI 设置
      </h2>
      <div className="card space-y-4 p-4">
        <div>
          <label className="field-label">Claude API Key</label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              className="field-input pr-11"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-..."
              autoComplete="off"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft"
            >
              {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-ink-soft/80">
            🔒 只保存在这台设备本地，不会上传云端。
            <a
              href="https://console.anthropic.com/settings/keys"
              target="_blank"
              rel="noreferrer"
              className="ml-1 inline-flex items-center gap-0.5 font-semibold text-coral-deep"
            >
              获取 Key <ExternalLink size={11} />
            </a>
          </p>
        </div>

        <div>
          <label className="field-label">教练模型</label>
          <div className="space-y-2">
            {MODEL_OPTIONS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setModel(m.value)}
                className={`flex w-full items-start gap-3 rounded-2xl border-2 p-3 text-left transition-colors ${
                  model === m.value
                    ? 'border-coral bg-coral-soft/20'
                    : 'border-peach bg-white'
                }`}
              >
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                    model === m.value ? 'border-coral bg-coral' : 'border-peach'
                  }`}
                >
                  {model === m.value && (
                    <span className="h-2 w-2 rounded-full bg-white" />
                  )}
                </span>
                <span>
                  <span className="block text-sm font-bold text-ink">{m.label}</span>
                  <span className="block text-xs text-ink-soft">{m.hint}</span>
                </span>
              </button>
            ))}
          </div>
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
