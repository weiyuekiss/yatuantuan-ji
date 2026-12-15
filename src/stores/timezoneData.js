/**
 * 时区与地区数据库及计算工具
 */

export const POPULAR_REGIONS = [
  // 中国主要城市及地区
  { name: '北京', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'beijing', en: 'Beijing', flag: '🇨🇳' },
  { name: '上海', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'shanghai', en: 'Shanghai', flag: '🇨🇳' },
  { name: '广州', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'guangzhou', en: 'Guangzhou', flag: '🇨🇳' },
  { name: '深圳', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'shenzhen', en: 'Shenzhen', flag: '🇨🇳' },
  { name: '成都', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'chengdu', en: 'Chengdu', flag: '🇨🇳' },
  { name: '杭州', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'hangzhou', en: 'Hangzhou', flag: '🇨🇳' },
  { name: '武汉', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'wuhan', en: 'Wuhan', flag: '🇨🇳' },
  { name: '重庆', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'chongqing', en: 'Chongqing', flag: '🇨🇳' },
  { name: '西安', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'xian', en: 'Xi\'an', flag: '🇨🇳' },
  { name: '南京', country: '中国', timeZone: 'Asia/Shanghai', pinyin: 'nanjing', en: 'Nanjing', flag: '🇨🇳' },
  { name: '香港', country: '中国香港', timeZone: 'Asia/Hong_Kong', pinyin: 'xianggang', en: 'Hong Kong', flag: '🇭🇰' },
  { name: '澳门', country: '中国澳门', timeZone: 'Asia/Macau', pinyin: 'aomen', en: 'Macau', flag: '🇲🇴' },
  { name: '台北', country: '中国台湾', timeZone: 'Asia/Taipei', pinyin: 'taibei', en: 'Taipei', flag: '🇹🇼' },
  { name: '乌鲁木齐', country: '中国', timeZone: 'Asia/Urumqi', pinyin: 'wulumuqi', en: 'Urumqi', flag: '🇨🇳' },

  // 亚洲
  { name: '东京', country: '日本', timeZone: 'Asia/Tokyo', pinyin: 'dongjing', en: 'Tokyo', flag: '🇯🇵' },
  { name: '大阪', country: '日本', timeZone: 'Asia/Tokyo', pinyin: 'daban', en: 'Osaka', flag: '🇯🇵' },
  { name: '京都', country: '日本', timeZone: 'Asia/Tokyo', pinyin: 'jingdu', en: 'Kyoto', flag: '🇯🇵' },
  { name: '首尔', country: '韩国', timeZone: 'Asia/Seoul', pinyin: 'shouer', en: 'Seoul', flag: '🇰🇷' },
  { name: '釜山', country: '韩国', timeZone: 'Asia/Seoul', pinyin: 'fushan', en: 'Busan', flag: '🇰🇷' },
  { name: '新加坡', country: '新加坡', timeZone: 'Asia/Singapore', pinyin: 'xinjiapo', en: 'Singapore', flag: '🇸🇬' },
  { name: '曼谷', country: '泰国', timeZone: 'Asia/Bangkok', pinyin: 'mangu', en: 'Bangkok', flag: '🇹🇭' },
  { name: '清迈', country: '泰国', timeZone: 'Asia/Bangkok', pinyin: 'qingmai', en: 'Chiang Mai', flag: '🇹🇭' },
  { name: '吉隆坡', country: '马来西亚', timeZone: 'Asia/Kuala_Lumpur', pinyin: 'jilongpo', en: 'Kuala Lumpur', flag: '🇲🇾' },
  { name: '河内', country: '越南', timeZone: 'Asia/Ho_Chi_Minh', pinyin: 'henei', en: 'Hanoi', flag: '🇻🇳' },
  { name: '雅加达', country: '印度尼西亚', timeZone: 'Asia/Jakarta', pinyin: 'yajiada', en: 'Jakarta', flag: '🇮🇩' },
  { name: '迪拜', country: '阿联酋', timeZone: 'Asia/Dubai', pinyin: 'dibai', en: 'Dubai', flag: '🇦🇪' },
  { name: '新德里', country: '印度', timeZone: 'Asia/Kolkata', pinyin: 'xindeli', en: 'New Delhi', flag: '🇮🇳' },
  { name: '利雅得', country: '沙特阿拉伯', timeZone: 'Asia/Riyadh', pinyin: 'liyade', en: 'Riyadh', flag: '🇸🇦' },

  // 欧洲
  { name: '伦敦', country: '英国', timeZone: 'Europe/London', pinyin: 'lundun', en: 'London', flag: '🇬🇧' },
  { name: '曼彻斯特', country: '英国', timeZone: 'Europe/London', pinyin: 'manchesete', en: 'Manchester', flag: '🇬🇧' },
  { name: '爱丁堡', country: '英国', timeZone: 'Europe/London', pinyin: 'aidingbao', en: 'Edinburgh', flag: '🇬🇧' },
  { name: '巴黎', country: '法国', timeZone: 'Europe/Paris', pinyin: 'bali', en: 'Paris', flag: '🇫🇷' },
  { name: '柏林', country: '德国', timeZone: 'Europe/Berlin', pinyin: 'bolin', en: 'Berlin', flag: '🇩🇪' },
  { name: '法兰克福', country: '德国', timeZone: 'Europe/Berlin', pinyin: 'falankefu', en: 'Frankfurt', flag: '🇩🇪' },
  { name: '罗马', country: '意大利', timeZone: 'Europe/Rome', pinyin: 'luoma', en: 'Rome', flag: '🇮🇹' },
  { name: '米兰', country: '意大利', timeZone: 'Europe/Rome', pinyin: 'milan', en: 'Milan', flag: '🇮🇹' },
  { name: '马德里', country: '西班牙', timeZone: 'Europe/Madrid', pinyin: 'madeli', en: 'Madrid', flag: '🇪🇸' },
  { name: '巴塞罗那', country: '西班牙', timeZone: 'Europe/Madrid', pinyin: 'basailuona', en: 'Barcelona', flag: '🇪🇸' },
  { name: '阿姆斯特丹', country: '荷兰', timeZone: 'Europe/Amsterdam', pinyin: 'amusitedan', en: 'Amsterdam', flag: '🇳🇱' },
  { name: '苏黎世', country: '瑞士', timeZone: 'Europe/Zurich', pinyin: 'sulishi', en: 'Zurich', flag: '🇨🇭' },
  { name: '维也纳', country: '奥地利', timeZone: 'Europe/Vienna', pinyin: 'weiyena', en: 'Vienna', flag: '🇦🇹' },
  { name: '斯德哥尔摩', country: '瑞典', timeZone: 'Europe/Stockholm', pinyin: 'sidegeermo', en: 'Stockholm', flag: '🇸🇪' },
  { name: '莫斯科', country: '俄罗斯', timeZone: 'Europe/Moscow', pinyin: 'mosike', en: 'Moscow', flag: '🇷🇺' },
  { name: '雷克雅未克', country: '冰岛', timeZone: 'Atlantic/Reykjavik', pinyin: 'leikeyawieke', en: 'Reykjavik', flag: '🇮🇸' },

  // 美洲
  { name: '纽约', country: '美国', timeZone: 'America/New_York', pinyin: 'niuyue', en: 'New York', flag: '🇺🇸' },
  { name: '波士顿', country: '美国', timeZone: 'America/New_York', pinyin: 'boshidun', en: 'Boston', flag: '🇺🇸' },
  { name: '华盛顿', country: '美国', timeZone: 'America/New_York', pinyin: 'huashengdun', en: 'Washington DC', flag: '🇺🇸' },
  { name: '洛杉矶', country: '美国', timeZone: 'America/Los_Angeles', pinyin: 'luoshanji', en: 'Los Angeles', flag: '🇺🇸' },
  { name: '旧金山', country: '美国', timeZone: 'America/Los_Angeles', pinyin: 'jiujinshan', en: 'San Francisco', flag: '🇺🇸' },
  { name: '西雅图', country: '美国', timeZone: 'America/Los_Angeles', pinyin: 'xiyatu', en: 'Seattle', flag: '🇺🇸' },
  { name: '芝加哥', country: '美国', timeZone: 'America/Chicago', pinyin: 'zhijiage', en: 'Chicago', flag: '🇺🇸' },
  { name: '休斯敦', country: '美国', timeZone: 'America/Chicago', pinyin: 'xiusidun', en: 'Houston', flag: '🇺🇸' },
  { name: '火奴鲁鲁(夏威夷)', country: '美国', timeZone: 'Pacific/Honolulu', pinyin: 'xiaweiyi', en: 'Honolulu', flag: '🇺🇸' },
  { name: '多伦多', country: '加拿大', timeZone: 'America/Toronto', pinyin: 'duolunduo', en: 'Toronto', flag: '🇨🇦' },
  { name: '温哥华', country: '加拿大', timeZone: 'America/Vancouver', pinyin: 'wengehua', en: 'Vancouver', flag: '🇨🇦' },
  { name: '墨西哥城', country: '墨西哥', timeZone: 'America/Mexico_City', pinyin: 'moxigecheng', en: 'Mexico City', flag: '🇲🇽' },
  { name: '圣保罗', country: '巴西', timeZone: 'America/Sao_Paulo', pinyin: 'shengbaoluo', en: 'Sao Paulo', flag: '🇧🇷' },
  { name: '布宜诺斯艾利斯', country: '阿根廷', timeZone: 'America/Argentina/Buenos_Aires', pinyin: 'buyinuosiai', en: 'Buenos Aires', flag: '🇦🇷' },

  // 大洋洲
  { name: '悉尼', country: '澳大利亚', timeZone: 'Australia/Sydney', pinyin: 'xini', en: 'Sydney', flag: '🇦🇺' },
  { name: '墨尔本', country: '澳大利亚', timeZone: 'Australia/Melbourne', pinyin: 'moerben', en: 'Melbourne', flag: '🇦🇺' },
  { name: '布里斯班', country: '澳大利亚', timeZone: 'Australia/Brisbane', pinyin: 'bulisiban', en: 'Brisbane', flag: '🇦🇺' },
  { name: '奥克兰', country: '新西兰', timeZone: 'Pacific/Auckland', pinyin: 'aokelan', en: 'Auckland', flag: '🇳🇿' },

  // 非洲
  { name: '开罗', country: '埃及', timeZone: 'Africa/Cairo', pinyin: 'kailuo', en: 'Cairo', flag: '🇪🇬' },
  { name: '约翰内斯堡', country: '南非', timeZone: 'Africa/Johannesburg', pinyin: 'yuehanneisibao', en: 'Johannesburg', flag: '🇿🇦' },
]

export function getTimezoneOffsetMinutes(timeZone, refDate = new Date()) {
  if (!timeZone) return 0
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    })
    const parts = formatter.formatToParts(refDate)
    const map = {}
    for (const p of parts) map[p.type] = p.value
    const tzDate = new Date(Date.UTC(
      parseInt(map.year, 10),
      parseInt(map.month, 10) - 1,
      parseInt(map.day, 10),
      parseInt(map.hour === '24' ? '0' : map.hour, 10),
      parseInt(map.minute, 10),
      parseInt(map.second, 10)
    ))
    return Math.round((tzDate.getTime() - refDate.getTime()) / 60000)
  } catch {
    return 0
  }
}

export function formatUtcOffset(offsetMinutes) {
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  const hours = Math.floor(abs / 60)
  const mins = abs % 60
  return `UTC${sign}${hours}${mins ? `:${String(mins).padStart(2, '0')}` : ''}`
}

export function formatLocalTimeInZone(timeZone, refDate = new Date(), showDate = false) {
  if (!timeZone) return ''
  try {
    const options = {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }
    if (showDate) {
      options.month = 'numeric'
      options.day = 'numeric'
    }
    return new Intl.DateTimeFormat('zh-CN', options).format(refDate)
  } catch {
    return ''
  }
}

export const USER_QUICK_REGIONS = [
  { name: '北京', country: '中国', timeZone: 'Asia/Shanghai', flag: '🇨🇳' },
  { name: '上海', country: '中国', timeZone: 'Asia/Shanghai', flag: '🇨🇳' },
  { name: '香港', country: '中国香港', timeZone: 'Asia/Hong_Kong', flag: '🇭🇰' },
  { name: '台北', country: '中国台湾', timeZone: 'Asia/Taipei', flag: '🇹🇼' },
  { name: '伦敦', country: '英国', timeZone: 'Europe/London', flag: '🇬🇧' },
  { name: '纽约', country: '美国', timeZone: 'America/New_York', flag: '🇺🇸' },
]

export const CHARACTER_QUICK_REGIONS = [
  { name: '东京', country: '日本', timeZone: 'Asia/Tokyo', flag: '🇯🇵' },
  { name: '首尔', country: '韩国', timeZone: 'Asia/Seoul', flag: '🇰🇷' },
  { name: '伦敦', country: '英国', timeZone: 'Europe/London', flag: '🇬🇧' },
  { name: '巴黎', country: '法国', timeZone: 'Europe/Paris', flag: '🇫🇷' },
  { name: '纽约', country: '美国', timeZone: 'America/New_York', flag: '🇺🇸' },
  { name: '洛杉矶', country: '美国', timeZone: 'America/Los_Angeles', flag: '🇺🇸' },
  { name: '北京', country: '中国', timeZone: 'Asia/Shanghai', flag: '🇨🇳' },
]

export function searchRegions(keyword) {
  const q = String(keyword || '').trim().toLowerCase()
  const list = !q
    ? POPULAR_REGIONS.slice(0, 10)
    : POPULAR_REGIONS.filter((item) => {
        return item.name.toLowerCase().includes(q) ||
          item.country.toLowerCase().includes(q) ||
          item.pinyin.includes(q) ||
          item.en.toLowerCase().includes(q) ||
          item.timeZone.toLowerCase().includes(q)
      }).slice(0, 16)
  return list.map((item) => ({
    ...item,
    offsetLabel: formatUtcOffset(getTimezoneOffsetMinutes(item.timeZone)),
  }))
}

export function calcTimezoneDiff(userTz, charTz, refDate = new Date()) {
  if (!userTz || !charTz) return null
  const userOffset = getTimezoneOffsetMinutes(userTz, refDate)
  const charOffset = getTimezoneOffsetMinutes(charTz, refDate)
  const diffMinutes = userOffset - charOffset // >0: user ahead of char; <0: user behind char

  const absMinutes = Math.abs(diffMinutes)
  const absHours = Math.floor(absMinutes / 60)
  const remainMins = absMinutes % 60
  const durationText = remainMins === 0 ? `${absHours}小时` : remainMins === 30 ? `${absHours + 0.5}小时` : `${absHours}小时${remainMins}分钟`

  let diffSummary = ''
  let relationUser = ''
  let relationChar = ''

  if (diffMinutes === 0) {
    diffSummary = '双方同处于相同时间（无时差）'
    relationUser = '无时差'
    relationChar = '无时差'
  } else if (diffMinutes > 0) {
    // userOffset > charOffset: user is earlier / ahead, char is later / behind
    diffSummary = `我比TA早${durationText}（TA比我晚${durationText}）`
    relationUser = `我比TA早${durationText}`
    relationChar = `TA比我晚${durationText}`
  } else {
    // userOffset < charOffset: user is later / behind, char is earlier / ahead
    diffSummary = `我比TA晚${durationText}（TA比我早${durationText}）`
    relationUser = `我比TA晚${durationText}`
    relationChar = `TA比我早${durationText}`
  }

  return {
    userOffset,
    charOffset,
    userOffsetLabel: formatUtcOffset(userOffset),
    charOffsetLabel: formatUtcOffset(charOffset),
    diffMinutes,
    durationText,
    diffSummary,
    relationUser,
    relationChar,
    userTime: formatLocalTimeInZone(userTz, refDate, true),
    charTime: formatLocalTimeInZone(charTz, refDate, true),
  }
}
