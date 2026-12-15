/**
 * 动态生日与现实年龄计算工具
 */

export function parseBirthday(val) {
  if (!val) return null
  const s = String(val).trim()
  const m = s.match(/^(\d{4})(?:[-/.](\d{1,2}))?(?:[-/.](\d{1,2}))?/)
  if (!m) return null
  return {
    year: parseInt(m[1], 10),
    month: m[2] ? parseInt(m[2], 10) : null,
    day: m[3] ? parseInt(m[3], 10) : null,
  }
}

export function calcDynamicAge(birthdayStr, refDate = new Date()) {
  const parsed = parseBirthday(birthdayStr)
  if (!parsed || !parsed.year) return null
  const now = refDate instanceof Date ? refDate : new Date(refDate)
  const currentYear = now.getFullYear()
  let age = currentYear - parsed.year
  if (parsed.month != null) {
    const currentMonth = now.getMonth() + 1
    const currentDay = now.getDate()
    const targetDay = parsed.day != null ? parsed.day : 1
    if (currentMonth < parsed.month || (currentMonth === parsed.month && currentDay < targetDay)) {
      age--
    }
  }
  return Math.max(0, age)
}

export function isBirthdayToday(birthdayStr, refDate = new Date()) {
  const parsed = parseBirthday(birthdayStr)
  if (!parsed || parsed.month == null) return false
  const now = refDate instanceof Date ? refDate : new Date(refDate)
  const currentMonth = now.getMonth() + 1
  const currentDay = now.getDate()
  if (parsed.day != null) {
    return currentMonth === parsed.month && currentDay === parsed.day
  }
  return currentMonth === parsed.month
}

export function formatBirthdaySummary(enabled, birthdayStr, refDate = new Date()) {
  if (!enabled) return '未开启 · 开启后随现实年份自动成长'
  if (!birthdayStr) return '已开启 · 未设置生日'
  const age = calcDynamicAge(birthdayStr, refDate)
  const isToday = isBirthdayToday(birthdayStr, refDate)
  if (age == null) return `已开启 · ${birthdayStr}`
  return `已开启 · ${birthdayStr}（${age}岁${isToday ? ' · 🎂今天生日！' : ''}）`
}
