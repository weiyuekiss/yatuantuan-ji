<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  audioKeepAliveState,
  canPromptPwaInstall,
  dispatchPhoneNotification,
  isFollowUpGenerating,
  isPwaInstalled,
  isProactiveGenerating,
  notificationPermission,
  persistProactiveSettings,
  pipKeepAliveState,
  proactiveSettings,
  promptInstallPwa,
  recentChatTarget,
  refreshEnvironmentStatus,
  requestAppNotificationPermission,
  resolveRecentChatTarget,
  startAudioKeepAlive,
  startPipKeepAlive,
  stopAudioKeepAlive,
  stopPipKeepAlive,
  triggerFollowUpMessage,
  triggerProactiveMessage
} from '@/stores/proactiveChat'
import { pushReplyNotice } from '@/stores/replyNotice'

const emit = defineEmits(['back', 'toast'])

const intervalPresets = [5, 15, 30, 60, 120, 180]
const followUpDelayPresets = [15, 30, 45, 60]
const followUpTriggerModes = [
  {
    id: 'smart',
    title: '智能契机（推荐）',
    desc: '角色发了问句/期待回应，或你停在对话框已读未回时才追发，普通道别离开不误触。'
  },
  {
    id: 'left_chat',
    title: '切出未回契机',
    desc: '热聊中角色刚回完消息，你直接切出聊天或切后台超过设定秒数未搭理时追发。'
  },
  {
    id: 'engaged',
    title: '热聊暂停即追发',
    desc: '只要在热聊活跃期内，角色回完消息超过设定秒数没收到新消息就追发。'
  }
]
const testingNotify = ref(false)

const permissionLabel = computed(() => {
  if (notificationPermission.value === 'granted') return '已开启'
  if (notificationPermission.value === 'denied') return '已被拒绝（请在系统设置中允许）'
  if (notificationPermission.value === 'unsupported') return '当前环境不支持'
  return '未开启'
})

const audioStateLabel = computed(() => {
  if (!proactiveSettings.keepAliveAudio) return '未开启'
  if (audioKeepAliveState.value === 'active') return '静音保活运行中'
  if (audioKeepAliveState.value === 'blocked') return '待轻触屏幕以激活音频'
  return '准备中'
})

const pipStateLabel = computed(() => {
  if (pipKeepAliveState.value === 'unsupported') return '当前浏览器不支持画中画'
  if (!proactiveSettings.keepAlivePip) return '未开启'
  if (pipKeepAliveState.value === 'active') return '画中画运行中'
  if (pipKeepAliveState.value === 'needs-gesture') return '需要点击重新打开画中画'
  return '已开启'
})

const lastTriggeredLabel = computed(() => {
  if (!proactiveSettings.lastTriggeredAt) return '暂无触发记录'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date(proactiveSettings.lastTriggeredAt))
})

function onToggleEnabled() {
  if (proactiveSettings.enabled) {
    // 刚开启时从当前时间开始计间隔，避免立即扣费触发
    if (!proactiveSettings.lastTriggeredAt || Date.now() - proactiveSettings.lastTriggeredAt >= (Number(proactiveSettings.intervalMinutes) || 30) * 60_000) {
      proactiveSettings.lastTriggeredAt = Date.now()
    }
    if (!isPwaInstalled.value) {
      emit('toast', '提示：建议先添加到主屏幕（PWA）以获得稳定提醒')
    } else if (notificationPermission.value !== 'granted') {
      emit('toast', '已开启，请记得授权手机通知弹窗')
    } else {
      emit('toast', '主动发消息已开启')
    }
  } else {
    emit('toast', '主动发消息已关闭')
  }
  void persistProactiveSettings()
}

function setIntervalPreset(minutes) {
  proactiveSettings.intervalMinutes = minutes
  void persistProactiveSettings()
}

function normalizeInterval() {
  const val = Math.round(Number(proactiveSettings.intervalMinutes) || 30)
  proactiveSettings.intervalMinutes = Math.max(1, Math.min(1440, val))
  void persistProactiveSettings()
}

function saveTimeWindow() {
  if (!proactiveSettings.startTime) proactiveSettings.startTime = '08:00'
  if (!proactiveSettings.endTime) proactiveSettings.endTime = '23:00'
  void persistProactiveSettings()
}

async function onInstallPwa() {
  const installed = await promptInstallPwa()
  refreshEnvironmentStatus()
  if (installed) {
    emit('toast', '已添加到主屏幕')
  } else {
    emit('toast', '请使用浏览器菜单中的「添加到主屏幕」')
  }
}

async function onRequestNotification() {
  const result = await requestAppNotificationPermission()
  if (result === 'granted') {
    emit('toast', '通知权限已开启')
  } else if (result === 'denied') {
    emit('toast', '通知权限被拒绝，请在浏览器或系统设置中开启')
  } else if (result === 'unsupported') {
    emit('toast', '当前浏览器不支持系统通知，建议安装为 PWA 后使用')
  } else {
    emit('toast', '尚未授权通知权限')
  }
}

async function onTestNotification() {
  if (testingNotify.value) return
  testingNotify.value = true
  try {
    if (notificationPermission.value === 'default') {
      await requestAppNotificationPermission()
    }
    const target = recentChatTarget.value || (await resolveRecentChatTarget())
    const title = target?.name || '芽团团机'
    const body = '这是一条主动消息通知测试，如果手机弹出横幅说明通知配置正常。'
    pushReplyNotice(
      {
        id: target?.id || '',
        name: title,
        color: target?.color || '#dededb',
        avatarImage: target?.avatar || ''
      },
      body
    )
    const sentOs = await dispatchPhoneNotification(title, body, {
      chatId: target?.id || '',
      icon: target?.avatar || ''
    })
    emit('toast', sentOs ? '已发送应用内弹窗与手机通知' : '已发送应用内弹窗（系统通知未授权或不受支持）')
  } finally {
    testingNotify.value = false
  }
}

async function onToggleAudioKeepAlive() {
  if (proactiveSettings.keepAliveAudio) {
    const ok = await startAudioKeepAlive()
    emit('toast', ok ? '静音保活已启动' : '已开启，轻触屏幕后生效')
  } else {
    stopAudioKeepAlive()
    emit('toast', '静音保活已关闭')
  }
  void persistProactiveSettings()
}

async function onTogglePipKeepAlive() {
  if (proactiveSettings.keepAlivePip) {
    const ok = await startPipKeepAlive()
    if (!ok) {
      if (pipKeepAliveState.value === 'unsupported') {
        proactiveSettings.keepAlivePip = false
        emit('toast', '当前设备或浏览器不支持画中画')
      } else {
        emit('toast', '画中画未启动，请重试')
      }
    } else {
      emit('toast', '画中画保活已启动')
    }
  } else {
    await stopPipKeepAlive()
    emit('toast', '画中画保活已关闭')
  }
  void persistProactiveSettings()
}

async function resumePipNow() {
  proactiveSettings.keepAlivePip = true
  const ok = await startPipKeepAlive()
  if (ok) {
    emit('toast', '画中画保活已恢复')
  } else {
    emit('toast', '未能打开画中画，请检查浏览器权限')
  }
  void persistProactiveSettings()
}

async function onTriggerNow() {
  const result = await triggerProactiveMessage({ manual: true })
  if (result.ok) {
    emit('toast', `「${result.target?.name || '角色'}」已发来新消息`)
  } else {
    emit('toast', result.message || '发送失败')
  }
}

function onToggleFollowUp() {
  void persistProactiveSettings()
  emit('toast', proactiveSettings.followUpEnabled ? '追发功能已开启（已启用防爆表保护）' : '追发功能已关闭')
}

function setFollowUpDelay(seconds) {
  proactiveSettings.followUpDelaySeconds = seconds
  void persistProactiveSettings()
}

function normalizeFollowUpDelay() {
  const val = Math.round(Number(proactiveSettings.followUpDelaySeconds) || 30)
  proactiveSettings.followUpDelaySeconds = Math.max(10, Math.min(300, val))
  void persistProactiveSettings()
}

function setFollowUpMode(mode) {
  proactiveSettings.followUpTriggerMode = mode
  void persistProactiveSettings()
}

function setFollowUpMaxPerTurn(count) {
  proactiveSettings.followUpMaxPerTurn = count
  void persistProactiveSettings()
}

function normalizeFollowUpGuards() {
  proactiveSettings.followUpActiveWindowMinutes = Math.max(
    2,
    Math.min(60, Math.round(Number(proactiveSettings.followUpActiveWindowMinutes) || 10))
  )
  proactiveSettings.followUpCooldownMinutes = Math.max(
    1,
    Math.min(60, Math.round(Number(proactiveSettings.followUpCooldownMinutes) || 3))
  )
  void persistProactiveSettings()
}

async function onTriggerFollowUpNow() {
  const result = await triggerFollowUpMessage({ manual: true })
  if (result.ok) {
    emit('toast', `「${result.target?.name || '角色'}」已追发消息`)
  } else {
    emit('toast', result.message || '追发失败')
  }
}

onMounted(() => {
  refreshEnvironmentStatus()
  void resolveRecentChatTarget()
})
</script>

<template>
  <div class="ios-subpage">
    <nav class="ios-nav">
      <button type="button" class="ios-back" aria-label="返回设置" @click="emit('back')">‹</button>
      <span class="ios-page-title">主动发消息</span>
    </nav>

    <div class="ios-main ios-group-wrap">
      <!-- PWA 与通知前提提示 -->
      <div class="proactive-banner" :class="{ 'is-ready': isPwaInstalled }">
        <div class="proactive-banner-head">
          <strong>{{ isPwaInstalled ? '已作为 PWA 应用运行' : '前提提示：请先添加 PWA 应用' }}</strong>
          <span class="proactive-badge" :class="{ ok: isPwaInstalled }">
            {{ isPwaInstalled ? 'PWA 就绪' : '浏览器模式' }}
          </span>
        </div>
        <p class="proactive-banner-text">
          需要将该应用添加到主屏幕（PWA），后台定时与手机弹窗提醒才能稳定生效。
          <template v-if="!isPwaInstalled">
            iPhone Safari 请点击「分享 → 添加到主屏幕」；Android 浏览器请点击右上角菜单「添加到主屏幕 / 安装应用」。
          </template>
        </p>
        <div v-if="canPromptPwaInstall && !isPwaInstalled" class="proactive-banner-actions">
          <button type="button" class="ios-btn-pill" @click="onInstallPwa">添加到桌面（安装 PWA）</button>
        </div>
      </div>

      <!-- 主开关与角色对象 -->
      <p class="ios-section-label">基础设置</p>
      <section class="ios-group">
        <label class="ios-row ios-row-switch">
          <span class="ios-row-text">开启主动发消息</span>
          <input
            v-model="proactiveSettings.enabled"
            type="checkbox"
            class="ios-switch"
            aria-label="开启主动发消息"
            @change="onToggleEnabled"
          />
        </label>
        <div class="ios-field proactive-target-row">
          <span>发送角色</span>
          <div class="proactive-target-info">
            <span v-if="recentChatTarget" class="proactive-target-chip">
              <img v-if="recentChatTarget.avatar" :src="recentChatTarget.avatar" alt="" class="proactive-target-avatar" />
              <span>{{ recentChatTarget.name }}</span>
            </span>
            <span v-else class="proactive-muted">暂无聊天角色</span>
          </div>
        </div>
      </section>
      <p class="ios-hint">自动选择聊天列表里最近聊过天的那位角色（不含群聊）给你发消息。</p>

      <!-- 手机提示弹窗与通知权限 -->
      <p class="ios-section-label">手机提示弹窗</p>
      <section class="ios-group">
        <div class="ios-field">
          <span>通知权限</span>
          <span class="proactive-value" :class="{ ok: notificationPermission === 'granted', warn: notificationPermission === 'denied' }">
            {{ permissionLabel }}
          </span>
        </div>
        <div v-if="notificationPermission !== 'granted' && notificationPermission !== 'unsupported'" class="ios-row" role="button" tabindex="0" @click="onRequestNotification">
          <span class="ios-row-text proactive-link">授权开启手机通知弹窗</span>
          <span class="ios-chevron" aria-hidden="true">›</span>
        </div>
        <div class="ios-row" role="button" tabindex="0" @click="onTestNotification">
          <span class="ios-row-text proactive-link">{{ testingNotify ? '正在发送测试通知…' : '发送测试提示弹窗' }}</span>
          <span class="ios-chevron" aria-hidden="true">›</span>
        </div>
      </section>
      <p class="ios-hint">开启通知权限后，角色主动发来消息时手机会弹出系统通知横幅，同时应用内也会出现消息提示卡片。</p>

      <!-- 时间间隔设置 -->
      <p class="ios-section-label">发送时间间隔（可自由调节）</p>
      <section class="ios-group">
        <div class="ios-field ios-field-long">
          <span>快捷选择</span>
          <div class="proactive-chips">
            <button
              v-for="mins in intervalPresets"
              :key="mins"
              type="button"
              class="ios-chip"
              :class="{ 'is-on': Number(proactiveSettings.intervalMinutes) === mins }"
              @click="setIntervalPreset(mins)"
            >
              {{ mins >= 60 ? `${mins / 60} 小时` : `${mins} 分钟` }}
            </button>
          </div>
        </div>
        <label class="ios-field">
          <span>自定义分钟</span>
          <input
            v-model.number="proactiveSettings.intervalMinutes"
            class="ios-input proactive-num-input"
            type="number"
            min="1"
            max="1440"
            step="1"
            placeholder="30"
            @change="normalizeInterval"
          />
          <span class="proactive-unit">分钟</span>
        </label>
      </section>

      <!-- 时间区间设置 -->
      <p class="ios-section-label">允许发送时间区间（可自由调节）</p>
      <section class="ios-group">
        <label class="ios-field">
          <span>开始时间</span>
          <input
            v-model="proactiveSettings.startTime"
            class="ios-input proactive-time-input"
            type="time"
            @change="saveTimeWindow"
          />
        </label>
        <label class="ios-field">
          <span>结束时间</span>
          <input
            v-model="proactiveSettings.endTime"
            class="ios-input proactive-time-input"
            type="time"
            @change="saveTimeWindow"
          />
        </label>
      </section>
      <p class="ios-hint">支持跨零点区间（例如设置 22:00 到 02:00）；起止时间设成相同则表示全天 24 小时均可触发。</p>

      <!-- 后台保活模式（可选） -->
      <p class="ios-section-label">本地后台保活（可选开启）</p>
      <section class="ios-group">
        <label class="ios-row ios-row-switch">
          <div class="proactive-switch-copy">
            <span class="ios-row-text">静音模式保活</span>
            <small class="proactive-sub">{{ audioStateLabel }}</small>
          </div>
          <input
            v-model="proactiveSettings.keepAliveAudio"
            type="checkbox"
            class="ios-switch"
            aria-label="开启静音模式保活"
            @change="onToggleAudioKeepAlive"
          />
        </label>
        <label class="ios-row ios-row-switch">
          <div class="proactive-switch-copy">
            <span class="ios-row-text">画中画模式保活</span>
            <small class="proactive-sub">{{ pipStateLabel }}</small>
          </div>
          <input
            v-model="proactiveSettings.keepAlivePip"
            type="checkbox"
            class="ios-switch"
            :disabled="pipKeepAliveState === 'unsupported'"
            aria-label="开启画中画模式保活"
            @change="onTogglePipKeepAlive"
          />
        </label>
        <div v-if="proactiveSettings.keepAlivePip && pipKeepAliveState === 'needs-gesture'" class="ios-row" role="button" tabindex="0" @click="resumePipNow">
          <span class="ios-row-text proactive-link">点击恢复画中画窗口</span>
          <span class="ios-chevron" aria-hidden="true">›</span>
        </div>
      </section>
      <p class="ios-hint">
        浏览器切换后台后通常会冻结定时器。可选开启「静音模式」或「画中画小窗」进行保活；如果你后续会长期挂载在服务器上，这两项也可保持关闭。
      </p>

      <!-- 立即触发测试 -->
      <div class="proactive-actions">
        <button
          type="button"
          class="ios-btn ios-btn-primary"
          :disabled="isProactiveGenerating || isFollowUpGenerating"
          @click="onTriggerNow"
        >
          {{ isProactiveGenerating ? '正在让角色发消息…' : '立即触发一次主动发消息' }}
        </button>
      </div>
      <p class="ios-hint proactive-status-hint">
        最近触发：{{ lastTriggeredLabel }}
        <template v-if="proactiveSettings.lastStatus"> · {{ proactiveSettings.lastStatus }}</template>
      </p>

      <!-- 追发功能（短时未回复追问 + 防爆表） -->
      <p class="ios-section-label">未回复追发（热聊短时追问）</p>
      <section class="ios-group">
        <label class="ios-row ios-row-switch">
          <div class="proactive-switch-copy">
            <span class="ios-row-text">开启未回复追发</span>
            <small class="proactive-sub">刚聊完约 {{ proactiveSettings.followUpDelaySeconds }} 秒没搭理时自然追发</small>
          </div>
          <input
            v-model="proactiveSettings.followUpEnabled"
            type="checkbox"
            class="ios-switch"
            aria-label="开启未回复追发"
            @change="onToggleFollowUp"
          />
        </label>
        <div class="ios-field ios-field-long">
          <span>等待秒数</span>
          <div class="proactive-chips">
            <button
              v-for="secs in followUpDelayPresets"
              :key="secs"
              type="button"
              class="ios-chip"
              :class="{ 'is-on': Number(proactiveSettings.followUpDelaySeconds) === secs }"
              @click="setFollowUpDelay(secs)"
            >
              {{ secs }} 秒
            </button>
          </div>
        </div>
        <label class="ios-field">
          <span>自定义秒数</span>
          <input
            v-model.number="proactiveSettings.followUpDelaySeconds"
            class="ios-input proactive-num-input"
            type="number"
            min="10"
            max="300"
            step="1"
            placeholder="30"
            @change="normalizeFollowUpDelay"
          />
          <span class="proactive-unit">秒</span>
        </label>
      </section>

      <p class="ios-section-label">追发契机（什么时候才触发）</p>
      <section class="ios-group">
        <button
          v-for="mode in followUpTriggerModes"
          :key="mode.id"
          type="button"
          class="ios-row proactive-mode-row"
          @click="setFollowUpMode(mode.id)"
        >
          <div class="proactive-mode-copy">
            <strong>{{ mode.title }}</strong>
            <small>{{ mode.desc }}</small>
          </div>
          <span v-if="proactiveSettings.followUpTriggerMode === mode.id" class="ios-check" aria-label="已选中">✓</span>
        </button>
      </section>

      <p class="ios-section-label">防 API 爆表护栏</p>
      <section class="ios-group">
        <div class="ios-field ios-field-long">
          <span>每轮最多追发</span>
          <div class="proactive-chips">
            <button
              v-for="count in [1, 2, 3]"
              :key="count"
              type="button"
              class="ios-chip"
              :class="{ 'is-on': Number(proactiveSettings.followUpMaxPerTurn) === count }"
              @click="setFollowUpMaxPerTurn(count)"
            >
              {{ count }} 次{{ count === 1 ? '（省流）' : '' }}
            </button>
          </div>
        </div>
        <label class="ios-field">
          <span>热聊窗口</span>
          <input
            v-model.number="proactiveSettings.followUpActiveWindowMinutes"
            class="ios-input proactive-num-input"
            type="number"
            min="2"
            max="60"
            step="1"
            @change="normalizeFollowUpGuards"
          />
          <span class="proactive-unit">分钟内</span>
        </label>
        <label class="ios-field">
          <span>追发冷却</span>
          <input
            v-model.number="proactiveSettings.followUpCooldownMinutes"
            class="ios-input proactive-num-input"
            type="number"
            min="1"
            max="60"
            step="1"
            @change="normalizeFollowUpGuards"
          />
          <span class="proactive-unit">分钟</span>
        </label>
      </section>
      <p class="ios-hint">
        追发达到「每轮最多次数」后就会立刻停止，直到你再次发消息才会重置；且仅在你最近 {{ proactiveSettings.followUpActiveWindowMinutes }} 分钟内发过消息的热聊里生效，正在打字时也会自动暂停计时，避免 API 无限刷请求。
      </p>

      <div class="proactive-actions">
        <button
          type="button"
          class="ios-btn"
          :disabled="isFollowUpGenerating || isProactiveGenerating"
          @click="onTriggerFollowUpNow"
        >
          {{ isFollowUpGenerating ? '正在生成追发消息…' : '立即测试追发一次' }}
        </button>
      </div>
      <p v-if="proactiveSettings.lastFollowUpStatus" class="ios-hint proactive-status-hint">
        追发记录：{{ proactiveSettings.lastFollowUpStatus }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.proactive-banner {
  margin-bottom: 14px;
  padding: 14px 16px;
  border-radius: 14px;
  background: #fff9ec;
  border: 1px solid #f2dfb3;
  color: #5c4514;
}
.proactive-banner.is-ready {
  background: #effaf2;
  border-color: #bfe8cb;
  color: #1e5b31;
}
.proactive-banner-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 15px;
}
.proactive-badge {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(180, 120, 0, 0.14);
  color: #8a5b00;
}
.proactive-badge.ok {
  background: rgba(52, 199, 89, 0.18);
  color: #1f7a38;
}
.proactive-banner-text {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.55;
  opacity: 0.9;
}
.proactive-banner-actions {
  margin-top: 10px;
}
.proactive-target-row {
  justify-content: space-between;
}
.proactive-target-info {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;
}
.proactive-target-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 500;
  color: #000;
}
.proactive-target-avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  object-fit: cover;
}
.proactive-muted {
  font-size: 14px;
  color: #8e8e93;
}
.proactive-value {
  flex: 1;
  text-align: right;
  font-size: 14px;
  color: #8e8e93;
}
.proactive-value.ok {
  color: #248a3d;
  font-weight: 500;
}
.proactive-value.warn {
  color: #d70015;
}
.proactive-link {
  color: #0a84ff;
}
.proactive-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.proactive-chips .ios-chip {
  background: #f2f2f7;
  color: #1c1c1e;
  box-shadow: none;
}
.proactive-chips .ios-chip.is-on {
  background: #0a84ff;
  color: #fff;
}
.proactive-num-input,
.proactive-time-input {
  text-align: right;
}
.proactive-unit {
  flex: none;
  font-size: 14px;
  color: #8e8e93;
}
.proactive-switch-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.proactive-sub {
  font-size: 12px;
  color: #8e8e93;
}
.proactive-actions {
  margin: 18px 0 6px;
}
.proactive-status-hint {
  margin-bottom: 12px;
}
.proactive-mode-row {
  align-items: flex-start;
  padding-top: 12px;
  padding-bottom: 12px;
}
.proactive-mode-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.proactive-mode-copy strong {
  font-size: 16px;
  font-weight: 500;
  color: #000;
}
.proactive-mode-copy small {
  font-size: 12px;
  line-height: 1.45;
  color: #8e8e93;
}
</style>
