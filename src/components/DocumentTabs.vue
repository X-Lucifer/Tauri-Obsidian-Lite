<script setup lang="ts">
import { FileText, X } from 'lucide-vue-next'
import type { DocumentTab } from '@/types'

const props = defineProps<{
  tabs: readonly DocumentTab[]
  activeId: string
}>()

const emit = defineEmits<{
  activate: [id: string]
  close: [id: string]
}>()
</script>

<template>
  <div class="tab-strip" role="tablist" aria-label="已打开的 Markdown 文件">
    <div v-for="tab in props.tabs" :key="tab.id" class="tab-item" :class="{ active: tab.id === props.activeId }">
      <button
        class="tab-main"
        role="tab"
        :aria-selected="tab.id === props.activeId"
        :title="tab.path || tab.name"
        @click="emit('activate', tab.id)"
      >
        <FileText :size="13" />
        <span class="tab-name">{{ tab.name }}</span>
        <span v-if="tab.dirty" class="dirty-dot" aria-label="有未保存的修改" />
      </button>
      <button
        v-if="tab.closeable"
        class="tab-close"
        :aria-label="`关闭 ${tab.name}`"
        :title="`关闭 ${tab.name}`"
        @click="emit('close', tab.id)"
      ><X :size="13" /></button>
    </div>
  </div>
</template>

<style scoped>
.tab-strip { position: relative; z-index: 4; min-width: 0; height: 36px; display: flex; align-items: stretch; overflow-x: auto; overflow-y: hidden; border-bottom: 1px solid var(--border-default); background: var(--surface-chrome); box-shadow: 0 7px 24px var(--chrome-shadow); backdrop-filter: var(--glass-filter); scrollbar-width: thin; }
.tab-item { position: relative; min-width: 112px; max-width: 220px; display: flex; align-items: center; border-right: 1px solid var(--border-subtle); color: var(--text-muted); background: var(--surface-sunken); }
.tab-item.active { color: var(--text-primary); background: var(--surface-document); box-shadow: inset 0 1px 0 var(--surface-highlight); }
.tab-item.active::after { content: ''; position: absolute; inset: auto 12% 0; height: 2px; background: linear-gradient(90deg, transparent, var(--accent), transparent); box-shadow: 0 0 8px var(--glow-primary); }
.tab-main { min-width: 0; height: 100%; flex: 1; display: flex; align-items: center; gap: .4rem; padding: 0 .35rem 0 .7rem; border: 0; background: transparent; color: inherit; font-size: .68rem; text-align: left; }
.tab-main svg { flex: 0 0 auto; color: var(--text-faint); }
.tab-item.active .tab-main svg { color: var(--accent-strong); }
.tab-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dirty-dot { width: 6px; height: 6px; flex: 0 0 auto; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px var(--accent); }
.tab-close { width: 28px; height: 28px; flex: 0 0 auto; display: grid; place-items: center; margin-right: .2rem; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-faint); opacity: 0; }
.tab-item:hover .tab-close, .tab-item.active .tab-close, .tab-close:focus-visible { opacity: 1; }
.tab-close:hover { color: var(--text-primary); background: var(--surface-hover); }
@media (max-width: 620px) { .tab-item { min-width: 96px; max-width: 165px; } }
</style>
