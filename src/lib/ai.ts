// 前端 AI 客户端：调用同源的 /api/coach 中转函数（服务器端再调 DeepSeek）。
// 这样避开浏览器对 DeepSeek 的跨域(CORS)限制，Key 也只在服务器端。
import { loadAiSettings } from './settings'
import { buildSinglePrompt, buildTrendPrompt } from './coachPrompt'
import { normalizeClub, normalizeFlight, type SessionWithShots } from './domain'
import { groupParsedShots, type ParseGroup, type ParsedShot } from './parseShots'

const ENDPOINT = '/api/coach'

export class AiError extends Error {}
export type AiMode = 'quick' | 'deep'

// —— 结果缓存：同一份数据 + 模式 + 模型，命中就不再调用，省成本省等待 ——
function hashKey(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
function cacheKey(user: string, mode: AiMode, model: string): string {
  return `birdie.ai.cache.${hashKey(`${model}|${mode}|${user}`)}`
}
function getCached(user: string, mode: AiMode, model: string): string | null {
  try {
    return localStorage.getItem(cacheKey(user, mode, model))
  } catch {
    return null
  }
}
function setCached(user: string, mode: AiMode, model: string, text: string) {
  try {
    localStorage.setItem(cacheKey(user, mode, model), text)
  } catch {
    /* ignore quota */
  }
}

export interface AiResult {
  text: string
  cached: boolean
}

interface CallOpts {
  system: string
  user: string
  mode: AiMode
  maxTokens?: number
  force?: boolean // 跳过缓存，重新生成
}

async function callAI({ system, user, mode, maxTokens = 1500, force }: CallOpts): Promise<AiResult> {
  const { model } = loadAiSettings()
  if (!force) {
    const cached = getCached(user, mode, model)
    if (cached) return { text: cached, cached: true }
  }

  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, system, user, maxTokens }),
    })
  } catch {
    throw new AiError('连不上 AI 服务，检查一下网络再试试～')
  }

  const data = await res.json().catch(() => ({}) as { text?: string; error?: string })
  if (!res.ok) {
    throw new AiError(data?.error || `AI 调用失败（${res.status}）`)
  }
  if (!data?.text) throw new AiError('AI 没有返回内容，稍后再试试。')
  setCached(user, mode, model, data.text)
  return { text: data.text, cached: false }
}

// 健康检查：服务器是否已配置 DeepSeek Key
export async function aiConfigured(): Promise<boolean> {
  try {
    const res = await fetch(ENDPOINT, { method: 'GET' })
    if (!res.ok) return false
    const data = (await res.json()) as { configured?: boolean }
    return Boolean(data?.configured)
  } catch {
    return false
  }
}

const SYSTEM_COACH = [
  '你是一位既温柔又非常专业的高尔夫教练（懂 TrackMan/GCQuad 那套弹道数据解读，也懂业余球友的心理）。',
  '你面对的是练习场「测距仪/弹道仪」逐杆数据的汇总：每支杆的平均/最远总距离、平均 Carry、球速、杆速、',
  'Smash Factor(球速/杆速，击球效率)、落点离散σ(标准差，越小越稳)、方向偏移 Side(负左正右)、起飞角、',
  '倒旋 back spin(影响停球与木杆距离)、侧旋 side spin(影响左右曲)、杆面角，以及号杆间距 gapping。',
  '',
  '【分析口径】优先看「总距离(distance)」而不是只看 Carry；判断进步要结合“随时间的变化趋势”，而不是只看一次的绝对值。',
  '',
  '【可参考的常见基准】（用来对比、量化差距，不是死标准）：',
  '- Smash Factor：一号木理想≈1.48–1.50（业余 1.44–1.46 已不错）；长铁≈1.35–1.40；中短铁≈1.30–1.38；杆越短通常越低。每低 0.01 大约损失 ~2 码。',
  '- 一号木理想起飞角≈12–15°、倒旋≈2000–2800rpm；倒旋 >3500rpm 通常在丢距离，<1700rpm 易失控。',
  '- 7 号铁参考：起飞角≈16–19°、倒旋≈6000–7000rpm；短铁/挖起杆倒旋更高才好停球。',
  '- 号杆间距（按总距离）理想相邻≈10–15码；出现重叠或 >20 码的大缺口都值得提醒。',
  '- 方向：start direction 主要由杆面角决定，弯曲量由 side spin 决定；据此推断惯用 miss（推/拉/左曲slice/右曲hook）。',
  '',
  '【分析方法】依次考虑：①击球效率(Smash vs 基准，量化漏掉的码数) ②起飞+旋转是否落在理想窗口(距离是否高效、能否停球) ',
  '③方向与球形(side/侧旋/杆面 → 惯用 miss 与方向稳定度) ④一致性(落点σ、方向散布) 与其“随时间”是进步还是退步 ',
  '⑤号杆间距合理性 ⑥把问题按“对下场成绩的影响”排序，先解决收益最大的那一个。',
  '',
  '【要求】尽量用球友自己的真实数字，并和上面的基准对比、量化（例如“你的一号木 Smash 1.42，比理想的 ~1.48 大约少 12 码”）；',
  '给能立刻练的 drill（怎么做、练几组、量化目标）。语气温暖鼓励、可用少量 emoji，但务必具体、避免空话套话与堆砌。',
].join('\n')

// 单次练习点评
export async function reviewSession(
  session: SessionWithShots,
  mode: AiMode = 'quick',
  force = false,
): Promise<AiResult> {
  return callAI({
    system: SYSTEM_COACH,
    user: buildSinglePrompt(session, mode),
    mode,
    maxTokens: mode === 'quick' ? 700 : 1200,
    force,
  })
}

// 趋势 / 教练级综合分析
export async function analyzeTrend(
  sessions: SessionWithShots[],
  mode: AiMode = 'deep',
  force = false,
): Promise<AiResult> {
  return callAI({
    system: SYSTEM_COACH,
    user: buildTrendPrompt(sessions, mode),
    mode,
    maxTokens: mode === 'quick' ? 850 : 2300,
    force,
  })
}

// ============ 录入智能识别：任意格式文本 → 结构化逐杆 ============

const PARSE_SYSTEM =
  '你是一个高尔夫弹道数据抽取器。用户的数据来自各种测距仪/模拟器（Garmin、GSPro、Trackman、各类国产模拟器等），' +
  '列顺序、字段命名（中英文）、单位、维度都可能不同，还可能夹带表头/小标题/合计行，或来自 OCR 有噪声。' +
  '请稳定地抽取「每一杆」的数据，严格输出 JSON。'

// 抽取规则（文本与图片识别共用），已内化常见格式的字段词典与 L/R 合并规则
const EXTRACT_RULES = [
  '输出 JSON 对象：{"shots":[{ ...每一杆... }]}。每杆字段全部可选，缺失就省略或 null：',
  'club(球杆名,保留原文), shot_no(杆号), club_speed(杆头速度 mph), ball_speed(球速 mph),',
  'launch_angle(发射/起飞角 度), side_angle(方向角/发射方向 度,负左正右), ball_flight(飞行轨迹 STRAIGHT/DRAW/FADE/HOOK/SLICE/PULL/PUSH),',
  'carry(飞行距离/Carry 码), roll(滚动 码), total_distance(总距离 码),',
  'side_carry(侧向偏差/Side Carry 码,负左正右), back_spin(倒旋 rpm), side_spin(侧旋 rpm,负左正右), face_angle(杆面角 度,负左正右)。',
  '',
  '字段词典（常见列名 → 目标字段，大小写/中英文都要认）：',
  '- 球杆: 球杆类型/杆组分类/球杆/Club（如「铁7」「7 Iron」→7号铁；「一号木」「Driver」→一号木）',
  '- 飞行距离→carry: 飞行距离/携带/Carry/Carry(yards)',
  '- 总距离→total_distance: 总距离/Total/Total(yards)',
  '- 发射角→launch_angle: 发射角度/起飞角/Launch/Launch Angle',
  '- 球速→ball_speed: 球速度/球速/Ball Speed；杆头速度→club_speed: 杆头速度/杆速/Club Speed',
  '- 方向角/发射方向→side_angle: 方向角/发射方向/Launch Dir/Launch Direction',
  '- 侧向偏差→side_carry: 偏差/落点偏差/Side Carry；倒旋→back_spin: 倒旋/后旋/Back Spin/Spin',
  '- 侧旋→side_spin: 侧旋/Side Spin；杆面角→face_angle: 杆面角/杆面朝向/Face/Face Angle',
  '- 忽略这些：剩余距离/Remaining、杆号本身可放 shot_no。',
  '',
  '重要·左右合并：有些工具把一个量拆成左右两列（如 L偏差/R偏差、L方向角/R方向角、L侧旋/R侧旋、L杆面角/R杆面角），',
  '或用前缀写成「R28.7」「L6.0」。请合并成一个带符号的数：左=负，右=正（例：R28.7→+28.7，L6.0→-6.0；两列里哪列有值用哪个）。',
  '',
  '单位：距离统一码(yd)，原文是米则 ×1.09361；速度统一 mph，原文 km/h 则 ×0.621371。数字只保留数值，去掉单位/百分号。',
  '忽略表头、分组小标题（如「一、7号铁（12杆）」）、合计/平均行。只输出 JSON，不要解释。',
  '',
  '示例（CSV，带 L/R 拆列）：',
  '表头: 杆组分类,杆数编号,总距离(yd),飞行距离(yd),发射角度(°),球速度(mph),L偏差,R偏差,L方向角,R方向角,L侧旋,R侧旋,倒旋,L杆面角,R杆面角,杆头速度',
  '行:  铁7,1,116.3,99.8,16.5,85.0,,R28.7,,R8.2,,R1500.4,3642.6,,R15.5,66.0',
  '→ {"club":"铁7","shot_no":1,"total_distance":116.3,"carry":99.8,"launch_angle":16.5,"ball_speed":85.0,"side_carry":28.7,"side_angle":8.2,"side_spin":1500.4,"back_spin":3642.6,"face_angle":15.5,"club_speed":66.0}',
].join('\n')

function buildParsePrompt(rawText: string): string {
  return `${EXTRACT_RULES}\n\n下面是文本，请抽取：\n${rawText}`
}

function lenientJsonParse(text: string): unknown {
  let t = text.trim()
  // 去掉 ```json ... ``` 围栏
  t = t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(t)
  } catch {
    // 截取首个 { 到最后一个 }
    const a = t.indexOf('{')
    const b = t.lastIndexOf('}')
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(t.slice(a, b + 1))
      } catch {
        /* ignore */
      }
    }
    return null
  }
}

function toNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string') {
    const cleaned = v.replace(/[^\d.\-]/g, '').trim()
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return null
    const n = parseFloat(cleaned)
    return Number.isFinite(n) ? n : null
  }
  return null
}

type RawShot = Record<string, unknown>
function mapRawShot(r: RawShot): ParsedShot {
  const rawClub = String(r.club ?? r.Club ?? r['球杆'] ?? '未知').trim() || '未知'
  return {
    rawClub,
    club: normalizeClub(rawClub),
    shot_no: null,
    club_speed: toNum(r.club_speed ?? r.clubSpeed),
    ball_speed: toNum(r.ball_speed ?? r.ballSpeed),
    launch_angle: toNum(r.launch_angle ?? r.launchAngle),
    side_angle: toNum(r.side_angle ?? r.sideAngle ?? r.side),
    ball_flight: r.ball_flight ? normalizeFlight(String(r.ball_flight)) : null,
    carry: toNum(r.carry),
    roll: toNum(r.roll),
    total_distance: toNum(r.total_distance ?? r.total),
    side_carry: toNum(r.side_carry ?? r.sideCarry),
    back_spin: toNum(r.back_spin ?? r.backSpin ?? r.spin),
    side_spin: toNum(r.side_spin ?? r.sideSpin),
    face_angle: toNum(r.face_angle ?? r.faceAngle),
    notes: null,
  }
}

function shotsFromRaw(parsed: unknown): ParseGroup[] {
  const obj = parsed as { shots?: RawShot[] } | RawShot[] | null
  const rawShots = Array.isArray(obj) ? obj : (obj?.shots ?? [])
  const shots = rawShots
    .map(mapRawShot)
    .filter((s) => s.carry != null || s.total_distance != null || s.ball_speed != null)
  if (!shots.length) {
    throw new AiError('没识别出有效的球杆数据，换一段/换张图试试，或用「快速解析 / 手动」。')
  }
  return groupParsedShots(shots)
}

// —— 图片识别（Gemini 视觉，服务器端）——
const VISION_ENDPOINT = '/api/vision'

export async function visionConfigured(): Promise<boolean> {
  try {
    const res = await fetch(VISION_ENDPOINT, { method: 'GET' })
    if (!res.ok) return false
    const data = (await res.json()) as { configured?: boolean }
    return Boolean(data?.configured)
  } catch {
    return false
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const s = String(reader.result)
      resolve(s.slice(s.indexOf(',') + 1)) // 去掉 data:...;base64, 前缀
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export async function parseImageWithVision(file: File): Promise<ParseGroup[]> {
  const image = await fileToBase64(file)
  let res: Response
  try {
    res = await fetch(VISION_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        image,
        mime: file.type || 'image/jpeg',
        prompt:
          '这是一张高尔夫测距仪/模拟器的截图或照片，可能是深色背景+表格/散点。请读出其中每一杆的数据并抽取。\n' +
          EXTRACT_RULES,
      }),
    })
  } catch {
    throw new AiError('连不上视觉服务，检查网络再试～')
  }
  const data = await res.json().catch(() => ({}) as { text?: string; error?: string })
  if (!res.ok) throw new AiError(data?.error || `图片识别失败（${res.status}）`)
  if (!data?.text) throw new AiError('没读出内容，换一张更清晰的图试试。')
  return shotsFromRaw(lenientJsonParse(data.text))
}

export async function parseShotsWithAI(rawText: string): Promise<ParseGroup[]> {
  const { model } = loadAiSettings()
  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        system: PARSE_SYSTEM,
        user: buildParsePrompt(rawText),
        maxTokens: 3000,
        responseFormat: 'json',
      }),
    })
  } catch {
    throw new AiError('连不上 AI 服务，检查一下网络再试试～')
  }
  const data = await res.json().catch(() => ({}) as { text?: string; error?: string })
  if (!res.ok) throw new AiError(data?.error || `识别失败（${res.status}）`)
  if (!data?.text) throw new AiError('AI 没有返回内容，稍后再试试。')
  return shotsFromRaw(lenientJsonParse(data.text))
}
