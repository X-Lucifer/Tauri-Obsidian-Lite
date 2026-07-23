<script setup lang="ts">
import { ListTree, X } from 'lucide-vue-next'
import type { HeadingItem } from '@/types'

const props = defineProps<{ headings: HeadingItem[] }>()
const emit = defineEmits<{ close: [] }>()

function jumpTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <aside class="outline" aria-label="章节目录">
    <div class="outline-heading">
      <span><ListTree :size="15" />章节目录</span>
      <button aria-label="收起章节目录" title="收起章节目录" @click="emit('close')"><X :size="14" /></button>
    </div>
    <nav v-if="props.headings.length" class="outline-list">
      <button v-for="heading in props.headings" :key="heading.id" class="outline-link" :class="`level-${heading.level}`" @click="jumpTo(heading.id)">{{ heading.text }}</button>
    </nav>
    <div v-else class="outline-empty">当前文档没有标题</div>
  </aside>
</template>

<style scoped>
.outline { position: relative; z-index: 2; width: 218px; min-width: 218px; height: 100%; display: flex; flex-direction: column; border-left: 1px solid var(--border-default); background: var(--surface-panel); box-shadow: -14px 0 36px var(--chrome-shadow), inset 1px 0 0 var(--surface-highlight); backdrop-filter: var(--glass-filter); }
.outline-heading { height: 52px; flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding: 0 1rem; border-bottom: 1px solid var(--border-subtle); color: var(--text-secondary); font-size: .72rem; font-weight: 700; }
.outline-heading span { display: inline-flex; align-items: center; gap: .45rem; }
.outline-heading button { width: 28px; height: 28px; display: grid; place-items: center; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-faint); }
.outline-heading button:hover { color: var(--text-primary); background: var(--surface-hover); }
.outline-list { flex: 1; min-height: 0; padding: .75rem .55rem 2rem; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; touch-action: pan-y; }
.outline-link { width: 100%; display: block; padding: .38rem .45rem; border: 0; border-radius: 5px; background: transparent; color: var(--text-muted); font-size: .69rem; line-height: 1.45; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.outline-link:hover { color: var(--accent-strong); background: var(--accent-soft); }
.outline-link.level-2 { padding-left: .8rem; }
.outline-link.level-3 { padding-left: 1.3rem; color: var(--text-faint); }
.outline-link.level-4, .outline-link.level-5, .outline-link.level-6 { padding-left: 1.8rem; color: var(--text-faint); font-size: .65rem; }
.outline-empty { padding: 1rem; color: var(--text-faint); font-size: .68rem; line-height: 1.5; }
</style>
