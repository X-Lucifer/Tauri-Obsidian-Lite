<script setup lang="ts">
import { Keyboard, X } from 'lucide-vue-next'
import { computed, onMounted, useTemplateRef } from 'vue'
import { shortcutGroups } from '@/settings'

const props = defineProps<{ shortcuts: Record<string, string> }>()
const emit = defineEmits<{ close: [] }>()
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')

onMounted(() => closeButton.value?.focus())

const groups = computed(() => shortcutGroups.map((group) => ({
  title: group.title,
  shortcuts: group.items.map((item) => ({
    keys: (props.shortcuts[item.id] ?? '').split('+'),
    label: item.label,
  })),
})))
</script>

<template>
  <div class="shortcut-backdrop" @click.self="emit('close')">
    <section class="shortcut-dialog" role="dialog" aria-modal="true" aria-labelledby="shortcut-title">
      <header class="dialog-heading">
        <span class="dialog-icon"><Keyboard :size="19" /></span>
        <div>
          <span class="eyebrow">Quick reference</span>
          <h2 id="shortcut-title">键盘快捷键</h2>
        </div>
        <button ref="closeButton" class="close-button" aria-label="关闭快捷键说明" @click="emit('close')"><X :size="17" /></button>
      </header>

      <div class="shortcut-groups">
        <section v-for="group in groups" :key="group.title" class="shortcut-group">
          <h3>{{ group.title }}</h3>
          <dl>
            <div v-for="shortcut in group.shortcuts" :key="shortcut.label" class="shortcut-row">
              <dt>
                <kbd v-for="key in shortcut.keys" :key="key">{{ key }}</kbd>
              </dt>
              <dd>{{ shortcut.label }}</dd>
            </div>
          </dl>
        </section>
      </div>

      <footer>按 <kbd>F1</kbd> 或 <kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>/</kbd> 随时打开此面板</footer>
    </section>
  </div>
</template>

<style scoped>
.shortcut-backdrop { position: fixed; z-index: 40; inset: 0; display: grid; place-items: center; padding: 1.5rem; background: #07110d8c; backdrop-filter: blur(5px); }
.shortcut-dialog { width: min(680px, 100%); max-height: min(720px, calc(100vh - 3rem)); overflow: auto; border: 1px solid var(--border-default); border-radius: 14px; background: var(--surface-floating); color: var(--text-primary); box-shadow: 0 28px 80px #00000066; }
.dialog-heading { position: sticky; z-index: 1; top: 0; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: .75rem; padding: 1rem 1.15rem; border-bottom: 1px solid var(--border-subtle); background: color-mix(in srgb, var(--surface-floating) 94%, transparent); backdrop-filter: blur(12px); }
.dialog-icon { width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--border-default)); border-radius: 10px; background: var(--accent-soft); color: var(--accent-strong); }
.eyebrow { display: block; margin-bottom: .12rem; color: var(--accent-strong); font-family: var(--font-mono); font-size: .55rem; letter-spacing: .12em; text-transform: uppercase; }
h2, h3, dl, dd { margin: 0; }
h2 { font-size: .98rem; }
.close-button { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-muted); }
.close-button:hover { background: var(--surface-hover); color: var(--text-primary); }
.shortcut-groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: var(--border-subtle); }
.shortcut-group { padding: 1rem 1.1rem 1.15rem; background: var(--surface-floating); }
.shortcut-group h3 { margin-bottom: .65rem; color: var(--text-secondary); font-size: .7rem; letter-spacing: .04em; }
.shortcut-row { min-height: 36px; display: grid; grid-template-columns: minmax(128px, auto) 1fr; align-items: center; gap: .7rem; border-bottom: 1px solid color-mix(in srgb, var(--border-subtle) 65%, transparent); }
.shortcut-row:last-child { border-bottom: 0; }
.shortcut-row dt { display: flex; align-items: center; gap: .25rem; }
.shortcut-row dd { color: var(--text-muted); font-size: .68rem; text-align: right; }
kbd { min-width: 23px; height: 22px; display: inline-grid; place-items: center; padding: 0 .35rem; border: 1px solid var(--border-default); border-bottom-width: 2px; border-radius: 5px; background: var(--surface-sunken); color: var(--text-secondary); font-family: var(--font-mono); font-size: .57rem; line-height: 1; box-shadow: var(--shadow-xs); }
footer { display: flex; align-items: center; justify-content: center; gap: .25rem; padding: .75rem 1rem; color: var(--text-faint); font-size: .63rem; }
footer kbd { margin: 0 .1rem; }
@media (max-width: 650px) { .shortcut-groups { grid-template-columns: 1fr; } .shortcut-dialog { max-height: calc(100vh - 2rem); } .shortcut-backdrop { padding: 1rem; } }
</style>
