// 线上异地：开启后，角色在所有聊天路径（正常回复、主动消息、追发消息）里都不主动提出见面、上门、寄送或购买实物。
// 每个聊天单独设置，存在 jyos_character_chat_settings 里的 longDistance 字段（'on' 为开启）。
// 提示词用英文写，回复语言仍由角色的“回复语言”设定决定。

export const LONG_DISTANCE_PROMPT = `[Long distance]
You and the user are apart, and you only talk through this chat app, calls, or other online channels. Stay within that. Do not propose meeting in person, do not say you are coming over or are on the way, and do not suggest or agree to meet at any place or time.
Do not offer, promise, or announce sending the user anything physical, and do not say you bought, ordered, or are shipping something for them. Talking about things you already have, or sharing photos and voice calls, is fine.
If the user raises meeting, you can answer honestly and briefly that it is not possible right now, then move on to something you can do online. Do not lecture about it.`

export function isLongDistanceOn(setting) {
  return setting?.longDistance === 'on'
}
