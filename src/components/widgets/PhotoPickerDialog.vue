<script setup>
// 图片/文案/日期设置弹窗：浅灰白无阴影圆角胶囊按钮，简约自然高颜值
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  // 当前已设置的内容（url 或 dataURL 或文字/日期）
  modelValue: { type: String, default: '' },
  title: { type: String, default: '设置内容' },
  eyebrow: { type: String, default: '' },
  kind: { type: String, default: 'image' },
  placeholder: { type: String, default: '输入内容' }
})
const emit = defineEmits(['save', 'close'])

const tab = ref('album') // 'album' | 'url'
const dateInput = ref(/^\d{4}-\d{2}-\d{2}$/.test(props.modelValue) ? props.modelValue : '')
const textInput = ref(props.modelValue)
const urlInput = ref(props.modelValue.startsWith('http') ? props.modelValue : '')
const albumImage = ref(props.modelValue.startsWith('data:') ? props.modelValue : '')
const loading = ref(false)
const error = ref('')
const previewFailed = ref(false)
const fileEl = ref(null)

// 只允许 http(s) 链接
const validUrl = computed(() => {
  try {
    const u = new URL(urlInput.value.trim())
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : ''
  } catch {
    return ''
  }
})

const preview = computed(() => (tab.value === 'url' ? validUrl.value : albumImage.value))
const canSave = computed(() => props.kind === 'date' ? !!dateInput.value : props.kind === 'text' ? !!textInput.value.trim() : !!preview.value && !previewFailed.value && !loading.value)

watch([tab, validUrl], () => {
  previewFailed.value = false
  error.value = ''
})

function pickFile() {
  fileEl.value?.click()
}

// 读取相册图片并压缩
async function onFileChange(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    error.value = '请选择图片文件'
    return
  }
  loading.value = true
  error.value = ''
  try {
    albumImage.value = await compressImage(file, 1080, 0.85)
    previewFailed.value = false
  } catch {
    error.value = '图片读取失败，请换一张'
  } finally {
    loading.value = false
  }
}

function compressImage(file, maxSide, quality) {
  return new Promise((resolve, reject) => {
    const src = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(src)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(src)
      reject(new Error('load failed'))
    }
    img.src = src
  })
}

function onPreviewError() {
  previewFailed.value = true
  if (tab.value === 'url') error.value = '图片加载失败，请检查链接'
}

function save() {
  if (props.kind === 'date') {
    if (canSave.value) emit('save', dateInput.value)
    return
  }
  if (props.kind === 'text') {
    if (canSave.value) emit('save', textInput.value.trim())
    return
  }
  if (canSave.value) emit('save', preview.value)
}

function clearPhoto() {
  emit('save', '')
}

function onKey(e) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="mask" @click.self="emit('close')">
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pp-title">
        <header class="head">
          <h2 id="pp-title">{{ props.title }}</h2>
          <button class="close" aria-label="关闭" @click="emit('close')">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        <!-- 预览区 -->
        <div class="preview-card">
          <div v-if="props.kind === 'date'" class="preview-date">
            <template v-if="dateInput">
              <span class="preview-date-num">{{ dateInput }}</span>
            </template>
            <template v-else>请选择日期</template>
          </div>
          <div v-else-if="props.kind === 'text'" class="preview-text">{{ textInput || '输入文案预览' }}</div>
          <div v-else class="preview-photo">
            <img v-if="preview && !previewFailed" :src="preview" alt="照片预览" @error="onPreviewError" />
            <span v-else-if="loading" class="hint">读取中…</span>
            <span v-else class="hint">尚未选择照片</span>
          </div>
        </div>

        <div v-if="props.kind === 'date'" class="pane">
          <label class="field">
            <span class="sr-only">选择日期</span>
            <input v-model="dateInput" type="date" />
          </label>
        </div>
        <div v-else-if="props.kind === 'text'" class="pane">
          <label class="field">
            <span class="sr-only">输入文案</span>
            <textarea v-model="textInput" rows="3" maxlength="160" :placeholder="props.placeholder" @keydown.ctrl.enter="save" @keydown.meta.enter="save" />
          </label>
        </div>

        <!-- 来源切换：浅灰白胶囊 -->
        <div v-else class="tabs" role="tablist">
          <button role="tab" :aria-selected="tab === 'album'" :class="{ on: tab === 'album' }" @click="tab = 'album'">相册选择</button>
          <button role="tab" :aria-selected="tab === 'url'" :class="{ on: tab === 'url' }" @click="tab = 'url'">网络链接</button>
        </div>

        <div v-if="props.kind !== 'date' && tab === 'album'" class="pane">
          <button class="pick capsule-btn" @click="pickFile">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
            <span>{{ albumImage ? '重新选择相册图片' : '从手机相册选取' }}</span>
          </button>
          <input ref="fileEl" type="file" accept="image/*" hidden @change="onFileChange" />
        </div>

        <div v-else-if="props.kind !== 'date'" class="pane">
          <label class="field">
            <span class="sr-only">图片链接</span>
            <input
              v-model="urlInput"
              type="url"
              inputmode="url"
              placeholder="粘贴图片链接 (https://...)"
              autocomplete="off"
              @keydown.enter="save"
            />
          </label>
        </div>

        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <footer class="actions">
          <button v-if="modelValue" class="capsule-btn remove-btn" @click="clearPhoto">清除</button>
          <span class="spacer" />
          <button class="capsule-btn cancel-btn" @click="emit('close')">取消</button>
          <button class="capsule-btn save-btn" :disabled="!canSave" @click="save">保存</button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.22);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  animation: fade 0.2s ease;
}
.sheet {
  width: 100%;
  max-width: 400px;
  margin: 0 12px 14px;
  padding: 22px 20px 18px;
  border-radius: 28px;
  background: #ffffff;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.08);
  border: 1px solid rgba(0, 0, 0, 0.04);
  color: #18181b;
  animation: rise 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
}
@media (min-height: 640px) {
  .mask { align-items: center; }
}

.head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
.head h2 {
  font-size: 16px;
  font-weight: 500;
  color: #18181b;
  letter-spacing: 0.02em;
}
.close {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: #f4f4f6;
  color: #71717a;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.16s, color 0.16s;
}
.close:hover {
  background: #ececf0;
  color: #18181b;
}
.close svg {
  width: 13px;
  height: 13px;
}

/* 预览区：清新极简 */
.preview-card {
  width: 66%;
  margin: 0 auto 16px;
  padding: 8px;
  background: #f7f7f9;
  border-radius: 20px;
  border: 1px solid rgba(0, 0, 0, 0.03);
}
.preview-date {
  padding: 24px 8px;
  text-align: center;
  color: #27272a;
  font-size: 14px;
}
.preview-date-num {
  font-size: 17px;
  font-weight: 500;
  letter-spacing: 0.04em;
}
.preview-text {
  padding: 16px 12px;
  min-height: 80px;
  display: grid;
  place-items: center;
  text-align: center;
  overflow-wrap: anywhere;
  color: #27272a;
  font-size: 14px;
  line-height: 1.5;
}
.preview-photo {
  aspect-ratio: 1;
  border-radius: 14px;
  overflow: hidden;
  background: #eeeff2;
  display: grid;
  place-items: center;
}
.preview-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hint {
  font-size: 13px;
  color: #8e8e93;
}

/* 切换标签栏：浅灰白无阴影圆角胶囊 */
.tabs {
  display: flex;
  padding: 3px;
  margin-bottom: 14px;
  border-radius: 999px;
  background: #f4f4f6;
}
.tabs button {
  flex: 1;
  border: none;
  background: transparent;
  padding: 7px 0;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 400;
  color: #71717a;
  cursor: pointer;
  transition: all 0.16s ease;
}
.tabs button.on {
  background: #ffffff;
  color: #18181b;
  font-weight: 500;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}

.pane {
  min-height: 46px;
}

/* 选择按钮：浅灰白无阴影胶囊按钮 */
.pick {
  width: 100%;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: none;
  border-radius: 999px;
  background: #f4f4f6;
  color: #27272a;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.16s ease;
}
.pick:hover, .pick:active {
  background: #ececf0;
}
.pick svg {
  width: 17px;
  height: 17px;
  stroke: #52525b;
}

.field input {
  width: 100%;
  height: 46px;
  padding: 0 18px;
  border: none;
  border-radius: 999px;
  background: #f4f4f6;
  color: #18181b;
  font-size: 14px;
  outline: none;
  box-shadow: none;
}
.field textarea {
  width: 100%;
  min-height: 88px;
  padding: 14px 18px;
  resize: vertical;
  border: none;
  border-radius: 18px;
  background: #f4f4f6;
  color: #18181b;
  font: inherit;
  font-size: 14px;
  line-height: 1.5;
  outline: none;
  box-shadow: none;
  -webkit-user-select: text;
  user-select: text;
}
.field input::placeholder, .field textarea::placeholder {
  color: #a1a1aa;
}
.field input:focus, .field textarea:focus {
  background: #f0f0f3;
}

.error {
  margin-top: 10px;
  font-size: 12px;
  color: #e11d48;
  text-align: center;
}

/* 底部操作按钮栏：纯圆角胶囊 */
.actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
}
.spacer {
  flex: 1;
}
.capsule-btn {
  height: 38px;
  padding: 0 18px;
  border-radius: 999px;
  border: none;
  box-shadow: none;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.cancel-btn {
  background: #f4f4f6;
  color: #71717a;
}
.cancel-btn:hover, .cancel-btn:active {
  background: #ececf0;
  color: #18181b;
}
.remove-btn {
  background: #f4f4f6;
  color: #a1a1aa;
}
.remove-btn:hover, .remove-btn:active {
  background: #ececf0;
  color: #e11d48;
}
.save-btn {
  background: #27272a;
  color: #ffffff;
}
.save-btn:hover:not(:disabled) {
  background: #18181b;
}
.save-btn:disabled {
  background: #f4f4f6;
  color: #d4d4d8;
  cursor: not-allowed;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

@keyframes fade {
  from { opacity: 0; }
}
@keyframes rise {
  from { opacity: 0; transform: translateY(18px); }
}
</style>
