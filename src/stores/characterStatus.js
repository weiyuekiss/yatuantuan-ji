// 角色状态栏：每轮回复附带一个 status 对象，界面以磨砂玻璃全屏弹窗展示。
// STATUS_FIELDS 定义字段名、界面标题和取值规则，提示词与解析都从这里读取，保证两边一致。
// 提示词用英文写，状态内容由模型按角色的“回复语言”或中文写入，界面统一显示中文标题。

export const STATUS_FIELDS = [
  { key: 'activity', label: '角色此时', kind: 'text', max: 60, rule: 'what the character is doing right now, concrete and brief, e.g. "leaning on the balcony rail, cigarette burned down"' },
  { key: 'location', label: '所在地点', kind: 'text', max: 40, rule: 'where the character is right now. Use the place names from the [Locations] block when they apply' },
  { key: 'mood', label: '心情', kind: 'text', max: 10, rule: 'one word for the mood, e.g. irritated, loose, flat, uneasy' },
  { key: 'feeling', label: '心音', kind: 'text', max: 120, rule: 'the character\'s inner voice in the first person, one short line. It may hold a contradiction or restraint. Do not repeat the reply' },
  { key: 'favor', label: '好感', kind: 'score', rule: 'how much the character currently likes the user, integer 0 to 100. Move it by small steps (usually within 10 points per turn) and only when the conversation justifies it' },
  { key: 'care', label: '在意程度', kind: 'score', rule: 'how much the character cares about the user, integer 0 to 100, separate from favor. A character can like someone and still not care much' },
  { key: 'temper', label: '今日脾气', kind: 'text', max: 30, rule: 'a short phrase for the character\'s temper today, e.g. "slept badly, short on patience"' },
]

export function statusPromptBlock({ foreign = false } = {}) {
  const lines = STATUS_FIELDS.map((field) => `- ${field.key}: ${field.rule}${field.kind === 'text' ? `. At most ${field.max} characters.` : ''}`)
  return `[Character status]
Attach a "status" object to the last message of each reply, only once per reply. Include these keys:
${lines.join('\n')}
${foreign ? 'Write the text values in the character\'s reply language, the same language as the reply text. Then add a "zh" object inside status that gives the Simplified Chinese translation of each text key above (activity, location, mood, feeling, temper). Do not add zh for the score keys.' : 'Write every value in Simplified Chinese.'} Do not include any other keys. Do not repeat the reply text in the status. Keep status values plain: no stage directions, no asterisks, no narration.`
}

// 解析单个 status 对象：文本字段截断到上限，数值字段限制在 0 到 100 的整数。缺失的字段保持为空。
export function normalizeStatus(raw) {
  if (!raw || typeof raw !== 'object') return null
  const out = {}
  for (const field of STATUS_FIELDS) {
    const value = raw[field.key]
    if (field.kind === 'score') {
      const number = Number(value)
      out[field.key] = Number.isFinite(number) ? Math.max(0, Math.min(100, Math.round(number))) : null
    } else {
      out[field.key] = typeof value === 'string' ? value.trim().slice(0, field.max) : ''
    }
  }
  const zh = raw.zh && typeof raw.zh === 'object' ? raw.zh : null
  if (zh) {
    const translated = {}
    for (const field of STATUS_FIELDS) {
      if (field.kind !== 'score' && typeof zh[field.key] === 'string' && zh[field.key].trim()) translated[field.key] = zh[field.key].trim().slice(0, field.max * 2)
    }
    if (Object.keys(translated).length) out.zh = translated
  }
  return out
}
