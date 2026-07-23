<script setup lang="ts">
import { RotateCcw, Settings, X } from 'lucide-vue-next'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import ShortcutSettingsSection from '@/components/ShortcutSettingsSection.vue'
import { cloneSettings, fontStack } from '@/settings'
import type { AppSettings } from '@/types'

const props = defineProps<{
  settings: AppSettings
  defaults: AppSettings
  saving: boolean
  error: string
  fontFamilies: string[]
  fontsLoading: boolean
  fontsError: string
}>()
const emit = defineEmits<{ close: []; save: [settings: AppSettings] }>()
const draft = ref(cloneSettings(props.settings))
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')

const fontOptions = computed(() => {
  const current = draft.value.fontFamily
  const seen = new Set<string>()
  const families = props.fontFamilies.filter((family) => {
    const lookup = family.toLocaleLowerCase()
    if (!family || lookup === 'system' || seen.has(lookup)) return false
    seen.add(lookup)
    return true
  })
  if (current !== 'system' && !seen.has(current.toLocaleLowerCase())) families.unshift(current)
  return [
    { value: 'system', label: '系统默认' },
    ...families.map((family) => ({ value: family, label: family })),
  ]
})

const hasShortcutConflicts = computed(() => {
  const values = Object.values(draft.value.shortcuts).map((value) => value.toLocaleLowerCase())
  return new Set(values).size !== values.length
})

onMounted(() => closeButton.value?.focus())

function updateShortcut(id: string, shortcut: string) {
  draft.value.shortcuts[id] = shortcut
}

function restoreDefaults() {
  draft.value = cloneSettings(props.defaults)
}

function save() {
  if (!hasShortcutConflicts.value) emit('save', cloneSettings(draft.value))
}
</script>

<template>
  <div class="settings-backdrop" @click.self="emit('close')">
    <section class="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <header class="settings-header">
        <span class="settings-icon"><Settings :size="18" /></span>
        <div><span class="eyebrow">Preferences</span><h2 id="settings-title">设置</h2></div>
        <button ref="closeButton" class="icon-button" aria-label="关闭设置" @click="emit('close')"><X :size="17" /></button>
      </header>

      <div class="settings-content">
        <section class="settings-section" aria-labelledby="appearance-title">
          <div class="section-heading"><h3 id="appearance-title">外观与启动</h3><p>更改后保存即可立即应用。</p></div>
          <div class="settings-grid">
            <label class="setting-field"><span>默认主题</span>
              <select v-model="draft.theme">
                <option value="system">跟随系统</option><option value="light">亮色</option><option value="dark">暗色</option>
              </select>
            </label>
            <label class="setting-field">
              <span class="field-label"><span>字体</span><small v-if="!props.fontsLoading && !props.fontsError">{{ props.fontFamilies.length }} 种可用字体</small></span>
              <select v-model="draft.fontFamily" :disabled="props.fontsLoading">
                <option v-for="option in fontOptions" :key="option.value" :value="option.value" :style="{ fontFamily: fontStack(option.value) }">{{ option.label }}</option>
              </select>
              <small v-if="props.fontsLoading" class="font-status" role="status">正在读取系统字体…</small>
              <small v-else-if="props.fontsError" class="font-status font-status--error" role="alert">{{ props.fontsError }}</small>
            </label>
            <label class="setting-field font-size-field"><span>字体大小</span>
              <input v-model.number="draft.fontSize" type="range" min="12" max="24" step="1" />
              <output>{{ draft.fontSize }} px</output>
            </label>
            <label class="setting-toggle">
              <input v-model="draft.showWelcome" type="checkbox" />
              <span><strong>显示欢迎页</strong><small>没有打开文档时显示入门内容。</small></span>
            </label>
          </div>
        </section>

        <ShortcutSettingsSection :shortcuts="draft.shortcuts" @update="updateShortcut" />
      </div>

      <footer class="settings-footer">
        <button class="secondary-button" :disabled="props.saving" @click="restoreDefaults"><RotateCcw :size="14" />恢复默认</button>
        <span v-if="props.error" class="save-error" role="alert">{{ props.error }}</span>
        <div class="footer-actions">
          <button class="secondary-button" :disabled="props.saving" @click="emit('close')">取消</button>
          <button class="primary-button" :disabled="props.saving || hasShortcutConflicts" @click="save">{{ props.saving ? '保存中…' : '保存设置' }}</button>
        </div>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.settings-backdrop { position: fixed; z-index: 45; inset: 0; display: grid; place-items: center; padding: 1.25rem; background: #00000080; backdrop-filter: blur(4px); }
.settings-dialog { width: min(820px, 100%); max-height: min(780px, calc(100vh - 2.5rem)); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; overflow: hidden; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-floating); color: var(--text-primary); box-shadow: var(--shadow-lg); }
.settings-header { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: .75rem; padding: .85rem 1rem; border-bottom: 1px solid var(--border-default); }
.settings-icon { width: 36px; height: 36px; display: grid; place-items: center; border-radius: var(--radius-md); background: var(--accent-soft); color: var(--accent-strong); }
.eyebrow { display: block; color: var(--accent-strong); font-size: .52rem; letter-spacing: .12em; text-transform: uppercase; }
h2, h3, p { margin: 0; }
h2 { margin-top: .1rem; font-size: .95rem; }
.icon-button { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-muted); }
.icon-button:hover { color: var(--text-primary); background: var(--surface-hover); }
.settings-content { min-height: 0; display: grid; gap: 1.25rem; padding: 1rem; overflow: auto; }
.settings-section { display: grid; gap: .85rem; }
.section-heading h3 { font-size: .88rem; }
.section-heading p { margin-top: .25rem; color: var(--text-faint); font-size: .65rem; }
.settings-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
.setting-field { display: grid; gap: .4rem; color: var(--text-secondary); font-size: .68rem; }
.setting-field select { width: 100%; height: 34px; padding: 0 .6rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--surface-sunken); color: var(--text-primary); }
.field-label { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.field-label small, .font-status { color: var(--text-faint); font-size: .58rem; font-weight: 400; }
.font-status--error { color: var(--danger); }
.font-size-field { grid-template-columns: 1fr auto; align-items: center; }
.font-size-field span { grid-column: 1 / -1; }
.font-size-field input { width: 100%; accent-color: var(--accent); }
.font-size-field output { min-width: 42px; color: var(--text-muted); font-family: var(--font-mono); font-size: .62rem; }
.setting-toggle { display: flex; align-items: center; gap: .65rem; padding: .65rem .75rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--surface-sunken); }
.setting-toggle input { width: 16px; height: 16px; accent-color: var(--accent); }
.setting-toggle span { display: grid; gap: .12rem; }
.setting-toggle strong { font-size: .68rem; }
.setting-toggle small { color: var(--text-faint); font-size: .59rem; }
.settings-footer { display: flex; align-items: center; gap: .75rem; padding: .75rem 1rem; border-top: 1px solid var(--border-default); }
.footer-actions { display: flex; gap: .5rem; margin-left: auto; }
.secondary-button, .primary-button { height: 34px; display: inline-flex; align-items: center; justify-content: center; gap: .4rem; padding: 0 .75rem; border-radius: var(--radius-sm); font-size: .68rem; }
.secondary-button { border: 1px solid var(--border-default); background: transparent; color: var(--text-secondary); }
.secondary-button:hover:not(:disabled) { background: var(--surface-hover); color: var(--text-primary); }
.primary-button { border: 1px solid var(--accent); background: var(--accent-strong); color: var(--accent-contrast); }
button:disabled { opacity: .45; cursor: not-allowed; }
.save-error { min-width: 0; color: var(--danger); font-size: .63rem; }
@media (max-width: 680px) { .settings-grid { grid-template-columns: 1fr; } .settings-footer { flex-wrap: wrap; } .save-error { order: 3; width: 100%; } }
</style>
