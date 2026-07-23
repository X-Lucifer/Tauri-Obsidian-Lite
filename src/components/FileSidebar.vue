<script setup lang="ts">
import { FolderOpen, LibraryBig, X } from 'lucide-vue-next'
import FileTreeItem from './FileTreeItem.vue'
import type { FileNode } from '@/types'

const props = defineProps<{ root: FileNode | null; activePath: string }>()
const emit = defineEmits<{ select: [path: string]; openFolder: []; closeFolder: [] }>()
</script>

<template>
  <aside class="sidebar" aria-label="文件浏览器">
    <div class="sidebar-heading">
      <div><span class="eyebrow">Workspace</span><h2>文档库</h2></div>
      <div class="sidebar-actions">
        <LibraryBig :size="16" />
        <button v-if="props.root" aria-label="关闭当前文件夹" title="关闭当前文件夹" @click="emit('closeFolder')"><X :size="14" /></button>
      </div>
    </div>
    <div v-if="props.root" class="tree-scroll">
      <ul class="tree-root"><FileTreeItem :node="props.root" :active-path="props.activePath" @select="emit('select', $event)" /></ul>
    </div>
    <div v-else class="empty-state">
      <span class="empty-icon"><FolderOpen :size="22" /></span>
      <p>还没有打开文档库</p>
      <small>打开文件夹后，可在这里浏览其中的 Markdown 文件。</small>
      <button @click="emit('openFolder')">打开文件夹</button>
    </div>
    <div class="sidebar-footer"><span class="status-light" />离线预览编辑, 无需网络支持</div>
  </aside>
</template>

<style scoped>
.sidebar { position: relative; z-index: 2; width: 248px; min-width: 248px; height: 100%; display: flex; flex-direction: column; border-right: 1px solid var(--border-default); background: var(--surface-panel); box-shadow: 14px 0 36px var(--chrome-shadow), inset -1px 0 0 var(--surface-highlight); backdrop-filter: var(--glass-filter); overflow: hidden; }
.sidebar-heading { min-height: 62px; display: flex; align-items: center; justify-content: space-between; padding: .7rem .8rem .65rem 1rem; border-bottom: 1px solid var(--border-subtle); color: var(--text-muted); }
.sidebar-heading h2 { margin: .12rem 0 0; color: var(--text-primary); font-size: .85rem; font-weight: 700; }
.sidebar-actions { display: flex; align-items: center; gap: .35rem; }
.sidebar-actions button { width: 28px; height: 28px; display: grid; place-items: center; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-faint); }
.sidebar-actions button:hover { color: var(--text-primary); background: var(--surface-hover); }
.eyebrow { color: var(--accent-strong); font-family: var(--font-mono); font-size: .55rem; letter-spacing: .13em; text-transform: uppercase; }
.tree-scroll { flex: 1; min-height: 0; padding: .45rem 0; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; touch-action: pan-y; }
.tree-root { margin: 0; padding: 0; }
.empty-state { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1.5rem; text-align: center; }
.empty-icon { width: 48px; height: 48px; display: grid; place-items: center; margin-bottom: .8rem; border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--border-default)); border-radius: 50%; color: var(--accent-strong); background: var(--accent-soft); box-shadow: var(--shadow-glow); }
.empty-state p { margin: 0 0 .35rem; color: var(--text-secondary); font-size: .8rem; font-weight: 650; }
.empty-state small { color: var(--text-muted); font-size: .68rem; line-height: 1.6; }
.empty-state button { margin-top: 1rem; padding: .45rem .75rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); color: var(--accent-strong); background: transparent; font-size: .72rem; }
.empty-state button:hover { background: var(--accent-soft); }
.sidebar-footer { height: 36px; display: flex; align-items: center; gap: .45rem; padding: 0 .9rem; border-top: 1px solid var(--border-subtle); color: var(--text-faint); font-size: .62rem; }
.status-light { width: 6px; height: 6px; border-radius: 50%; background: var(--success); box-shadow: 0 0 8px color-mix(in srgb, var(--success) 58%, transparent); }
</style>
