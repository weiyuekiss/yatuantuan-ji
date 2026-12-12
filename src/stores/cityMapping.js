// 虚拟城市与真实城市：分别记录“用户”和“角色”所在的位置。
// 每个位置可以只填虚拟城市、只填真实城市，或两者都填。两者都填时，虚拟城市是参照真实城市虚构出来的映射。
// 存储位置：characterChatSettings[chatId].cityMapping = { user: { virtual, real }, character: { virtual, real } }
// 提示词用英文写，回复语言仍由角色的“回复语言”设定决定。

export function emptyCityMapping() {
  return { user: { virtual: '', real: '' }, character: { virtual: '', real: '' } }
}

function describePlace(label, place) {
  const virtual = String(place?.virtual || '').trim()
  const real = String(place?.real || '').trim()
  if (virtual && real) {
    return `${label} lives in the fictional city "${virtual}", which is modeled on the real city "${real}". Borrow the geography, climate, pace of life, food, and local habits of "${real}", but keep "${virtual}" as its own city with its own name. Do not name "${real}" unless the conversation does.`
  }
  if (virtual) return `${label} lives in the fictional city "${virtual}". Treat it as a real place inside this story.`
  if (real) return `${label} lives in the real city "${real}".`
  return ''
}

// 返回长度为 0 或 1 的数组，方便直接用扩展运算符放进系统提示词数组。
export function cityMappingPrompts(mapping) {
  if (!mapping || typeof mapping !== 'object') return []
  const lines = [describePlace('The user', mapping.user), describePlace('The character', mapping.character)].filter(Boolean)
  if (!lines.length) return []
  return [`[Locations]\n${lines.join('\n')}\nUse these locations as the setting of the conversation. Mention a place only when it comes up naturally, the way someone who lives there would. Do not list or recite the locations.`]
}
