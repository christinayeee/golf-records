<div align="center">

# 🐣 Birdie Book

**可爱温馨的高尔夫练球记录小应用**

记录每一次练球 · 看见你的进步趋势 · AI 小教练陪你成长

手机端 PWA · 云端同步 · 私密的自带 Key AI 分析

</div>

---

## ✨ 功能一览

| | 功能 | 说明 |
|---|---|---|
| 📝 | **记录练习** | 分步表单：时间 / 练习场 / 时长 / 心情 / 主题，逐号杆记录球数、目标距离、平均 carry、击球质量(1–5★)、球路、方向散布、备注，收尾写亮点与待改进。完成有彩纸庆祝 🎉 |
| 📊 | **趋势看板** | 连续打卡 streak、可爱印章打卡日历、近 14 天球量、各号杆「平均距离 / 击球质量」双线趋势图、各号杆一览 |
| 🤖 | **AI 小教练** | 单次练习「教练点评」＋ 综合「教练级分析」（优势 / 待改进 / 训练计划），用你自己的 Claude API Key，本地调用 |
| 🐣 | **陪伴与备份** | 小球童吉祥物贯穿全程；数据一键导出 / 导入 JSON 备份 |

整体走**马卡龙柔和风**（奶油底 + 珊瑚粉 + 鼠尾草绿 + 黄油黄），圆润卡片、弹性微动效、下拉庆祝等小巧思。

## 🧱 技术栈

- **前端**：Vite + React + TypeScript，Tailwind CSS，Framer Motion（动效），Recharts（图表），React Router，TanStack Query
- **云端同步 / 登录 / 数据库**：[Supabase](https://supabase.com)（托管 Postgres + Auth + 行级安全 RLS，免维护服务器）
- **AI**：Anthropic Claude API，浏览器直连（Key 仅存本地 `localStorage`）
- **PWA**：vite-plugin-pwa（可「添加到主屏幕」、离线缓存）

## 🚀 快速开始

### 1. 建一个免费 Supabase 项目

1. 打开 [supabase.com](https://supabase.com) → 新建 project（免费额度足够个人使用）
2. 进入 **SQL Editor**，把仓库里的 [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) 整段粘贴运行
   - 这会创建 `sessions` / `club_entries` / `ai_reports` / `profiles` 四张表、枚举，并开启 RLS（每个人只能读写自己的数据）
3. 到 **Project Settings → API**，拿到 `Project URL` 和 `anon public` key

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，填入上一步拿到的两个值：
# VITE_SUPABASE_URL=https://xxxx.supabase.co
# VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

> `anon` key 可以公开，数据安全由数据库 RLS 策略保证。

### 3. 本地运行

```bash
npm install
npm run dev
```

打开终端里的地址（手机同一局域网可用 `--host` 访问），首次进入用邮箱收「一次性登录链接」即可。

### 4. 接入 AI（可选）

进入 **我的 → AI 设置**，填入你的 [Claude API Key](https://console.anthropic.com/settings/keys)、选择模型（默认 Sonnet 5）。
Key 只保存在这台设备的浏览器本地，**不会上传云端**，AI 请求由你的手机直接发给 Anthropic。

## 📱 装到手机主屏

用手机浏览器打开部署后的网址 →

- **iOS Safari**：分享 → 添加到主屏幕
- **安卓 Chrome**：菜单 → 安装应用 / 添加到主屏幕

之后就像原生 App 一样全屏使用，已缓存页面支持离线打开。

## ☁️ 部署

前端是纯静态站点，任选其一（都有免费额度）：

```bash
npm run build   # 产物在 dist/
```

- **Vercel / Cloudflare Pages / Netlify**：连接仓库，构建命令 `npm run build`，输出目录 `dist`
- 在平台的环境变量里配置 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`
- 数据仍由你的 Supabase 项目托管

## 🗂 项目结构

```
src/
  lib/            supabase 客户端、数据访问(db)、统计(stats)、AI 调用(anthropic)、备份(backup)、领域模型(domain)
  components/     吉祥物、庆祝动画、底部导航、卡片/芯片/星级等复用 UI
  features/
    auth/         登录、未配置引导
    home/         首页（问候 + streak + 记录入口 + 历史列表）
    session/      记录流（分步）、逐杆编辑、单次详情
    trends/       打卡日历、趋势图表
    coach/        AI 点评与教练级分析
    me/           AI 设置、数据备份、退出登录
supabase/migrations/0001_init.sql   数据库初始化 SQL
scripts/generate-icons.mjs          从 SVG 生成 PWA 图标（npm run gen:icons）
```

## 🛠 常用命令

```bash
npm run dev        # 本地开发
npm run build      # 类型检查 + 生产构建
npm run preview    # 预览构建产物
npm run gen:icons  # 重新生成 PWA 图标
```

## 🌱 后续可以加

- 下场成绩记录（总杆 / FIR / GIR / 推杆 / 罚杆）
- 周报 / 月报自动生成与提醒
- 目标设定与进度追踪、与球友分享成就

---

<div align="center">
陪你把每一杆都练成进步 🏌️‍♀️🌱
</div>
