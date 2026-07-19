// 本地偏好（非 AI 设置）：周练习目标等
const WEEKLY_GOAL_KEY = 'birdie.weeklyGoal'
export const DEFAULT_WEEKLY_GOAL = 2

export function loadWeeklyGoal(): number {
  try {
    const raw = localStorage.getItem(WEEKLY_GOAL_KEY)
    if (raw) {
      const n = Number(raw)
      if (Number.isFinite(n) && n >= 1 && n <= 14) return n
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_WEEKLY_GOAL
}

export function saveWeeklyGoal(goal: number) {
  localStorage.setItem(WEEKLY_GOAL_KEY, String(goal))
}
