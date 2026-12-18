<script setup>
// 世界面板：新建、编辑、删除世界；设置角色之间的认识关系（单向 / 双向）。
// 由人物页打开，关闭时回到贴纸墙。
import { computed, ref } from 'vue'
import { ChevronLeft, Plus } from 'lucide-vue-next'
import { worldData, saveWorld, deleteWorld, setRelation } from '@/stores/worlds'

const props = defineProps({
  // 所有角色（来自 jyos_characters）
  characters: { type: Array, default: () => [] }
})
const emit = defineEmits(['close', 'changed'])

const selectedWorldId = ref('')
const draft = ref({ id: '', name: '', setting: '' })
const error = ref('')
const confirmDeleteId = ref('')

const selectedWorld = computed(() => worldData.worlds.find((w) => w.id === selectedWorldId.value) || null)
const membersOfSelected = computed(() => props.characters.filter((c) => c.worldId === selectedWorldId.value))
const unassigned = computed(() => props.characters.filter((c) => !c.worldId || !worldData.worlds.some((w) => w.id === c.worldId)))

// 关系编辑：从 fromId 到 toId 的认识方式
function relationBetween(fromId, toId) {
  const forward = worldData.relations.find((r) => r.from === fromId && r.to === toId)
  if (!forward) return 'none'
  const back = worldData.relations.find((r) => r.from === toId && r.to === fromId)
  return forward.mode === 'both' || (back && back.mode === 'both') ? 'both' : 'one'
}

function selectWorld(id) {
  selectedWorldId.value = id
  const w = worldData.worlds.find((x) => x.id === id)
  draft.value = w ? { ...w } : { id: '', name: '', setting: '' }
  error.value = ''
}

function startNew() {
  selectedWorldId.value = ''
  draft.value = { id: '', name: '', setting: '' }
  error.value = ''
}

async function save() {
  error.value = ''
  try {
    const saved = await saveWorld(draft.value)
    selectWorld(saved.id)
    emit('changed')
  } catch (e) {
    error.value = e.message
  }
}

async function removeWorld(id) {
  await deleteWorld(id)
  confirmDeleteId.value = ''
  startNew()
  emit('changed')
}

// 把角色加入或移出当前世界（写入角色的 worldId，由父组件保存角色）
function toggleMember(character) {
  const inWorld = character.worldId === selectedWorldId.value
  character.worldId = inWorld ? '' : selectedWorldId.value
  emit('changed')
}

async function changeRelation(fromId, toId, mode) {
  await setRelation({ worldId: selectedWorldId.value, from: fromId, to: toId, mode })
  emit('changed')
}

function nameOf(id) {
  return props.characters.find((c) => c.id === id)?.name || '未命名'
}
</script>

<template>
  <div class="wa-page" role="dialog" aria-modal="true" aria-label="世界档案">
    <header class="wa-top">
      <button type="button" class="wa-icon-btn" aria-label="关闭" @click="emit('close')"><ChevronLeft :size="20" :stroke-width="1.8" /></button>
      <div class="wa-title">
        <h2>世界</h2>
      </div>
      <button type="button" class="wa-icon-btn" aria-label="新建世界" @click="startNew"><Plus :size="20" :stroke-width="1.8" /></button>
    </header>

    <div class="wa-body">
      <section class="wa-block">
        <div class="wa-block-head"><h3>世界索引</h3></div>
        <div class="wa-index">
          <button v-for="w in worldData.worlds" :key="w.id" type="button" class="wa-row" :class="{ on: w.id === selectedWorldId }" @click="selectWorld(w.id)">
            <strong>{{ w.name }}</strong>
            <em>{{ characters.filter((c) => c.worldId === w.id).length }} 人</em>
          </button>
          <button type="button" class="wa-new-pill" @click="startNew">新建世界</button>
        </div>
      </section>

      <section class="wa-block">
        <div class="wa-block-head"><h3>{{ selectedWorld ? '编辑世界' : '新建世界' }}</h3></div>
        <label class="wa-field"><span>世界名字</span><input v-model="draft.name" maxlength="40" placeholder="例如：雾港、2077 新东京" /></label>
        <label class="wa-field"><span>世界观</span><textarea v-model="draft.setting" rows="8" maxlength="2000" placeholder="这个世界的背景、规则、地点、时代……角色都会在这个设定里生活。" /></label>
        <p v-if="error" class="wa-error">{{ error }}</p>
        <div class="wa-actions">
          <button v-if="selectedWorldId" type="button" class="wa-btn wa-btn-ghost" @click="confirmDeleteId = selectedWorldId">删除世界</button>
          <button type="button" class="wa-btn" :disabled="!draft.name.trim()" @click="save">保存世界</button>
        </div>
      </section>
      <section v-if="selectedWorld" class="wa-block">
        <div class="wa-block-head"><h3>成员</h3></div>
        <p class="wa-hint">勾选属于这个世界的角色。不属于任何世界的角色不受影响。</p>
        <ul class="wa-members">
          <li v-for="c in characters" :key="c.id">
            <label :class="{ on: c.worldId === selectedWorldId }">
              <input type="checkbox" :checked="c.worldId === selectedWorldId" @change="toggleMember(c)" />
              <span class="wa-avatar" :class="{ circle: c.avatarShape === 'circle' }" aria-hidden="true">
                <img v-if="c.avatar" :src="c.avatar" alt="" draggable="false" />
                <span v-else>{{ (c.name || '？').slice(0, 1) }}</span>
              </span>
              <strong>{{ c.name || '未命名' }}</strong>
              <span class="wa-check" aria-hidden="true"></span>
            </label>
          </li>
        </ul>
      </section>

      <section v-if="selectedWorld" class="wa-block">
        <div class="wa-block-head"><h3>认识关系</h3></div>
        <p class="wa-hint">选择一个角色认识另一个角色的方式。「单向」只有前者知道后者；「双向」两人都知道对方。</p>
        <p v-if="membersOfSelected.length < 2" class="wa-hint">这个世界里至少要有两个角色，才能设定认识关系。</p>
        <div v-for="a in membersOfSelected" :key="a.id" class="wa-rel-block">
          <p class="wa-rel-name">{{ a.name }} 认识：</p>
          <div v-for="b in membersOfSelected.filter((x) => x.id !== a.id)" :key="b.id" class="wa-rel-row">
            <span>{{ b.name }}</span>
            <select :value="relationBetween(a.id, b.id)" @change="changeRelation(a.id, b.id, $event.target.value === 'none' ? null : $event.target.value)">
              <option value="none">不认识</option>
              <option value="one">单向（他知道{{ b.name }}）</option>
              <option value="both">双向（两人互相知道）</option>
            </select>
          </div>
        </div>
      </section>

      <section v-if="unassigned.length && !selectedWorld" class="wa-block">
        <div class="wa-block-head"><h3>未归属的角色</h3></div>
        <p class="wa-hint">{{ unassigned.map((c) => c.name).join('、') }}，选中一个世界后在成员里勾选即可加入。</p>
      </section>
    </div>

    <div v-if="confirmDeleteId" class="wa-mask" @click.self="confirmDeleteId = ''">
      <section class="wa-dialog" role="alertdialog" aria-modal="true" aria-labelledby="wa-del-title">
        <span class="wa-dialog-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></span>
        <h2 id="wa-del-title">删除这个世界？</h2>
        <p>角色不会被删除，只会移出这个世界，它们之间的认识关系也会清除。</p>
        <div class="wa-dialog-btns">
          <button type="button" class="wa-dialog-cancel" @click="confirmDeleteId = ''">取消</button>
          <button type="button" class="wa-dialog-ok" @click="removeWorld(confirmDeleteId)">删除</button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* 世界页：无顶部留白，无白色卡片，平面列表，成员带头像，常规手机应用字号 */
.wa-page{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;box-sizing:border-box;padding:0;background:#f4f4f6;color:#1c1c1e;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;font-size:15px;overflow:hidden}
.wa-top{flex:none;display:grid;grid-template-columns:34px 1fr 34px;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 10px) 14px 8px}
.wa-title{text-align:center}
.wa-title h2{margin:0;font-size:18px;font-weight:600;letter-spacing:.01em}
.wa-icon-btn{width:34px;height:34px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:#e8e8ed;color:#3c3c43;cursor:pointer;transition:background .2s ease}
.wa-icon-btn:hover{background:#dfdfe5}
.wa-icon-btn:active{transform:scale(.94)}
.wa-body{flex:1;min-height:0;overflow-y:auto;padding:8px 14px calc(env(safe-area-inset-bottom) + 28px);display:flex;flex-direction:column;gap:20px;scrollbar-width:none}
.wa-body::-webkit-scrollbar{display:none}
.wa-block{padding:0}
.wa-block-head{margin-bottom:10px}
.wa-block-head h3{margin:0;font-size:15px;font-weight:600;color:#3c3c43}
.wa-index{display:flex;flex-direction:column;gap:4px}
.wa-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:0 12px;border:0;border-radius:999px;background:transparent;color:#1c1c1e;text-align:left;font:inherit;cursor:pointer;transition:background .2s ease}
.wa-row:hover{background:rgba(120,124,132,.08)}
.wa-row strong{min-width:0;font-size:15px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-row em{flex:none;font-style:normal;font-size:13px;color:#8e8e93}
.wa-row.on{background:rgba(120,140,128,.16)}
.wa-new-pill{align-self:flex-start;height:36px;margin-top:6px;padding:0 16px;border:0;border-radius:999px;background:rgba(120,140,128,.16);color:#1c1c1e;font:inherit;font-size:14px;font-weight:500;cursor:pointer;transition:background .2s ease}
.wa-new-pill:hover{background:rgba(120,140,128,.24)}
.wa-field{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
.wa-field span{font-size:13px;color:#8e8e93}
.wa-field input,.wa-field textarea{box-sizing:border-box;width:100%;padding:0 14px;border:0;border-radius:999px;background:rgba(255,255,255,.78);color:#1c1c1e;font:inherit;font-size:15px;outline:0;transition:background .2s ease}
.wa-field input{height:40px}
.wa-field textarea{min-height:130px;padding:10px 14px;border-radius:16px;line-height:1.65;resize:vertical}
.wa-field input:focus,.wa-field textarea:focus{background:#fff}
.wa-page .wa-field input,.wa-page .wa-field textarea{font-size:15px!important}
.wa-field input::placeholder,.wa-field textarea::placeholder{color:#aeaeb2}
.wa-error{margin:0 0 10px;font-size:13px;color:#ff3b30}
.wa-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:6px}
.wa-btn{height:36px;padding:0 16px;border:0;border-radius:999px;background:rgba(120,140,128,.16);color:#1c1c1e;font:inherit;font-size:14px;font-weight:500;cursor:pointer;transition:background .2s ease}
.wa-btn:hover{background:rgba(120,140,128,.24)}
.wa-btn:disabled{opacity:.4;cursor:default}
.wa-btn-ghost{background:rgba(255,59,48,.08);color:#ff3b30}
.wa-btn-ghost:hover{background:rgba(255,59,48,.14)}
.wa-hint{margin:0 0 10px;font-size:13px;line-height:1.6;color:#8e8e93}
.wa-members{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.wa-members label{position:relative;display:flex;align-items:center;gap:12px;min-height:46px;padding:0 12px;border-radius:999px;cursor:pointer;transition:background .2s ease}
.wa-members label:hover{background:rgba(120,124,132,.08)}
.wa-members label.on{background:rgba(120,140,128,.16)}
.wa-members input{position:absolute;opacity:0;pointer-events:none}
.wa-avatar{flex:none;width:32px;height:32px;display:grid;place-items:center;overflow:hidden;border-radius:9px;background:#e5e5ea;color:#555860;font-size:13px;font-weight:600}
.wa-avatar.circle{border-radius:50%}
.wa-avatar img{width:100%;height:100%;object-fit:cover;display:block}
.wa-members strong{min-width:0;flex:1;font-size:15px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-check{flex:none;width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1.5px #c7c7cc;display:grid;place-items:center}
.wa-check::after{content:"";width:7px;height:7px;border-radius:50%;background:#fff;opacity:0}
.wa-members label.on .wa-check{background:#7a8f82;box-shadow:none}
.wa-members label.on .wa-check::after{opacity:1}
.wa-rel-block{margin-bottom:14px}
.wa-rel-name{margin:0 0 6px;font-size:14.5px;font-weight:600}
.wa-rel-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;padding:0 10px;margin-bottom:4px}
.wa-rel-row span{min-width:0;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-rel-row select{flex:none;font:inherit;font-size:14px;height:34px;padding:0 12px;border:0;border-radius:999px;background:rgba(255,255,255,.78);color:#1c1c1e;outline:0}
.wa-mask{position:fixed;inset:0;z-index:70;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.12);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.wa-dialog{width:min(100%,300px);box-sizing:border-box;padding:22px 20px 18px;border-radius:22px;border:1px solid rgba(255,255,255,.7);background:rgba(255,255,255,.86);backdrop-filter:blur(24px) saturate(160%);-webkit-backdrop-filter:blur(24px) saturate(160%);box-shadow:0 8px 28px rgba(0,0,0,.06);text-align:center;font-family:inherit}
.wa-dialog-icon{width:44px;height:44px;margin:0 auto 12px;display:grid;place-items:center;border-radius:50%;background:rgba(255,59,48,.1);color:#ff3b30}
.wa-dialog-icon svg{width:22px;height:22px}
.wa-dialog h2{margin:0 0 6px;font-size:17px;font-weight:600}
.wa-dialog p{margin:0 0 16px;font-size:14px;line-height:1.55;color:#68686f}
.wa-dialog-btns{display:flex;gap:10px}
.wa-dialog-btns button{flex:1;height:40px;padding:0;border:0;border-radius:999px;font:inherit;font-size:15px;font-weight:500;cursor:pointer;transition:background .2s ease}
.wa-dialog-cancel{background:rgba(120,124,132,.14);color:#1c1c1e}
.wa-dialog-cancel:hover{background:rgba(120,124,132,.22)}
.wa-dialog-ok{background:#ff3b30;color:#fff}
.wa-dialog-ok:hover{background:#e6342a}
@media(max-width:420px){.wa-body{padding-left:12px;padding-right:12px}}
</style>
