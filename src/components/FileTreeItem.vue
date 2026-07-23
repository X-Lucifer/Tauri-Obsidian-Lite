<script setup lang="ts">
import { shallowRef } from 'vue'
import { ChevronRight, FileText, Folder, FolderOpen } from 'lucide-vue-next'
import type { FileNode } from '@/types'

const props = defineProps<{ node: FileNode; activePath: string; depth?: number }>()
const emit = defineEmits<{ select: [path: string] }>()
const expanded = shallowRef((props.depth ?? 0) < 2)
</script>

<template>
  <li class="tree-item">
    <button v-if="props.node.isDir" class="tree-row tree-row--folder" :style="{ paddingLeft: `${0.55 + (props.depth ?? 0) * 0.75}rem` }" @click="expanded = !expanded">
      <ChevronRight class="chevron" :class="{ expanded }" :size="14" />
      <FolderOpen v-if="expanded" :size="15" />
      <Folder v-else :size="15" />
      <span>{{ props.node.name }}</span>
    </button>
    <button v-else class="tree-row" :class="{ active: props.activePath === props.node.path }" :style="{ paddingLeft: `${1.25 + (props.depth ?? 0) * 0.75}rem` }" @click="emit('select', props.node.path)">
      <FileText :size="14" />
      <span>{{ props.node.name }}</span>
    </button>
    <ul v-if="props.node.isDir && expanded" class="tree-children">
      <FileTreeItem v-for="child in props.node.children" :key="child.path" :node="child" :active-path="props.activePath" :depth="(props.depth ?? 0) + 1" @select="emit('select', $event)" />
    </ul>
  </li>
</template>

<style scoped>
.tree-item, .tree-children { list-style: none; margin: 0; padding: 0; }
.tree-row { width: 100%; min-width: 0; height: 30px; display: flex; align-items: center; gap: .45rem; padding-right: .5rem; border: 0; border-radius: 0; background: transparent; color: var(--text-muted); font-size: .75rem; text-align: left; }
.tree-row span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tree-row svg { flex: 0 0 auto; }
.tree-row:hover { background: var(--surface-hover); color: var(--text-primary); }
.tree-row.active { color: var(--accent-strong); background: linear-gradient(90deg, var(--accent-soft), transparent); box-shadow: inset 2px 0 var(--accent); }
.tree-row--folder { color: var(--text-secondary); font-weight: 650; }
.chevron { transition: transform .18s ease; }
.chevron.expanded { transform: rotate(90deg); }
</style>
