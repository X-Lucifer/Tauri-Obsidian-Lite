<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle } from 'lucide-vue-next'
import { eventToShortcut, shortcutGroups } from '@/settings'

const props = defineProps<{ shortcuts: Record<string, string> }>()
const emit = defineEmits<{ update: [id: string, shortcut: string] }>()

const labels = new Map(shortcutGroups.flatMap((group) => group.items).map((item) => [item.id, item.label]))
const conflicts = computed(() => {
  const grouped = new Map<string, string[]>()
  for (const [id, shortcut] of Object.entries(props.shortcuts)) {
    const key = shortcut.toLocaleLowerCase()
    grouped.set(key, [...(grouped.get(key) ?? []), id])
  }
  const result = new Map<string, string>()
  for (const ids of grouped.values()) {
    if (ids.length < 2) continue
    for (const id of ids) {
      result.set(id, ids.filter((other) => other !== id).map((other) => labels.get(other) ?? other).join('、'))
    }
  }
  return result
})

const hasConflicts = computed(() => conflicts.value.size > 0)
defineExpose({ hasConflicts })

function recordShortcut(event: KeyboardEvent, id: string) {
  event.preventDefault()
  event.stopPropagation()
  if (event.key === 'Escape') {
    (event.currentTarget as HTMLInputElement).blur()
    return
  }
  const shortcut = eventToShortcut(event)
  if (shortcut) emit('update', id, shortcut)
}
</script>

<template>
  <section class="shortcut-settings" aria-labelledby="shortcut-settings-title">
    <div class="section-heading">
      <div><h3 id="shortcut-settings-title">快捷键</h3><p>点击输入框后按下新的组合键，按 Esc 取消录入。</p></div>
      <span v-if="hasConflicts" class="conflict-summary"><AlertTriangle :size="14" />存在快捷键冲突</span>
    </div>

    <div v-for="group in shortcutGroups" :key="group.title" class="shortcut-group">
      <h4>{{ group.title }}</h4>
      <div class="shortcut-grid">
        <label v-for="item in group.items" :key="item.id" class="shortcut-row" :class="{ conflict: conflicts.has(item.id) }">
          <span>{{ item.label }}</span>
          <input
            class="shortcut-input"
            readonly
            :value="props.shortcuts[item.id]"
            :aria-invalid="conflicts.has(item.id)"
            :aria-describedby="conflicts.has(item.id) ? `conflict-${item.id}` : undefined"
            @keydown="recordShortcut($event, item.id)"
          />
          <small v-if="conflicts.has(item.id)" :id="`conflict-${item.id}`">与“{{ conflicts.get(item.id) }}”冲突</small>
        </label>
      </div>
    </div>
  </section>
</template>

<style scoped>
.shortcut-settings { display: grid; gap: 1rem; }
.section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
h3, h4, p { margin: 0; }
h3 { color: var(--text-primary); font-size: .88rem; }
h4 { margin-bottom: .55rem; color: var(--text-muted); font-size: .66rem; letter-spacing: .08em; text-transform: uppercase; }
p { margin-top: .25rem; color: var(--text-faint); font-size: .65rem; }
.conflict-summary { display: inline-flex; align-items: center; gap: .35rem; color: var(--danger); font-size: .66rem; white-space: nowrap; }
.shortcut-group { padding-top: .8rem; border-top: 1px solid var(--border-subtle); }
.shortcut-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem .75rem; }
.shortcut-row { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 132px; align-items: center; gap: .5rem; color: var(--text-secondary); font-size: .69rem; }
.shortcut-row input { width: 100%; height: 30px; padding: 0 .55rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--surface-sunken); color: var(--text-secondary); font-family: var(--font-mono); font-size: .62rem; text-align: center; cursor: pointer; }
.shortcut-row input:focus { border-color: var(--accent); outline: 2px solid var(--accent-soft); }
.shortcut-row small { grid-column: 1 / -1; margin-top: -.3rem; color: var(--danger); font-size: .58rem; text-align: right; }
.shortcut-row.conflict input { border-color: var(--danger); }
@media (max-width: 680px) { .shortcut-grid { grid-template-columns: 1fr; } .section-heading { display: grid; } }
</style>
