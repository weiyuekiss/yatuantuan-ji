<script setup>
// 所有小组件的统一渲染：按 type 切换内容，黑白灰配色，支持液态玻璃质感
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useNow } from '@/composables/useNow'
import { theme } from '@/stores/theme'

const props = defineProps({
  type: { type: String, required: true },
  // 小组件自定义数据，例如拍立得的 { photo }
  data: { type: Object, default: () => ({}) },
  // 是否启用液态玻璃质感（未传则跟随全局设置）
  glass: { type: Boolean, default: null }
})

const isGlass = computed(() => {
  // 主页大卡片保留原有封面与底部玻璃层，不叠加整卡磨砂效果
  return props.type !== 'profile-card-clean' && (props.glass !== null ? props.glass : true)
})

const emit = defineEmits(['custom-action'])
const now = useNow()
const pad = (n) => String(n).padStart(2, '0')
const WEEK_CN = ['日', '一', '二', '三', '四', '五', '六']
const WEEK_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const MONTH_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

const hh = computed(() => pad(now.value.getHours()))
const mm = computed(() => pad(now.value.getMinutes()))
const day = computed(() => now.value.getDate())
const weekCn = computed(() => WEEK_CN[now.value.getDay()])
const weekEn = computed(() => WEEK_EN[now.value.getDay()])
const monthEn = computed(() => MONTH_EN[now.value.getMonth()])

// 时钟指针角度
const hourDeg = computed(() => (now.value.getHours() % 12) * 30 + now.value.getMinutes() * 0.5)
const minDeg = computed(() => now.value.getMinutes() * 6)
const secDeg = computed(() => now.value.getSeconds() * 6)

// 本周 7 天
const week = computed(() => {
  const start = new Date(now.value)
  start.setDate(start.getDate() - start.getDay())
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return { label: WEEK_EN[i][0], date: d.getDate(), today: i === now.value.getDay() }
  })
})

// 月历格子（前置空位 + 当月日期）
const monthCells = computed(() => {
  const y = now.value.getFullYear()
  const m = now.value.getMonth()
  const first = new Date(y, m, 1).getDay()
  const total = new Date(y, m + 1, 0).getDate()
  return [...Array(first).fill(''), ...Array.from({ length: total }, (_, i) => i + 1)]
})

// 纪念日：默认从今年 1 月 1 日算起
const ddays = computed(() => {
  const start = new Date(now.value.getFullYear(), 0, 1)
  return Math.floor((now.value - start) / 86400000) + 1
})

const coupleDays = computed(() => {
  if (!props.data?.startDate) return 0
  const start = new Date(`${props.data.startDate}T00:00:00`)
  if (Number.isNaN(start.getTime())) return 0
  const today = new Date(now.value.getFullYear(), now.value.getMonth(), now.value.getDate())
  return Math.max(0, Math.floor((today - start) / 86400000) + 1)
})

// 倒数日：默认指向下一年元旦
const countdownInfo = computed(() => {
  const defaultTarget = `${now.value.getFullYear() + 1}-01-01`
  const raw = props.data?.targetDate || defaultTarget
  const target = new Date(`${raw}T00:00:00`)
  const today = new Date(now.value.getFullYear(), now.value.getMonth(), now.value.getDate())
  const diff = Number.isNaN(target.getTime()) ? 0 : Math.round((target - today) / 86400000)
  const label = diff === 0 ? 'D-DAY' : diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`
  return {
    label,
    dateText: raw.replaceAll('-', '.')
  }
})

// 时光进度：今日 / 本周 / 本年
const timeProgress = computed(() => {
  const y = now.value.getFullYear()
  const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  const totalYearDays = isLeap ? 366 : 365
  const todayPct = Math.min(100, Math.max(1, Math.round(((now.value.getHours() * 60 + now.value.getMinutes()) / 1440) * 100)))
  const weekPct = Math.min(100, Math.max(1, Math.round(((now.value.getDay() * 24 + now.value.getHours()) / 168) * 100)))
  const yearPct = Math.min(100, Math.max(1, Math.round((ddays.value / totalYearDays) * 100)))
  return [
    { key: 'today', label: 'TODAY', pct: todayPct },
    { key: 'week', label: 'WEEK', pct: weekPct },
    { key: 'year', label: 'YEAR', pct: yearPct }
  ]
})

// 电量圆环（支持 Battery API 时实时读取，否则显示优雅默认值）
const batteryLevel = ref(88)
const batteryCharging = ref(false)
const ringCircumference = 2 * Math.PI * 18
const batteryDashOffset = computed(() => ringCircumference * (1 - batteryLevel.value / 100))

let batteryManager = null
const syncBattery = () => {
  if (!batteryManager) return
  batteryLevel.value = Math.round((batteryManager.level ?? 0.88) * 100)
  batteryCharging.value = Boolean(batteryManager.charging)
}

onMounted(async () => {
  if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
    try {
      batteryManager = await navigator.getBattery()
      syncBattery()
      batteryManager.addEventListener?.('levelchange', syncBattery)
      batteryManager.addEventListener?.('chargingchange', syncBattery)
    } catch {
      // ignore unsupported browser restrictions
    }
  }
})

onBeforeUnmount(() => {
  if (batteryManager) {
    batteryManager.removeEventListener?.('levelchange', syncBattery)
    batteryManager.removeEventListener?.('chargingchange', syncBattery)
    batteryManager = null
  }
})
</script>

<template>
  <div
    class="widget"
    :class="[
      `w-${props.type}`,
      {
        'is-glass': isGlass,
        'is-flat': [
          'clock-analog',
          'clock-date',
          'clock-bold',
          'music-disc',
          'profile-card-clean',
          'couple-day',
          'ins-countdown',
          'ins-vinyl-mini',
          'ins-battery-ring',
          'ins-minimal-quote',
          'ins-lyric-bar',
          'ins-week-minimal',
          'ins-note-pad',
          'ins-progress-year',
          'ins-grid-gallery',
          'ins-calendar-clean'
        ].includes(props.type)
      }
    ]"
  >
    <!-- 2×2 极简时钟 -->
    <div v-if="type === 'clock-analog'" class="clock">
      <span v-for="i in 12" :key="i" class="tick" :style="{ transform: `rotate(${i * 30}deg)` }" />
      <span class="hand hour" :style="{ transform: `rotate(${hourDeg}deg)` }" />
      <span class="hand min" :style="{ transform: `rotate(${minDeg}deg)` }" />
      <span class="hand sec" :style="{ transform: `rotate(${secDeg}deg)` }" />
      <span class="pin" />
    </div>

    <!-- 2×2 今日 -->
    <div v-else-if="type === 'date-card'" class="stack">
      <span class="eyebrow">{{ monthEn }} · {{ weekEn }}</span>
      <span class="big-num">{{ day }}</span>
      <span class="sub">星期{{ weekCn }}</span>
    </div>

    <!-- 2×2 一句话 -->
    <div v-else-if="type === 'quote'" class="stack tinted">
      <span class="quote-mark">“</span>
      <p class="quote-text">오늘도<br />수고했어요</p>
      <span class="sub">今天也辛苦了</span>
    </div>

    <!-- 2×2 天气（静态示例） -->
    <div v-else-if="type === 'weather'" class="stack">
      <span class="eyebrow">SEOUL</span>
      <svg class="cloud" viewBox="0 0 48 32" aria-hidden="true">
        <path d="M14 28h22a9 9 0 0 0 0-18 12 12 0 0 0-23 3A7.5 7.5 0 0 0 14 28z" />
      </svg>
      <span class="temp">18°</span>
      <span class="sub">多云 · 12° / 21°</span>
    </div>

    <!-- 4×2 时间横幅 -->
    <div v-else-if="type === 'time-wide'" class="time-wide">
      <span class="time">{{ hh }}<i>:</i>{{ mm }}</span>
      <div class="time-side">
        <span class="eyebrow">{{ monthEn }} {{ day }}</span>
        <span class="sub">{{ weekEn }} · have a nice day</span>
      </div>
    </div>

    <!-- 4×2 日期加粗体时钟：上方日期，下方大号时间，类似 iOS 锁屏 -->
    <div v-else-if="type === 'clock-date'" class="clock-date">
      <span class="clock-date-line">{{ monthEn }} {{ day }} · {{ weekEn }}</span>
      <span class="clock-date-time">{{ hh }}<i>:</i>{{ mm }}</span>
    </div>

    <!-- 4×2 粗体数字时钟，无卡片底色 -->
    <div v-else-if="type === 'clock-bold'" class="clock-bold">
      <span>{{ hh }}</span><i>:</i><span>{{ mm }}</span>
    </div>

    <!-- 4×2 音乐播放（静态示例） -->
    <div v-else-if="type === 'music'" class="music">
      <div class="disc"><span /></div>
      <div class="music-info">
        <span class="title">Through the Night</span>
        <span class="sub">IU</span>
        <div class="bar"><span /></div>
        <div class="controls">
          <svg viewBox="0 0 24 24"><path d="M7 6v12M18 6l-9 6 9 6z" /></svg>
          <svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12" /></svg>
          <svg viewBox="0 0 24 24"><path d="M17 6v12M6 6l9 6-9 6z" /></svg>
        </div>
      </div>
    </div>

    <!-- 2×2 银色亚克力唱片机：点击唱片封面设置歌曲图片 -->
    <div v-else-if="type === 'music-disc'" class="music-disc-only">
      <div class="turntable-platter"><div class="acrylic-disc"><span class="record-label"><img v-if="data.cover" :src="data.cover" alt="歌曲封面" draggable="false" /><i v-else /></span></div></div>
      <div class="tonearm" aria-hidden="true"><span class="arm-base" /><span class="arm-bar" /><span class="arm-head" /></div>
      <button class="record-cover-hit" type="button" aria-label="设置唱片封面" @click.stop="emit('custom-action', { key: 'cover', title: '设置歌曲封面', eyebrow: 'ALBUM ART' })" />
    </div>

    <!-- 2×2 双人纪念日：无卡片底色，点击分别设置头像或日期 -->
    <div v-else-if="type === 'couple-day'" class="couple-day">
      <span class="couple-count">已经在一起 <b>{{ coupleDays }}</b> 天</span>
      <div class="couple-people">
        <button class="couple-avatar" type="button" aria-label="设置第一位头像" @click.stop="emit('custom-action', { key: 'avatar1', title: '设置第一位头像', eyebrow: 'YOUR PHOTO' })">
          <img v-if="data.avatar1" :src="data.avatar1" alt="第一位头像" draggable="false" />
          <svg v-else viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/></svg>
        </button>
        <svg class="couple-cord" viewBox="0 0 100 48" aria-hidden="true"><path d="M0 24h18c9 0 8-15 17-15s8 30 17 30 8-30 17-30 8 15 13 15h18" /></svg>
        <button class="couple-avatar" type="button" aria-label="设置第二位头像" @click.stop="emit('custom-action', { key: 'avatar2', title: '设置第二位头像', eyebrow: 'PARTNER PHOTO' })">
          <img v-if="data.avatar2" :src="data.avatar2" alt="第二位头像" draggable="false" />
          <svg v-else viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/></svg>
        </button>
      </div>
      <button class="couple-date" type="button" @click.stop="emit('custom-action', { key: 'startDate', title: '设置在一起的日期', eyebrow: 'OUR DAY' })">
        {{ data.startDate || '设置在一起的日期' }}
      </button>
    </div>

    <!-- 4×2 纪念日 -->
    <div v-else-if="type === 'dday'" class="dday tinted">
      <span class="eyebrow">D + DAY</span>
      <span class="big-num">{{ ddays }}<small>days</small></span>
      <span class="sub">从 {{ now.getFullYear() }}.01.01 开始</span>
    </div>

    <!-- 4×2 本周 -->
    <div v-else-if="type === 'week-strip'" class="week">
      <span class="eyebrow">THIS WEEK</span>
      <div class="week-row">
        <div v-for="(d, i) in week" :key="i" class="week-day" :class="{ on: d.today }">
          <span>{{ d.label }}</span>
          <b>{{ d.date }}</b>
        </div>
      </div>
    </div>

    <!-- 4×4 月历 -->
    <div v-else-if="type === 'calendar'" class="calendar">
      <div class="cal-head">
        <span class="cal-month">{{ now.getMonth() + 1 }}</span>
        <span class="eyebrow">{{ monthEn }} {{ now.getFullYear() }}</span>
      </div>
      <div class="cal-grid">
        <span v-for="w in WEEK_EN" :key="w" class="cal-w">{{ w[0] }}</span>
        <span v-for="(c, i) in monthCells" :key="'d' + i" class="cal-d" :class="{ on: c === day }">{{ c }}</span>
      </div>
    </div>

    <!-- 4×4 拍立得 -->
    <div v-else-if="type === 'polaroid'" class="polaroid">
      <div class="photo">
        <img v-if="data.photo" :src="data.photo" alt="拍立得照片" draggable="false" />
        <svg v-else viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="M3 17l5-5 4 4 3-3 6 6" />
        </svg>
      </div>
      <span class="caption">my little moment ♡</span>
    </div>

    <!-- 2×2 INS 照片时钟：照片铺满，底部小字时间 -->
    <div v-else-if="type === 'ins-photo-clock'" class="ins-photo-clock">
      <button class="ins-photo-hit" type="button" aria-label="更换照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">点击添加照片</span>
      </button>
      <div class="ins-photo-clock-time">{{ hh }}:{{ mm }}</div>
    </div>

    <!-- 4×2 INS 照片加文字：左侧一张照片，右侧一行小字 -->
    <div v-else-if="type === 'ins-quote-photo'" class="ins-quote-photo">
      <button class="ins-quote-photo-hit" type="button" aria-label="更换照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <div class="ins-quote-photo-text">
        <span class="ins-eyebrow">TODAY</span>
        <p>{{ data.quote || '今天也要好好的' }}</p>
        <button class="ins-quote-edit" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改文字', eyebrow: 'QUOTE', kind: 'text' })">编辑文字</button>
      </div>
    </div>

    <!-- 2×2 INS 状态卡：照片头像加一句状态 -->
    <div v-else-if="type === 'ins-status-card'" class="ins-status-card">
      <button class="ins-status-avatar" type="button" aria-label="更换头像" @click.stop="emit('custom-action', { key: 'avatar', title: '设置头像', eyebrow: 'AVATAR' })">
        <img v-if="data.avatar" :src="data.avatar" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <p class="ins-status-text">{{ data.quote || 'Live well and love yourself.' }}</p>
      <span class="ins-status-bar">Message...</span>
    </div>

    <!-- 2×2 INS 拍立得照片：经典白色留底拍立得相框与手写标语 -->
    <div v-else-if="type === 'ins-polaroid-frame'" class="ins-polaroid-frame">
      <button class="ins-polaroid-hit" type="button" aria-label="更换照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg></span>
      </button>
      <button class="ins-polaroid-caption" type="button" aria-label="修改文字" @click.stop="emit('custom-action', { key: 'label', title: '修改标题', eyebrow: 'LABEL', kind: 'text' })">
        {{ data.label || 'MOMENT' }}
      </button>
    </div>

    <!-- 2×2 INS 爱心相框：爱心徽章相片，甜系质感 -->
    <div v-else-if="type === 'ins-heart-photo'" class="ins-heart-photo">
      <button class="ins-heart-hit" type="button" aria-label="更换照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg></span>
      </button>
      <span class="ins-heart-sub">{{ data.tag || 'FAVORITE' }}</span>
    </div>

    <!-- 2×2 INS 胶片画幅：35mm复古胶片齿孔与编号画幅 -->
    <div v-else-if="type === 'ins-cinema-slide'" class="ins-cinema-slide">
      <div class="ins-cinema-sprockets"><i></i><i></i><i></i><i></i></div>
      <button class="ins-cinema-hit" type="button" aria-label="更换照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><path d="M9 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-5l-1.5-2h-5L9 3z" /></svg></span>
      </button>
      <div class="ins-cinema-footer">
        <span>FILM · NO.24</span>
        <span class="ins-cinema-exp">36 EXP</span>
      </div>
    </div>

    <!-- 2×2 INS 歌单相片：正方形专辑封面+播放条 -->
    <div v-else-if="type === 'ins-music-memory'" class="ins-music-memory">
      <button class="ins-music-hit" type="button" aria-label="更换专辑照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置封面照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg></span>
      </button>
      <div class="ins-music-bar">
        <div class="ins-music-meta">
          <span class="ins-music-title">{{ data.song || 'Track 01' }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3" /></svg>
        </div>
        <div class="ins-music-progress"><i style="width: 45%;"></i></div>
      </div>
    </div>

    <!-- 2×2 INS 邮票相框：锯齿相框与航空邮戳 -->
    <div v-else-if="type === 'ins-stamp-photo'" class="ins-stamp-photo">
      <div class="ins-stamp-border">
        <button class="ins-stamp-hit" type="button" aria-label="更换邮票照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
          <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l4.586-4.586a2 2 0 0 1 2.828 0L16 16m-2-2l1.586-1.586a2 2 0 0 1 2.828 0L20 14m-6-6h.01M6 20h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z" /></svg></span>
        </button>
      </div>
      <div class="ins-stamp-badge">AIR MAIL</div>
    </div>

    <!-- 2×2 INS 拱门画窗 -->
    <div v-else-if="type === 'ins-arch-window'" class="ins-arch-window">
      <button class="ins-arch-hit" type="button" aria-label="更换拱门照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', kind: 'image' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2a8 8 0 0 0-8 8v12h16V10a8 8 0 0 0-8-8z" /></svg>
        </span>
      </button>
      <div class="ins-arch-meta">
        <span class="ins-arch-loc">{{ data.loc || '48°51\'N · PARIS' }}</span>
        <span class="ins-arch-tag">{{ data.tag || 'ARCH' }}</span>
      </div>
    </div>

    <!-- 2×2 INS 唱片留声 -->
    <div v-else-if="type === 'ins-floating-disc'" class="ins-floating-disc">
      <div class="ins-disc-vinyl">
        <button class="ins-disc-center" type="button" aria-label="更换唱片照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置唱片封面', kind: 'image' })">
          <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
          <span v-else class="ins-disc-empty">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></svg>
          </span>
          <i class="ins-spindle"></i>
        </button>
      </div>
      <div class="ins-disc-arm">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="21" y1="3" x2="13" y2="13" /><circle cx="21" cy="3" r="2" /><rect x="10" y="12" width="4" height="6" rx="1" transform="rotate(-30 12 15)" /></svg>
      </div>
    </div>

    <!-- 2×2 INS 胶卷双格 -->
    <div v-else-if="type === 'ins-film-roll'" class="ins-film-roll">
      <div class="ins-film-sprocket-col"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="ins-film-frames">
        <button class="ins-film-frame" type="button" aria-label="更换第一格照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置第一格照片', kind: 'image' })">
          <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
          <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg></span>
          <span class="ins-film-idx">12A</span>
        </button>
        <button class="ins-film-frame" type="button" aria-label="更换第二格照片" @click.stop="emit('custom-action', { key: 'photo2', title: '设置第二格照片', kind: 'image' })">
          <img v-if="data.photo2" :src="data.photo2" alt="" draggable="false" />
          <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg></span>
          <span class="ins-film-idx">13A</span>
        </button>
      </div>
      <div class="ins-film-sprocket-col"><i></i><i></i><i></i><i></i><i></i></div>
    </div>

    <!-- 2×2 INS 浮空花语 -->
    <div v-else-if="type === 'ins-quote-bloom'" class="ins-quote-bloom">
      <div class="ins-bloom-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 21a9 9 0 0 0 9-9c0-4.97-4.03-9-9-9S3 7.03 3 12" />
          <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
          <path d="M12 3v3m0 12v3M3 12h3m12 0h3" />
        </svg>
      </div>
      <button class="ins-bloom-text" type="button" aria-label="修改诗意短语" @click.stop="emit('custom-action', { key: 'quote', title: '修改诗句文案', kind: 'text' })">
        {{ data.quote || 'Collect moments, not things.' }}
      </button>
      <div class="ins-bloom-footer">
        <span class="ins-bloom-author">{{ data.author || 'MOMENT' }}</span>
        <span class="ins-bloom-date">{{ monthEn }} {{ day }}</span>
      </div>
    </div>

    <!-- 2×2 INS 极简罗盘 -->
    <div v-else-if="type === 'ins-circle-compass'" class="ins-circle-compass">
      <div class="ins-compass-dial">
        <span class="compass-n">N</span>
        <span class="compass-e">E</span>
        <span class="compass-s">S</span>
        <span class="compass-w">W</span>
        <div class="ins-compass-needle" :style="{ transform: `rotate(${hourDeg}deg)` }">
          <i class="needle-north"></i>
          <i class="needle-south"></i>
        </div>
        <div class="ins-compass-center">
          <span class="compass-time">{{ hh }}:{{ mm }}</span>
          <span class="compass-coord">{{ data.coord || '31°14\'N' }}</span>
        </div>
      </div>
    </div>

    <!-- 2×2 INS 折角相纸 -->
    <div v-else-if="type === 'ins-folded-corner'" class="ins-folded-corner">
      <button class="ins-folded-hit" type="button" aria-label="更换折角相片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', kind: 'image' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg></span>
        <div class="ins-fold-triangle"></div>
      </button>
      <div class="ins-clip-svg">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
      </div>
    </div>

    <!-- 2×2 INS 声波音律 -->
    <div v-else-if="type === 'ins-waveform-player'" class="ins-waveform-player">
      <div class="ins-wave-head">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
        <button class="ins-wave-title" type="button" @click.stop="emit('custom-action', { key: 'song', title: '修改歌曲名', kind: 'text' })">
          {{ data.song || 'Acoustic Soul' }}
        </button>
      </div>
      <div class="ins-wave-bars">
        <i style="animation-delay: 0s;"></i>
        <i style="animation-delay: 0.2s;"></i>
        <i style="animation-delay: 0.4s;"></i>
        <i style="animation-delay: 0.1s;"></i>
        <i style="animation-delay: 0.5s;"></i>
        <i style="animation-delay: 0.3s;"></i>
        <i style="animation-delay: 0.6s;"></i>
        <i style="animation-delay: 0.25s;"></i>
        <i style="animation-delay: 0.45s;"></i>
      </div>
      <div class="ins-wave-foot">
        <span>01:42</span>
        <span class="ins-wave-play">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
        </span>
        <span>03:35</span>
      </div>
    </div>

    <!-- 2×2 INS 莫比双环 -->
    <div v-else-if="type === 'ins-dual-ring'" class="ins-dual-ring">
      <button class="ins-ring-photo" type="button" aria-label="更换双环照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置照片', kind: 'image' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8" /><path d="M12 8v8m-4-4h8" /></svg></span>
      </button>
      <div class="ins-ring-info">
        <span class="ins-ring-date">{{ day }}</span>
        <span class="ins-ring-week">{{ weekEn }}</span>
        <span class="ins-ring-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
        </span>
      </div>
    </div>

    <!-- 2×2 INS 留白小票 -->
    <div v-else-if="type === 'ins-receipt-ticket'" class="ins-receipt-ticket">
      <div class="ins-ticket-top">
        <span class="ins-ticket-title">{{ data.title || 'DAILY MEMO' }}</span>
        <span class="ins-ticket-no">NO. 0824</span>
      </div>
      <div class="ins-ticket-mid">
        <button class="ins-ticket-thumb" type="button" aria-label="更换小票照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置小票照片', kind: 'image' })">
          <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
          <span v-else class="ins-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3" /><rect x="3" y="3" width="18" height="18" rx="2" /></svg></span>
        </button>
        <div class="ins-ticket-lines">
          <span>1 × ESPRESSO</span>
          <span>1 × SUNSHINE</span>
          <span class="ins-ticket-time">{{ hh }}:{{ mm }}</span>
        </div>
      </div>
      <div class="ins-ticket-barcode">
        <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true"><line x1="2" y1="0" x2="2" y2="12" stroke="currentColor" stroke-width="2"/><line x1="8" y1="0" x2="8" y2="12" stroke="currentColor" stroke-width="3"/><line x1="14" y1="0" x2="14" y2="12" stroke="currentColor" stroke-width="1"/><line x1="20" y1="0" x2="20" y2="12" stroke="currentColor" stroke-width="4"/><line x1="28" y1="0" x2="28" y2="12" stroke="currentColor" stroke-width="2"/><line x1="34" y1="0" x2="34" y2="12" stroke="currentColor" stroke-width="1"/><line x1="40" y1="0" x2="40" y2="12" stroke="currentColor" stroke-width="3"/><line x1="48" y1="0" x2="48" y2="12" stroke="currentColor" stroke-width="2"/><line x1="56" y1="0" x2="56" y2="12" stroke="currentColor" stroke-width="4"/><line x1="64" y1="0" x2="64" y2="12" stroke="currentColor" stroke-width="1"/><line x1="72" y1="0" x2="72" y2="12" stroke="currentColor" stroke-width="3"/><line x1="80" y1="0" x2="80" y2="12" stroke="currentColor" stroke-width="2"/><line x1="88" y1="0" x2="88" y2="12" stroke="currentColor" stroke-width="4"/><line x1="96" y1="0" x2="96" y2="12" stroke="currentColor" stroke-width="2"/></svg>
      </div>
    </div>

    <!-- 2×2 INS 极简星轨 -->
    <div v-else-if="type === 'ins-minimal-orbit'" class="ins-minimal-orbit">
      <svg class="ins-orbit-paths" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity="0.35" />
        <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" stroke-width="1" opacity="0.45" />
        <circle cx="50" cy="50" r="14" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" opacity="0.3" />
        <circle cx="50" cy="50" r="3.5" fill="currentColor" opacity="0.9" />
      </svg>
      <button class="ins-orbit-planet" type="button" aria-label="更换星轨照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置星球照片', kind: 'image' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-planet-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-30 12 12)" fill="none" stroke="currentColor" stroke-width="1.8" /></svg></span>
      </button>
      <div class="ins-orbit-tag">
        <span>ORBIT · 365</span>
      </div>
    </div>

    <!-- 4×2 INS 双照片：两张照片并排，中间一个圆形时间或自定义图片 -->
    <div v-else-if="type === 'ins-dual-photo'" class="ins-dual-photo">
      <button class="ins-dual-hit" type="button" aria-label="更换第一张照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置第一张照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <button class="ins-dual-hit" type="button" aria-label="更换第二张照片" @click.stop="emit('custom-action', { key: 'photo2', title: '设置第二张照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo2" :src="data.photo2" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <button
        class="ins-dual-center"
        type="button"
        aria-label="设置中间图片"
        @click.stop="emit('custom-action', { key: 'centerPhoto', title: '设置中间图片', eyebrow: 'CENTER PHOTO' })"
      >
        <img v-if="data.centerPhoto" :src="data.centerPhoto" alt="" draggable="false" />
        <span v-else class="ins-dual-time">{{ hh }}:{{ mm }}</span>
      </button>
    </div>

    <!-- 2×2 INS 透明天气：日期、温度可点击修改 -->
    <div v-else-if="type === 'ins-weather-clear'" class="ins-weather-clear">
      <span class="ins-eyebrow">{{ monthEn }} {{ day }} · {{ weekEn }}</span>
      <button class="ins-weather-temp" type="button" aria-label="修改温度" @click.stop="emit('custom-action', { key: 'temp', title: '修改温度', eyebrow: 'WEATHER', kind: 'text' })">{{ data.temp || '16°' }}</button>
      <div class="ins-weather-row"><span>{{ data.city || 'SEOUL' }}</span><span>{{ data.cond || '晴' }}</span></div>
    </div>

    <!-- 2×2 INS 扫码付款：纯图标 -->
    <div v-else-if="type === 'ins-qr-pay'" class="ins-qr-pay">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v3M14 20h6" /></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" /><path d="M8 12h8" /></svg>
    </div>

    <!-- 2×2 INS 圆形头像：头像圈加一句问候 -->
    <div v-else-if="type === 'ins-avatar-circle'" class="ins-avatar-circle">
      <button class="ins-avatar-ring" type="button" aria-label="更换头像" @click.stop="emit('custom-action', { key: 'avatar', title: '设置头像', eyebrow: 'AVATAR' })">
        <img v-if="data.avatar" :src="data.avatar" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <span class="ins-avatar-tag">{{ data.quote || 'Good morning' }}</span>
    </div>

    <!-- 2×2 INS 信息接收：系统提示卡片 -->
    <div v-else-if="type === 'ins-inbox-tip'" class="ins-inbox-tip">
      <div class="ins-inbox-card">
        <span class="ins-inbox-title">系统提示</span>
        <button class="ins-inbox-text" type="button" @click.stop="emit('custom-action', { key: 'text', title: '修改提示内容', eyebrow: 'MESSAGE', kind: 'text' })">{{ data.text || '新消息已送达，请注意查收。' }}</button>
        <div class="ins-inbox-btns"><span>稍后</span><span>知道了</span></div>
      </div>
    </div>

    <!-- 4×2 INS 每日文案：日期加一段可编辑文字 -->
    <div v-else-if="type === 'ins-daily-copy'" class="ins-daily-copy">
      <span class="ins-eyebrow">{{ weekEn }} · {{ monthEn }} {{ day }}</span>
      <button class="ins-daily-text" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改文案', eyebrow: 'TEXT', kind: 'text' })">{{ data.quote || '今天也要好好吃饭，好好睡觉。' }}</button>
      <span class="ins-daily-time">{{ hh }}:{{ mm }}</span>
    </div>

    <!-- 4×2 INS 氛围时间：整张照片做背景，叠加时间与日期 -->
    <div v-else-if="type === 'ins-film-clock'" class="ins-film-clock">
      <button class="ins-film-hit" type="button" aria-label="更换背景照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置背景照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <div class="ins-film-time">{{ hh }}:{{ mm }}</div>
      <span class="ins-film-date">{{ monthEn }} {{ day }}</span>
    </div>

    <!-- 4×2 INS 黑白日期：左侧大号日期，右侧两张照片 -->
    <div v-else-if="type === 'ins-bw-date'" class="ins-bw-date">
      <div class="ins-bw-head">
        <span class="ins-eyebrow">{{ monthEn }}</span>
        <span class="ins-bw-day">{{ day }}</span>
      </div>
      <button class="ins-hit ins-bw-photo" type="button" aria-label="更换第一张照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置第一张照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <button class="ins-hit ins-bw-photo" type="button" aria-label="更换第二张照片" @click.stop="emit('custom-action', { key: 'photo2', title: '设置第二张照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo2" :src="data.photo2" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
    </div>

    <!-- 4×4 INS 照片文案：三张照片、一段文字、底部时间条 -->
    <div v-else-if="type === 'ins-story-note'" class="ins-story-note">
      <span class="ins-story-title">STORY MODE</span>
      <div class="ins-story-row">
        <button class="ins-hit" type="button" aria-label="更换第一张照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置第一张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
        <button class="ins-hit" type="button" aria-label="更换第二张照片" @click.stop="emit('custom-action', { key: 'photo2', title: '设置第二张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo2" :src="data.photo2" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
        <button class="ins-hit" type="button" aria-label="更换第三张照片" @click.stop="emit('custom-action', { key: 'photo3', title: '设置第三张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo3" :src="data.photo3" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
      </div>
      <button class="ins-story-text" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改文案', eyebrow: 'TEXT', kind: 'text' })">{{ data.quote || '跟我一起看星星吧，一起聊聊里总是北极星。' }}</button>
      <div class="ins-story-bar"><span>{{ monthEn }} {{ day }}</span><span>{{ hh }}:{{ mm }}</span></div>
    </div>

    <!-- 4×4 INS 回忆相册：三张相纸叠放，底部一句文字 -->
    <div v-else-if="type === 'ins-memory-album'" class="ins-memory-album">
      <div class="ins-memory-head"><span>MEMORY</span><span>{{ weekEn }}</span></div>
      <div class="ins-memory-stack">
        <button class="ins-hit ins-memory-card c1" type="button" aria-label="更换第一张照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置第一张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
        <button class="ins-hit ins-memory-card c2" type="button" aria-label="更换第二张照片" @click.stop="emit('custom-action', { key: 'photo2', title: '设置第二张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo2" :src="data.photo2" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
        <button class="ins-hit ins-memory-card c3" type="button" aria-label="更换第三张照片" @click.stop="emit('custom-action', { key: 'photo3', title: '设置第三张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo3" :src="data.photo3" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
      </div>
      <button class="ins-memory-cap" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改文字', eyebrow: 'TEXT', kind: 'text' })">{{ data.quote || '这一年的小事，都在这里。' }}</button>
    </div>

    <!-- 4×4 INS 功能面板：时间日期、封面照片、天气与进度条 -->
    <div v-else-if="type === 'ins-dashboard'" class="ins-dashboard">
      <div class="ins-dash-top">
        <span class="ins-dash-time">{{ hh }}:{{ mm }}</span>
        <span class="ins-dash-date">{{ monthEn }} {{ day }} · 周{{ weekCn }}</span>
      </div>
      <button class="ins-hit ins-dash-cover" type="button" aria-label="更换封面照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置封面照片', eyebrow: 'PHOTO' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">＋</span>
      </button>
      <div class="ins-dash-row">
        <span>{{ data.city || '晴 16°' }}</span>
        <span class="ins-dash-bar" />
      </div>
    </div>

    <!-- 2×2 INS 倒数日：无卡片底，支持编辑事件名与目标日期 -->
    <div v-else-if="type === 'ins-countdown'" class="ins-countdown">
      <button class="ins-cd-title" type="button" @click.stop="emit('custom-action', { key: 'title', title: '修改倒数日标题', eyebrow: 'COUNTDOWN', kind: 'text' })">
        {{ data.title || '重要日子' }}
      </button>
      <div class="ins-cd-num">{{ countdownInfo.label }}</div>
      <button class="ins-cd-date" type="button" @click.stop="emit('custom-action', { key: 'targetDate', title: '设置倒数日日期', eyebrow: 'COUNTDOWN', kind: 'date' })">
        {{ countdownInfo.dateText }}
      </button>
    </div>

    <!-- 2×2 INS 迷你黑胶：悬浮无底唱片与歌名 -->
    <div v-else-if="type === 'ins-vinyl-mini'" class="ins-vinyl-mini">
      <button class="ins-vinyl-disc" type="button" aria-label="设置唱片封面" @click.stop="emit('custom-action', { key: 'cover', title: '设置歌曲封面', eyebrow: 'ALBUM ART' })">
        <span class="ins-vinyl-core">
          <img v-if="data.cover" :src="data.cover" alt="" draggable="false" />
          <i v-else />
        </span>
      </button>
      <button class="ins-vinyl-song" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改歌名', eyebrow: 'MUSIC', kind: 'text' })">
        {{ data.quote || 'Afterglow' }}
      </button>
    </div>

    <!-- 2×2 INS 电量圆环：无卡片底实时电量环 -->
    <div v-else-if="type === 'ins-battery-ring'" class="ins-battery-ring">
      <div class="ins-bat-wrap">
        <svg class="ins-bat-svg" viewBox="0 0 44 44" aria-hidden="true">
          <circle class="ins-bat-track" cx="22" cy="22" r="18" />
          <circle
            class="ins-bat-arc"
            cx="22"
            cy="22"
            r="18"
            :stroke-dasharray="ringCircumference"
            :stroke-dashoffset="batteryDashOffset"
          />
        </svg>
        <span class="ins-bat-pct">{{ batteryLevel }}<b>%</b></span>
      </div>
      <span class="ins-bat-label">{{ batteryCharging ? 'CHARGING' : 'BATTERY' }}</span>
    </div>

    <!-- 2×2 INS 英文短句：极简衬线引号与日期页脚 -->
    <div v-else-if="type === 'ins-minimal-quote'" class="ins-minimal-quote">
      <span class="ins-mq-mark" aria-hidden="true">“</span>
      <button class="ins-mq-text" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改短句', eyebrow: 'QUOTE', kind: 'text' })">
        {{ data.quote || 'Less noise, more light.' }}
      </button>
      <span class="ins-mq-date">{{ monthEn }} {{ pad(day) }} · {{ weekEn }}</span>
    </div>

    <!-- 4×2 INS 歌词进度：封面、歌名、歌词与细进度条 -->
    <div v-else-if="type === 'ins-lyric-bar'" class="ins-lyric-bar">
      <button class="ins-hit ins-lyric-cover" type="button" aria-label="设置专辑封面" @click.stop="emit('custom-action', { key: 'photo', title: '设置专辑封面', eyebrow: 'ALBUM ART' })">
        <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
        <span v-else class="ins-photo-empty">♪</span>
      </button>
      <div class="ins-lyric-main">
        <button class="ins-lyric-title" type="button" @click.stop="emit('custom-action', { key: 'title', title: '修改歌曲名', eyebrow: 'SONG', kind: 'text' })">
          {{ data.title || 'Daydreaming' }}
        </button>
        <button class="ins-lyric-line" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改歌词', eyebrow: 'LYRICS', kind: 'text' })">
          {{ data.quote || '晚风轻轻吹过窗边，时间慢了下来。' }}
        </button>
        <div class="ins-lyric-foot">
          <span>01:24</span>
          <span class="ins-lyric-track"><i /></span>
          <span>03:45</span>
        </div>
      </div>
    </div>

    <!-- 4×2 INS 极简周历：透明月年顶栏与本周日期条 -->
    <div v-else-if="type === 'ins-week-minimal'" class="ins-week-minimal">
      <div class="ins-wm-head">
        <span class="ins-eyebrow">{{ monthEn }} {{ now.getFullYear() }}</span>
        <span class="ins-wm-time">{{ hh }}:{{ mm }}</span>
      </div>
      <div class="ins-wm-row">
        <div v-for="(d, i) in week" :key="'wm' + i" class="ins-wm-day" :class="{ on: d.today }">
          <span>{{ d.label }}</span>
          <b>{{ d.date }}</b>
        </div>
      </div>
    </div>

    <!-- 4×2 INS 透明便签：无卡片底便签文本 -->
    <div v-else-if="type === 'ins-note-pad'" class="ins-note-pad">
      <div class="ins-np-head">
        <span class="ins-eyebrow">MEMO</span>
        <span class="ins-eyebrow">{{ pad(now.getMonth() + 1) }}.{{ pad(day) }}</span>
      </div>
      <span class="ins-np-rule" aria-hidden="true" />
      <button class="ins-np-body" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '编辑便签内容', eyebrow: 'MEMO', kind: 'text' })">
        {{ data.quote || '买一束洋桔梗，傍晚去散步。' }}
      </button>
    </div>

    <!-- 4×2 INS 时光进度：今日 / 本周 / 本年实时进度条 -->
    <div v-else-if="type === 'ins-progress-year'" class="ins-progress-year">
      <div v-for="item in timeProgress" :key="item.key" class="ins-py-row">
        <span class="ins-py-label">{{ item.label }}</span>
        <span class="ins-py-track"><i :style="{ width: `${item.pct}%` }" /></span>
        <span class="ins-py-pct">{{ item.pct }}%</span>
      </div>
    </div>

    <!-- 4×4 INS 四格相册：无底 2×2 拼贴相册与底部短句 -->
    <div v-else-if="type === 'ins-grid-gallery'" class="ins-grid-gallery">
      <div class="ins-gg-head">
        <span class="ins-eyebrow">ARCHIVE</span>
        <span class="ins-eyebrow">{{ pad(now.getMonth() + 1) }}.{{ pad(day) }}</span>
      </div>
      <div class="ins-gg-grid">
        <button class="ins-hit ins-gg-cell" type="button" aria-label="更换第一张照片" @click.stop="emit('custom-action', { key: 'photo', title: '设置第一张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo" :src="data.photo" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
        <button class="ins-hit ins-gg-cell" type="button" aria-label="更换第二张照片" @click.stop="emit('custom-action', { key: 'photo2', title: '设置第二张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo2" :src="data.photo2" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
        <button class="ins-hit ins-gg-cell" type="button" aria-label="更换第三张照片" @click.stop="emit('custom-action', { key: 'photo3', title: '设置第三张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo3" :src="data.photo3" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
        <button class="ins-hit ins-gg-cell" type="button" aria-label="更换第四张照片" @click.stop="emit('custom-action', { key: 'photo4', title: '设置第四张照片', eyebrow: 'PHOTO' })">
          <img v-if="data.photo4" :src="data.photo4" alt="" draggable="false" />
          <span v-else class="ins-photo-empty">＋</span>
        </button>
      </div>
      <button class="ins-gg-cap" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改相册配文', eyebrow: 'CAPTION', kind: 'text' })">
        {{ data.quote || 'four frames of today.' }}
      </button>
    </div>

    <!-- 4×4 INS 极简月历：无卡片底透明月历 -->
    <div v-else-if="type === 'ins-calendar-clean'" class="ins-calendar-clean">
      <div class="ins-cc-head">
        <div class="ins-cc-left">
          <span class="ins-cc-month">{{ pad(now.getMonth() + 1) }}</span>
          <span class="ins-eyebrow">{{ monthEn }} {{ now.getFullYear() }}</span>
        </div>
        <button class="ins-cc-note" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改月历短语', eyebrow: 'CALENDAR', kind: 'text' })">
          {{ data.quote || 'slow days' }}
        </button>
      </div>
      <div class="ins-cc-grid">
        <span v-for="w in WEEK_EN" :key="'ccw' + w" class="ins-cc-w">{{ w[0] }}</span>
        <span v-for="(c, i) in monthCells" :key="'ccd' + i" class="ins-cc-d" :class="{ on: c === day }">{{ c }}</span>
      </div>
    </div>

    <!-- 4×4 备忘 -->
    <div v-else-if="type === 'memo'" class="memo">
      <span class="eyebrow">TO DO LIST</span>
      <ul>
        <li class="done">早起喝一杯温水</li>
        <li class="done">整理桌面</li>
        <li>读 20 页书</li>
        <li>给植物浇水</li>
        <li>早点睡觉</li>
      </ul>
      <span class="sub">{{ monthEn }} {{ day }} · {{ weekEn }}</span>
    </div>

    <!-- 4×4 无文字主页大卡片：上方封面、下方半透明渐变留白 -->
    <div v-else-if="type === 'profile-card-clean'" class="profile-card-clean">
      <div class="clean-cover" @click.stop="emit('custom-action', { key: 'cover', title: '更换主页封面', eyebrow: 'COVER' })">
        <img v-if="data.cover" :src="data.cover" alt="主页封面" draggable="false" />
        <div v-else class="clean-cover-default" />
      </div>
      <div class="clean-glass-panel" aria-hidden="true" />
      <div class="clean-avatar" data-widget-action @click.stop="emit('custom-action', { key: 'avatar', title: '更换头像', eyebrow: 'AVATAR' })">
        <img v-if="data.avatar" :src="data.avatar" alt="头像" draggable="false" />
        <svg v-else viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/></svg>
      </div>
    </div>

    <!-- 2×2 X 主页 -->
    <div
      v-else-if="type === 'x-profile'"
      class="x-card"
      @click="emit('custom-action', { key: 'avatar', title: '设置 X 主页头像', eyebrow: 'X PROFILE' })"
    >
      <div class="x-top">
        <div class="x-avatar">
          <img v-if="data.avatar" :src="data.avatar" alt="X 头像" draggable="false" />
          <svg v-else viewBox="0 0 24 24"><path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-5 0-9 3-9 6v2h18v-2c0-3-4-6-9-6z" fill="currentColor"/></svg>
        </div>
        <svg class="x-logo" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" fill="currentColor"/>
        </svg>
      </div>
      <div class="x-meta">
        <span class="x-name">{{ data.name || 'Hyerin' }}</span>
        <span class="x-handle">@{{ data.handle || 'archive_h' }}</span>
      </div>
      <p class="x-tweet">“quiet days and warm coffee.” ☕</p>
      <div class="x-bottom">
        <span><b>1.2k</b> likes</span>
        <span>·</span>
        <span><b>SEOUL</b></span>
      </div>
    </div>

    <!-- 2×2 IG 快照 -->
    <div
      v-else-if="type === 'ig-card'"
      class="ig-card"
      @click="emit('custom-action', { key: 'photo', title: '设置 IG 照片', eyebrow: 'INSTAGRAM' })"
    >
      <div class="ig-top">
        <div class="ig-story-ring" @click.stop="emit('custom-action', { key: 'avatar', title: '设置 IG 头像', eyebrow: 'INSTAGRAM' })">
          <div class="ig-avatar">
            <img v-if="data.avatar" :src="data.avatar" alt="IG 头像" draggable="false" />
            <svg v-else viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6" fill="currentColor"/></svg>
          </div>
        </div>
        <span class="ig-user">daily.archive</span>
        <span class="ig-dots">•••</span>
      </div>
      <div class="ig-photo-box">
        <img v-if="data.photo" :src="data.photo" alt="IG 照片" draggable="false" />
        <div v-else class="ig-photo-fallback">
          <svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z M4 15l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </div>
      </div>
      <div class="ig-bottom">
        <div class="ig-actions">
          <svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#ff4d67"/></svg>
          <svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
        </div>
        <span class="ig-likes"><b>1,420</b> likes</span>
      </div>
    </div>

    <!-- 2×2 韩系邮票 -->
    <div
      v-else-if="type === 'stamp'"
      class="stamp-card"
      @click="emit('custom-action', { key: 'photo', title: '设置邮票画面', eyebrow: 'STAMP' })"
    >
      <div class="stamp-inner">
        <div class="stamp-pic">
          <img v-if="data.photo" :src="data.photo" alt="邮票画面" draggable="false" />
          <div v-else class="stamp-pic-default">
            <svg viewBox="0 0 24 24"><path d="M12 2a4 4 0 0 0-4 4c0 3 4 8 4 8s4-5 4-8a4 4 0 0 0-4-4zm0 18v2m-6-1h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </div>
        </div>
        <div class="stamp-badge">0.80</div>
        <div class="stamp-mark">
          <span>PAR AVION</span>
          <i>AIR MAIL · 2026</i>
        </div>
      </div>
    </div>

    <!-- 4×2 路程航线 -->
    <div v-else-if="type === 'route-line'" class="route-card">
      <div class="route-header">
        <span class="eyebrow">JOURNEY · FLIGHT 884</span>
        <span class="route-chip">ON TIME</span>
      </div>
      <div class="route-track">
        <div class="route-point">
          <span class="route-code">ICN</span>
          <span class="route-city">Seoul</span>
          <span class="route-time">09:40</span>
        </div>
        <div class="route-line-wrap">
          <span class="route-info-tag">11h 45m</span>
          <div class="route-dash-line">
            <span class="route-plane">✈</span>
          </div>
          <span class="route-dist">8,960 km</span>
        </div>
        <div class="route-point right">
          <span class="route-code">CDG</span>
          <span class="route-city">Paris</span>
          <span class="route-time">16:25</span>
        </div>
      </div>
      <div class="route-footer">
        <span>GATE <b>42</b></span>
        <span>SEAT <b>12A</b></span>
        <span>CABIN <b>FIRST</b></span>
      </div>
    </div>

    <!-- 4×2 胶片记忆 -->
    <div
      v-else-if="type === 'film-strip'"
      class="film-card"
      @click="emit('custom-action', { key: 'photo', title: '设置胶卷相片', eyebrow: 'FILM STRIP' })"
    >
      <div class="film-holes top">
        <span v-for="i in 8" :key="'th' + i" />
      </div>
      <div class="film-body">
        <div class="film-frame">
          <img v-if="data.photo" :src="data.photo" alt="胶片记忆" draggable="false" />
          <div v-else class="film-placeholder">
            <svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z M4 15l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
          </div>
          <span class="film-num">01A</span>
        </div>
        <div class="film-frame">
          <img v-if="data.photo2 || data.photo" :src="data.photo2 || data.photo" alt="胶片记忆2" draggable="false" />
          <div v-else class="film-placeholder">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
          </div>
          <span class="film-num">02A</span>
        </div>
        <div class="film-info">
          <b>KODAK 400</b>
          <small>ISO 400 · 35mm</small>
          <span class="film-mood">♡ warm days</span>
        </div>
      </div>
      <div class="film-holes bottom">
        <span v-for="i in 8" :key="'bh' + i" />
      </div>
    </div>

    <!-- 4×4 主页个人主页卡片 -->
    <div v-else-if="type === 'profile-card'" class="profile-card">
      <button
        class="pc-cover"
        type="button"
        aria-label="更换主页封面"
        @click.stop="emit('custom-action', { key: 'cover', title: '更换主页封面', eyebrow: 'COVER' })"
      >
        <img v-if="data.cover" :src="data.cover" alt="" draggable="false" />
        <span v-else class="pc-cover-default"><span>MY LITTLE SPACE</span><b>01 / JOURNAL</b></span>
        <span class="pc-cover-shade" />
        <span class="pc-cover-edit" aria-hidden="true">更换封面　↗</span>
      </button>

      <div class="pc-profile">
        <button
          class="pc-avatar"
          type="button"
          aria-label="更换主页头像"
          @click.stop="emit('custom-action', { key: 'avatar', title: '更换主页头像', eyebrow: 'AVATAR' })"
        >
          <img v-if="data.avatar" :src="data.avatar" alt="" draggable="false" />
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/></svg>
        </button>
        <div class="pc-identity">
          <button class="pc-name" type="button" @click.stop="emit('custom-action', { key: 'name', title: '修改主页名称', eyebrow: 'PROFILE TEXT', kind: 'text' })">{{ data.name || 'Jeanne' }} <span aria-hidden="true">✳</span></button>
          <button class="pc-quote" type="button" @click.stop="emit('custom-action', { key: 'quote', title: '修改主页签名', eyebrow: 'PROFILE TEXT', kind: 'text' })">{{ data.quote || 'collecting moments, not things ♡' }}</button>
        </div>
      </div>

      <div class="pc-stats-row">
        <button class="pc-stat" type="button" @click.stop="emit('custom-action', { key: 'stat1', title: '修改第一项数据', eyebrow: 'PROFILE TEXT', kind: 'text' })"><b>{{ data.stat1 || '128' }}</b><span>POSTS</span></button>
        <i aria-hidden="true" />
        <button class="pc-stat" type="button" @click.stop="emit('custom-action', { key: 'stat2', title: '修改第二项数据', eyebrow: 'PROFILE TEXT', kind: 'text' })"><b>{{ data.stat2 || '14.2k' }}</b><span>VIBES</span></button>
        <i aria-hidden="true" />
        <button class="pc-stat" type="button" @click.stop="emit('custom-action', { key: 'stat3', title: '修改第三项数据', eyebrow: 'PROFILE TEXT', kind: 'text' })"><b>{{ data.stat3 || '21°C' }}</b><span>SEOUL</span></button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ===== 通用外观：无白卡底、直接融入桌面壁纸 ===== */
.widget {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 22px;
  background: transparent;
  border: 0;
  box-shadow: none;
  color: var(--desktop-couple-text, #2b2b2b);
  text-shadow: var(--desktop-text-shadow, none);
  overflow: hidden;
  container-type: size;
  transition: color 0.25s ease, text-shadow 0.25s ease;
}
.widget > * {
  width: 100%;
  height: 100%;
}

/* 无卡片式组件：直接融入桌面壁纸 */
.widget.is-flat{border:0;border-radius:0;background:transparent;box-shadow:none;overflow:visible;color:var(--desktop-couple-text,inherit)}
.widget.is-flat::before,.widget.is-flat::after{display:none}
.widget.is-glass.is-flat{background:transparent;border:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}
.widget.is-glass.is-flat::before,.widget.is-glass.is-flat::after{display:none}

/* 去除所有小组件白色/玻璃卡片底，保留透明布局 */
.widget.is-glass {
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  border: 0;
  box-shadow: none;
}

.widget.is-glass::before,
.widget.is-glass::after {
  display: none;
}

.widget.is-glass .tinted,
.widget.is-glass .clock,
.widget.is-glass .x-card,
.widget.is-glass .ig-card,
.widget.is-glass .memo,
.widget.is-glass .route-card,
.widget.is-glass .film-card,
.widget.is-glass .polaroid,
.widget.is-glass .stamp-inner,
.widget.is-glass .pc-body {
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  box-shadow: none;
}
.widget.is-glass .memo li {
  border-bottom-color: rgba(150, 150, 156, 0.3);
}
.widget.is-glass .bar {
  background: rgba(150, 150, 156, 0.25);
}

.widget.is-glass .profile-card-clean .clean-gradient {
  background: linear-gradient(180deg, transparent 15%, rgba(30, 29, 32, .16) 48%, rgba(30, 29, 32, .68) 100%);
}
.widget.is-glass .clock-bold { color: var(--desktop-text-strong, #3f4145); }

.tinted {
  background: transparent;
}
.eyebrow {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--desktop-text-muted, #9a9a9a);
}
.sub {
  font-size: 11px;
  color: var(--desktop-text-muted, #a5a5a5);
}
.big-num {
  font-size: 40cqh;
  font-weight: 300;
  line-height: 1;
  letter-spacing: -0.02em;
}

/* 2×2 通用纵向排版 */
.stack {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 14%;
}
.quote-mark {
  font-size: 28px;
  line-height: 0.6;
  color: var(--desktop-text-muted, #c9c9c9);
  font-family: Georgia, serif;
}
.quote-text {
  font-size: 14px;
  line-height: 1.5;
  color: var(--desktop-text, #3a3a3a);
}
.cloud {
  width: 38%;
  fill: none;
  stroke: var(--desktop-text-muted, #8a8a8a);
  stroke-width: 2;
}
.temp {
  font-size: 26px;
  font-weight: 300;
}

/* 2×2 时钟 */
.clock {
  position: relative;
  width: 80%;
  height: 80%;
  margin: 10%;
  border-radius: 50%;
  background: transparent;
}
.tick {
  position: absolute;
  inset: 6%;
}
.tick::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 0;
  width: 1.5px;
  height: 6%;
  background: var(--desktop-text-muted, #c4c4c4);
  transform: translateX(-50%);
}
.hand {
  position: absolute;
  left: 50%;
  bottom: 50%;
  margin-left: -1px;
  transform-origin: 50% 100%;
  border-radius: 2px;
}
.hand.hour { width: 3px; height: 24%; margin-left: -1.5px; background: var(--desktop-text-strong, #2b2b2b); }
.hand.min { width: 2px; height: 34%; background: var(--desktop-text, #555); }
.hand.sec { width: 1px; height: 38%; margin-left: -0.5px; background: var(--desktop-text-muted, #b5b5b5); }
.pin {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--desktop-text-strong, #2b2b2b);
  transform: translate(-50%, -50%);
}

/* 4×2 粗体数字时钟（无卡片式） */
.clock-bold{display:flex;align-items:center;justify-content:center;gap:1.4%;font-family:"Outfit","SF Pro Rounded",-apple-system,BlinkMacSystemFont,sans-serif;font-size:62cqh;font-weight:500;letter-spacing:-.05em;color:var(--desktop-text-strong,#3f4145);text-shadow:var(--desktop-text-shadow,none);font-variant-numeric:tabular-nums;line-height:1}
.clock-bold i{font-style:normal;color:var(--desktop-text-strong,#3f4145);transform:translateY(-3%)}

/* 4×2 日期时钟：上方日期，下方大号几何时间 */
.clock-date{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4%;width:100%;height:100%;font-family:"Outfit","SF Pro Display",-apple-system,BlinkMacSystemFont,sans-serif;color:var(--desktop-text-strong,#3f4145);text-shadow:var(--desktop-text-shadow,none);font-variant-numeric:tabular-nums}
.clock-date-line{font-size:9.5cqh;font-weight:500;letter-spacing:.2em;color:var(--desktop-text-muted,#8a8d93)}
.clock-date-time{display:inline-flex;align-items:center;font-size:50cqh;font-weight:500;letter-spacing:-.02em;line-height:.95}
.clock-date-time i{font-style:normal;opacity:.68;margin:0 .02em;transform:translateY(-.06em)}

/* 4×2 时间横幅 */
.time-wide {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8%;
}
.time {
  font-size: 48cqh;
  font-weight: 200;
  letter-spacing: -0.03em;
}
.time i {
  font-style: normal;
  color: var(--desktop-text-muted, #c4c4c4);
}
.time-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

/* 2×2 银色亚克力唱片机：唱片、唱臂与可点击封面 */
.music-disc-only{position:relative;display:grid;place-items:center;overflow:visible;background:transparent}
.turntable-platter{position:absolute;width:81%;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,rgba(255,255,255,.98),rgba(213,215,216,.88));box-shadow:0 4px 13px rgba(40,43,46,.18),inset 0 1px 3px #fff,inset 0 -2px 4px rgba(78,82,86,.16)}
.acrylic-disc{position:relative;width:89%;height:89%;border-radius:50%;display:grid;place-items:center;background:repeating-radial-gradient(circle at 50% 50%,#4e5052 0 1px,#303235 1px 2px,#55575a 2px 2.6px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28),0 2px 5px rgba(0,0,0,.2);animation:spin 12s linear infinite}
.record-label{width:49%;height:49%;display:grid;place-items:center;overflow:hidden;border-radius:50%;background:radial-gradient(circle,#f7f7f6 0%,#d3d4d3 72%,#aeb0b1 100%);box-shadow:0 0 0 2px rgba(255,255,255,.68),inset 0 1px 3px rgba(0,0,0,.18)}
.record-label img{width:100%;height:100%;object-fit:cover}
.record-label i{width:8%;height:8%;border-radius:50%;background:#858789;box-shadow:0 0 0 1px rgba(255,255,255,.6)}
.tonearm{position:absolute;z-index:2;right:9%;top:11%;width:29%;height:45%;filter:drop-shadow(1px 2px 2px rgba(0,0,0,.2));pointer-events:none}
.arm-base{position:absolute;right:3%;top:0;width:31%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#b8bbbd 55%,#73777a);box-shadow:inset 0 0 0 1px rgba(255,255,255,.8)}
.arm-bar{position:absolute;right:17%;top:10%;width:8%;height:77%;border-radius:8px;background:linear-gradient(90deg,#777b7e 0%,#fff 28%,#c3c6c7 60%,#777b7e 100%);transform:rotate(-27deg);transform-origin:50% 0}
.arm-head{position:absolute;left:8%;bottom:9%;width:28%;height:18%;border-radius:3px;background:linear-gradient(135deg,#f8f8f7,#85898b);transform:rotate(-27deg);box-shadow:0 1px 2px rgba(0,0,0,.2)}
.record-cover-hit{position:absolute;z-index:3;left:50%;top:50%;width:40%;aspect-ratio:1;transform:translate(-50%,-50%);border:0;border-radius:50%;background:transparent;cursor:pointer}
@media(prefers-reduced-motion:reduce){.acrylic-disc{animation:none}}

/* 4×2 音乐 */
.music {
  display: flex;
  align-items: center;
  gap: 6%;
  padding: 0 7%;
}
.disc {
  flex: none;
  height: 70%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: repeating-radial-gradient(#2b2b2b 0 2px, #3a3a3a 2px 4px);
  display: grid;
  place-items: center;
  animation: spin 8s linear infinite;
}
.disc span {
  width: 30%;
  height: 30%;
  border-radius: 50%;
  background: #f1f1f1;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.music-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.title {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bar {
  height: 2px;
  margin-top: 6px;
  background: rgba(150, 150, 156, 0.25);
  border-radius: 2px;
}
.bar span {
  display: block;
  width: 40%;
  height: 100%;
  background: var(--desktop-text-strong, #2b2b2b);
  border-radius: 2px;
}
.controls {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  padding: 0 8%;
}
.controls svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--desktop-text-strong, #2b2b2b);
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* 4×2 纪念日 */
.dday {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  padding: 0 8%;
}
.dday small {
  font-size: 12px;
  margin-left: 6px;
  color: var(--desktop-text-muted, #9a9a9a);
  letter-spacing: 0.1em;
}

/* 2×2 双人纪念日：融入壁纸的无卡片布局 */
.couple-day{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:9% 5%;background:transparent;color:var(--desktop-couple-text,inherit);text-shadow:var(--desktop-text-shadow,none)}
.couple-count{font-size:clamp(9px,9cqh,14px);letter-spacing:.04em;color:inherit;white-space:nowrap}
.couple-count b{font-size:1.5em;font-weight:600;margin:0 2px;font-variant-numeric:tabular-nums}
.couple-people{width:100%;flex:1;min-height:0;display:flex;align-items:center;justify-content:space-between;position:relative}
.couple-avatar{position:relative;z-index:1;flex:none;width:32%;aspect-ratio:1;padding:0;border:0;border-radius:50%;overflow:hidden;background:rgba(150,150,150,.16);color:rgba(90,90,90,.55);display:grid;place-items:center;cursor:pointer}
.couple-avatar img{width:100%;height:100%;object-fit:cover}
.couple-avatar svg{width:52%;height:52%;fill:currentColor;stroke:currentColor;stroke-width:1.4}
.couple-cord{position:absolute;left:26%;width:48%;height:44%;overflow:visible;fill:none;stroke:rgba(255,255,255,.96);stroke-width:4;stroke-linecap:round;filter:drop-shadow(0 1px 2px rgba(0,0,0,.2));pointer-events:none}
.couple-date{border:0;background:transparent;color:inherit;opacity:.72;font:inherit;font-size:clamp(8px,7cqh,11px);cursor:pointer}

/* 4×2 本周 */
.week {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 0 7%;
}
.week-row {
  display: flex;
  justify-content: space-between;
}
.week-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 12%;
  padding: 6px 0;
  border-radius: 12px;
  font-size: 10px;
  color: var(--desktop-text-muted, #a5a5a5);
}
.week-day b {
  font-size: 15px;
  font-weight: 400;
  color: var(--desktop-text-strong, #2b2b2b);
}
.week-day.on {
  background: #2b2b2b;
  color: #bdbdbd;
  text-shadow: none;
}
.week-day.on b {
  color: #fff;
}

/* 4×4 月历 */
.calendar {
  display: flex;
  flex-direction: column;
  gap: 6%;
  padding: 8%;
}
.cal-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.cal-month {
  font-size: 15cqh;
  font-weight: 300;
  line-height: 1;
}
.cal-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  align-content: space-between;
  text-align: center;
  font-size: 12px;
}
.cal-w {
  font-size: 10px;
  color: var(--desktop-text-muted, #b5b5b5);
}
.cal-d {
  justify-self: center;
  width: 24px;
  line-height: 24px;
  border-radius: 50%;
  color: var(--desktop-text, #3a3a3a);
}
.cal-d.on {
  background: #2b2b2b;
  color: #fff;
  text-shadow: none;
}

/* 4×4 拍立得 */
.polaroid {
  display: flex;
  flex-direction: column;
  padding: 7% 7% 0;
  background: transparent;
}
.photo {
  flex: 1;
  min-height: 0;
  border-radius: 6px;
  overflow: hidden;
  background: linear-gradient(160deg, #e9e9e7, #d9d9d6);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}
.photo svg {
  width: 22%;
  fill: none;
  stroke: #a9a9a6;
  stroke-width: 1.4;
  stroke-linejoin: round;
}
.caption {
  padding: 5% 0;
  text-align: center;
  font-size: 13px;
  color: var(--desktop-text-muted, #7a7a7a);
  font-family: 'Segoe Print', 'Comic Sans MS', cursive;
}

/* 4×4 备忘 */
.memo {
  display: flex;
  flex-direction: column;
  gap: 8%;
  padding: 9%;
}
.memo ul {
  flex: 1;
  list-style: none;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}
.memo li {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  padding-bottom: 8px;
  border-bottom: 1px dashed rgba(150, 150, 156, 0.3);
}
.memo li::before {
  content: '';
  width: 12px;
  height: 12px;
  border: 1.5px solid var(--desktop-text-muted, #bdbdbd);
  border-radius: 4px;
}
.memo li.done {
  color: var(--desktop-text-muted, #b5b5b5);
  text-decoration: line-through;
}
.memo li.done::before {
  background: var(--desktop-text-strong, #2b2b2b);
  border-color: var(--desktop-text-strong, #2b2b2b);
}

/* ===== 2×2 X 主页 ===== */
.x-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 12%;
  background: transparent;
  cursor: pointer;
}
.x-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.x-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  background: #f0f0f2;
  color: #8c8c92;
  display: flex;
  align-items: center;
  justify-content: center;
}
.x-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.x-avatar svg {
  width: 60%;
  height: 60%;
}
.x-logo {
  width: 16px;
  height: 16px;
  color: var(--desktop-text-strong, #1a1a1c);
}
.x-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.x-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--desktop-text-strong, #1e1e20);
  line-height: 1.2;
}
.x-handle {
  font-size: 10px;
  color: var(--desktop-text-muted, #9a9a9f);
}
.x-tweet {
  font-size: 11px;
  line-height: 1.4;
  color: var(--desktop-text, #404044);
}
.x-bottom {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  color: var(--desktop-text-muted, #9a9a9f);
}
.x-bottom b {
  color: var(--desktop-text-strong, #2b2b2b);
}

/* ===== 2×2 IG 快照 ===== */
.ig-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8% 8% 10%;
  background: transparent;
  cursor: pointer;
}
.ig-top {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ig-story-ring {
  background: linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%);
  padding: 1.5px;
  border-radius: 50%;
  display: flex;
}
.ig-avatar {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ig-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ig-avatar svg {
  width: 65%;
  height: 65%;
  color: #999;
}
.ig-user {
  font-size: 11px;
  font-weight: 600;
  color: var(--desktop-text-strong, #222226);
}
.ig-dots {
  margin-left: auto;
  font-size: 9px;
  color: var(--desktop-text-muted, #a0a0a5);
  letter-spacing: 1px;
}
.ig-photo-box {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 10px;
  overflow: hidden;
  background: #f4f4f6;
  margin: 3px 0;
}
.ig-photo-box img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ig-photo-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #b0b0b8;
}
.ig-photo-fallback svg {
  width: 24px;
  height: 24px;
}
.ig-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ig-actions {
  display: flex;
  gap: 6px;
}
.ig-actions svg {
  width: 13px;
  height: 13px;
}
.ig-likes {
  font-size: 10px;
  color: var(--desktop-text-muted, #666);
}
.ig-likes b {
  color: var(--desktop-text-strong, #222);
}

/* ===== 2×2 韩系邮票 ===== */
.stamp-card {
  padding: 7%;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.stamp-inner {
  width: 100%;
  height: 100%;
  border: 1.5px dashed rgba(150, 150, 158, 0.55);
  border-radius: 10px;
  padding: 8%;
  position: relative;
  display: flex;
  flex-direction: column;
  background: transparent;
  box-shadow: none;
}
.stamp-pic {
  flex: 1;
  border-radius: 6px;
  overflow: hidden;
  background: #edece8;
  display: flex;
  align-items: center;
  justify-content: center;
}
.stamp-pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.stamp-pic-default {
  color: #9d9d96;
}
.stamp-pic-default svg {
  width: 26px;
  height: 26px;
}
.stamp-badge {
  position: absolute;
  top: 11%;
  right: 12%;
  font-size: 11px;
  font-weight: 700;
  color: var(--desktop-text-strong, #4b4b4e);
  letter-spacing: 0.04em;
}
.stamp-mark {
  position: absolute;
  bottom: 10%;
  right: 10%;
  transform: rotate(-10deg);
  text-align: right;
  color: var(--desktop-text-muted, rgba(120, 120, 130, 0.7));
  pointer-events: none;
}
.stamp-mark span {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  border-bottom: 1px solid rgba(120, 120, 130, 0.4);
}
.stamp-mark i {
  display: block;
  font-style: normal;
  font-size: 7px;
  letter-spacing: 0.06em;
}

/* ===== 4×2 路程航线 ===== */
.route-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 6% 8%;
  background: transparent;
}
.route-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.route-chip {
  font-size: 9px;
  font-weight: 600;
  color: #15803d;
  background: #dcfce7;
  padding: 2px 7px;
  border-radius: 999px;
  text-shadow: none;
}
.route-track {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.route-point {
  display: flex;
  flex-direction: column;
  min-width: 44px;
}
.route-point.right {
  align-items: flex-end;
}
.route-code {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.05em;
  line-height: 1;
  color: var(--desktop-text-strong, #1e1e22);
}
.route-city {
  font-size: 10px;
  color: var(--desktop-text-muted, #8c8c92);
  margin-top: 2px;
}
.route-time {
  font-size: 11px;
  font-weight: 500;
  color: var(--desktop-text, #4a4a4e);
  margin-top: 1px;
}
.route-line-wrap {
  flex: 1;
  margin: 0 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.route-info-tag {
  font-size: 9px;
  font-weight: 500;
  color: var(--desktop-text-muted, #888);
}
.route-dash-line {
  width: 100%;
  height: 2px;
  border-top: 1.5px dashed rgba(150, 150, 158, 0.55);
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}
.route-plane {
  position: absolute;
  top: -8px;
  font-size: 13px;
  color: var(--desktop-text-strong, #1e1e22);
  transform: rotate(90deg);
}
.route-dist {
  font-size: 9px;
  color: var(--desktop-text-muted, #a8a8ae);
  letter-spacing: 0.05em;
}
.route-footer {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--desktop-text-muted, #8c8c92);
  border-top: 1px solid rgba(150, 150, 158, 0.24);
  padding-top: 6px;
}
.route-footer b {
  color: var(--desktop-text-strong, #222);
  margin-left: 2px;
}

/* ===== 4×2 胶片记忆 ===== */
.film-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 5px 0;
  background: #242426;
  color: #f2f2f4;
  border-radius: 20px;
  cursor: pointer;
}
.film-holes {
  display: flex;
  justify-content: space-around;
  padding: 1px 12px;
}
.film-holes span {
  width: 9px;
  height: 5px;
  background: #46464a;
  border-radius: 1.5px;
}
.film-body {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
  flex: 1;
}
.film-frame {
  width: 68px;
  height: 68px;
  border-radius: 6px;
  overflow: hidden;
  background: #18181a;
  position: relative;
  border: 1px solid #38383c;
}
.film-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.film-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6a6a70;
}
.film-placeholder svg {
  width: 24px;
  height: 24px;
}
.film-num {
  position: absolute;
  bottom: 2px;
  right: 4px;
  font-size: 8px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 2px #000;
}
.film-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.film-info b {
  font-size: 13px;
  letter-spacing: 0.1em;
  color: #facc15;
}
.film-info small {
  font-size: 9px;
  color: #9c9ca4;
}
.film-mood {
  font-size: 10px;
  color: #e2e2e8;
  font-style: italic;
  margin-top: 4px;
}

/* 4×4 无文字主页大卡片：去掉白色卡片底，保留封面与圆形头像 */
.profile-card-clean{position:relative;width:100%;height:100%;overflow:hidden;isolation:isolate;border-radius:20px!important;background:transparent;cursor:default}
.profile-card-clean .clean-cover,.profile-card-clean .clean-glass-panel{border-radius:inherit}
.clean-cover{position:absolute;inset:0 0 43%;overflow:hidden;cursor:pointer;background:transparent}
.clean-cover>img,.clean-cover-default{display:block;width:100%;height:100%;object-fit:cover}
.clean-cover-default{background:rgba(150,150,158,.12)}
.clean-glass-panel{position:absolute;inset:53% 0 0;background:transparent;border-top:0;backdrop-filter:none;-webkit-backdrop-filter:none;pointer-events:none}
.clean-avatar{position:absolute;left:50%;top:53%;width:27%;aspect-ratio:1;transform:translate(-50%,-50%);display:grid;place-items:center;overflow:hidden;border:3px solid rgba(255,255,255,.92);border-radius:50%;background:rgba(255,255,255,.78);color:#8f8b83;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 8px 24px rgba(45,40,34,.12);cursor:pointer}
.clean-avatar img{width:100%;height:100%;object-fit:cover}
.clean-avatar svg{width:48%;fill:currentColor}
@media(prefers-reduced-motion:reduce){.widget.is-flat .disc,.widget.is-flat .disc-wave i{animation:none}}

/* 主页个人卡片：去掉白色卡片底 */
.profile-card{display:grid;grid-template-rows:48% 1fr auto;width:100%;height:100%;overflow:hidden;background:transparent;color:inherit}
.pc-cover{position:relative;display:block;width:100%;height:100%;overflow:hidden;padding:0;border:0;border-radius:16px;background:rgba(150,150,158,.12);text-align:left;cursor:pointer}
.pc-cover>img{display:block;width:100%;height:100%;object-fit:cover}
.pc-cover-default{position:absolute;inset:0;display:flex;align-items:flex-start;justify-content:space-between;padding:clamp(14px,5%,24px);background:linear-gradient(140deg,#e7edf3 0%,#ccd5df 52%,#aab5c3 100%);color:#fff}
.pc-cover-default span,.pc-cover-default b{padding:5px 9px;border-radius:20px;background:#47556940;font-size:clamp(8px,2.2vw,11px);font-weight:600;letter-spacing:.09em}
.pc-cover-shade{position:absolute;inset:0;background:linear-gradient(180deg,#17203308 45%,#17203335 100%);pointer-events:none}
.pc-cover-edit{position:absolute;right:clamp(12px,4%,20px);bottom:clamp(10px,4%,18px);padding:6px 10px;border:1px solid #ffffff80;border-radius:20px;background:#ffffffbd;color:#3d4652;font-size:10px;opacity:0;transition:opacity .18s}
.pc-cover:focus-visible .pc-cover-edit,.pc-cover:active .pc-cover-edit{opacity:1}
.pc-profile{position:relative;display:flex;align-items:center;gap:clamp(12px,4%,20px);min-height:0;padding:clamp(13px,4%,22px) 8% 8%}
.pc-avatar{flex:none;width:clamp(48px,24%,82px);aspect-ratio:1;display:grid;place-items:center;overflow:hidden;padding:0;border:0;border-radius:50%;background:#f0f2f5;color:#9097a3;box-shadow:0 4px 14px #2222221c;cursor:pointer}
.pc-avatar img{width:100%;height:100%;object-fit:cover}
.pc-avatar svg{width:52%;fill:currentColor}
.pc-identity{display:flex;min-width:0;flex:1;flex-direction:column;align-items:flex-start;gap:6px}
.pc-name,.pc-quote{max-width:100%;padding:0;border:0;background:transparent;text-align:left;cursor:pointer}
.pc-name{overflow:hidden;color:var(--desktop-text-strong,#202124);font-size:clamp(14px,4vw,19px);font-weight:650;text-overflow:ellipsis;white-space:nowrap}
.pc-name span{font-size:.72em;color:var(--desktop-text-muted,#64748b)}
.pc-quote{display:-webkit-box;overflow:hidden;color:var(--desktop-text-muted,#85878c);font-size:clamp(10px,2.8vw,13px);font-style:italic;line-height:1.45;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.pc-stats-row{display:grid;grid-template-columns:1fr 1px 1fr 1px 1fr;align-items:center;min-height:58px;margin:0 8% clamp(14px,5%,24px);padding-top:10px;border-top:1px solid rgba(150,150,158,.22)}
.pc-stats-row>i{width:1px;height:24px;background:rgba(150,150,158,.24)}
.pc-stat{display:flex;min-width:0;flex-direction:column;align-items:center;gap:4px;padding:4px;border:0;background:transparent;color:inherit;cursor:pointer}
.pc-stat b{max-width:100%;overflow:hidden;font-size:clamp(12px,3.5vw,16px);font-weight:650;text-overflow:ellipsis;white-space:nowrap}
.pc-stat span{color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(8px,2.2vw,10px);letter-spacing:.11em}
.pc-profile button:focus-visible,.pc-stat:focus-visible,.pc-cover:focus-visible{outline:2px solid #78869a;outline-offset:-3px}

/* ===== INS 风格照片小组件（去掉白色卡片底） ===== */
.ins-photo-clock,.ins-quote-photo,.ins-status-card,.ins-dual-photo{display:flex;align-items:center;justify-content:center;background:transparent;color:inherit}
.ins-photo-hit,.ins-quote-photo-hit,.ins-status-avatar,.ins-dual-hit{display:grid;place-items:center;overflow:hidden;padding:0;border:0;background:#f1f1f2;cursor:pointer}
.ins-photo-hit img,.ins-quote-photo-hit img,.ins-status-avatar img,.ins-dual-hit img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.ins-photo-empty{color:#b5b5b8;font-size:clamp(12px,3.5vw,18px);font-weight:300}

/* 2×2 照片时钟 */
.ins-photo-clock{position:relative;padding:8%}
.ins-photo-clock .ins-photo-hit{width:100%;height:100%;border-radius:18px}
.ins-photo-clock-time{position:absolute;left:0;right:0;bottom:12%;text-align:center;color:#fff;font-size:clamp(18px,7vw,30px);font-weight:300;letter-spacing:.04em;text-shadow:0 1px 6px rgba(0,0,0,.25);pointer-events:none}

/* 4×2 照片加文字 */
.ins-quote-photo{gap:4%;padding:7%;box-sizing:border-box}
.ins-quote-photo-hit{flex:0 0 42%;height:100%;border-radius:16px}
.ins-quote-photo-text{display:flex;flex:1;min-width:0;flex-direction:column;gap:6px;align-items:flex-start}
.ins-eyebrow{color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(8px,2.2vw,10px);letter-spacing:.14em}
.ins-quote-photo-text p{margin:0;display:-webkit-box;overflow:hidden;color:var(--desktop-text-strong,#2b2b2b);font-size:clamp(12px,3.6vw,16px);line-height:1.45;-webkit-box-orient:vertical;-webkit-line-clamp:3}
.ins-quote-edit{margin-top:auto;padding:0;border:0;background:none;color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(9px,2.6vw,11px);cursor:pointer}

/* 2×2 状态卡 */
.ins-status-card{flex-direction:column;gap:6%;padding:9%;box-sizing:border-box}
.ins-status-avatar{width:42%;aspect-ratio:1;border-radius:50%}
.ins-status-text{margin:0;max-width:100%;overflow:hidden;color:var(--desktop-text,#4a4a4e);font-size:clamp(9px,2.8vw,12px);font-style:italic;text-align:center;text-overflow:ellipsis;white-space:nowrap}
.ins-status-bar{width:100%;padding:5px 10px;border-radius:999px;background:rgba(150,150,158,.18);color:var(--desktop-text-muted,#8e8e93);font-size:clamp(8px,2.4vw,10px);box-sizing:border-box}

/* 4×2 双照片 */
.ins-dual-photo{position:relative;gap:4%;padding:7%;box-sizing:border-box}
.ins-dual-hit{flex:1;height:100%;border-radius:16px}
.ins-dual-time{color:#2b2b2b;text-shadow:none;font-size:clamp(10px,3vw,14px);font-weight:500}
.ins-dual-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:34%;aspect-ratio:1;display:grid;place-items:center;border-radius:50%;background:rgba(255,255,255,.94);box-shadow:0 2px 10px rgba(0,0,0,.12);border:0;padding:0;overflow:hidden;cursor:pointer}
.ins-dual-center img{width:100%;height:100%;object-fit:cover;pointer-events:none}

/* 2×2 拍立得照片 */
.ins-polaroid-frame{display:flex;flex-direction:column;align-items:center;justify-content:space-between;box-sizing:border-box;padding:6% 6% 7%;background:rgba(255,255,255,.85);border-radius:18px;box-shadow:0 4px 14px rgba(0,0,0,.06);gap:5px}
.ins-polaroid-hit{position:relative;display:block;width:100%;flex:1;min-height:0;border-radius:12px;overflow:hidden;border:0;padding:0;background:#ebebee;cursor:pointer}
.ins-polaroid-hit img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.ins-polaroid-hit .ins-photo-empty{position:absolute;inset:0;display:grid;place-items:center}
.ins-polaroid-hit svg{width:32%;height:32%;stroke:#8e8e93;fill:none;stroke-width:1.6}
.ins-polaroid-caption{flex:none;border:0;background:none;color:var(--desktop-text-strong,#2c2c2e);font-size:clamp(9px,2.5vw,11px);font-weight:600;letter-spacing:.12em;padding:2px 0 0;cursor:pointer;max-width:92%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* 2×2 爱心相框 */
.ins-heart-photo{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8%;padding:8%;box-sizing:border-box}
.ins-heart-hit{position:relative;display:block;width:72%;aspect-ratio:1;border-radius:50%;border:2.5px solid rgba(255,255,255,.95);box-shadow:0 4px 12px rgba(0,0,0,.08);background:#ebebee;overflow:hidden;padding:0;cursor:pointer}
.ins-heart-hit img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.ins-heart-hit .ins-photo-empty{position:absolute;inset:0;display:grid;place-items:center}
.ins-heart-hit svg{width:38%;height:38%;fill:#ffb6c1;stroke:none}
.ins-heart-sub{font-size:clamp(8px,2.3vw,10px);font-weight:600;letter-spacing:.16em;color:var(--desktop-text-muted,#8e8e93)}

/* 2×2 胶片画幅 */
.ins-cinema-slide{display:flex;flex-direction:column;justify-content:space-between;padding:6% 6% 7%;box-sizing:border-box;background:rgba(28,28,30,.9);border-radius:18px;color:#fff;gap:6px}
.ins-cinema-sprockets{display:flex;justify-content:space-between;padding:0 3px;flex:none}
.ins-cinema-sprockets i{width:8px;height:5px;border-radius:2px;background:rgba(255,255,255,.35);display:block}
.ins-cinema-hit{position:relative;display:block;width:100%;flex:1;min-height:0;border-radius:7px;background:#2a2a2e;overflow:hidden;border:0;padding:0;cursor:pointer}
.ins-cinema-hit img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.ins-cinema-hit .ins-photo-empty{position:absolute;inset:0;display:grid;place-items:center}
.ins-cinema-hit svg{width:28%;height:28%;stroke:rgba(255,255,255,.5);fill:none;stroke-width:1.6}
.ins-cinema-footer{display:flex;justify-content:space-between;font-size:clamp(8px,2vw,10px);letter-spacing:.08em;color:rgba(255,255,255,.65);flex:none}

/* 2×2 歌单相片 */
.ins-music-memory{display:flex;flex-direction:column;justify-content:space-between;padding:6% 6% 7%;box-sizing:border-box;gap:6px}
.ins-music-hit{position:relative;display:block;width:100%;flex:1;min-height:0;border-radius:13px;background:#ebebee;overflow:hidden;border:0;padding:0;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.06)}
.ins-music-hit img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.ins-music-hit .ins-photo-empty{position:absolute;inset:0;display:grid;place-items:center}
.ins-music-hit svg{width:32%;height:32%;stroke:#8e8e93;fill:none;stroke-width:1.6}
.ins-music-bar{display:flex;flex-direction:column;gap:3px;padding:0 2px;flex:none}
.ins-music-meta{display:flex;align-items:center;justify-content:space-between;font-size:clamp(9px,2.5vw,11px);font-weight:600;color:var(--desktop-text-strong,#1c1c1e)}
.ins-music-meta svg{width:10px;height:10px;fill:currentColor}
.ins-music-progress{width:100%;height:3px;border-radius:999px;background:rgba(150,150,158,.22);overflow:hidden}
.ins-music-progress i{display:block;height:100%;background:var(--ios-label,#1c1c1e);border-radius:999px}

/* 2×2 邮票相框 */
.ins-stamp-photo{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6%;padding:8%;box-sizing:border-box}
.ins-stamp-border{position:relative;width:82%;aspect-ratio:1;padding:6px;background:#fff;border-radius:12px;box-shadow:0 3px 12px rgba(0,0,0,.08);box-sizing:border-box;outline:1.5px dashed rgba(180,180,186,.6);outline-offset:-3px}
.ins-stamp-hit{position:relative;display:block;width:100%;height:100%;border-radius:8px;background:#ebebee;overflow:hidden;border:0;padding:0;cursor:pointer}
.ins-stamp-hit img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.ins-stamp-hit .ins-photo-empty{position:absolute;inset:0;display:grid;place-items:center}
.ins-stamp-hit svg{width:35%;height:35%;stroke:#8e8e93;fill:none;stroke-width:1.6}
.ins-stamp-badge{font-size:clamp(8px,2.2vw,9px);font-weight:700;letter-spacing:.16em;color:var(--desktop-text-muted,#8e8e93);text-transform:uppercase}

/* ===== 第二批 INS 组件（10 个）：去掉白色卡片底 ===== */
.ins-hit{display:grid;place-items:center;overflow:hidden;padding:0;border:0;border-radius:14px;background:#f1f1f2;cursor:pointer}
.ins-hit img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.ins-weather-clear,.ins-qr-pay,.ins-avatar-circle,.ins-inbox-tip,.ins-daily-copy,.ins-film-clock,.ins-bw-date,.ins-story-note,.ins-memory-album,.ins-dashboard{position:relative;box-sizing:border-box;padding:8%;overflow:hidden;background:transparent;color:inherit}

/* 2×2 透明天气 */
.ins-weather-clear{display:flex;flex-direction:column;justify-content:space-between}
.ins-weather-temp{align-self:flex-start;padding:0;border:0;background:none;color:var(--desktop-text-strong,#2b2b2b);font:inherit;font-size:clamp(28px,12vw,48px);font-weight:200;line-height:1;cursor:pointer}
.ins-weather-row{display:flex;justify-content:space-between;color:var(--desktop-text-muted,#6b6b70);font-size:clamp(9px,2.8vw,12px)}

/* 2×2 扫码付款 */
.ins-qr-pay{display:grid;grid-template-columns:1fr 1fr;place-items:center;gap:8%}
.ins-qr-pay svg{width:42%;height:42%;fill:none;stroke:var(--desktop-text-strong,#2b2b2b);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}

/* 2×2 圆形头像 */
.ins-avatar-circle{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10%}
.ins-avatar-ring{width:62%;aspect-ratio:1;padding:0;border:3px solid rgba(255,255,255,.92);border-radius:50%;background:#f1f1f2;box-shadow:0 0 0 1.5px rgba(150,150,158,.45);overflow:hidden;display:grid;place-items:center;cursor:pointer}
.ins-avatar-ring img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.ins-avatar-tag{color:var(--desktop-text-muted,#6b6b70);font-size:clamp(9px,2.6vw,11px);letter-spacing:.04em}

/* 2×2 信息接收 */
.ins-inbox-tip{display:flex;align-items:center;justify-content:center;background:transparent;background-image:none}
.ins-inbox-card{display:flex;flex-direction:column;gap:6px;width:100%;padding:8% 4%;box-sizing:border-box;border-radius:14px;background:transparent;box-shadow:none}
.ins-inbox-title{color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(9px,2.6vw,11px);letter-spacing:.1em}
.ins-inbox-text{padding:0;border:0;background:none;color:var(--desktop-text-strong,#2b2b2b);font:inherit;font-size:clamp(10px,3vw,13px);line-height:1.5;text-align:left;cursor:pointer}
.ins-inbox-btns{display:flex;justify-content:flex-end;gap:6px;color:var(--desktop-text-muted,#6b6b70);font-size:clamp(9px,2.6vw,11px)}
.ins-inbox-btns span{padding:3px 8px;border-radius:999px;background:rgba(150,150,158,.18)}

/* 4×2 每日文案 */
.ins-daily-copy{display:flex;flex-direction:column;justify-content:space-between}
.ins-daily-text{padding:0;border:0;background:none;color:var(--desktop-text-strong,#2b2b2b);font:inherit;font-size:clamp(14px,4.4vw,20px);font-weight:500;line-height:1.4;text-align:left;cursor:pointer;display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:3}
.ins-daily-time{align-self:flex-end;color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(9px,2.6vw,11px)}

/* 4×2 氛围时间：整张背景照片 */
.ins-film-clock{padding:0;background:#1d1d1f;border-radius:20px}
.ins-film-hit{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;border-radius:0;background:#1d1d1f;display:grid;place-items:center;cursor:pointer}
.ins-film-hit img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.ins-film-time{position:absolute;left:7%;bottom:9%;color:#fff;font-size:clamp(20px,7vw,34px);font-weight:300;letter-spacing:.04em;text-shadow:0 1px 6px rgba(0,0,0,.35);pointer-events:none}
.ins-film-date{position:absolute;right:7%;bottom:12%;color:#fff;font-size:clamp(9px,2.6vw,11px);letter-spacing:.14em;text-shadow:0 1px 4px rgba(0,0,0,.35);pointer-events:none}

/* 4×2 黑白日期 */
.ins-bw-date{display:flex;align-items:stretch;gap:5%}
.ins-bw-head{display:flex;flex-direction:column;justify-content:space-between;width:24%}
.ins-bw-day{font-size:clamp(26px,9vw,44px);font-weight:200;line-height:1}
.ins-bw-photo{flex:1;height:100%}

/* 4×4 照片文案 */
.ins-story-note{display:flex;flex-direction:column;gap:5%}
.ins-story-title{color:var(--desktop-text-muted,#6b6b70);font-size:clamp(9px,2.6vw,11px);letter-spacing:.14em;text-align:center}
.ins-story-row{display:grid;grid-template-columns:repeat(3,1fr);gap:4%;flex:1;min-height:0}
.ins-story-row .ins-hit{height:100%;border-radius:10px}
.ins-story-text{padding:6px 4%;border:0;border-radius:10px;background:transparent;color:var(--desktop-text,#4a4a4e);font:inherit;font-size:clamp(9px,2.8vw,12px);line-height:1.5;text-align:center;cursor:pointer}
.ins-story-bar{display:flex;justify-content:space-between;padding:6px 10px;border-radius:999px;background:#1d1d1f;color:#fff;text-shadow:none;font-size:clamp(8px,2.4vw,10px)}

/* 4×4 回忆相册 */
.ins-memory-album{display:flex;flex-direction:column;gap:6%}
.ins-memory-head{display:flex;justify-content:space-between;color:var(--desktop-text-muted,#6b6b70);font-size:clamp(9px,2.6vw,11px);letter-spacing:.08em}
.ins-memory-stack{position:relative;flex:1;min-height:0}
.ins-memory-card{position:absolute;width:44%;aspect-ratio:3/4;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.12)}
.ins-memory-card.c1{left:4%;top:6%;transform:rotate(-5deg)}
.ins-memory-card.c2{left:28%;top:0;transform:rotate(2deg);z-index:2}
.ins-memory-card.c3{left:52%;top:8%;transform:rotate(6deg)}
.ins-memory-cap{padding:0;border:0;background:none;color:var(--desktop-text-muted,#6b6b70);font:inherit;font-size:clamp(9px,2.8vw,12px);text-align:center;cursor:pointer}

/* 4×4 功能面板 */
.ins-dashboard{display:flex;flex-direction:column;gap:6%}
.ins-dash-top{display:flex;justify-content:space-between;align-items:baseline}
.ins-dash-time{font-size:clamp(20px,7vw,32px);font-weight:300}
.ins-dash-date{color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(9px,2.6vw,11px);letter-spacing:.06em}
.ins-dash-cover{flex:1;min-height:0;border-radius:14px}
.ins-dash-cover img{border-radius:14px}
.ins-dash-row{display:flex;align-items:center;gap:8px;color:var(--desktop-text-muted,#6b6b70);font-size:clamp(9px,2.8vw,12px)}
.ins-dash-bar{position:relative;flex:1;height:4px;border-radius:999px;background:rgba(150,150,158,.24);overflow:hidden}
.ins-dash-bar::after{content:'';position:absolute;left:0;top:0;bottom:0;width:38%;border-radius:inherit;background:var(--desktop-text-strong,#2b2b2b)}

/* ===== 第三批 INS 组件（10 个）：全部无卡片底，融入桌面壁纸 ===== */
.ins-countdown,.ins-vinyl-mini,.ins-battery-ring,.ins-minimal-quote,.ins-lyric-bar,.ins-week-minimal,.ins-note-pad,.ins-progress-year,.ins-grid-gallery,.ins-calendar-clean{position:relative;box-sizing:border-box;width:100%;height:100%;background:transparent;border:0;box-shadow:none;color:inherit}

/* 2×2 INS 倒数日 */
.ins-countdown{display:flex;flex-direction:column;justify-content:space-between;padding:12%}
.ins-cd-title,.ins-cd-date{padding:0;border:0;background:none;text-align:left;cursor:pointer;font:inherit}
.ins-cd-title{color:var(--desktop-text-muted,#8e9096);font-size:clamp(10px,10cqh,13px);letter-spacing:.12em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ins-cd-num{font-family:"Outfit","SF Pro Display",-apple-system,BlinkMacSystemFont,sans-serif;font-size:clamp(24px,32cqh,44px);font-weight:500;letter-spacing:-.03em;line-height:1;color:var(--desktop-text-strong,#2b2b2b);font-variant-numeric:tabular-nums}
.ins-cd-date{color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(9px,8.5cqh,12px);letter-spacing:.1em;font-variant-numeric:tabular-nums}

/* 2×2 INS 迷你黑胶 */
.ins-vinyl-mini{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:8% 6% 7%}
.ins-vinyl-disc{position:relative;width:72%;aspect-ratio:1;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:repeating-radial-gradient(circle at 50% 50%,#3e4043 0 1px,#222325 1px 2.2px,#484a4d 2.2px 3px);box-shadow:0 6px 16px rgba(0,0,0,.22),inset 0 0 0 1px rgba(255,255,255,.22);cursor:pointer;animation:spin 14s linear infinite}
.ins-vinyl-core{width:46%;height:46%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:radial-gradient(circle,#f4f4f2 0%,#d1d3d4 75%,#acafb2 100%);box-shadow:0 0 0 2px rgba(255,255,255,.7)}
.ins-vinyl-core img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.ins-vinyl-core i{width:16%;height:16%;border-radius:50%;background:#7c7e82}
.ins-vinyl-song{max-width:100%;padding:0;border:0;background:none;color:var(--desktop-text-strong,#2b2b2b);font:inherit;font-size:clamp(9px,9cqh,12px);letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
@media(prefers-reduced-motion:reduce){.ins-vinyl-disc{animation:none}}

/* 2×2 INS 电量圆环 */
.ins-battery-ring{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8%;padding:10%}
.ins-bat-wrap{position:relative;width:64%;aspect-ratio:1;display:grid;place-items:center}
.ins-bat-svg{width:100%;height:100%;transform:rotate(-90deg)}
.ins-bat-track{fill:none;stroke:rgba(150,150,158,.24);stroke-width:2.8}
.ins-bat-arc{fill:none;stroke:var(--desktop-text-strong,#2b2b2b);stroke-width:2.8;stroke-linecap:round;transition:stroke-dashoffset .4s ease}
.ins-bat-pct{position:absolute;font-family:"Outfit",-apple-system,BlinkMacSystemFont,sans-serif;font-size:clamp(14px,16cqh,22px);font-weight:500;color:var(--desktop-text-strong,#2b2b2b);font-variant-numeric:tabular-nums}
.ins-bat-pct b{font-size:.58em;font-weight:400;opacity:.72;margin-left:1px}
.ins-bat-label{font-size:clamp(8px,8cqh,11px);letter-spacing:.18em;color:var(--desktop-text-muted,#9a9ca1)}

/* 2×2 INS 英文短句 */
.ins-minimal-quote{display:flex;flex-direction:column;justify-content:space-between;padding:12%}
.ins-mq-mark{font-family:Georgia,serif;font-size:clamp(20px,22cqh,32px);line-height:.6;color:var(--desktop-text-muted,#a5a5aa)}
.ins-mq-text{padding:0;border:0;background:none;text-align:left;color:var(--desktop-text-strong,#2b2b2b);font-family:Georgia,"Times New Roman",serif;font-style:italic;font-size:clamp(11px,11cqh,16px);line-height:1.4;display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:3;cursor:pointer}
.ins-mq-date{font-size:clamp(8px,7.5cqh,10px);letter-spacing:.14em;color:var(--desktop-text-muted,#9a9ca1)}

/* 4×2 INS 歌词进度 */
.ins-lyric-bar{display:flex;align-items:center;gap:6%;padding:8% 6%}
.ins-lyric-cover{flex:none;height:100%;aspect-ratio:1;border-radius:14px;background:rgba(150,150,158,.16)}
.ins-lyric-main{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:2% 0}
.ins-lyric-title,.ins-lyric-line{padding:0;border:0;background:none;text-align:left;font:inherit;cursor:pointer}
.ins-lyric-title{color:var(--desktop-text-strong,#2b2b2b);font-size:clamp(12px,14cqh,16px);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ins-lyric-line{color:var(--desktop-text,#505056);font-size:clamp(10px,10.5cqh,13px);line-height:1.35;display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.ins-lyric-foot{display:flex;align-items:center;gap:8px;color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(8px,8cqh,10px);font-variant-numeric:tabular-nums}
.ins-lyric-track{position:relative;flex:1;height:2px;border-radius:999px;background:rgba(150,150,158,.28);overflow:hidden}
.ins-lyric-track i{position:absolute;left:0;top:0;bottom:0;width:38%;border-radius:inherit;background:var(--desktop-text-strong,#2b2b2b)}

/* 4×2 INS 极简周历 */
.ins-week-minimal{display:flex;flex-direction:column;justify-content:space-between;padding:8% 6%}
.ins-wm-head{display:flex;align-items:baseline;justify-content:space-between}
.ins-wm-time{font-family:"Outfit",-apple-system,BlinkMacSystemFont,sans-serif;font-size:clamp(12px,14cqh,18px);font-weight:500;color:var(--desktop-text-strong,#2b2b2b);font-variant-numeric:tabular-nums}
.ins-wm-row{display:grid;grid-template-columns:repeat(7,1fr);gap:2%}
.ins-wm-day{display:flex;flex-direction:column;align-items:center;gap:5px;padding:4px 0;color:var(--desktop-text-muted,#9a9ca1);font-size:clamp(8px,8cqh,10px)}
.ins-wm-day b{width:24px;height:24px;display:grid;place-items:center;border-radius:50%;font-size:clamp(11px,12cqh,15px);font-weight:500;color:var(--desktop-text-strong,#2b2b2b);font-variant-numeric:tabular-nums}
.ins-wm-day.on b{background:rgba(150,150,158,.24);border:1.5px solid var(--desktop-text-strong,#2b2b2b)}

/* 4×2 INS 透明便签 */
.ins-note-pad{display:flex;flex-direction:column;justify-content:space-between;padding:8% 7%}
.ins-np-head{display:flex;align-items:center;justify-content:space-between}
.ins-np-rule{width:100%;height:1px;background:rgba(150,150,158,.28)}
.ins-np-body{flex:1;display:flex;align-items:center;padding:0;border:0;background:none;text-align:left;color:var(--desktop-text-strong,#2b2b2b);font:inherit;font-size:clamp(12px,13cqh,16px);line-height:1.5;cursor:pointer;overflow:hidden}

/* 4×2 INS 时光进度 */
.ins-progress-year{display:flex;flex-direction:column;justify-content:space-between;padding:10% 7%}
.ins-py-row{display:grid;grid-template-columns:46px 1fr 34px;align-items:center;gap:10px}
.ins-py-label{font-size:clamp(8px,8cqh,10px);letter-spacing:.14em;color:var(--desktop-text-muted,#9a9ca1)}
.ins-py-track{position:relative;height:3px;border-radius:999px;background:rgba(150,150,158,.24);overflow:hidden}
.ins-py-track i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background:var(--desktop-text-strong,#2b2b2b)}
.ins-py-pct{text-align:right;font-family:"Outfit",-apple-system,BlinkMacSystemFont,sans-serif;font-size:clamp(10px,10cqh,12px);font-weight:500;color:var(--desktop-text-strong,#2b2b2b);font-variant-numeric:tabular-nums}

/* 4×4 INS 四格相册 */
.ins-grid-gallery{display:flex;flex-direction:column;gap:5%;padding:7%}
.ins-gg-head{display:flex;align-items:center;justify-content:space-between}
.ins-gg-grid{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:4%}
.ins-gg-cell{width:100%;height:100%;border-radius:12px;background:rgba(150,150,158,.15)}
.ins-gg-cap{padding:0;border:0;background:none;text-align:center;color:var(--desktop-text-muted,#7a7a80);font:inherit;font-size:clamp(10px,4.2cqh,12px);letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}

/* 4×4 INS 极简月历 */
.ins-calendar-clean{display:flex;flex-direction:column;gap:5%;padding:7%}
.ins-cc-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.ins-cc-left{display:flex;align-items:baseline;gap:8px}
.ins-cc-month{font-family:"Outfit",-apple-system,BlinkMacSystemFont,sans-serif;font-size:clamp(22px,14cqh,38px);font-weight:300;line-height:1;color:var(--desktop-text-strong,#2b2b2b);font-variant-numeric:tabular-nums}
.ins-cc-note{padding:0;border:0;background:none;color:var(--desktop-text-muted,#8e9096);font:inherit;font-style:italic;font-size:clamp(10px,4cqh,12px);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ins-cc-grid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(7,1fr);align-content:space-between;text-align:center;font-size:clamp(10px,4.2cqh,13px);font-variant-numeric:tabular-nums}
.ins-cc-w{font-size:clamp(8px,3.4cqh,10px);color:var(--desktop-text-muted,#9a9ca1)}
.ins-cc-d{justify-self:center;width:24px;height:24px;display:grid;place-items:center;border-radius:50%;color:var(--desktop-text,#3a3a3e)}
.ins-cc-d.on{background:rgba(150,150,158,.24);border:1.5px solid var(--desktop-text-strong,#2b2b2b);color:var(--desktop-text-strong,#2b2b2b);font-weight:600}

/* 2×2 INS 拱门画窗 */
.ins-arch-window {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 4% 6% 6%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  background: transparent;
}
.ins-arch-hit {
  width: 100%;
  flex: 1;
  min-height: 0;
  border: 0;
  border-radius: 50% 50% 14px 14px / 38% 38% 14px 14px;
  overflow: hidden;
  background: rgba(150, 150, 158, 0.16);
  position: relative;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
}
.ins-arch-hit img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-arch-meta {
  display: flex;
  justify-content: space-between;
  width: 100%;
  padding: 6px 4px 0;
  font-family: -apple-system, BlinkMacSystemFont, "Outfit", monospace;
  font-size: clamp(8px, 2.5vw, 9.5px);
  letter-spacing: 0.1em;
  color: var(--desktop-text-muted, #71717a);
}

/* 2×2 INS 唱片留声 */
.ins-floating-disc {
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background: transparent;
}
.ins-disc-vinyl {
  width: 88%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, #2b2c2f 0 1.2px, #1a1a1d 1.2px 2.4px, #35363a 2.4px 3.2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18), inset 0 0 0 1px rgba(255, 255, 255, 0.12);
  display: grid;
  place-items: center;
  animation: spin 16s linear infinite;
}
.ins-disc-center {
  width: 44%;
  aspect-ratio: 1;
  border-radius: 50%;
  overflow: hidden;
  position: relative;
  border: 2.5px solid rgba(255, 255, 255, 0.9);
  background: #f1f1f3;
  padding: 0;
  cursor: pointer;
  box-shadow: inset 0 0 4px rgba(0, 0, 0, 0.15);
}
.ins-disc-center img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-disc-empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: #a1a1aa;
}
.ins-disc-empty svg {
  width: 20px;
  height: 20px;
}
.ins-spindle {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #27272a;
  border: 1.5px solid #ffffff;
  z-index: 2;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}
.ins-disc-arm {
  position: absolute;
  right: 6%;
  top: 2%;
  width: 28px;
  height: 28px;
  color: #71717a;
  pointer-events: none;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.18));
}
.ins-disc-arm svg {
  width: 100%;
  height: 100%;
}

/* 2×2 INS 胶卷双格 */
.ins-film-roll {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: stretch;
  background: rgba(24, 24, 27, 0.78);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14);
}
.ins-film-sprocket-col {
  width: 11%;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  align-items: center;
  padding: 6px 0;
}
.ins-film-sprocket-col i {
  display: block;
  width: 6px;
  height: 8px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.28);
}
.ins-film-frames {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 2px;
}
.ins-film-frame {
  flex: 1;
  min-height: 0;
  position: relative;
  border: 0;
  border-radius: 4px;
  overflow: hidden;
  background: #27272a;
  padding: 0;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.ins-film-frame img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-film-idx {
  position: absolute;
  right: 4px;
  bottom: 2px;
  font-family: monospace;
  font-size: 8px;
  color: #e4e4e7;
  text-shadow: 0 1px 2px rgba(0,0,0,0.8);
  letter-spacing: 0.05em;
  pointer-events: none;
}

/* 2×2 INS 浮空花语 */
.ins-quote-bloom {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 8% 8% 6%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: transparent;
}
.ins-bloom-icon {
  width: 24px;
  height: 24px;
  color: var(--desktop-text-strong, #2b2b2b);
}
.ins-bloom-icon svg {
  width: 100%;
  height: 100%;
}
.ins-bloom-text {
  border: 0;
  background: none;
  padding: 0;
  text-align: left;
  font-family: Georgia, "Times New Roman", serif;
  font-style: italic;
  font-size: clamp(12px, 3.8vw, 15px);
  line-height: 1.45;
  color: var(--desktop-text-strong, #2b2b2b);
  cursor: pointer;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.ins-bloom-footer {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: clamp(8px, 2.4vw, 9.5px);
  letter-spacing: 0.1em;
  color: var(--desktop-text-muted, #71717a);
  font-family: monospace;
}

/* 2×2 INS 极简罗盘 */
.ins-circle-compass {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background: transparent;
}
.ins-compass-dial {
  position: relative;
  width: 86%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 1px dashed rgba(150, 150, 158, 0.4);
  display: grid;
  place-items: center;
  box-shadow: inset 0 0 16px rgba(150, 150, 158, 0.06);
}
.compass-n, .compass-e, .compass-s, .compass-w {
  position: absolute;
  font-size: 8px;
  font-weight: 600;
  font-family: monospace;
  color: var(--desktop-text-muted, #71717a);
}
.compass-n { top: 4px; left: 50%; transform: translateX(-50%); color: #e11d48; }
.compass-s { bottom: 4px; left: 50%; transform: translateX(-50%); }
.compass-w { left: 4px; top: 50%; transform: translateY(-50%); }
.compass-e { right: 4px; top: 50%; transform: translateY(-50%); }
.ins-compass-needle {
  position: absolute;
  width: 4px;
  height: 52%;
  display: flex;
  flex-direction: column;
  transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  pointer-events: none;
}
.needle-north {
  flex: 1;
  background: #e11d48;
  clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
}
.needle-south {
  flex: 1;
  background: #71717a;
  clip-path: polygon(0% 0%, 100% 0%, 50% 100%);
}
.ins-compass-center {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.7);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.compass-time {
  font-size: 13px;
  font-weight: 500;
  font-family: -apple-system, BlinkMacSystemFont, "Outfit", sans-serif;
  color: var(--desktop-text-strong, #2b2b2b);
  line-height: 1.1;
}
.compass-coord {
  font-size: 7.5px;
  font-family: monospace;
  color: var(--desktop-text-muted, #71717a);
}

/* 2×2 INS 折角相纸 */
.ins-folded-corner {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 6% 6% 6%;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}
.ins-folded-hit {
  position: relative;
  width: 88%;
  height: 88%;
  border: 0;
  padding: 0;
  border-radius: 12px;
  overflow: hidden;
  background: #f1f1f3;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.1);
  display: grid;
  place-items: center;
}
.ins-folded-hit img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-fold-triangle {
  position: absolute;
  top: 0;
  right: 0;
  width: 22px;
  height: 22px;
  background: linear-gradient(135deg, rgba(230,230,234,0.95) 50%, transparent 50%);
  border-bottom-left-radius: 4px;
  box-shadow: -2px 2px 4px rgba(0, 0, 0, 0.14);
}
.ins-clip-svg {
  position: absolute;
  top: 1%;
  left: 32%;
  width: 24px;
  height: 24px;
  color: #71717a;
  transform: rotate(-15deg);
  pointer-events: none;
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.2));
}
.ins-clip-svg svg {
  width: 100%;
  height: 100%;
}

/* 2×2 INS 声波音律 */
.ins-waveform-player {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 8% 8% 7%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: transparent;
}
.ins-wave-head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--desktop-text-strong, #2b2b2b);
}
.ins-wave-head svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
.ins-wave-title {
  border: 0;
  background: none;
  padding: 0;
  font: inherit;
  font-size: clamp(10px, 3.2vw, 13px);
  font-weight: 500;
  color: var(--desktop-text-strong, #2b2b2b);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.ins-wave-bars {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 38%;
}
.ins-wave-bars i {
  display: block;
  width: 3.5px;
  height: 100%;
  border-radius: 999px;
  background: var(--desktop-text-strong, #2b2b2b);
  animation: wavePulse 1.2s ease-in-out infinite alternate;
}
@keyframes wavePulse {
  0% { transform: scaleY(0.18); opacity: 0.35; }
  100% { transform: scaleY(0.95); opacity: 0.95; }
}
.ins-wave-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: monospace;
  font-size: 9px;
  color: var(--desktop-text-muted, #71717a);
}
.ins-wave-play {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--desktop-text-strong, #2b2b2b);
  color: #ffffff;
  display: grid;
  place-items: center;
}
.ins-wave-play svg {
  width: 8px;
  height: 8px;
  margin-left: 1px;
}

/* 2×2 INS 莫比双环 */
.ins-dual-ring {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}
.ins-ring-photo {
  width: 60%;
  aspect-ratio: 1;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid rgba(255, 255, 255, 0.85);
  background: #f1f1f3;
  padding: 0;
  position: absolute;
  left: 6%;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1);
  display: grid;
  place-items: center;
  cursor: pointer;
  z-index: 1;
}
.ins-ring-photo img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-ring-info {
  width: 58%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.9);
  background: rgba(255, 255, 255, 0.65);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  position: absolute;
  right: 6%;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  z-index: 2;
}
.ins-ring-date {
  font-size: 18px;
  font-weight: 600;
  font-family: -apple-system, BlinkMacSystemFont, "Outfit", sans-serif;
  color: var(--desktop-text-strong, #2b2b2b);
  line-height: 1;
}
.ins-ring-week {
  font-size: 8px;
  letter-spacing: 0.1em;
  font-weight: 500;
  color: var(--desktop-text-muted, #71717a);
  font-family: monospace;
}
.ins-ring-icon {
  width: 12px;
  height: 12px;
  color: var(--desktop-text, #3a3a3e);
  margin-top: 1px;
}
.ins-ring-icon svg {
  width: 100%;
  height: 100%;
}

/* 2×2 INS 留白小票 */
.ins-receipt-ticket {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 8% 8% 7%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: rgba(255, 255, 255, 0.88);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  border-radius: 14px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
  font-family: -apple-system, BlinkMacSystemFont, monospace;
}
.ins-ticket-top {
  display: flex;
  justify-content: space-between;
  font-size: 8px;
  letter-spacing: 0.08em;
  color: #71717a;
  border-bottom: 1px dashed #d4d4d8;
  padding-bottom: 4px;
}
.ins-ticket-mid {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-height: 0;
  padding: 4px 0;
}
.ins-ticket-thumb {
  width: 38%;
  aspect-ratio: 1;
  border: 0;
  border-radius: 6px;
  overflow: hidden;
  background: #f1f1f3;
  padding: 0;
  position: relative;
  cursor: pointer;
  flex-shrink: 0;
  display: grid;
  place-items: center;
}
.ins-ticket-thumb img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-ticket-lines {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 8px;
  color: #27272a;
}
.ins-ticket-time {
  color: #a1a1aa;
  font-size: 7.5px;
}
.ins-ticket-barcode {
  height: 12px;
  color: #27272a;
  opacity: 0.8;
  overflow: hidden;
}
.ins-ticket-barcode svg {
  width: 100%;
  height: 100%;
}

/* 2×2 INS 极简星轨 */
.ins-minimal-orbit {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  position: relative;
  display: grid;
  place-items: center;
  background: transparent;
  color: var(--desktop-text-strong, #2b2b2b);
}
.ins-orbit-paths {
  position: absolute;
  width: 90%;
  height: 90%;
  pointer-events: none;
}
.ins-orbit-planet {
  position: absolute;
  top: 14%;
  right: 14%;
  width: 38%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.9);
  background: #f1f1f3;
  overflow: hidden;
  padding: 0;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  display: grid;
  place-items: center;
  z-index: 2;
}
.ins-orbit-planet img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-planet-empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: #a1a1aa;
}
.ins-planet-empty svg {
  width: 20px;
  height: 20px;
}
.ins-orbit-tag {
  position: absolute;
  bottom: 8%;
  font-family: monospace;
  font-size: 8px;
  letter-spacing: 0.12em;
  color: var(--desktop-text-muted, #71717a);
  pointer-events: none;
}
</style>

