<script setup lang="ts">
import { CircleHelp, Columns2, FileCode2, FilePlus2, FileText, FileX2, Focus, FolderOpen, FolderX, Keyboard, Menu, Moon, PanelRight, Save, Settings, Sun } from 'lucide-vue-next'
import ToolbarPopover from '@/components/ToolbarPopover.vue'
import type { ThemeMode, ViewMode } from '@/types'

const props = defineProps<{
  mode: ViewMode
  theme: ThemeMode
  canSave: boolean
  busy: boolean
  sidebarOpen: boolean
  outlineOpen: boolean
  zenMode: boolean
  canCloseFile: boolean
  hasFolder: boolean
  shortcuts: Record<string, string>
}>()

const emit = defineEmits<{
  newFile: []
  openFile: []
  openFolder: []
  save: []
  changeMode: [mode: ViewMode]
  toggleTheme: []
  toggleSidebar: []
  toggleOutline: []
  toggleZen: []
  closeFile: []
  closeFolder: []
  showShortcuts: []
  showAbout: []
  showSettings: []
}>()

const modes: Array<{ value: ViewMode; label: string; shortcut: string; icon: typeof FileCode2 }> = [
  { value: 'source', label: '源码', shortcut: 'viewSource', icon: FileCode2 },
  { value: 'preview', label: '预览', shortcut: 'viewPreview', icon: FileText },
  { value: 'split', label: '实时', shortcut: 'viewSplit', icon: Columns2 },
]
</script>

<template>
  <nav class="toolbar" aria-label="文档工具栏">
    <div class="toolbar-group">
      <ToolbarPopover :label="`文件栏 ${props.shortcuts.toggleSidebar}`" align="start">
        <button class="icon-button" :class="{ active: props.sidebarOpen }" :disabled="!props.hasFolder" aria-label="展开或收起文件栏" @click="emit('toggleSidebar')"><Menu :size="18" /></button>
      </ToolbarPopover>
      <span class="divider" />
      <ToolbarPopover :label="`新建 Markdown ${props.shortcuts.newFile}`">
        <button class="icon-button" :disabled="props.busy" aria-label="新建 Markdown" @click="emit('newFile')"><FilePlus2 :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="`打开文件 ${props.shortcuts.openFile}`">
        <button class="icon-button" :disabled="props.busy" aria-label="打开文件" @click="emit('openFile')"><FileText :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="`打开文件夹 ${props.shortcuts.openFolder}`">
        <button class="icon-button" :disabled="props.busy" aria-label="打开文件夹" @click="emit('openFolder')"><FolderOpen :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="`关闭当前文件 ${props.shortcuts.closeFile}`">
        <button class="icon-button" :disabled="!props.canCloseFile || props.busy" aria-label="关闭当前文件" @click="emit('closeFile')"><FileX2 :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover class="folder-close-action" label="关闭当前文件夹">
        <button class="icon-button" :disabled="!props.hasFolder || props.busy" aria-label="关闭当前文件夹" @click="emit('closeFolder')"><FolderX :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="`保存 ${props.shortcuts.save}`">
        <button class="icon-button" :disabled="!props.canSave || props.busy" aria-label="保存文件" @click="emit('save')"><Save :size="17" /></button>
      </ToolbarPopover>
    </div>

    <div class="view-switcher" aria-label="查看模式">
      <ToolbarPopover v-for="item in modes" :key="item.value" :label="`${item.label} ${props.shortcuts[item.shortcut]}`">
        <button class="mode-button" :class="{ active: props.mode === item.value }" :aria-pressed="props.mode === item.value" @click="emit('changeMode', item.value)">
          <component :is="item.icon" :size="15" />
          <span>{{ item.label }}</span>
        </button>
      </ToolbarPopover>
    </div>

    <div class="toolbar-group toolbar-group--end">
      <ToolbarPopover :label="`Zen 模式 ${props.shortcuts.toggleZen}，按 Esc 退出`">
        <button class="icon-button" :class="{ active: props.zenMode }" :aria-pressed="props.zenMode" aria-label="切换 Zen 模式" @click="emit('toggleZen')"><Focus :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="`章节目录 ${props.shortcuts.toggleOutline}`">
        <button class="icon-button" :class="{ active: props.outlineOpen }" aria-label="展开或收起章节目录" @click="emit('toggleOutline')"><PanelRight :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="`设置 ${props.shortcuts.openSettings}`">
        <button class="icon-button" aria-label="设置" @click="emit('showSettings')"><Settings :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="`快捷键 ${props.shortcuts.showShortcuts}`">
        <button class="icon-button" aria-label="查看键盘快捷键" @click="emit('showShortcuts')"><Keyboard :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover label="关于">
        <button class="icon-button" aria-label="关于 Obsidian-Lite" @click="emit('showAbout')"><CircleHelp :size="17" /></button>
      </ToolbarPopover>
      <ToolbarPopover :label="props.theme === 'dark' ? '切换亮色主题' : '切换暗色主题'" align="end">
        <button class="icon-button" :aria-label="props.theme === 'dark' ? '切换亮色主题' : '切换暗色主题'" @click="emit('toggleTheme')">
          <Sun v-if="props.theme === 'dark'" :size="17" />
          <Moon v-else :size="17" />
        </button>
      </ToolbarPopover>
    </div>
  </nav>
</template>

<style scoped>
.toolbar { position: relative; z-index: 6; height: 54px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 1rem; padding: 0 .75rem; background: var(--surface-chrome); border-bottom: 1px solid var(--border-default); box-shadow: 0 10px 32px var(--chrome-shadow), inset 0 1px 0 var(--surface-highlight); backdrop-filter: var(--glass-filter); }
.toolbar-group { display: flex; align-items: center; gap: .25rem; min-width: 0; }
.toolbar-group--end { justify-content: flex-end; }
.divider { width: 1px; height: 20px; margin: 0 .35rem; background: var(--border-default); }
.icon-button, .mode-button { border: 0; color: var(--text-secondary); background: transparent; transition: color .16s ease, background-color .16s ease, transform .16s ease; }
.icon-button { width: 34px; height: 34px; display: grid; place-items: center; border-radius: var(--radius-sm); }
.icon-button:hover:not(:disabled) { color: var(--text-primary); }
.icon-button:hover:not(:disabled) svg { filter: drop-shadow(0 0 5px var(--glow-primary)); }
.icon-button.active { color: var(--accent-strong); background: var(--accent-soft); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent), 0 0 12px var(--glow-primary); }
.icon-button:disabled { opacity: .38; cursor: not-allowed; }
.view-switcher { display: flex; align-items: center; padding: 3px; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-sunken); box-shadow: inset 0 1px 4px color-mix(in srgb, var(--chrome-shadow) 65%, transparent), 0 1px 0 var(--surface-highlight); }
.mode-button { height: 30px; display: inline-flex; align-items: center; gap: .4rem; padding: 0 .7rem; border-radius: 6px; font-size: .74rem; }
.mode-button.active { color: var(--accent-strong); background: var(--surface-raised); box-shadow: var(--shadow-xs), inset 0 -2px 0 color-mix(in srgb, var(--accent) 72%, transparent); }
@media (max-width: 620px) { .folder-close-action, .divider, .mode-button span { display: none; } .mode-button { padding: 0 .6rem; } .toolbar { gap: .35rem; padding: 0 .4rem; } }
</style>
