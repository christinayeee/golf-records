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
| 📝 | **批量记录（逐杆）** | 面向测距仪/弹道仪数据。两种录入：**粘贴导入**（整段文本一键解析、自动按球杆分组、忽略标题行）和**手动快速表格**。每杆字段：杆速 / 球速 / 起飞角 / Side / 飞行轨迹 / Carry / 滚动 / 总距离，自动算 Smash Factor。完成有彩纸庆祝 🎉 |
| 📊 | **趋势看板** | 连续打卡 streak、可爱印章打卡日历、近 14 天杆量、各号杆「Carry / 总距」双线趋势、Smash 与稳定性(离散度)、**号杆间距(gapping)**、各号杆一览 |
| 🤖 | **AI 小教练** | 单次练习「教练点评」＋ 综合「教练级分析」（优势 / 待改进 / 训练计划）。由 **DeepSeek** 驱动，经 Vercel 中转函数 `/api/coach` 调用（Key 只在服务器端） |
| 👥 | **好友** | 用邮箱搜索即自动加好友（无需验证），双方可互相查看练球记录（只读） |
| 🐣 | **陪伴与备份** | 小球童吉祥物贯穿全程；数据一键导出 / 导入 JSON 备份 |

整体走**马卡龙柔和风**（奶油底 + 珊瑚粉 + 鼠尾草绿 + 黄油黄），圆润卡片、弹性微动效、下拉庆祝等小巧思。

## 🧱 技术栈

- **前端**：Vite + React + TypeScript，Tailwind CSS，Framer Motion（动效），Recharts（图表），React Router，TanStack Query
- **云端同步 / 登录 / 数据库**：[Supabase](https://supabase.com)（托管 Postgres + Auth + 行级安全 RLS，免维护服务器）
- **AI**：DeepSeek（OpenAI 兼容）。经 Vercel Edge 中转函数 `api/coach.ts` 调用，Key 存服务器端环境变量，浏览器不接触
- **PWA**：vite-plugin-pwa（可「添加到主屏幕」、离线缓存）

## 🚀 快速开始

### 1. 建一个免费 Supabase 项目

1. 打开 [supabase.com](https://supabase.com) → 新建 project（免费额度足够个人使用）
2. 进入 **SQL Editor**，把仓库里的 [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) 整段粘贴运行；
   之后再运行 [`supabase/migrations/0002_spin_friends.sql`](supabase/migrations/0002_spin_friends.sql)（新增旋转/杆面字段 + 好友表与权限）
   - 这会创建 `sessions` / `shots` / `ai_reports` 三张表，并开启 RLS（每个人只能读写自己的数据）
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

### 数据录入（智能识别）

「记录本次练习 → 智能识别」支持三种方式，都会汇总成**可编辑预览**（按球杆分组、可纠正杆名、删组），再入库：

- **✨ AI 识别**（推荐）：把测距仪/模拟器的数据**任意格式、任意列序、中英文字段名**粘进来，DeepSeek 自动整理成逐杆数据；
  原文是米/公里会自动换算成码/mph。适合不同设备来源不一致的情况。
- **📷 上传图片**：传一张模拟器**截图/照片**。若配置了 `GEMINI_API_KEY`（见下），用 **Gemini 视觉**直接读图，最准；
  否则回退到端侧 OCR（Tesseract.js，浏览器本地、免费），清晰截图效果好、拍屏可能有误差，预览可修正。
- **⚡ 快速解析**：本地解析（离线、免费、无需 AI），适合标准 `|`/Tab/逗号/空格 分隔的规整数据。期望列序：
  ```
  球杆 | 杆号 | 杆速 | 球速 | 起飞角 | Side | 飞行轨迹 | Carry | 滚动 | (滚动占比) | 总距离
  7号铁|1|37.8|54.4|33.9|1.5|STRAIGHT|102.1|12.4|10.9%|114.6
  ```

单位约定：距离 **码(yd)**、速度 **mph**、角度 **度**。杆名智能归一（`7号铁→7 号铁`、`5号hybrid→5 号铁木`、`Driver→一号木`），
识别不了的原样保留可手动改。也可切到「手动」模式逐行补录。
> 「AI 识别 / 图片」需要已配置 DeepSeek（见下一节）；未配置时「快速解析 / 手动」仍可用。

### 4. 接入 AI（DeepSeek，可选）

AI 由 [DeepSeek](https://platform.deepseek.com/api_keys) 驱动，经服务器端中转函数 `api/coach.ts` 调用（避开浏览器跨域，Key 不暴露给前端）。配置方式：

1. 去 [DeepSeek 平台](https://platform.deepseek.com/api_keys) 建一个 API Key（`sk-...`）。
2. 在**部署平台（Vercel）→ 项目 → Settings → Environment Variables** 添加：
   `DEEPSEEK_API_KEY = sk-...`（**不要**加 `VITE_` 前缀）。
   - （可选）图片识别视觉模型，二选一（都不加则图片走端侧 OCR 回退）：
     - `ZHIPU_API_KEY = ...`（[智谱 BigModel](https://open.bigmodel.cn/usercenter/apikeys)，默认用免费的 `glm-4v-flash`）
     - 或 `GEMINI_API_KEY = ...`（[Google AI Studio](https://aistudio.google.com/apikey)）
     两者都配时优先用智谱。同样**不要**加 `VITE_` 前缀。
3. **Redeploy** 一次。之后 App「教练」页即可用；在 **我的 → AI 设置** 可选模型
   （`deepseek-v4-flash` 默认 / `deepseek-v4-pro` / 自定义型号名）。

> 注意：本地 `npm run dev` 不会运行 `/api/coach`，所以 AI 功能仅在部署后可用；记录/趋势等其余功能本地照常。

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
