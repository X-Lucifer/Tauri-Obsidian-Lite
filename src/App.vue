<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { AlertTriangle, Check, LoaderCircle, X } from 'lucide-vue-next'
import AboutDialog from '@/components/AboutDialog.vue'
import AppTitleBar from '@/components/AppTitleBar.vue'
import DocumentTabs from '@/components/DocumentTabs.vue'
import EditorPane from '@/components/EditorPane.vue'
import FileSidebar from '@/components/FileSidebar.vue'
import KeyboardShortcutsDialog from '@/components/KeyboardShortcutsDialog.vue'
import OutlineSidebar from '@/components/OutlineSidebar.vue'
import PreviewPane from '@/components/PreviewPane.vue'
import ProductEmptyState from '@/components/ProductEmptyState.vue'
import SettingsDialog from '@/components/SettingsDialog.vue'
import WorkspaceToolbar from '@/components/WorkspaceToolbar.vue'
import { useMarkdownWorkspace } from '@/composables/useMarkdownWorkspace'
import { cloneSettings, fallbackSettings, matchesShortcut } from '@/settings'
import { getDefaultSettings, getSettings, getSystemFonts, saveSettings } from '@/services/native'
import type { AppSettings, ScrollSyncPosition } from '@/types'

const workspace = useMarkdownWorkspace()
const shortcutsOpen = shallowRef(false)
const aboutOpen = shallowRef(false)
const settingsOpen = shallowRef(false)
const settingsSaving = shallowRef(false)
const settingsError = shallowRef('')
const settings = shallowRef<AppSettings>(fallbackSettings())
const defaults = shallowRef<AppSettings>(fallbackSettings())
const systemFonts = shallowRef<string[]>([])
const fontsLoading = shallowRef(true)
const fontsError = shallowRef('')
const settingsRevision = shallowRef(0)
const appShell = useTemplateRef<HTMLDivElement>('appShell')
interface ScrollSyncController {
  getScrollPosition: () => ScrollSyncPosition
  scrollToPosition: (position: ScrollSyncPosition) => void
}
const editorPane = useTemplateRef<ScrollSyncController>('editorPane')
const previewPane = useTemplateRef<ScrollSyncController>('previewPane')
const showEditor = computed(() => workspace.viewMode.value !== 'preview')
const showPreview = computed(() => workspace.viewMode.value !== 'source')
const showProductInfo = computed(() => !workspace.currentFile.value.path && workspace.content.value.length === 0)
const showOutline = computed(() => !showProductInfo.value && workspace.outlineOpen.value && showPreview.value)
const sourceLineCount = computed(() => workspace.content.value.split(/\r\n?|\n/).length)

function syncPreview(position: ScrollSyncPosition) {
  if (workspace.viewMode.value === 'split') previewPane.value?.scrollToPosition(position)
}

function syncEditor(position: ScrollSyncPosition) {
  if (workspace.viewMode.value === 'split') editorPane.value?.scrollToPosition(position)
}

watch(workspace.viewMode, async (mode, previousMode) => {
  if (mode !== 'split') return
  await nextTick()
  if (previousMode === 'preview') {
    const position = previewPane.value?.getScrollPosition()
    if (position) editorPane.value?.scrollToPosition(position)
  } else {
    const position = editorPane.value?.getScrollPosition()
    if (position) previewPane.value?.scrollToPosition(position)
  }
})

function closeDialogs() {
  shortcutsOpen.value = false
  aboutOpen.value = false
  settingsOpen.value = false
}

function showShortcuts() {
  aboutOpen.value = false
  settingsOpen.value = false
  shortcutsOpen.value = true
}

function showAbout() {
  shortcutsOpen.value = false
  settingsOpen.value = false
  aboutOpen.value = true
}

function showSettings() {
  shortcutsOpen.value = false
  aboutOpen.value = false
  settingsError.value = ''
  settingsOpen.value = true
}

async function applyAndSaveSettings(next: AppSettings, closeAfterSave = true) {
  settingsSaving.value = true
  settingsError.value = ''
  try {
    const saved = await saveSettings(next)
    settings.value = cloneSettings(saved)
    workspace.applySettings(saved)
    settingsRevision.value += 1
    if (closeAfterSave) settingsOpen.value = false
  } catch (reason) {
    settingsError.value = reason instanceof Error ? reason.message : String(reason)
  } finally {
    settingsSaving.value = false
  }
}

function toggleTheme() {
  const next = cloneSettings(settings.value)
  next.theme = workspace.theme.value === 'dark' ? 'light' : 'dark'
  void applyAndSaveSettings(next, false)
}

function handleKeydown(event: KeyboardEvent) {
  if (settingsOpen.value && event.key === 'Escape' && event.target instanceof Element && event.target.closest('.shortcut-input')) return

  if (event.key === 'Escape' && (shortcutsOpen.value || aboutOpen.value || settingsOpen.value)) {
    consumeInput(event)
    closeDialogs()
    return
  }

  if (event.key === 'Escape' && workspace.zenMode.value) {
    consumeInput(event)
    workspace.toggleZenMode()
    return
  }

  if (settingsOpen.value) return

  const shortcuts = settings.value.shortcuts
  if (matchesShortcut(event, shortcuts.showShortcuts)) {
    consumeInput(event)
    aboutOpen.value = false
    shortcutsOpen.value = !shortcutsOpen.value
    return
  }

  if (event.defaultPrevented) return
  if (matchesShortcut(event, shortcuts.openSettings)) {
    consumeInput(event)
    showSettings()
  } else if (matchesShortcut(event, shortcuts.toggleZen)) {
    consumeInput(event)
    workspace.toggleZenMode()
  } else if (matchesShortcut(event, shortcuts.newFile)) {
    consumeInput(event)
    workspace.newFile()
  } else if (matchesShortcut(event, shortcuts.save)) {
    consumeInput(event)
    workspace.save()
  } else if (matchesShortcut(event, shortcuts.openFolder)) {
    consumeInput(event)
    workspace.openFolder()
  } else if (matchesShortcut(event, shortcuts.openFile)) {
    consumeInput(event)
    workspace.openFile()
  } else if (matchesShortcut(event, shortcuts.closeFile)) {
    consumeInput(event)
    workspace.closeCurrentFile()
  } else if (matchesShortcut(event, shortcuts.viewSource)) {
    consumeInput(event)
    workspace.setViewMode('source')
  } else if (matchesShortcut(event, shortcuts.viewPreview)) {
    consumeInput(event)
    workspace.setViewMode('preview')
  } else if (matchesShortcut(event, shortcuts.viewSplit)) {
    consumeInput(event)
    workspace.setViewMode('split')
  } else if (matchesShortcut(event, shortcuts.toggleOutline)) {
    consumeInput(event)
    workspace.toggleOutline()
  } else if (matchesShortcut(event, shortcuts.toggleSidebar)) {
    consumeInput(event)
    workspace.toggleSidebar()
  }
}

function consumeInput(event: Event) {
  event.preventDefault()
  event.stopPropagation()
}

function focusWebview(event?: PointerEvent) {
  const target = event?.target
  if (target instanceof HTMLElement && target.closest('button, a, input, textarea, select, [contenteditable="true"], .cm-content')) return
  appShell.value?.focus({ preventScroll: true })
}

onMounted(async () => {
  document.addEventListener('keydown', handleKeydown, true)
  document.addEventListener('pointerdown', focusWebview, true)
  const fontsRequest = getSystemFonts()
    .then((families) => { systemFonts.value = families })
    .catch((reason) => { fontsError.value = reason instanceof Error ? reason.message : String(reason) })
    .finally(() => { fontsLoading.value = false })
  try {
    const [savedSettings, defaultSettings] = await Promise.all([getSettings(), getDefaultSettings()])
    settings.value = cloneSettings(savedSettings)
    defaults.value = cloneSettings(defaultSettings)
    workspace.applySettings(savedSettings)
  } catch (reason) {
    settingsError.value = reason instanceof Error ? reason.message : String(reason)
    workspace.applySettings(settings.value)
  }
  await fontsRequest
  await workspace.openLaunchFile()
  nextTick(() => focusWebview())
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown, true)
  document.removeEventListener('pointerdown', focusWebview, true)
})
</script>

<template>
  <div ref="appShell" class="app-shell" tabindex="-1">
    <AppTitleBar :file-name="workspace.currentFile.value.name" :dirty="workspace.isDirty.value" />
    <WorkspaceToolbar
      :mode="workspace.viewMode.value"
      :theme="workspace.theme.value"
      :can-save="workspace.canSave.value"
      :busy="workspace.busy.value"
      :sidebar-open="workspace.sidebarOpen.value"
      :outline-open="workspace.outlineOpen.value"
      :zen-mode="workspace.zenMode.value"
      :can-close-file="Boolean(workspace.currentFile.value.path)"
      :has-folder="workspace.hasFolder.value"
      :shortcuts="settings.shortcuts"
      @new-file="workspace.newFile"
      @open-file="workspace.openFile"
      @open-folder="workspace.openFolder"
      @save="workspace.save"
      @change-mode="workspace.setViewMode"
      @toggle-theme="toggleTheme"
      @toggle-sidebar="workspace.toggleSidebar"
      @toggle-outline="workspace.toggleOutline"
      @toggle-zen="workspace.toggleZenMode"
      @close-file="workspace.closeCurrentFile"
      @close-folder="workspace.closeFolder"
      @show-shortcuts="showShortcuts"
      @show-about="showAbout"
      @show-settings="showSettings"
    />

    <DocumentTabs
      :tabs="workspace.tabs.value"
      :active-id="workspace.activeTabId.value"
      @activate="workspace.setActiveTab"
      @close="workspace.closeTab"
    />

    <main class="workspace">
      <Transition name="slide-left">
        <FileSidebar
          v-if="workspace.hasFolder.value && workspace.sidebarOpen.value"
          :root="workspace.folderRoot.value"
          :active-path="workspace.currentFile.value.path"
          @select="workspace.selectFile"
          @open-folder="workspace.openFolder"
          @close-folder="workspace.closeFolder"
        />
      </Transition>

      <div v-if="showProductInfo" class="document-workspace product-empty-workspace">
        <ProductEmptyState />
      </div>
      <div v-else class="document-workspace" :class="{ 'is-split': workspace.viewMode.value === 'split' }">
        <EditorPane
          :key="`editor:${workspace.activeTabId.value}:${settingsRevision}`"
          ref="editorPane"
          v-if="showEditor"
          :content="workspace.content.value"
          :theme="workspace.theme.value"
          :shortcuts="settings.shortcuts"
          @update-content="workspace.updateContent"
          @save="workspace.save"
          @scroll-position="syncPreview"
        />
        <div v-if="workspace.viewMode.value === 'split'" class="split-divider" aria-hidden="true" />
        <PreviewPane
          :key="`preview:${workspace.activeTabId.value}`"
          ref="previewPane"
          v-if="showPreview"
          :html="workspace.document.value.html"
          :file-name="workspace.currentFile.value.name"
          :line-count="sourceLineCount"
          @scroll-position="syncEditor"
        />
      </div>

      <Transition name="slide-right">
        <OutlineSidebar v-if="showOutline" :headings="workspace.document.value.headings" @close="workspace.toggleOutline" />
      </Transition>
    </main>

    <Transition name="toast">
      <div v-if="workspace.busy.value" class="toast toast--loading" role="status"><LoaderCircle class="spin" :size="16" />正在读取文档</div>
      <div v-else-if="workspace.notice.value" class="toast" role="status"><Check :size="16" />{{ workspace.notice.value }}</div>
      <div v-else-if="workspace.error.value" class="toast toast--error" role="alert"><AlertTriangle :size="16" /><span>{{ workspace.error.value }}</span><X :size="14" /></div>
    </Transition>

    <Transition name="dialog">
      <KeyboardShortcutsDialog v-if="shortcutsOpen" :shortcuts="settings.shortcuts" @close="shortcutsOpen = false" />
    </Transition>
    <Transition name="dialog">
      <AboutDialog v-if="aboutOpen" @close="aboutOpen = false" />
    </Transition>
    <Transition name="dialog">
      <SettingsDialog
        v-if="settingsOpen"
        :settings="settings"
        :defaults="defaults"
        :saving="settingsSaving"
        :error="settingsError"
        :font-families="systemFonts"
        :fonts-loading="fontsLoading"
        :fonts-error="fontsError"
        @close="settingsOpen = false"
        @save="applyAndSaveSettings"
      />
    </Transition>
  </div>
</template>

<style scoped>
.app-shell { position: relative; isolation: isolate; height: 100vh; display: grid; grid-template-rows: 38px 54px 36px minmax(0, 1fr); overflow: hidden; outline: none; background: radial-gradient(ellipse 58% 38% at 8% -12%, var(--glow-primary), transparent 72%), radial-gradient(ellipse 48% 34% at 91% 2%, var(--glow-secondary), transparent 74%), var(--app-bg); color: var(--text-primary); }
.app-shell::after { content: ''; position: absolute; z-index: 100; inset: 0 8% auto; height: 1px; background: linear-gradient(90deg, transparent, var(--accent-secondary), var(--accent), transparent); box-shadow: 0 0 12px var(--glow-primary), 0 0 18px var(--glow-secondary); pointer-events: none; }
.workspace { position: relative; min-height: 0; display: flex; background: transparent; overflow: hidden; }
.document-workspace { height: 100%; flex: 1; min-width: 0; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); overflow: hidden; }
.product-empty-workspace { overflow: auto; background: radial-gradient(circle at 50% 42%, var(--accent-soft), transparent 34%), var(--surface-document); }
.document-workspace.is-split { grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr); }
.document-workspace > * { min-height: 0; }
.split-divider { background: linear-gradient(180deg, transparent, var(--accent), var(--accent-secondary), transparent); box-shadow: 0 0 12px var(--glow-primary); }
.toast { position: fixed; z-index: 20; right: 1rem; bottom: 1rem; max-width: min(420px, calc(100vw - 2rem)); min-height: 38px; display: flex; align-items: center; gap: .55rem; padding: .55rem .75rem; border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--border-default)); border-radius: var(--radius-md); background: var(--surface-floating); color: var(--accent-strong); box-shadow: var(--shadow-glow); backdrop-filter: var(--glass-filter); font-size: .75rem; }
.toast--loading { color: var(--text-secondary); }
.toast--error { border-color: color-mix(in srgb, var(--danger) 45%, var(--border-default)); color: var(--danger); }
.toast--error span { flex: 1; }
.spin { animation: spin 1s linear infinite; }
.slide-left-enter-active, .slide-left-leave-active, .slide-right-enter-active, .slide-right-leave-active { transition: transform .2s ease, opacity .18s ease; }
.slide-left-enter-from, .slide-left-leave-to { transform: translateX(-14px); opacity: 0; }
.slide-right-enter-from, .slide-right-leave-to { transform: translateX(14px); opacity: 0; }
.toast-enter-active, .toast-leave-active { transition: transform .2s ease, opacity .2s ease; }
.toast-enter-from, .toast-leave-to { transform: translateY(8px); opacity: 0; }
.dialog-enter-active, .dialog-leave-active { transition: opacity .16s ease; }
.dialog-enter-active :deep(.shortcut-dialog), .dialog-leave-active :deep(.shortcut-dialog) { transition: transform .18s ease, opacity .16s ease; }
.dialog-enter-from, .dialog-leave-to { opacity: 0; }
.dialog-enter-from :deep(.shortcut-dialog), .dialog-leave-to :deep(.shortcut-dialog) { transform: translateY(8px) scale(.985); opacity: 0; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 1050px) { :deep(.outline) { width: 190px; min-width: 190px; } }
@media (max-width: 800px) {
  .document-workspace.is-split { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) 1px minmax(0, 1fr); }
  .split-divider { width: 100%; }
  :deep(.outline) { display: none; }
}
@media (max-width: 620px) { :deep(.sidebar) { position: absolute; z-index: 10; inset: 0 auto 0 0; width: min(82vw, 280px); box-shadow: var(--shadow-lg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } .slide-left-enter-active, .slide-left-leave-active, .slide-right-enter-active, .slide-right-leave-active, .toast-enter-active, .toast-leave-active, .dialog-enter-active, .dialog-leave-active, .dialog-enter-active :deep(.shortcut-dialog), .dialog-leave-active :deep(.shortcut-dialog) { transition: none; } }
</style>
