<script setup>
import { computed, ref, watch } from 'vue'
import WidgetView from '@/components/widgets/WidgetView.vue'
import PhotoPickerDialog from '@/components/widgets/PhotoPickerDialog.vue'
import { dockApps, homeApps } from '@/apps'
import AppIcon from '@/components/AppIcon.vue'
import SolidAppIcon from '@/components/icons/SolidAppIcon.vue'
import BeautifyIcon from '@/components/icons/BeautifyIcon.vue'
import { WIDGET_SIZES, widgetCatalog } from '@/widgets'
import { addWidget, desktopPageCount, resetDesktop, setDesktopPageCount } from '@/stores/desktop'
import {
  theme,
  WALLPAPERS,
  ICON_STYLES,
  DESKTOP_TEXT_MODES,
  DEFAULT_DESKTOP_THEME,
  wallpaperCss,
  iconStyleVars,
  desktopTextVars,
  applyTheme,
  compressImageFile
} from '@/stores/theme'

const emit = defineEmits(['close'])

const tabs = [
  { key: 'widgets', label: '桌面小组件' },
  { key: 'themes', label: '壁纸与图标' },
  { key: 'fonts', label: '字体设置' }
]
const activeTab = ref('widgets')
const fontTargets = computed(() => dockApps)
const fontDialogOpen = ref(false)
const fontDraft = ref(theme.chatBeautifyCss || '')
const fontFileInput = ref(null)
const selectorTemplate = `/* Jy OS 聊天界面主题 CSS 参考\n * 仅使用 .chat-app 前缀；建议只调整颜色、间距、圆角、字体和边框。\n */
.chat-app { --chat-theme-bg: #f7f9f8; --chat-theme-accent: #69a77b; --chat-theme-text: #35443a; }
.chat-app .topbar { /* 聊天首页顶栏 */ }
.chat-app .back-button { /* 聊天首页返回 */ }
.chat-app .round-action { /* 聊天首页操作按钮 */ }
.chat-app .conversation-overlay { /* 对话遮罩 */ }
.chat-app .conversation-page { /* 对话页面 */ }
.chat-app .conversation-header { /* 对话顶栏 */ }
.chat-app .conversation-back { /* 对话返回按钮 */ }
.chat-app .conversation-title { /* 对话标题 */ }
.chat-app .conversation-actions { /* 顶栏操作区 */ }
.chat-app .conversation-settings { /* 顶栏更多按钮 */ }
.chat-app .message-list { /* 消息列表 */ }
.chat-app .load-older-messages { /* 加载更早消息按钮 */ }
.chat-app .chat-time-divider { /* 时间分隔 */ }
.chat-app .message-row { /* 消息行 */ }
.chat-app .message-row.me { /* 我发送的消息行 */ }
.chat-app .message-row.them { /* 对方消息行 */ }
.chat-app .tiny-avatar { /* 消息头像 */ }
.chat-app .message-content-stack { /* 消息内容容器 */ }
.chat-app .message-bubble-wrap { /* 消息气泡外层 */ }
.chat-app .message-bubble { /* 普通消息气泡 */ }
.chat-app .quoted-message { /* 引用消息 */ }
.chat-app .message-text { /* 消息正文 */ }
.chat-app .message-reaction { /* 消息反应 */ }
.chat-app .message-selection-check { /* 多选标记 */ }
.chat-app .message-timestamp { /* 消息时间 */ }
.chat-app .transfer-card { /* 转账卡片 */ }
.chat-app .transfer-icon { /* 转账图标 */ }
.chat-app .transfer-copy { /* 转账金额与状态 */ }
.chat-app .text-image-card { /* 文字图卡片 */ }
.chat-app .polaroid-photo { /* 文字图内容底板 */ }
.chat-app .special-card-label { /* 文字图标题 */ }
.chat-app .polaroid-copy { /* 文字图正文 */ }
.chat-app .polaroid-caption { /* 文字图底部说明 */ }
.chat-app .document-file-card { /* 文档卡片 */ }
.chat-app .document-file-icon { /* 文档卡片 W 标识 */ }
.chat-app .document-file-copy { /* 文档名称与说明 */ }
.chat-app .voice-message-card { /* 语音消息卡片 */ }
.chat-app .image-message-card { /* 图片消息卡片 */ }
.chat-app .character-status-card { /* 角色状态卡片 */ }
.chat-app .typing-row { /* 正在输入提示 */ }
.chat-app .reply-status { /* 回复状态提示 */ }
.chat-app .reply-error { /* 回复错误提示 */ }
.chat-app .composer { /* 底部输入区 */ }
.chat-app .quote-compose-preview { /* 回复引用预览 */ }
.chat-app .composer-input-row { /* 输入行 */ }
.chat-app .composer-tool { /* 输入区工具按钮 */ }
.chat-app .composer-add { /* 添加附件按钮 */ }
.chat-app .composer-camera { /* 图片按钮 */ }
.chat-app .composer-field { /* 输入框容器 */ }
.chat-app .composer-field input { /* 消息输入框 */ }
.chat-app .send-button { /* 发送按钮 */ }
.chat-app .composer-mic { /* 语音录制按钮 */ }
.chat-app .receive-button { /* 接听/接收按钮 */ }
.chat-app .attachment-menu { /* 附件菜单 */ }
.chat-app .attachment-menu button { /* 附件菜单按钮 */ }
.chat-app .transfer-compose-dialog { /* 转账编辑弹窗 */ }
.chat-app .text-image-dialog { /* 文字图编辑弹窗 */ }
.chat-app .polaroid-overlay { /* 文字图预览遮罩 */ }
.chat-app .polaroid-expanded { /* 展开的文字图 */ }
.chat-app button { /* 聊天页面按钮通用规则 */ }
`
const htmlTemplate = ref('<div class="bubble">{{ message }}</div>')
const htmlTemplateError = ref('')
const htmlAllowedTags = ['div', 'span', 'p', 'strong', 'em', 'small', 'br']
function validateChatHtml() {
  const source = htmlTemplate.value
  const tags = [...source.matchAll(/<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi)]
  if (/<\s*script|\son[a-z]+\s*=|javascript:|<\s*(iframe|object|embed|style|link)\b/i.test(source)) { htmlTemplateError.value = '模板包含不允许的脚本、事件或外部元素'; return false }
  const invalid = tags.find((match) => !htmlAllowedTags.includes(match[1].toLowerCase()))
  if (invalid) { htmlTemplateError.value = `不支持 <${invalid[1]}> 标签，仅允许：${htmlAllowedTags.join('、')}`; return false }
  htmlTemplateError.value = ''
  return true
}
function copySelectors() { navigator.clipboard?.writeText(selectorTemplate).then(() => showToast('已复制完整 CSS 选择器模板')).catch(() => showToast('复制失败，请检查剪贴板权限')) }
function downloadSelectors() {
  const blob = new Blob([selectorTemplate], { type: 'text/css;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a'); link.href = url; link.download = 'jy-os-chat-theme.css'; link.click(); URL.revokeObjectURL(url)
}
const fontName = (id) => theme.fonts.find((font) => font.id === id)?.name || '系统默认'
const fontFamilyFor = (id) => theme.fonts.find((font) => font.id === id)?.family || 'system-ui, sans-serif'
const chatPreviewStyle = computed(() => ({ fontFamily: fontFamilyFor(theme.fontAssignments.chat) }))
const chatBubblePreviewStyle = computed(() => ({ fontFamily: fontFamilyFor(theme.fontAssignments.chatBubble) }))
function openCssEditor() { fontDraft.value = theme.chatBeautifyCss || ''; fontDialogOpen.value = true }
function saveBeautifyCss() {
  const css = fontDraft.value.slice(0, 30000)
  const importMatch = css.match(/@import\s+url\(["']?(https:\/\/fontsapi\.zeoseven\.com\/[^"')]+)["']?\)\s*;/i)
  const familyMatch = css.match(/font-family\s*:\s*["']([^"']+)["']/i)
  theme.chatBeautifyCss = css
  if (importMatch && familyMatch) {
    const id = 'zero-planet-custom'
    if (!theme.fonts.some((font) => font.id === id)) theme.fonts.push({ id, name: familyMatch[1], family: familyMatch[1], source: importMatch[1] })
    else Object.assign(theme.fonts.find((font) => font.id === id), { name: familyMatch[1], family: familyMatch[1], source: importMatch[1] })
    theme.fontAssignments.chat = id
  }
  fontDialogOpen.value = false
  showToast('字体与聊天美化 CSS 已保存')
}
function clearBeautifyCss() { theme.chatBeautifyCss = ''; fontDraft.value = ''; showToast('已清除聊天美化 CSS') }
function importFont(e) {
  const file = e.target.files?.[0]; e.target.value = ''
  if (!file) return
  if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) { showToast('请选择 WOFF、TTF 或 OTF 字体'); return }
  const reader = new FileReader()
  reader.onerror = () => showToast('字体读取失败')
  reader.onload = () => {
    const id = `font-${Date.now()}`
    const family = `JyFont${Date.now()}`
    theme.fonts.push({ id, name: file.name, family, data: reader.result })
    theme.fontAssignments.chat = id
    showToast('字体已导入并应用到聊天')
  }
  reader.readAsDataURL(file)
}
function removeFont(font) {
  theme.fonts = theme.fonts.filter((item) => item.id !== font.id)
  for (const appId of Object.keys(theme.fontAssignments)) if (theme.fontAssignments[appId] === font.id) delete theme.fontAssignments[appId]
}
const activeSize = ref(WIDGET_SIZES[0].key)
const iconDialog = ref(null)
const iconUrl = ref('')
const iconError = ref('')
const iconFileInput = ref(null)
const customIconDraft = ref({ ...theme.customIcons })
// 可更换图标的应用：底部 Dock 的四个应用 + 主屏的待做应用
const appIconTargets = computed(() => [...dockApps, ...homeApps])
// 预览用：主屏前四个应用、Dock 四个应用，与真实桌面一致
const previewApps = computed(() => homeApps.slice(0, 4))
const previewDock = computed(() => dockApps)
const appIconPreviewStyle = (appId) => customIconDraft.value[appId] ? { backgroundImage: `url(${JSON.stringify(customIconDraft.value[appId])})` } : null

function openIconDialog(app) {
  iconDialog.value = app
  iconUrl.value = theme.customIcons?.[app.id]?.startsWith('http') ? theme.customIcons[app.id] : ''
  iconError.value = ''
}

async function onIconFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    customIconDraft.value[iconDialog.value.id] = await compressImageFile(file, 512, 0.86)
    iconDialog.value = null
  } catch {
    iconError.value = '图片读取失败，请选择其他图片'
  }
}

function saveIconUrl() {
  try {
    const url = new URL(iconUrl.value.trim())
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('invalid protocol')
    customIconDraft.value[iconDialog.value.id] = url.href
    iconDialog.value = null
  } catch {
    iconError.value = '请输入有效的 http 或 https 图片链接'
  }
}

function clearIcon() {
  delete customIconDraft.value[iconDialog.value.id]
  iconDialog.value = null
}

const currentSize = computed(() => WIDGET_SIZES.find((s) => s.key === activeSize.value))
const list = computed(() =>
  widgetCatalog.filter((w) => w.w === currentSize.value.w && w.h === currentSize.value.h)
)

function onAdd(def) {
  showToast(addWidget(def) ? `已添加「${def.name}」到桌面` : '桌面空间不足，请先移除一些小组件')
}

const draft = ref({
  wallpaper: theme.wallpaper,
  iconStyle: theme.iconStyle,
  desktopTextMode: theme.desktopTextMode,
  customImage: theme.customImage,
})

watch(
  () => theme.desktopTextMode,
  (next, prev) => {
    if (draft.value.desktopTextMode === prev) draft.value.desktopTextMode = next
  }
)

const previewStyle = computed(() => ({
  background: wallpaperCss(draft.value.wallpaper, draft.value.customImage),
  ...iconStyleVars(draft.value.iconStyle),
  ...desktopTextVars(draft.value.desktopTextMode)
}))

const isApplied = computed(
  () =>
    draft.value.wallpaper === theme.wallpaper &&
    draft.value.iconStyle === theme.iconStyle &&
    draft.value.desktopTextMode === theme.desktopTextMode &&
    draft.value.customImage === theme.customImage &&
    JSON.stringify(customIconDraft.value) === JSON.stringify(theme.customIcons || {})
)

const glyphs = [
  'M4 8h3l2-3h6l2 3h3v11H4z M12 10.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7',
  'M4 6h16v10H9l-5 4z',
  'M9 17V5l11-2v12 M9 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M20 15a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  'M4 5h16v15H4z M4 10h16 M9 3v4 M15 3v4',
  'M4 5h16v14H4z M4 15l5-5 4 4 3-3 4 4',
  'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 7v5l3 2',
  'M6 4h12v16H6z M10 17h4',
  'M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z'
]

const previewTime = (() => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
})()

function pickWallpaper(id) {
  draft.value.wallpaper = id
}
function pickIconStyle(id) {
  draft.value.iconStyle = id
}
function pickDesktopTextMode(id) {
  applyDesktopTextMode(id)
}
function applyDesktopTextMode(id) {
  draft.value.desktopTextMode = id
  theme.desktopTextMode = id
  applyTheme({
    ...draft.value,
    desktopTextMode: id,
    customIcons: { ...customIconDraft.value }
  })
  showToast(`已应用${id === 'night' ? '夜间白色' : '日间深色'}文字`)
}

const fileInput = ref(null)
function onUpload(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file || !file.type.startsWith('image/')) return
  const reader = new FileReader()
  reader.onload = () => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      draft.value.customImage = canvas.toDataURL('image/jpeg', 0.85)
      draft.value.wallpaper = 'custom'
    }
    img.src = reader.result
  }
  reader.readAsDataURL(file)
}

function onApply() {
  applyTheme({ ...draft.value, customIcons: { ...customIconDraft.value } })
  showToast('已应用到桌面')
}

// 重置桌面：恢复默认壁纸、图标样式与应用图标，并同步到草稿与当前应用
// 重置确认弹窗：先弹出，用户点击确认后才真正执行
const resetConfirmOpen = ref(false)
function onResetDesktop() {
  resetConfirmOpen.value = true
}
function confirmResetDesktop() {
  resetConfirmOpen.value = false
  performResetDesktop()
}
function performResetDesktop() {
  resetDesktop()
  applyTheme({ ...DEFAULT_DESKTOP_THEME })
  draft.value = {
    wallpaper: DEFAULT_DESKTOP_THEME.wallpaper,
    iconStyle: DEFAULT_DESKTOP_THEME.iconStyle,
    desktopTextMode: DEFAULT_DESKTOP_THEME.desktopTextMode,
    customImage: DEFAULT_DESKTOP_THEME.customImage
  }
  customIconDraft.value = {}
  showToast('桌面已重置为初始状态')
}

// ---------- 提示 ----------
const toast = ref('')
let toastTimer = null
function showToast(text) {
  toast.value = text
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 1600)
}
</script>

<template>
  <div class="beautify">
    <div class="capsule-nav-bar">
      <button class="back-pill-btn" type="button" aria-label="返回桌面" @click="emit('close')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 19l-7-7 7-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <nav class="tabs" role="tablist" aria-label="页面切换">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          :aria-selected="activeTab === t.key"
          :class="{ on: activeTab === t.key }"
          @click="activeTab = t.key"
        >
          {{ t.label }}
        </button>
      </nav>
    </div>

    <!-- 桌面小组件分区 -->
    <section v-if="activeTab === 'widgets'" class="section">
      <div class="group page-setting">
        <div>
          <h2>桌面页数</h2>
          <p>可在桌面左右边缘拖动图标或小组件切换页面</p>
        </div>
        <div class="page-count-control" role="group" aria-label="设置桌面页数">
          <button type="button" aria-label="减少桌面页数" :disabled="desktopPageCount <= 1" @click="setDesktopPageCount(desktopPageCount - 1)">−</button>
          <strong>{{ desktopPageCount }} <small>页</small></strong>
          <button type="button" aria-label="增加桌面页数" :disabled="desktopPageCount >= 5" @click="setDesktopPageCount(desktopPageCount + 1)">＋</button>
        </div>
      </div>
      <div class="sizes">
        <button
          v-for="s in WIDGET_SIZES"
          :key="s.key"
          :class="{ on: activeSize === s.key }"
          @click="activeSize = s.key"
        >
          {{ s.label }} <small>{{ s.w }}×{{ s.h }}</small>
        </button>
      </div>

      <div class="list" :class="`size-${activeSize}`">
        <article v-for="w in list" :key="w.id" class="item">
          <div class="preview" :style="{ aspectRatio: `${w.w} / ${w.h}` }">
            <WidgetView :type="w.id" />
          </div>
          <div class="meta">
            <span>{{ w.name }}</span>
            <button class="add" @click="onAdd(w)">添加</button>
          </div>
        </article>
      </div>
    </section>

    <!-- 壁纸与图标分区 -->
    <section v-if="activeTab === 'themes'" class="section theme-section">
      <div class="group">
        <h2>壁纸</h2>
        <div class="swatches">
          <button
            class="swatch upload"
            :class="{ on: draft.wallpaper === 'custom' }"
            :style="draft.customImage ? { background: wallpaperCss('custom', draft.customImage) } : null"
            aria-label="从相册选择壁纸"
            @click="draft.customImage && draft.wallpaper !== 'custom' ? pickWallpaper('custom') : fileInput.click()"
          >
            <svg v-if="!draft.customImage" viewBox="0 0 24 24"><path d="M12 6v12M6 12h12" /></svg>
          </button>
          <button
            v-for="w in WALLPAPERS"
            :key="w.id"
            class="swatch"
            :class="{ on: draft.wallpaper === w.id }"
            :style="{ background: w.css }"
            :aria-label="w.name"
            @click="pickWallpaper(w.id)"
          />
        </div>
        <div class="swatch-names">
          <span>相册</span>
          <span v-for="w in WALLPAPERS" :key="w.id">{{ w.name }}</span>
        </div>
        <input ref="fileInput" type="file" accept="image/*" hidden @change="onUpload" />
      </div>

      <div class="group">
        <h2>桌面文本颜色</h2>
        <p class="icon-help">切换桌面应用名称与透明组件的文字颜色</p>
        <div class="text-color-options" aria-label="桌面文本颜色">
          <div
            v-for="m in DESKTOP_TEXT_MODES"
            :key="m.id"
            class="text-color-option"
            @click="applyDesktopTextMode(m.id)"
          >
            <span class="text-color-badge" :class="`is-${m.id}`">Aa</span>
            <div class="text-color-copy">
              <strong>{{ m.name }}</strong>
              <small>{{ m.desc }}</small>
            </div>
            <button
              type="button"
              class="text-color-switch"
              :class="{ on: theme.desktopTextMode === m.id }"
              role="switch"
              :aria-checked="theme.desktopTextMode === m.id"
              :aria-label="theme.desktopTextMode === m.id ? `${m.name}文本已开启` : `开启${m.name}文本`"
              @click.stop="applyDesktopTextMode(m.id)"
            >
              <span class="text-color-switch-thumb" />
            </button>
          </div>
        </div>
      </div>

      <div class="group">
        <h2>应用图标</h2>
        <p class="icon-help">为美化、聊天、人物、设置分别选择自定义图标</p>
        <div class="app-icon-grid">
          <button v-for="app in appIconTargets" :key="app.id" class="app-icon-option" @click="openIconDialog(app)">
            <span class="app-icon-preview" :style="appIconPreviewStyle(app.id)">
              <component :is="app.icon" v-if="app.icon && !customIconDraft[app.id]" />
              <SolidAppIcon v-else-if="!customIconDraft[app.id]" :name="app.id" />
            </span>
            <span class="app-icon-name">{{ app.name }}</span>
            <small>点击更换</small>
          </button>
        </div>
      </div>

      <div class="theme-footer-btns">
        <button class="apply" :disabled="isApplied" @click="onApply">
          {{ isApplied ? '当前使用中' : '应用到桌面' }}
        </button>
        <button class="reset-desktop" type="button" @click="onResetDesktop">重置桌面</button>
      </div>
    </section>

    <!-- 字体设置分区 -->
    <section v-if="activeTab === 'fonts'" class="section font-section">
      <div class="group">
        <h2>各 App 全局字体</h2>
        <p class="font-help">为每个应用单独选择已导入字体；聊天预览会即时展示当前字体。</p>
        <label v-for="app in fontTargets" :key="app.id" class="font-app-row">
          <span>{{ app.name }}</span>
          <select v-model="theme.fontAssignments[app.id]">
            <option value="">系统默认</option>
            <option v-for="font in theme.fonts" :key="font.id" :value="font.id">{{ font.name }}</option>
          </select>
        </label>
      </div>
      <div class="group">
        <h2>聊天气泡内字体</h2>
        <p class="font-help">仅更改聊天消息气泡中的正文，不影响聊天页面其他文字；选择系统默认可恢复全局聊天字体。</p>
        <label class="font-app-row">
          <span>消息正文</span>
          <select v-model="theme.fontAssignments.chatBubble">
            <option value="">跟随聊天全局字体（{{ fontName(theme.fontAssignments.chat) }}）</option>
            <option v-for="font in theme.fonts" :key="font.id" :value="font.id">{{ font.name }}</option>
          </select>
        </label>
      </div>
      <div class="group">
        <h2>字体预览</h2>
        <div class="font-preview" :style="{ fontFamily: fontFamilyFor(theme.fontAssignments.chat) }"><strong>你好，世界</strong><span>The quick brown fox · 012345</span><small>当前聊天字体：{{ fontName(theme.fontAssignments.chat) }}</small></div>
      </div>
      <div class="group">
        <h2>聊天界面美化</h2>
        <p class="font-help">覆盖聊天顶栏、气泡、输入区、转账与文字图等元素。CSS 参考模板可复制或下载。</p>
        <div class="beautify-actions"><button type="button" @click="openCssEditor">编辑自定义 CSS</button></div>
        <div class="beautify-actions selector-actions"><button type="button" @click="copySelectors">复制完整选择器</button><button type="button" @click="downloadSelectors">下载 CSS模板</button></div>
        <button v-if="theme.chatBeautifyCss" class="manage-css" type="button" @click="clearBeautifyCss">移除当前聊天美化</button>
      </div>
        <div class="group">
      <h2>字体管理</h2>
        <button class="font-import" type="button" @click="fontFileInput?.click()">＋ 导入字体文件</button>
        <input ref="fontFileInput" type="file" accept=".woff,.woff2,.ttf,.otf,font/woff,font/woff2,font/ttf,font/otf" hidden @change="importFont" />
        <div v-if="theme.fonts.length" class="font-list"><div v-for="font in theme.fonts" :key="font.id"><span>{{ font.name }}</span><button type="button" @click="removeFont(font)">删除</button></div></div>
        <p v-else class="font-help">尚未导入字体。支持 WOFF、WOFF2、TTF、OTF，不限制单文件大小。</p>
      </div>
    </section>

    <div v-if="fontDialogOpen" class="css-editor-mask" @click.self="fontDialogOpen = false">
      <section class="css-editor" role="dialog" aria-modal="true" aria-label="聊天界面 CSS 编辑器">
        <header>
          <h2>聊天界面 CSS</h2>
          <button type="button" class="css-close-btn" aria-label="关闭" @click="fontDialogOpen = false">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </header>
        <p>请使用 .chat-app 作为选择器前缀，样式仅用于聊天界面。</p>
        <textarea v-model="fontDraft" spellcheck="false" aria-label="自定义聊天 CSS" placeholder=".chat-app {\n  font-family: sans-serif;\n}"></textarea>
        <footer><button type="button" @click="fontDialogOpen = false">取消</button><button type="button" @click="saveBeautifyCss">保存并应用</button></footer>
      </section>
    </div>

    <div v-if="iconDialog" class="icon-dialog-mask" @click.self="iconDialog = null">
      <section class="icon-dialog" role="dialog" aria-modal="true" :aria-label="`更换${iconDialog.name}图标`">
        <header>
          <h2>更换{{ iconDialog.name }}图标</h2>
          <button type="button" class="icon-close-btn" aria-label="关闭" @click="iconDialog = null">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </header>
        <button type="button" class="album-pick" @click="iconFileInput?.click()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3" ry="3"></rect>
            <circle cx="8.5" cy="8.5" r="1.5"></circle>
            <polyline points="21 15 16 10 5 21"></polyline>
          </svg>
          <span>从手机相册选择图片</span>
        </button>
        <input ref="iconFileInput" type="file" accept="image/*" hidden @change="onIconFile" />
        <div class="url-row"><input v-model="iconUrl" type="url" inputmode="url" placeholder="https://example.com/icon.jpg" /><button type="button" @click="saveIconUrl">使用链接</button></div>
        <p v-if="iconError" class="icon-error" role="alert">{{ iconError }}</p>
        <footer><button type="button" class="clear-icon" @click="clearIcon">恢复默认</button><button type="button" class="cancel-btn" @click="iconDialog = null">取消</button></footer>
      </section>
    </div>
    <transition name="fade">
      <div v-if="toast" class="toast" role="status">{{ toast }}</div>
    </transition>

    <div v-if="resetConfirmOpen" class="reset-confirm-mask" @click.self="resetConfirmOpen = false">
      <section class="reset-confirm" role="alertdialog" aria-modal="true" aria-labelledby="reset-confirm-title" aria-describedby="reset-confirm-desc">
        <h2 id="reset-confirm-title">重置桌面</h2>
        <p id="reset-confirm-desc">小组件、应用位置、桌面页数、壁纸和应用图标都会恢复为初始状态。此操作无法撤销。</p>
        <div class="reset-confirm-actions">
          <button type="button" class="reset-confirm-cancel" @click="resetConfirmOpen = false">取消</button>
          <button type="button" class="reset-confirm-ok" @click="confirmResetDesktop">重置</button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* iOS 26 风格：主色白，强调色 iOS 绿 #34c759 */
.beautify {
  --ios-green: #34c759;
  --ios-green-soft: rgba(52, 199, 89, 0.12);
  --ios-label: #1c1c1e;
  --ios-secondary: #8e8e93;
  --ios-tertiary: #c7c7cc;
  --ios-separator: #e5e5ea;
  --ios-fill: #f2f2f7;
  position: fixed;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  background: transparent;
  color: var(--ios-label);
  padding-top: env(safe-area-inset-top);
  font-size: 15px;
}

.capsule-nav-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px 8px;
  background: transparent;
  flex: none;
}

.back-pill-btn {
  width: 36px;
  height: 36px;
  flex: none;
  border: none;
  border-radius: 50%;
  background: rgba(238, 239, 241, 0.92);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  color: var(--ios-label, #1c1c1e);
  display: grid;
  place-items: center;
  box-shadow: none;
  cursor: pointer;
  transition: opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.back-pill-btn:active {
  opacity: 0.65;
}

.back-pill-btn svg {
  width: 18px;
  height: 18px;
}

.tabs {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: none;
  border-radius: 999px;
  background: rgba(238, 239, 241, 0.92);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: none;
}

.tabs button {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 6px;
  border: none;
  border-radius: 999px;
  background: transparent;
  box-shadow: none;
  color: var(--ios-secondary, #8e8e93);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
  -webkit-tap-highlight-color: transparent;
  white-space: nowrap;
}

.tabs button.on {
  background: transparent !important;
  color: var(--ios-label, #1c1c1e);
  font-weight: 700;
  border: none;
  box-shadow: none;
}

.section {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px 40px;
  background: #ffffff;
  border-radius: 20px 20px 0 0;
}

.page-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 2px 10px;
  margin: 0 0 12px;
  border-radius: 0;
  background: transparent;
  border-bottom: none;
}
.page-setting h2 {
  margin: 0 0 2px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ios-label);
}
.page-setting p {
  margin: 0;
  color: var(--ios-secondary);
  font-size: 11px;
  line-height: 1.4;
}
.page-count-control {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.page-count-control button {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 50%;
  color: var(--ios-label);
  background: #eeeff1;
  font-size: 14px;
  line-height: 1;
  box-shadow: none;
  cursor: pointer;
}
.page-count-control button:disabled {
  opacity: 0.35;
  cursor: default;
}
.page-count-control strong {
  min-width: 24px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.page-count-control small {
  color: var(--ios-secondary);
  font-size: 10px;
  font-weight: 400;
}

.sizes {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}
.sizes button {
  border: 0;
  background: #eeeff1;
  color: var(--ios-secondary);
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}
.sizes button small {
  font-size: 10px;
  color: var(--ios-secondary);
  opacity: 0.8;
}
.sizes button.on {
  background: var(--ios-label, #1c1c1e);
  color: #ffffff;
  font-weight: 600;
}
.sizes button.on small {
  color: rgba(255, 255, 255, 0.85);
}

.list {
  display: grid;
  gap: 12px 10px;
}
.list.size-2x2 {
  grid-template-columns: 1fr 1fr;
}
.item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.preview {
  width: 100%;
  border-radius: 16px;
  background: transparent;
  padding: 0;
  box-shadow: none;
  overflow: hidden;
}
.meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
  font-size: 11px;
  color: var(--ios-label);
}
.meta span {
  font-size: 11px;
  font-weight: 500;
  color: var(--ios-label);
}
.add {
  border: 0;
  background: #eeeff1;
  color: var(--ios-label);
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.add:active {
  opacity: 0.7;
}

.theme-section {
  padding-top: 4px;
}
.group {
  margin-bottom: 18px;
}
.group h2 {
  font-size: 12px;
  font-weight: 600;
  color: var(--ios-secondary, #8e8e93);
  margin-bottom: 8px;
  padding: 0 2px;
  letter-spacing: 0.02em;
}

.swatches,
.swatch-names {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 7px;
}
.swatch {
  aspect-ratio: 1;
  border-radius: 50%;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  cursor: pointer;
  position: relative;
  display: grid;
  place-items: center;
  transition: transform 0.15s ease;
}
.swatch.on {
  box-shadow: 0 0 0 1.5px #ffffff, 0 0 0 3px #18181b;
}
.swatch:active {
  transform: scale(0.92);
}
.swatch.upload {
  background: #ffffff;
  border-style: dashed;
  border-color: rgba(0, 0, 0, 0.16);
}
.swatch.upload svg {
  width: 42%;
  fill: none;
  stroke: var(--ios-secondary, #8e8e93);
  stroke-width: 1.8;
  stroke-linecap: round;
}
.swatch-names {
  margin-top: 4px;
  font-size: 9px;
  color: var(--ios-secondary, #8e8e93);
  text-align: center;
  white-space: nowrap;
}

.icon-help {
  margin: 0 0 8px;
  color: var(--ios-secondary, #8e8e93);
  font-size: 11px;
  line-height: 1.4;
}
.text-color-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.text-color-option {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 3px 0;
  border: 0;
  background: transparent;
  color: var(--ios-label, #1c1c1e);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: opacity 0.15s ease;
  user-select: none;
}
.text-color-option:active {
  opacity: 0.75;
}
.text-color-badge {
  flex: none;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 9px;
  display: grid;
  place-items: center;
  font-size: 13px;
  font-weight: 600;
  box-shadow: none;
}
.text-color-badge.is-day {
  background: #ffffff;
  color: #1c1c1e;
  border: 0.5px solid rgba(0, 0, 0, 0.1);
  box-shadow: none;
}
.text-color-badge.is-night {
  background: #1c1c1e;
  color: #ffffff;
  box-shadow: none;
}
.text-color-copy {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 2px;
}
.text-color-copy strong {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ios-label, #1c1c1e);
}
.text-color-copy small {
  font-size: 10px;
  color: var(--ios-secondary, #8e8e93);
  line-height: 1.3;
}
.text-color-switch {
  position: relative;
  flex: none;
  width: 40px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: #e9e9ea;
  box-shadow: none;
  outline: none;
  cursor: pointer;
  transition: background 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}
.text-color-switch.on {
  background: #ffb6c1; /* 浅粉色开关开启状态 */
}
.text-color-switch-thumb {
  position: absolute;
  top: 2.5px;
  left: 2.5px;
  width: 19px;
  height: 19px;
  border: 0;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  outline: none;
  transition: transform 0.2s ease;
}
.text-color-switch.on .text-color-switch-thumb {
  transform: translateX(16px);
}

/* 应用图标：去除灰色卡片样式，纯净紧凑 4 列展示 */
.app-icon-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.app-icon-option {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 4px 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--ios-label, #1c1c1e);
  font: inherit;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.app-icon-option:active {
  opacity: 0.7;
}
.app-icon-preview {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 22%;
  background-position: center;
  background-size: cover;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.app-icon-preview :deep(svg) {
  width: 100%;
  height: 100%;
}
.app-icon-name {
  font-size: 11px;
  font-weight: 500;
  color: var(--ios-label, #1c1c1e);
}
.app-icon-option small {
  color: var(--ios-secondary, #8e8e93);
  font-size: 9.5px;
}

.theme-footer-btns {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 22px;
  padding-bottom: 20px;
}
.apply {
  width: 100%;
  height: 38px;
  border: none;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 500;
  background: #27272a;
  color: #ffffff;
  cursor: pointer;
  box-shadow: none;
  transition: opacity 0.2s ease, background 0.2s ease;
}
.apply:active {
  opacity: 0.8;
}
.apply:disabled {
  background: #f4f4f6;
  color: #a1a1aa;
  cursor: default;
}
.reset-desktop {
  width: 100%;
  height: 34px;
  border: 0;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  background: transparent;
  color: #e11d48;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.reset-desktop:active {
  opacity: 0.6;
}

/* 重置确认弹窗：iOS 26 风格，白色毛玻璃卡片，两按钮以细线分隔 */
.reset-confirm-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.22);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  animation: reset-fade 0.2s ease;
}
.reset-confirm {
  width: min(100%, 300px);
  overflow: hidden;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.94);
  -webkit-backdrop-filter: saturate(180%) blur(24px);
  backdrop-filter: saturate(180%) blur(24px);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.18);
  text-align: center;
  animation: reset-pop 0.26s cubic-bezier(0.22, 0.8, 0.3, 1);
}
.reset-confirm h2 {
  margin: 0;
  padding: 22px 20px 6px;
  color: var(--ios-label);
  font-size: 17px;
  font-weight: 600;
}
.reset-confirm p {
  margin: 0;
  padding: 0 20px 20px;
  color: var(--ios-secondary);
  font-size: 13px;
  line-height: 1.45;
}
.reset-confirm-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-top: 0.5px solid var(--ios-separator);
}
.reset-confirm-actions button {
  min-height: 50px;
  border: 0;
  background: transparent;
  font-size: 17px;
  cursor: pointer;
  transition: background 0.15s ease;
}
.reset-confirm-actions button:active {
  background: var(--ios-fill);
}
.reset-confirm-cancel {
  color: var(--ios-green);
  font-weight: 400;
}
.reset-confirm-ok {
  color: #ff3b30;
  font-weight: 600;
  border-left: 0.5px solid var(--ios-separator);
}
@keyframes reset-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes reset-pop {
  from { opacity: 0; transform: scale(0.94); }
  to { opacity: 1; transform: scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .reset-confirm-mask,
  .reset-confirm { animation: none; }
}

.font-section {
  padding: 14px 16px calc(40px + env(safe-area-inset-bottom));
  background: #ffffff;
}
.font-section .group {
  margin: 0 0 20px;
  padding: 0;
  border-radius: 0;
  background: transparent;
}
.font-section .group h2 {
  margin: 0 0 4px;
  padding: 0;
  color: var(--ios-label);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.font-help {
  margin: 0 0 10px;
  color: var(--ios-secondary);
  font-size: 11px;
  line-height: 1.45;
}
.font-app-row {
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-top: none;
  margin-bottom: 2px;
  color: var(--ios-label);
  font-size: 12.5px;
}
.font-app-row select {
  max-width: 58%;
  min-width: 110px;
  height: 30px;
  padding: 0 24px 0 10px;
  border: 0;
  border-radius: 999px;
  outline: 0;
  background: #f4f4f6;
  color: #27272a;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease;
}
.font-app-row select:focus {
  background: #ececef;
  box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.12);
}
.font-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 2px 0;
  border-radius: 0;
  background: transparent;
  border: none;
  color: var(--ios-label);
}
.font-preview strong {
  font-size: 15px;
  font-weight: 600;
}
.font-preview span {
  font-size: 11px;
  color: var(--ios-secondary);
}
.font-preview small {
  color: var(--ios-secondary);
  font-size: 10px;
}
.beautify-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0;
}
.beautify-actions button,
.font-import {
  height: 30px;
  min-height: 30px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: #f4f4f6;
  color: #27272a;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, opacity 0.15s ease;
  box-shadow: none;
}
.beautify-actions button:hover,
.font-import:hover {
  background: #ececef;
}
.beautify-actions button:active,
.font-import:active {
  background: #e2e2e6;
  opacity: 0.85;
}
.font-import {
  width: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 4px 0 8px;
}
.manage-css {
  height: 30px;
  min-height: 30px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: #f4f4f6;
  color: #ef4444;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  margin-top: 8px;
  transition: background 0.15s ease;
}
.manage-css:hover {
  background: #fee2e2;
}
.manage-css:active {
  background: #fecaca;
}
.font-list {
  display: flex;
  flex-direction: column;
}
.font-list > div {
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: none;
  margin-bottom: 2px;
  color: var(--ios-label);
  font-size: 12.5px;
}
.font-list button {
  height: 26px;
  min-height: 26px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: #f4f4f6;
  color: #ef4444;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease;
}
.font-list button:hover {
  background: #fee2e2;
}
.font-list button:active {
  background: #fecaca;
}

.css-editor-mask {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.16);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
}
.icon-dialog-mask {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.16);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
}
.css-editor {
  width: min(720px, 100%);
  height: min(84dvh, 760px);
  display: flex;
  flex-direction: column;
  padding: 20px 22px 18px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.82);
  -webkit-backdrop-filter: blur(32px) saturate(180%);
  backdrop-filter: blur(32px) saturate(180%);
  border: 0;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.03);
}
.css-editor header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0 4px;
  border-bottom: 0;
}
.css-editor header h2 {
  margin: 0;
  color: #1c1c1e;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.css-close-btn {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.04);
  color: #8e8e93;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}
.css-close-btn:hover {
  background: rgba(0, 0, 0, 0.08);
  color: #1c1c1e;
}
.css-close-btn:active {
  transform: scale(0.94);
}
.css-editor > p {
  margin: 2px 0 12px;
  color: #8e8e93;
  font-size: 11.5px;
  line-height: 1.45;
}
.css-editor textarea {
  flex: 1;
  min-height: 0;
  resize: none;
  padding: 14px 16px;
  border: 0;
  border-radius: 16px;
  outline: 0;
  background: rgba(244, 244, 246, 0.72);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  color: #1c1c1e;
  font: 12.5px/1.7 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  tab-size: 2;
  transition: all 0.15s ease;
}
.css-editor textarea:focus {
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.08);
}
.css-editor footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 14px;
  border-top: 0;
}
.css-editor footer button {
  min-height: 32px;
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: #f4f4f6;
  color: #27272a;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, opacity 0.15s ease;
}
.css-editor footer button:hover {
  background: #ececef;
}
.css-editor footer button:last-child {
  background: #27272a;
  color: #ffffff;
  font-weight: 500;
}
.css-editor footer button:last-child:hover {
  opacity: 0.9;
}

.icon-dialog {
  width: min(100%, 360px);
  padding: 20px 20px 18px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.85);
  -webkit-backdrop-filter: blur(32px) saturate(180%);
  backdrop-filter: blur(32px) saturate(180%);
  border: 0;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.03);
}
.icon-dialog header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.icon-dialog header h2 {
  margin: 0;
  color: #1c1c1e;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.icon-close-btn {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.04);
  color: #8e8e93;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}
.icon-close-btn:hover {
  background: rgba(0, 0, 0, 0.08);
  color: #1c1c1e;
}
.icon-close-btn:active {
  transform: scale(0.94);
}
.album-pick {
  width: 100%;
  height: 40px;
  min-height: 40px;
  border: 0;
  border-radius: 999px;
  background: #f4f4f6;
  color: #27272a;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.12s ease;
}
.album-pick:hover {
  background: #ececef;
}
.album-pick:active {
  transform: scale(0.98);
}
.url-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.url-row input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: rgba(244, 244, 246, 0.85);
  color: #1c1c1e;
  font-size: 12.5px;
  outline: 0;
  transition: all 0.15s ease;
}
.url-row input:focus {
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.08);
}
.url-row input::placeholder {
  color: #a1a1aa;
  font-size: 12px;
}
.url-row button {
  flex: none;
  height: 36px;
  padding: 0 15px;
  border: 0;
  border-radius: 999px;
  background: #f4f4f6;
  color: #27272a;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease;
}
.url-row button:hover {
  background: #ececef;
}
.url-row button:active {
  transform: scale(0.96);
}
.icon-error {
  margin-top: 8px;
  color: #ef4444;
  font-size: 11.5px;
}
.icon-dialog footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
}
.icon-dialog footer button {
  min-height: 32px;
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, opacity 0.15s ease;
}
.icon-dialog footer .clear-icon {
  background: rgba(239, 68, 68, 0.08);
  color: #ef4444;
}
.icon-dialog footer .clear-icon:hover {
  background: rgba(239, 68, 68, 0.14);
}
.icon-dialog footer .cancel-btn {
  background: #f4f4f6;
  color: #666666;
}
.icon-dialog footer .cancel-btn:hover {
  background: #ececef;
  color: #1c1c1e;
}

.toast {
  position: fixed;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + 40px);
  transform: translateX(-50%);
  padding: 10px 18px;
  border-radius: 999px;
  background: rgba(28, 28, 30, 0.88);
  color: #ffffff;
  font-size: 14px;
  white-space: nowrap;
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 420px) {
  .font-section { padding-right: 14px; padding-left: 14px; }
  .font-section .group { padding: 0; }
  .css-editor { height: calc(100dvh - 32px); padding: 16px; border-radius: 24px; }
}

/* 统一调整为常规手机应用字号 */
.tabs button {
  height: 36px;
  font-size: 14.5px;
}
.page-setting h2,
.group h2,
.font-section .group h2,
.text-color-copy strong,
.font-app-row,
.font-list > div {
  font-size: 15px;
}
.page-setting p,
.icon-help,
.font-help,
.text-color-copy small,
.font-preview span,
.css-editor > p {
  font-size: 13px;
}
.page-count-control button {
  width: 28px;
  height: 28px;
  font-size: 16px;
}
.page-count-control strong {
  font-size: 15px;
}
.page-count-control small,
.sizes button small,
.font-preview small,
.app-icon-option small {
  font-size: 12px;
}
.sizes button,
.meta,
.meta span,
.add,
.app-icon-name,
.beautify-actions button,
.font-import,
.manage-css,
.font-list button,
.font-app-row select {
  font-size: 13.5px;
}
.sizes button {
  padding: 6px 12px;
}
.add {
  padding: 5px 12px;
}
.swatch-names {
  font-size: 11px;
}
.apply {
  height: 44px;
  font-size: 15px;
}
.reset-desktop {
  height: 40px;
  font-size: 14px;
}
.font-app-row,
.font-list > div {
  min-height: 44px;
}
.font-app-row select {
  height: 34px;
}
.font-preview strong,
.css-editor header h2,
.icon-dialog header h2 {
  font-size: 17px;
}
.beautify-actions button,
.font-import,
.manage-css {
  height: 36px;
  min-height: 36px;
}
.font-list button {
  height: 32px;
  min-height: 32px;
}
.css-editor textarea {
  font-size: 14px;
}
.album-pick {
  height: 44px;
  min-height: 44px;
  font-size: 15px;
}
.url-row input,
.url-row button,
.css-editor footer button,
.icon-dialog footer button {
  height: 38px;
  min-height: 38px;
  font-size: 14px;
}
.url-row input::placeholder,
.icon-error {
  font-size: 13px;
}
</style>
