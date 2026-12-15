// 主动发消息系统：定时由最近聊天的角色主动发起消息，支持 PWA 提示、系统弹窗通知与静音/画中画后台保活
import { reactive, ref } from 'vue'
import { loadValue, saveValue } from './db'
import { getCurrentPreset, profileSettings, userProfile } from './settings'
import { pendingNoticeChat, pushReplyNotice } from './replyNotice'
import { activeApp, openApp } from './desktop'
import { currentChatId } from './pet'
import { dockApps } from '@/apps'
import { splitSentenceReplies } from '@/components/pet/splitReplySentences'
import tritoneSoundUrl from '@/assets/sounds/qq-tritone.mp3'
import { LONG_DISTANCE_PROMPT, isLongDistanceOn } from './longDistance'
import { calcDynamicAge, isBirthdayToday, parseBirthday } from './dynamicBirthday'
import { calcTimezoneDiff } from './timezoneData'

function timezonePromptForProactive(charSetting) {
  const s = charSetting?.timezoneSettings
  if (!s || (!s.characterTimezone && !s.userTimezone)) return ''
  const diff = calcTimezoneDiff(s.userTimezone || 'Asia/Shanghai', s.characterTimezone || 'Asia/Shanghai')
  if (!diff) return ''
  return `【双方时区与时差】角色所在地：${s.characterRegion || '所在地'}（当地时间：${diff.charTime}），用户所在地：${s.userRegion || '所在地'}（当地时间：${diff.userTime}）。${diff.diffSummary}。角色主动发消息时请符合此时双方各自的作息时间。`
}

const SETTINGS_KEY = 'jyos_proactive_settings'
const CHARACTERS_KEY = 'jyos_characters'
const CHAT_CONTACTS_KEY = 'jyos_chat_contacts'
const CHAT_MESSAGES_KEY = 'jyos_chat_messages'
const CHAT_CONFIG_KEY = 'jyos_chat_config'
const CHAR_CHAT_SETTINGS_KEY = 'jyos_character_chat_settings'
const LONG_TERM_MEMORIES_KEY = 'jyos_long_term_memories'
const CHAT_PREFERENCES_KEY = 'jyos_chat_preferences'

export const proactiveSettings = reactive({
  enabled: false,
  intervalMinutes: 30,
  startTime: '08:00',
  endTime: '23:00',
  keepAliveAudio: false,
  keepAlivePip: false,
  lastTriggeredAt: 0,
  lastTargetId: '',
  lastTargetName: '',
  lastStatus: '',
  // 追发消息设置（短时未回复自动追问，带契机判断与防爆表保护）
  followUpEnabled: false,
  followUpDelaySeconds: 30,
  followUpTriggerMode: 'smart', // 'smart' | 'left_chat' | 'engaged'
  followUpMaxPerTurn: 1,
  followUpActiveWindowMinutes: 10,
  followUpCooldownMinutes: 3,
  lastFollowUpAt: 0,
  lastFollowUpStatus: ''
})

export const followUpTurnState = reactive({
  chatId: '',
  lastUserMessageAt: 0,
  lastReplyFinishedAt: 0,
  lastReplyText: '',
  followUpCount: 0,
  userTyping: false,
  leftAfterReply: false,
  replyInProgress: false
})

export const isProactiveLoaded = ref(false)
export const isProactiveGenerating = ref(false)
export const isFollowUpGenerating = ref(false)
export const isPwaInstalled = ref(false)
export const canPromptPwaInstall = ref(false)
export const notificationPermission = ref(
  typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
)
export const audioKeepAliveState = ref('idle') // 'idle' | 'active' | 'blocked'
export const pipKeepAliveState = ref('idle') // 'idle' | 'active' | 'unsupported' | 'needs-gesture'
export const recentChatTarget = ref(null)

let deferredInstallPrompt = null
let schedulerTimer = null
let followUpTimer = null
let initialized = false
let runningCheck = false
let runningFollowUpCheck = false

// 静音保活音频元素
let silentAudioEl = null
let silentAudioUrl = ''
let resumeAudioHandler = null

// 画中画保活元素
let pipCanvas = null
let pipVideo = null
let pipDrawTimer = null
let pipStream = null

function checkStandaloneMode() {
  if (typeof window === 'undefined') return false
  const standaloneQuery = window.matchMedia?.('(display-mode: standalone)')?.matches
  const navigatorStandalone = Boolean(window.navigator?.standalone)
  return Boolean(standaloneQuery || navigatorStandalone)
}

export function refreshEnvironmentStatus() {
  isPwaInstalled.value = checkStandaloneMode()
  notificationPermission.value =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  if (typeof document !== 'undefined' && (!('pictureInPictureEnabled' in document) || !document.pictureInPictureEnabled)) {
    pipKeepAliveState.value = 'unsupported'
  } else if (typeof document !== 'undefined' && document.pictureInPictureElement === pipVideo && pipVideo) {
    pipKeepAliveState.value = 'active'
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredInstallPrompt = event
    canPromptPwaInstall.value = true
  })
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null
    canPromptPwaInstall.value = false
    isPwaInstalled.value = true
  })
}

export async function promptInstallPwa() {
  if (!deferredInstallPrompt) return false
  try {
    await deferredInstallPrompt.prompt()
    const choice = await deferredInstallPrompt.userChoice
    if (choice?.outcome === 'accepted') {
      deferredInstallPrompt = null
      canPromptPwaInstall.value = false
      isPwaInstalled.value = true
      return true
    }
  } catch (error) {
    console.warn('[proactive] 触发 PWA 安装提示失败：', error)
  }
  return false
}

export async function requestAppNotificationPermission() {
  if (typeof Notification === 'undefined') {
    notificationPermission.value = 'unsupported'
    return 'unsupported'
  }
  try {
    const result = await Notification.requestPermission()
    notificationPermission.value = result
    return result
  } catch (error) {
    console.warn('[proactive] 请求通知权限失败：', error)
    notificationPermission.value = Notification.permission
    return Notification.permission
  }
}

export async function persistProactiveSettings() {
  try {
    await saveValue(SETTINGS_KEY, JSON.parse(JSON.stringify(proactiveSettings)))
  } catch (error) {
    console.warn('[proactive] 保存设置失败：', error)
  }
}

// ---------- 时间区间判断 ----------
function parseTimeMinutes(value, fallbackMinutes) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim())
  if (!match) return fallbackMinutes
  const hours = Math.max(0, Math.min(23, Number(match[1])))
  const mins = Math.max(0, Math.min(59, Number(match[2])))
  return hours * 60 + mins
}

export function isWithinTimeWindow(date = new Date(), startTime = proactiveSettings.startTime, endTime = proactiveSettings.endTime) {
  const current = date.getHours() * 60 + date.getMinutes()
  const start = parseTimeMinutes(startTime, 8 * 60)
  const end = parseTimeMinutes(endTime, 23 * 60)
  if (start === end) return true // 起止相同时视为全天可发送
  if (start < end) return current >= start && current <= end
  // 跨午夜区间，例如 22:00 ~ 02:00
  return current >= start || current <= end
}

// ---------- 生成 1 秒静音 WAV 音频 ----------
function createSilentWavUrl() {
  const sampleRate = 8000
  const numSamples = sampleRate // 1 秒
  const buffer = new ArrayBuffer(44 + numSamples * 2)
  const view = new DataView(buffer)

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + numSamples * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // Mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, numSamples * 2, true)
  // 采样数据保持全 0（完全静音）

  const blob = new Blob([buffer], { type: 'audio/wav' })
  return URL.createObjectURL(blob)
}

function detachResumeAudioListener() {
  if (!resumeAudioHandler || typeof window === 'undefined') return
  window.removeEventListener('pointerdown', resumeAudioHandler, true)
  window.removeEventListener('keydown', resumeAudioHandler, true)
  resumeAudioHandler = null
}

function updateMediaSessionMetadata(label = '后台保活运行中') {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
  try {
    if (typeof window !== 'undefined' && 'MediaMetadata' in window) {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: '芽团团机 · 主动消息',
        artist: label,
        album: '静音后台保活'
      })
    }
    navigator.mediaSession.playbackState = 'playing'
  } catch {
    // 忽略不支持 MediaSession 的环境
  }
}

export async function startAudioKeepAlive() {
  if (typeof window === 'undefined') return false
  if (!silentAudioUrl) silentAudioUrl = createSilentWavUrl()
  if (!silentAudioEl) {
    silentAudioEl = new Audio(silentAudioUrl)
    silentAudioEl.loop = true
    silentAudioEl.volume = 0.01
    silentAudioEl.setAttribute('playsinline', '')
  }
  try {
    await silentAudioEl.play()
    audioKeepAliveState.value = 'active'
    detachResumeAudioListener()
    updateMediaSessionMetadata(recentChatTarget.value?.name ? `等待 ${recentChatTarget.value.name} 的消息` : '后台保活运行中')
    return true
  } catch {
    audioKeepAliveState.value = 'blocked'
    if (!resumeAudioHandler) {
      resumeAudioHandler = () => {
        if (proactiveSettings.keepAliveAudio) {
          void startAudioKeepAlive()
        } else {
          detachResumeAudioListener()
        }
      }
      window.addEventListener('pointerdown', resumeAudioHandler, true)
      window.addEventListener('keydown', resumeAudioHandler, true)
    }
    return false
  }
}

export function stopAudioKeepAlive() {
  detachResumeAudioListener()
  if (silentAudioEl) {
    try {
      silentAudioEl.pause()
      silentAudioEl.currentTime = 0
    } catch {
      // 忽略
    }
  }
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = 'none'
    } catch {
      // 忽略
    }
  }
  audioKeepAliveState.value = 'idle'
}

// ---------- 画中画后台保活 ----------
function renderPipFrame() {
  if (!pipCanvas) return
  const ctx = pipCanvas.getContext('2d')
  if (!ctx) return

  const width = pipCanvas.width
  const height = pipCanvas.height
  ctx.fillStyle = '#18191e'
  ctx.fillRect(0, 0, width, height)

  // 微弱装饰渐变圆点
  const grad = ctx.createRadialGradient(width * 0.82, height * 0.24, 6, width * 0.82, height * 0.24, 96)
  grad.addColorStop(0, 'rgba(90, 200, 250, 0.28)')
  grad.addColorStop(1, 'rgba(24, 25, 30, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, height)

  const now = new Date()
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`

  ctx.fillStyle = '#34c759'
  ctx.beginPath()
  ctx.arc(24, 30, 5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.font = '600 14px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText('芽团团机 · 后台保活', 36, 35)

  ctx.fillStyle = '#ffffff'
  ctx.font = '700 34px Outfit, -apple-system, sans-serif'
  ctx.fillText(hhmm, 20, 88)

  const targetName = recentChatTarget.value?.name || '最近联系人'
  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.font = '500 13px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText(
    proactiveSettings.enabled
      ? `主动消息已开启 · ${targetName}`
      : '等待开启主动消息',
    20,
    124
  )

  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  ctx.font = '400 12px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText(
    `间隔 ${proactiveSettings.intervalMinutes} 分钟 · ${proactiveSettings.startTime}-${proactiveSettings.endTime}`,
    20,
    148
  )
}

function handlePipLeave() {
  if (pipDrawTimer) {
    clearInterval(pipDrawTimer)
    pipDrawTimer = null
  }
  pipKeepAliveState.value = 'idle'
  if (proactiveSettings.keepAlivePip) {
    proactiveSettings.keepAlivePip = false
    void persistProactiveSettings()
  }
}

export async function startPipKeepAlive() {
  if (typeof document === 'undefined' || !('pictureInPictureEnabled' in document) || !document.pictureInPictureEnabled) {
    pipKeepAliveState.value = 'unsupported'
    return false
  }
  try {
    if (!pipCanvas) {
      pipCanvas = document.createElement('canvas')
      pipCanvas.width = 320
      pipCanvas.height = 180
    }
    renderPipFrame()
    if (!pipVideo) {
      pipVideo = document.createElement('video')
      pipVideo.muted = true
      pipVideo.playsInline = true
      pipVideo.autoplay = true
      pipVideo.style.position = 'fixed'
      pipVideo.style.width = '1px'
      pipVideo.style.height = '1px'
      pipVideo.style.opacity = '0'
      pipVideo.style.pointerEvents = 'none'
      pipVideo.style.bottom = '0'
      pipVideo.style.right = '0'
      pipVideo.addEventListener('leavepictureinpicture', handlePipLeave)
      document.body.appendChild(pipVideo)
    }
    if (!pipStream && typeof pipCanvas.captureStream === 'function') {
      pipStream = pipCanvas.captureStream(2)
      pipVideo.srcObject = pipStream
    }
    if (!pipStream) {
      pipKeepAliveState.value = 'unsupported'
      return false
    }
    await pipVideo.play()
    if (document.pictureInPictureElement !== pipVideo) {
      await pipVideo.requestPictureInPicture()
    }
    if (pipDrawTimer) clearInterval(pipDrawTimer)
    pipDrawTimer = setInterval(renderPipFrame, 1000)
    pipKeepAliveState.value = 'active'
    return true
  } catch (error) {
    console.warn('[proactive] 启动画中画失败：', error)
    pipKeepAliveState.value = error?.name === 'NotAllowedError' ? 'needs-gesture' : 'idle'
    return false
  }
}

export async function stopPipKeepAlive() {
  if (pipDrawTimer) {
    clearInterval(pipDrawTimer)
    pipDrawTimer = null
  }
  if (typeof document !== 'undefined' && document.pictureInPictureElement && document.pictureInPictureElement === pipVideo) {
    try {
      await document.exitPictureInPicture()
    } catch {
      // 忽略
    }
  }
  if (pipVideo) {
    try {
      pipVideo.pause()
    } catch {
      // 忽略
    }
  }
  if (pipKeepAliveState.value !== 'unsupported') {
    pipKeepAliveState.value = 'idle'
  }
}

export async function syncKeepAliveModes() {
  if (proactiveSettings.keepAliveAudio) {
    await startAudioKeepAlive()
  } else {
    stopAudioKeepAlive()
  }

  if (!proactiveSettings.keepAlivePip) {
    await stopPipKeepAlive()
  } else if (typeof document !== 'undefined' && document.pictureInPictureElement !== pipVideo) {
    // 浏览器不允许在页面刷新后无手势自动进入 PiP，标记待用户点击恢复
    if ('pictureInPictureEnabled' in document && document.pictureInPictureEnabled) {
      pipKeepAliveState.value = 'needs-gesture'
    } else {
      pipKeepAliveState.value = 'unsupported'
    }
  }
}

// ---------- 查找列表里最近聊天的角色 ----------
function latestMessageTimestamp(messages = []) {
  if (!Array.isArray(messages) || !messages.length) return 0
  let latest = 0
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const ts = new Date(messages[i]?.timestamp || 0).getTime()
    if (Number.isFinite(ts) && ts > latest) latest = ts
    if (latest > 0 && i < messages.length - 3) break
  }
  return latest
}

export async function resolveRecentChatTarget() {
  const [savedCharacters, savedContacts, savedMessages] = await Promise.all([
    loadValue(CHARACTERS_KEY),
    loadValue(CHAT_CONTACTS_KEY),
    loadValue(CHAT_MESSAGES_KEY)
  ])
  const characters = Array.isArray(savedCharacters)
    ? savedCharacters.filter((person) => typeof person?.name === 'string' && person.name.trim())
    : []
  if (!characters.length) {
    recentChatTarget.value = null
    return null
  }

  const contactIds = Array.isArray(savedContacts)
    ? savedContacts.filter((id) => !String(id).startsWith('group:'))
    : []
  const messagesMap = savedMessages && typeof savedMessages === 'object' && !Array.isArray(savedMessages)
    ? savedMessages
    : {}

  const candidates = contactIds.length
    ? characters.filter((person) => contactIds.some((id) => String(id) === String(person.id)))
    : characters
  const pool = candidates.length ? candidates : characters

  let bestCharacter = null
  let bestTimestamp = -1

  for (const person of pool) {
    const list = messagesMap[person.id] || messagesMap[String(person.id)] || []
    const ts = latestMessageTimestamp(list)
    if (ts > bestTimestamp) {
      bestTimestamp = ts
      bestCharacter = person
    }
  }

  if (!bestCharacter) bestCharacter = pool[0] || null
  recentChatTarget.value = bestCharacter
  return bestCharacter
}

// ---------- 提示音与系统/应用内弹窗通知 ----------
function playReceiveChime() {
  try {
    const audio = new Audio(tritoneSoundUrl)
    audio.play().catch(() => {
      playFallbackChime()
    })
  } catch {
    playFallbackChime()
  }
}

function playFallbackChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    for (const [freq, offset, dur] of [[783.99, 0, 0.14], [1108.73, 0.14, 0.2]]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now + offset)
      gain.gain.setValueAtTime(0.0001, now + offset)
      gain.gain.exponentialRampToValueAtTime(0.12, now + offset + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + dur)
    }
    setTimeout(() => void ctx.close(), 450)
  } catch {
    // 忽略
  }
}

let phoneNotificationSeq = 0
const waitNotificationGap = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function dispatchPhoneNotification(title, body, { chatId = '', icon = '' } = {}) {
  const defaultIconUrl = `${import.meta.env.BASE_URL}icon-192.png`
  const safeCustomIcon = typeof icon === 'string' && icon && (!icon.startsWith('data:') || icon.length <= 65536) ? icon : ''
  const iconUrl = safeCustomIcon || defaultIconUrl
  const badgeUrl = defaultIconUrl
  const uniqueTag = `jyos-msg-${chatId || 'test'}-${Date.now()}-${++phoneNotificationSeq}`
  const options = {
    body,
    icon: iconUrl,
    badge: badgeUrl,
    tag: uniqueTag,
    timestamp: Date.now(),
    data: { chatId, text: body }
  }

  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false
  }

  try {
    if ('serviceWorker' in navigator) {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 800))
      ])
      if (registration && typeof registration.showNotification === 'function') {
        try {
          await registration.showNotification(title, options)
          return true
        } catch {
          if (iconUrl !== defaultIconUrl) {
            await registration.showNotification(title, { ...options, icon: defaultIconUrl })
            return true
          }
        }
      }
    }
  } catch {
    // 回退到 window.Notification
  }

  try {
    const notice = new Notification(title, options)
    notice.onclick = () => {
      try {
        window.focus()
        if (chatId) {
          pendingNoticeChat.value = { chatId, text: body }
          const chatApp = dockApps.find((app) => app.id === 'chat')
          if (chatApp) openApp(chatApp)
        }
        notice.close()
      } catch {
        // 忽略
      }
    }
    return true
  } catch {
    return false
  }
}

// ---------- 生成主动消息并写入聊天记录 ----------
function formatHHMM(date = new Date()) {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(date)
}

function formatFullTime(date = new Date()) {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)
}

function isNonChineseLanguage(language) {
  const value = String(language || '').trim().toLowerCase()
  if (!value) return false
  return !/^(中文|简体中文|繁体中文|繁體中文|普通话|普通話|国语|國語|粤语|粵語|广东话|廣東話|chinese|zh|zh-cn|zh-tw|mandarin|cantonese)$/.test(value)
}

function buildCharacterBlock(character, charSetting = {}) {
  const replyLanguage = String(character.language || '').trim()
  const languageRule = replyLanguage ? `【回复语言】必须始终使用「${replyLanguage}」。\n` : ''
  let birthday = ''
  let age = ''
  let dynamicRule = ''
  if (charSetting?.dynamicBirthdayEnabled && charSetting?.characterBirthday) {
    birthday = charSetting.characterBirthday
    const dynAge = calcDynamicAge(birthday)
    age = dynAge != null ? `${dynAge}岁` : ''
    const currentYear = new Date().getFullYear()
    dynamicRule = `【角色真实动态年龄】出生日期为 ${birthday}，当前现实年份为 ${currentYear} 年，真实周岁为 ${dynAge} 岁。角色清楚知晓自己当前的周岁。\n`
  }
  return languageRule + dynamicRule + Object.entries({
    姓名: character.name,
    性别: character.gender,
    生日: birthday,
    年龄: age,
    职业: character.occupation,
    回复语言: character.language,
    人物设定: character.details
  })
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}：${value}`)
    .join('\n')
}

function buildUserBlock(profile, charSetting = {}) {
  if (!profile) return '（暂无用户资料）'
  let birthday = profile.birthday || ''
  let age = profile.age || ''
  let dynamicRule = ''
  if (charSetting?.userDynamicBirthdayEnabled && charSetting?.userBirthday) {
    birthday = charSetting.userBirthday
    const dynAge = calcDynamicAge(birthday)
    age = dynAge != null ? `${dynAge}岁` : ''
    const currentYear = new Date().getFullYear()
    dynamicRule = `【用户真实动态年龄】用户出生日期为 ${birthday}，当前现实年份为 ${currentYear} 年，真实周岁为 ${dynAge} 岁。角色清楚知晓用户的年龄。\n`
  }
  return dynamicRule + (Object.entries({
    姓名: profile.name,
    生日: birthday,
    年龄: age,
    职业: profile.occupation,
    简介: profile.bio,
    聊天偏好: profile.chatPreference
  })
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}：${value}`)
    .join('\n') || '（暂无用户资料）')
}

function parseProactiveMessages(raw) {
  const text = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  if (!text) return []
  const candidates = [text]
  const objStart = text.indexOf('{')
  const objEnd = text.lastIndexOf('}')
  if (objStart >= 0 && objEnd > objStart) candidates.push(text.slice(objStart, objEnd + 1))

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      const list = Array.isArray(parsed) ? parsed : parsed?.messages
      if (Array.isArray(list)) {
        const items = list
          .map((item) => (typeof item === 'string' ? { text: item } : item))
          .filter((item) => typeof item?.text === 'string' && item.text.trim())
          .map((item) => ({
            text: item.text.trim(),
            translation: typeof item.translation === 'string' ? item.translation.trim() : ''
          }))
        if (items.length) return splitSentenceReplies(items)
      }
    } catch {
      // 尝试下一个候选或退回纯文本
    }
  }
  return splitSentenceReplies([{ text, translation: '' }])
}

export async function triggerProactiveMessage({ manual = false } = {}) {
  if (isProactiveGenerating.value) {
    return { ok: false, message: '正在生成主动消息，请稍候…' }
  }

  isProactiveGenerating.value = true
  try {
    const preset = getCurrentPreset()
    if (!preset?.baseUrl?.trim() || !preset?.model?.trim() || !preset?.apiKey?.trim()) {
      const msg = '请先在设置中配置有效的 API 地址、API Key 和模型'
      proactiveSettings.lastStatus = msg
      await persistProactiveSettings()
      return { ok: false, message: msg }
    }

    const target = await resolveRecentChatTarget()
    if (!target) {
      const msg = '聊天列表里还没有可发消息的角色'
      proactiveSettings.lastStatus = msg
      await persistProactiveSettings()
      return { ok: false, message: msg }
    }

    const [savedMessages, savedChatConfig, savedCharSettings, savedMemories, savedPreferences] = await Promise.all([
      loadValue(CHAT_MESSAGES_KEY),
      loadValue(CHAT_CONFIG_KEY),
      loadValue(CHAR_CHAT_SETTINGS_KEY),
      loadValue(LONG_TERM_MEMORIES_KEY),
      loadValue(CHAT_PREFERENCES_KEY)
    ])

    const allMessages = savedMessages && typeof savedMessages === 'object' && !Array.isArray(savedMessages)
      ? savedMessages
      : {}
    const history = Array.isArray(allMessages[target.id]) ? [...allMessages[target.id]] : []
    const profileId = savedChatConfig?.profileId || ''
    const activeProfile = profileSettings.profiles.find((p) => p.id === profileId) || userProfile
    const userName = activeProfile?.name?.trim() || '用户'
    const charSetting = savedCharSettings?.[target.id] || {}
    const needsTranslation = charSetting.chatTranslationEnabled !== false && isNonChineseLanguage(target.language)
    const charMemories = Array.isArray(savedMemories?.[target.id]) ? savedMemories[target.id].slice(0, 12) : []
    const memoryText = charMemories.map((m) => `- ${m.content}`).join('\n')

    const now = new Date()
    const recentHistoryText = history
      .filter((m) => m.type !== 'system-instruction')
      .slice(-18)
      .map((m) => {
        const speaker = m.from === 'me' ? userName : target.name
        const content = m.type === 'image' ? '[图片]' : m.type === 'voice' ? `[语音] ${m.transcript || ''}` : m.text || ''
        return `${speaker}：${content}`
      })
      .join('\n') || '（你们还没有聊过天，这是第一次主动打招呼）'

    const lastMessage = history.at(-1)
    let gapText = '距离上次对话过了一段时间'
    if (lastMessage?.timestamp) {
      const diffMins = Math.max(1, Math.floor((now.getTime() - new Date(lastMessage.timestamp).getTime()) / 60000))
      gapText = diffMins < 60
        ? `距离上一条消息已经过了 ${diffMins} 分钟`
        : `距离上一条消息已经过了 ${Math.floor(diffMins / 60)} 小时${diffMins % 60 ? `${diffMins % 60} 分钟` : ''}`
    }

    const systemPrompt = [
      `你要完全以角色「${target.name}」的身份，主动给「${userName}」发自然充实的新消息。不要刻意限制条数（不局限于1到2条），根据你想表达的内容自由连发多条消息，丰满真诚，避免短促敷衍。`,
      `【角色设定】\n${buildCharacterBlock(target, charSetting)}`,
      `【对方（用户）资料】\n${buildUserBlock(activeProfile, charSetting)}`,
      ...(memoryText ? [`【你们的长期记忆】\n${memoryText}`] : []),
      ...(charSetting.systemInstruction?.trim() ? [`【额外指令】\n${charSetting.systemInstruction.trim()}`] : []),
      ...(isLongDistanceOn(charSetting) ? [LONG_DISTANCE_PROMPT] : []),
      ...(timezonePromptForProactive(charSetting) ? [timezonePromptForProactive(charSetting)] : []),
      `【当前现实时间】\n现在是 ${formatFullTime(now)}；${gapText}。`,
      `【主动发消息要求】
- 像真实聊天一样自然地主动开口：可以是想起对方了、分享自己此刻正在做的小事、关心对方这个时间点在干嘛、或者顺着之前聊过的话题自然延续。
- 说话生活化、充实、口语化，不要刻意压短条数或只发一两句，像真人那样自然倾诉或分享，符合角色性格与此刻时间段，不要提及“定时任务”“系统提示”“主动发消息功能”“AI”等词。
- 只返回合法 JSON 对象，不要代码围栏或其他文字：{"messages":[{"text":"消息正文"}]}。`,
      ...(needsTranslation ? ['【译文要求】由于角色语言不是中文，每条消息对象必须同时包含 text（原文）与 translation（简体中文自然译文）。'] : [])
    ].join('\n\n')

    const response = await fetch(`${preset.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${preset.apiKey.trim()}`
      },
      body: JSON.stringify({
        model: preset.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `【最近聊天记录参考】\n${recentHistoryText}\n\n请现在主动发一条新消息给${userName}。` }
        ],
        temperature: 0.9,
        stream: false
      })
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(data?.error?.message || `API 请求失败（HTTP ${response.status}）`)
    }

    const rawContent = data?.choices?.[0]?.message?.content
    const parsedReplies = parseProactiveMessages(rawContent)
    if (!parsedReplies.length) {
      throw new Error('模型未返回有效消息内容')
    }

    const sentAt = new Date()
    const appendedMessages = parsedReplies.map((reply) => ({
      from: 'them',
      text: reply.text,
      ...(needsTranslation && reply.translation ? { translation: reply.translation } : {}),
      time: formatHHMM(sentAt),
      timestamp: new Date().toISOString(),
      proactive: true
    }))

    const updatedHistory = [...history, ...appendedMessages]
    allMessages[target.id] = updatedHistory
    await saveValue(CHAT_MESSAGES_KEY, allMessages)

    // 同步给已挂载/缓存中的 ChatApp
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('jyos-proactive-message', {
        detail: {
          chatId: target.id,
          addedMessages: appendedMessages,
          fullHistory: updatedHistory
        }
      }))
    }

    // 应用内弹窗 + 提示音 + 系统手机通知：角色发了多少条，逐条原样通知
    const chatObj = {
      id: target.id,
      name: target.name,
      color: target.color || '#dededb',
      avatarImage: target.avatar || ''
    }
    const receiveSoundEnabled = savedPreferences?.receiveSoundEnabled !== false
    for (let index = 0; index < appendedMessages.length; index += 1) {
      if (index > 0) await waitNotificationGap(450)
      const msgText = appendedMessages[index].text
      if (!isCurrentlyViewingChat(target.id)) {
        pushReplyNotice(chatObj, msgText)
      }
      if (receiveSoundEnabled) {
        playReceiveChime()
      }
      await dispatchPhoneNotification(target.name, msgText, {
        chatId: target.id,
        icon: target.avatar || ''
      })
    }

    proactiveSettings.lastTriggeredAt = Date.now()
    proactiveSettings.lastTargetId = String(target.id)
    proactiveSettings.lastTargetName = target.name
    proactiveSettings.lastStatus = `${formatHHMM(sentAt)} 已由「${target.name}」主动发送${manual ? '（手动测试）' : ''}`
    await persistProactiveSettings()

    return { ok: true, target, messages: appendedMessages }
  } catch (error) {
    const errMsg = error?.message || '主动发消息失败'
    proactiveSettings.lastStatus = `失败：${errMsg}`
    await persistProactiveSettings()
    return { ok: false, message: errMsg }
  } finally {
    isProactiveGenerating.value = false
  }
}

// ---------- 追发功能：轮次跟踪、契机判断与防爆表 ----------
function isCurrentlyViewingChat(chatId) {
  return (
    Boolean(chatId) &&
    activeApp.value?.id === 'chat' &&
    String(currentChatId.value) === String(chatId) &&
    typeof document !== 'undefined' &&
    document.visibilityState === 'visible'
  )
}

export function markUserChatActivity(chatId) {
  if (!chatId || String(chatId).startsWith('group:')) return
  followUpTurnState.chatId = String(chatId)
  followUpTurnState.lastUserMessageAt = Date.now()
  followUpTurnState.lastReplyFinishedAt = 0
  followUpTurnState.lastReplyText = ''
  followUpTurnState.followUpCount = 0
  followUpTurnState.leftAfterReply = false
}

export function markChatReplyStarted(chatId) {
  if (!chatId || String(chatId).startsWith('group:')) return
  followUpTurnState.chatId = String(chatId)
  followUpTurnState.replyInProgress = true
}

export function markChatReplyCompleted(chatId, replyTexts = []) {
  if (!chatId || String(chatId).startsWith('group:')) return
  followUpTurnState.chatId = String(chatId)
  followUpTurnState.replyInProgress = false
  followUpTurnState.lastReplyFinishedAt = Date.now()
  followUpTurnState.lastReplyText = Array.isArray(replyTexts)
    ? replyTexts.filter(Boolean).join('\n')
    : String(replyTexts || '')
  followUpTurnState.leftAfterReply = !isCurrentlyViewingChat(chatId)
}

export function markChatReplyAborted(chatId) {
  if (!chatId || String(chatId).startsWith('group:')) return
  if (followUpTurnState.chatId === String(chatId)) {
    followUpTurnState.replyInProgress = false
  }
}

export function syncChatPresence(chatId, isTyping) {
  followUpTurnState.userTyping = Boolean(isTyping)
  if (followUpTurnState.chatId && followUpTurnState.lastReplyFinishedAt > 0) {
    if (!chatId || String(chatId) !== followUpTurnState.chatId || !isCurrentlyViewingChat(followUpTurnState.chatId)) {
      followUpTurnState.leftAfterReply = true
    }
  }
}

function hasQuestionOrExpectation(text) {
  const value = String(text || '').trim()
  if (!value) return false
  if (/[？?]/.test(value)) return true
  return /(在吗|在不在|干嘛|忙吗|睡了吗|还好吗|怎么了|要不要|好不好|行不行|可以吗|对不对|是不是|猜猜|你呢|说说|告诉我|呢|吗|嘛|么)[！!。~…\s]*$/.test(value)
}

function shouldTriggerFollowUp(now = Date.now()) {
  if (!proactiveSettings.followUpEnabled || !isProactiveLoaded.value) return false
  if (isProactiveGenerating.value || isFollowUpGenerating.value) return false
  const chatId = followUpTurnState.chatId
  if (!chatId || followUpTurnState.replyInProgress) return false
  if (followUpTurnState.userTyping) return false

  const lastUserAt = followUpTurnState.lastUserMessageAt
  const lastReplyAt = followUpTurnState.lastReplyFinishedAt
  if (!lastUserAt || !lastReplyAt || lastReplyAt <= lastUserAt) return false

  const maxPerTurn = Math.max(1, Math.min(3, Math.round(Number(proactiveSettings.followUpMaxPerTurn) || 1)))
  if (followUpTurnState.followUpCount >= maxPerTurn) return false

  const activeWindowMs = Math.max(2, Math.min(60, Math.round(Number(proactiveSettings.followUpActiveWindowMinutes) || 10))) * 60_000
  if (now - lastUserAt > activeWindowMs) return false

  const delayMs = Math.max(10, Math.min(300, Math.round(Number(proactiveSettings.followUpDelaySeconds) || 30))) * 1000
  if (now - lastReplyAt < delayMs) return false

  const cooldownMs = Math.max(1, Math.min(60, Math.round(Number(proactiveSettings.followUpCooldownMinutes) || 3))) * 60_000
  if (now - (Number(proactiveSettings.lastFollowUpAt) || 0) < cooldownMs) return false

  const mode = proactiveSettings.followUpTriggerMode || 'smart'
  const viewingNow = isCurrentlyViewingChat(chatId)

  if (mode === 'left_chat') {
    return followUpTurnState.leftAfterReply || !viewingNow
  }
  if (mode === 'smart') {
    return hasQuestionOrExpectation(followUpTurnState.lastReplyText) || viewingNow
  }
  return true
}

export async function triggerFollowUpMessage({ manual = false, chatId = '' } = {}) {
  if (isFollowUpGenerating.value || isProactiveGenerating.value) {
    return { ok: false, message: '正在生成消息中，请稍候…' }
  }

  isFollowUpGenerating.value = true
  try {
    const preset = getCurrentPreset()
    if (!preset?.baseUrl?.trim() || !preset?.model?.trim() || !preset?.apiKey?.trim()) {
      const msg = '请先在设置中配置有效的 API 地址、API Key 和模型'
      proactiveSettings.lastFollowUpStatus = msg
      await persistProactiveSettings()
      return { ok: false, message: msg }
    }

    const [savedCharacters, savedMessages, savedChatConfig, savedCharSettings, savedMemories, savedPreferences] = await Promise.all([
      loadValue(CHARACTERS_KEY),
      loadValue(CHAT_MESSAGES_KEY),
      loadValue(CHAT_CONFIG_KEY),
      loadValue(CHAR_CHAT_SETTINGS_KEY),
      loadValue(LONG_TERM_MEMORIES_KEY),
      loadValue(CHAT_PREFERENCES_KEY)
    ])

    const characters = Array.isArray(savedCharacters)
      ? savedCharacters.filter((person) => typeof person?.name === 'string' && person.name.trim())
      : []

    const preferredId = chatId || followUpTurnState.chatId
    let target = preferredId
      ? characters.find((person) => String(person.id) === String(preferredId))
      : null
    if (!target) target = await resolveRecentChatTarget()

    if (!target) {
      const msg = '聊天列表里还没有可追发消息的角色'
      proactiveSettings.lastFollowUpStatus = msg
      await persistProactiveSettings()
      return { ok: false, message: msg }
    }

    const allMessages = savedMessages && typeof savedMessages === 'object' && !Array.isArray(savedMessages)
      ? savedMessages
      : {}
    const history = Array.isArray(allMessages[target.id]) ? [...allMessages[target.id]] : []
    const profileId = savedChatConfig?.profileId || ''
    const activeProfile = profileSettings.profiles.find((p) => p.id === profileId) || userProfile
    const userName = activeProfile?.name?.trim() || '用户'
    const charSetting = savedCharSettings?.[target.id] || {}
    const needsTranslation = charSetting.chatTranslationEnabled !== false && isNonChineseLanguage(target.language)
    const charMemories = Array.isArray(savedMemories?.[target.id]) ? savedMemories[target.id].slice(0, 10) : []
    const memoryText = charMemories.map((m) => `- ${m.content}`).join('\n')

    const now = new Date()
    const recentHistoryText = history
      .filter((m) => m.type !== 'system-instruction')
      .slice(-16)
      .map((m) => {
        const speaker = m.from === 'me' ? userName : target.name
        const content = m.type === 'image' ? '[图片]' : m.type === 'voice' ? `[语音] ${m.transcript || ''}` : m.text || ''
        return `${speaker}：${content}`
      })
      .join('\n') || '（暂无历史对话）'

    const leftHint = followUpTurnState.leftAfterReply || !isCurrentlyViewingChat(target.id)
      ? `${userName}似乎看了一眼或暂离了界面，还没有回复你`
      : `${userName}停在对话里看完了你刚才的话，但暂时没有接话`

    const systemPrompt = [
      `你要完全以角色「${target.name}」的身份，在刚刚的对话后自然地向「${userName}」追发补充消息。不限制回复条数，按聊天需要自然连发，充实真诚，不搞简短敷衍。`,
      `【角色设定】\n${buildCharacterBlock(target, charSetting)}`,
      `【对方（用户）资料】\n${buildUserBlock(activeProfile, charSetting)}`,
      ...(memoryText ? [`【你们的长期记忆】\n${memoryText}`] : []),
      ...(charSetting.systemInstruction?.trim() ? [`【额外指令】\n${charSetting.systemInstruction.trim()}`] : []),
      ...(isLongDistanceOn(charSetting) ? [LONG_DISTANCE_PROMPT] : []),
      ...(timezonePromptForProactive(charSetting) ? [timezonePromptForProactive(charSetting)] : []),
      `【当前情境】\n现在是 ${formatFullTime(now)}。你们刚才还在聊天，你刚回完消息一小会儿（${leftHint}）。`,
      `【追发要求】
- 就像真人微信聊天时发完消息见对方没马上回，自己顺手又补了几句：可以是补充刚才没说完的小细节、轻声确认一下、撒娇/吐槽一句“怎么不理人啦”、或者发几句轻松自然的话接住气氛。
- 语气自然生活化，回复充实真诚，不刻意压短条数，不强硬催促，不重复前面刚发过的内容，不要提及“30秒”“追发”“定时器”“系统”“AI”等词。
- 只返回合法 JSON 对象，不要代码围栏或其他文字：{"messages":[{"text":"追发正文"}]}。`,
      ...(needsTranslation ? ['【译文要求】由于角色语言不是中文，每条消息对象必须同时包含 text（原文）与 translation（简体中文自然译文）。'] : [])
    ].join('\n\n')

    const response = await fetch(`${preset.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${preset.apiKey.trim()}`
      },
      body: JSON.stringify({
        model: preset.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `【刚才的聊天上下文】\n${recentHistoryText}\n\n请基于刚才的语境自然追发一句给${userName}。` }
        ],
        temperature: 0.9,
        stream: false
      })
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(data?.error?.message || `API 请求失败（HTTP ${response.status}）`)
    }

    const rawContent = data?.choices?.[0]?.message?.content
    const parsedReplies = parseProactiveMessages(rawContent)
    if (!parsedReplies.length) {
      throw new Error('模型未返回有效追发内容')
    }

    const sentAt = new Date()
    const appendedMessages = parsedReplies.slice(0, 2).map((reply) => ({
      from: 'them',
      text: reply.text,
      ...(needsTranslation && reply.translation ? { translation: reply.translation } : {}),
      time: formatHHMM(sentAt),
      timestamp: new Date().toISOString(),
      followUp: true
    }))

    const updatedHistory = [...history, ...appendedMessages]
    allMessages[target.id] = updatedHistory
    await saveValue(CHAT_MESSAGES_KEY, allMessages)

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('jyos-proactive-message', {
        detail: {
          chatId: target.id,
          addedMessages: appendedMessages,
          fullHistory: updatedHistory
        }
      }))
    }

    const chatObj = {
      id: target.id,
      name: target.name,
      color: target.color || '#dededb',
      avatarImage: target.avatar || ''
    }
    const previewText = appendedMessages.map((m) => m.text).join(' ')
    const receiveSoundEnabled = savedPreferences?.receiveSoundEnabled !== false
    for (let index = 0; index < appendedMessages.length; index += 1) {
      if (index > 0) await waitNotificationGap(450)
      const msgText = appendedMessages[index].text
      if (!isCurrentlyViewingChat(target.id)) {
        pushReplyNotice(chatObj, msgText)
      }
      if (receiveSoundEnabled) {
        playReceiveChime()
      }
      await dispatchPhoneNotification(target.name, msgText, {
        chatId: target.id,
        icon: target.avatar || ''
      })
    }

    if (!manual) {
      followUpTurnState.followUpCount += 1
      followUpTurnState.lastReplyFinishedAt = Date.now()
      followUpTurnState.lastReplyText = previewText
    }
    proactiveSettings.lastFollowUpAt = Date.now()
    proactiveSettings.lastFollowUpStatus = `${formatHHMM(sentAt)} 已由「${target.name}」追发${manual ? '（手动测试）' : ''}`
    await persistProactiveSettings()

    return { ok: true, target, messages: appendedMessages }
  } catch (error) {
    const errMsg = error?.message || '追发消息失败'
    proactiveSettings.lastFollowUpStatus = `失败：${errMsg}`
    await persistProactiveSettings()
    return { ok: false, message: errMsg }
  } finally {
    isFollowUpGenerating.value = false
  }
}

async function checkFollowUpSchedule() {
  if (runningFollowUpCheck || !shouldTriggerFollowUp(Date.now())) return
  runningFollowUpCheck = true
  try {
    await triggerFollowUpMessage({ manual: false, chatId: followUpTurnState.chatId })
  } finally {
    runningFollowUpCheck = false
  }
}

// ---------- 定时调度检查 ----------
async function checkProactiveSchedule() {
  if (runningCheck || !proactiveSettings.enabled || !isProactiveLoaded.value) return
  runningCheck = true
  try {
    const now = new Date()
    if (!isWithinTimeWindow(now, proactiveSettings.startTime, proactiveSettings.endTime)) return

    const intervalMinutes = Math.max(1, Math.min(1440, Math.round(Number(proactiveSettings.intervalMinutes) || 30)))
    const intervalMs = intervalMinutes * 60_000
    const last = Number(proactiveSettings.lastTriggeredAt) || 0

    if (now.getTime() - last < intervalMs) return
    await triggerProactiveMessage({ manual: false })
  } finally {
    runningCheck = false
  }
}

function onVisibilityOrFocus() {
  refreshEnvironmentStatus()
  if (followUpTurnState.chatId && followUpTurnState.lastReplyFinishedAt > 0 && !isCurrentlyViewingChat(followUpTurnState.chatId)) {
    followUpTurnState.leftAfterReply = true
  }
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    void resolveRecentChatTarget()
    void checkProactiveSchedule()
    void checkFollowUpSchedule()
  }
}

export async function initProactiveChat() {
  if (initialized) return
  initialized = true
  refreshEnvironmentStatus()

  try {
    const saved = await loadValue(SETTINGS_KEY)
    if (saved && typeof saved === 'object') {
      proactiveSettings.enabled = saved.enabled === true
      proactiveSettings.intervalMinutes = Math.max(1, Math.min(1440, Number(saved.intervalMinutes) || 30))
      proactiveSettings.startTime = typeof saved.startTime === 'string' && saved.startTime ? saved.startTime : '08:00'
      proactiveSettings.endTime = typeof saved.endTime === 'string' && saved.endTime ? saved.endTime : '23:00'
      proactiveSettings.keepAliveAudio = saved.keepAliveAudio === true
      proactiveSettings.keepAlivePip = saved.keepAlivePip === true
      proactiveSettings.lastTriggeredAt = Number(saved.lastTriggeredAt) || 0
      proactiveSettings.lastTargetId = saved.lastTargetId || ''
      proactiveSettings.lastTargetName = saved.lastTargetName || ''
      proactiveSettings.lastStatus = typeof saved.lastStatus === 'string' ? saved.lastStatus : ''
      proactiveSettings.followUpEnabled = saved.followUpEnabled === true
      proactiveSettings.followUpDelaySeconds = Math.max(10, Math.min(300, Number(saved.followUpDelaySeconds) || 30))
      proactiveSettings.followUpTriggerMode = ['smart', 'left_chat', 'engaged'].includes(saved.followUpTriggerMode) ? saved.followUpTriggerMode : 'smart'
      proactiveSettings.followUpMaxPerTurn = Math.max(1, Math.min(3, Number(saved.followUpMaxPerTurn) || 1))
      proactiveSettings.followUpActiveWindowMinutes = Math.max(2, Math.min(60, Number(saved.followUpActiveWindowMinutes) || 10))
      proactiveSettings.followUpCooldownMinutes = Math.max(1, Math.min(60, Number(saved.followUpCooldownMinutes) || 3))
      proactiveSettings.lastFollowUpAt = Number(saved.lastFollowUpAt) || 0
      proactiveSettings.lastFollowUpStatus = typeof saved.lastFollowUpStatus === 'string' ? saved.lastFollowUpStatus : ''
    }
  } catch (error) {
    console.warn('[proactive] 读取设置失败：', error)
  } finally {
    isProactiveLoaded.value = true
  }

  await resolveRecentChatTarget()
  await syncKeepAliveModes()

  schedulerTimer = window.setInterval(() => {
    void checkProactiveSchedule()
  }, 15_000)

  followUpTimer = window.setInterval(() => {
    void checkFollowUpSchedule()
  }, 3_000)

  document.addEventListener('visibilitychange', onVisibilityOrFocus)
  window.addEventListener('focus', onVisibilityOrFocus)
  window.addEventListener('pageshow', onVisibilityOrFocus)
}

export function stopProactiveChat() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer)
    schedulerTimer = null
  }
  if (followUpTimer) {
    clearInterval(followUpTimer)
    followUpTimer = null
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onVisibilityOrFocus)
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('focus', onVisibilityOrFocus)
    window.removeEventListener('pageshow', onVisibilityOrFocus)
  }
  stopAudioKeepAlive()
  void stopPipKeepAlive()
  if (silentAudioUrl) {
    URL.revokeObjectURL(silentAudioUrl)
    silentAudioUrl = ''
  }
  if (pipVideo?.parentNode) {
    pipVideo.removeEventListener('leavepictureinpicture', handlePipLeave)
    pipVideo.parentNode.removeChild(pipVideo)
    pipVideo = null
  }
  initialized = false
}
