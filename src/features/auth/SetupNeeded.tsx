import { Mascot } from '@/components/Mascot'

// 当 .env 未配置 Supabase 时的友好引导页
export function SetupNeeded() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-cream px-8 text-center">
      <Mascot mood="think" size={140} />
      <h1 className="mt-3 text-2xl font-bold text-ink">还差一步就能用啦</h1>
      <p className="mt-2 text-ink-soft">
        请先配置云端同步（Supabase），Birdie 才能帮你把数据存起来。
      </p>
      <div className="card mt-6 w-full space-y-3 p-5 text-left text-sm">
        <p className="font-bold text-ink">配置步骤：</p>
        <ol className="list-decimal space-y-2 pl-5 text-ink-soft">
          <li>
            去 <b>supabase.com</b> 建一个免费项目
          </li>
          <li>
            打开 SQL Editor，运行仓库里的
            <code className="mx-1 rounded bg-peach px-1.5 py-0.5 text-ink">
              supabase/migrations/0001_init.sql
            </code>
          </li>
          <li>
            复制
            <code className="mx-1 rounded bg-peach px-1.5 py-0.5 text-ink">.env.example</code>
            为
            <code className="mx-1 rounded bg-peach px-1.5 py-0.5 text-ink">.env</code>
            ，填入项目 URL 和 anon key
          </li>
          <li>重新启动应用</li>
        </ol>
        <p className="pt-1 text-xs text-ink-soft/80">
          详见项目 README 的「快速开始」。
        </p>
      </div>
    </div>
  )
}
