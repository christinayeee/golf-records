import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronRight, Search, UserPlus, X } from 'lucide-react'
import { Spinner, EmptyState } from '@/components/ui'
import { Mascot } from '@/components/Mascot'
import { useFriends } from '@/lib/queries'
import { addFriend, removeFriend, searchProfileByEmail } from '@/lib/db'
import type { Profile } from '@/lib/domain'

function name(p: Profile) {
  return p.display_name || p.email || '球友'
}

export function FriendsPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: friends, isLoading } = useFriends()
  const [email, setEmail] = useState('')
  const [found, setFound] = useState<Profile | null | undefined>(undefined)

  const search = useMutation({
    mutationFn: () => searchProfileByEmail(email),
    onSuccess: (p) => setFound(p),
  })
  const add = useMutation({
    mutationFn: (id: string) => addFriend(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['friends'] })
      setFound(undefined)
      setEmail('')
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => removeFriend(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['friends'] }),
  })

  const alreadyFriend = (id: string) => (friends ?? []).some((f) => f.id === id)

  return (
    <div className="pb-6">
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() => navigate(-1)}
          className="grid h-10 w-10 place-items-center rounded-pill bg-white shadow-soft active:scale-90"
        >
          <ArrowLeft size={20} className="text-ink" />
        </button>
        <h1 className="font-display text-2xl font-semibold text-ink">好友</h1>
      </div>

      {/* 搜索邮箱加好友 */}
      <div className="mt-4 card p-4">
        <label className="field-label">用邮箱找球友</label>
        <div className="flex gap-2">
          <input
            type="email"
            className="field-input flex-1"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setFound(undefined)
            }}
            placeholder="对方的登录邮箱"
          />
          <button
            onClick={() => search.mutate()}
            disabled={!email.trim() || search.isPending}
            className="btn-primary flex items-center gap-1.5 disabled:opacity-50"
          >
            <Search size={16} /> 搜索
          </button>
        </div>

        {search.isPending && <p className="mt-2 text-sm text-ink-soft">搜索中…</p>}
        {found === null && !search.isPending && (
          <p className="mt-2 text-sm text-ink-soft">没找到这个邮箱的用户，确认对方已注册过 🐣</p>
        )}
        {found && (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-sage-soft/30 p-3">
            <Mascot mood="happy" size={40} float={false} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-ink">{name(found)}</div>
              <div className="truncate text-xs text-ink-soft">{found.email}</div>
            </div>
            {alreadyFriend(found.id) ? (
              <span className="text-xs font-semibold text-sage-deep">已是好友</span>
            ) : (
              <button
                onClick={() => add.mutate(found.id)}
                disabled={add.isPending}
                className="flex items-center gap-1 rounded-pill bg-coral px-4 py-2 text-sm font-bold text-white active:scale-95 disabled:opacity-50"
              >
                <UserPlus size={15} /> 加好友
              </button>
            )}
          </div>
        )}
        <p className="mt-2 text-[11px] text-ink-soft/80">
          搜到即自动成为好友，双方可互相查看练球记录。
        </p>
      </div>

      {/* 好友列表 */}
      <h2 className="mb-2 mt-6 px-1 font-display text-lg font-semibold text-ink">我的好友</h2>
      {isLoading ? (
        <Spinner />
      ) : !friends || friends.length === 0 ? (
        <EmptyState mood="wave" title="还没有好友" subtitle="用邮箱把一起练球的伙伴加进来，互相看进步～" />
      ) : (
        <div className="space-y-2">
          {friends.map((f) => (
            <div key={f.id} className="card flex items-center gap-3 p-3">
              <button
                onClick={() => navigate(`/friend/${f.id}`)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <Mascot mood="happy" size={40} float={false} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-ink">{name(f)}</div>
                  <div className="truncate text-xs text-ink-soft">{f.email}</div>
                </div>
              </button>
              <button
                onClick={() => navigate(`/friend/${f.id}`)}
                className="grid h-8 w-8 place-items-center rounded-pill bg-peach/50 active:scale-90"
              >
                <ChevronRight size={16} className="text-ink-soft" />
              </button>
              <button
                onClick={() => remove.mutate(f.id)}
                className="grid h-8 w-8 place-items-center rounded-pill bg-peach/50 active:scale-90"
                aria-label="删除好友"
              >
                <X size={15} className="text-coral-deep" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
