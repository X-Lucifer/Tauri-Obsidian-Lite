<script setup lang="ts">
import { Minus, PanelTop, X } from 'lucide-vue-next'
import obsidianLogo from '@/assets/obsidian-logo.svg'
import { closeWindow, minimiseWindow, toggleMaximiseWindow } from '@/services/native'

const props = defineProps<{ fileName: string; dirty: boolean }>()
</script>

<template>
  <header class="titlebar" data-tauri-drag-region>
    <div class="brand" aria-label="Obsidian-Lite" data-tauri-drag-region>
      <img class="brand-mark" :src="obsidianLogo" alt="" />
      <span class="brand-name">Obsidian-Lite</span>
    </div>
    <div class="document-title" data-tauri-drag-region>
      <span v-if="props.dirty" class="dirty-dot" aria-label="有未保存的修改" />
      <span>{{ props.fileName }}</span>
    </div>
    <div class="window-actions">
      <button class="window-button" aria-label="最小化" @click="minimiseWindow"><Minus :size="15" /></button>
      <button class="window-button" aria-label="最大化或还原" @click="toggleMaximiseWindow"><PanelTop :size="14" /></button>
      <button class="window-button window-button--close" aria-label="关闭" @click="closeWindow"><X :size="16" /></button>
    </div>
  </header>
</template>

<style scoped>
.titlebar { position: relative; z-index: 7; height: 38px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; border-bottom: 1px solid var(--border-subtle); background: var(--surface-chrome); box-shadow: inset 0 1px 0 var(--surface-highlight); backdrop-filter: var(--glass-filter); user-select: none; }
.brand { display: flex; align-items: center; gap: .55rem; padding-left: .75rem; min-width: 0; }
.brand-mark { width: 22px; height: 22px; object-fit: contain; filter: drop-shadow(0 0 8px var(--glow-primary)); }
.brand-name { color: var(--text-secondary); font-size: .72rem; font-weight: 600; letter-spacing: .01em; }
.document-title { display: flex; align-items: center; gap: .45rem; max-width: 40vw; color: var(--text-muted); font-size: .73rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dirty-dot { width: 6px; height: 6px; flex: 0 0 auto; border-radius: 50%; background: var(--accent); box-shadow: 0 0 9px var(--accent); }
.window-actions { justify-self: end; display: flex; height: 100%; }
.window-button { width: 46px; height: 100%; display: grid; place-items: center; border: 0; background: transparent; color: var(--text-muted); }
.window-button:hover { background: color-mix(in srgb, var(--surface-hover) 72%, transparent); color: var(--text-primary); }
.window-button--close:hover { background: #c42b3a; color: white; }
@media (max-width: 700px) { .document-title { display: none; } .titlebar { grid-template-columns: 1fr auto; } }
</style>
