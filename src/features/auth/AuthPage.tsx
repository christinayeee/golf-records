import { useState } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { Mascot } from '@/components/Mascot'

export function AuthPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')

  async function sendLink(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setStatus('sending')
    setError('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    if (error) {
      setStatus('error')
      setError(error.message)
    } else {
      setStatus('sent')
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-cream px-8">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      >
        <Mascot mood="wave" size={150} />
      </motion.div>
      <h1 className="mt-2 text-3xl font-bold text-ink">Birdie Book</h1>
      <p className="mt-1 text-center text-ink-soft">
        记录每一次练球，和小球童一起进步 🐣
      </p>

      {status === 'sent' ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="card mt-8 w-full p-6 text-center"
        >
          <div className="text-4xl">📮</div>
          <h2 className="mt-2 text-lg font-bold text-ink">登录链接已寄出！</h2>
          <p className="mt-1 text-sm text-ink-soft">
            我们给 <b>{email}</b> 发了一封邮件，
            <br />
            点开里面的链接就能登录啦。
          </p>
          <button
            className="btn-ghost mt-4"
            onClick={() => setStatus('idle')}
          >
            换个邮箱
          </button>
        </motion.div>
      ) : (
        <form onSubmit={sendLink} className="mt-8 w-full">
          <label className="field-label">邮箱</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="field-input text-center"
          />
          <button
            type="submit"
            disabled={status === 'sending'}
            className="btn-primary mt-4 w-full disabled:opacity-60"
          >
            {status === 'sending' ? '寄送中…' : '发送登录链接 ✨'}
          </button>
          {status === 'error' && (
            <p className="mt-3 text-center text-sm text-coral-deep">{error}</p>
          )}
          <p className="mt-4 text-center text-xs text-ink-soft/80">
            无需记密码 · 我们会给你邮箱发一次性登录链接
          </p>
        </form>
      )}
    </div>
  )
}
