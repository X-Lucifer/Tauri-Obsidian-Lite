import { computed, readonly, shallowRef, watch } from 'vue'
import type { AppSettings, DocumentTab, FileNode, OpenedFile, ThemeMode, ThemePreference, ViewMode } from '@/types'
import { createMarkdownFile, getLaunchMarkdownFile, openMarkdownFile, openMarkdownFolder, readMarkdownFile, saveMarkdownFile } from '@/services/native'
import { loadMarkdownLanguages, renderMarkdown } from '@/utils/markdown'
import { fontStack } from '@/settings'

const welcome = `# 欢迎使用 Obsidian-Lite

一个安静、轻盈，专注于阅读与写作的 Markdown 工作台。

## 从这里开始

- 打开单个 Markdown 文件
- 打开文件夹并从侧边栏浏览文档
- 在源码、预览与分栏模式之间自由切换
- 使用右侧章节目录快速定位

## 代码高亮

\`\`\`go
func main() {
    fmt.Println("Hello, Obsidian-Lite")
}
\`\`\`

> 按下 **Ctrl + S** 可以保存正在编辑的本地文件。
`

interface WorkspaceTab extends OpenedFile {
  id: string
  savedContent: string
}

const idleTab = (showWelcome: boolean): WorkspaceTab => ({
  id: 'welcome',
  name: showWelcome ? '欢迎.md' : '未打开文件',
  path: '',
  content: showWelcome ? welcome : '',
  savedContent: showWelcome ? welcome : '',
})

function fileTabId(path: string): string {
  return `file:${path.replaceAll('\\', '/').toLocaleLowerCase()}`
}

export function useMarkdownWorkspace() {
  const showWelcomePage = shallowRef(true)
  const tabs = shallowRef<WorkspaceTab[]>([idleTab(showWelcomePage.value)])
  const activeTabId = shallowRef('welcome')
  const folderRoot = shallowRef<FileNode | null>(null)
  const viewMode = shallowRef<ViewMode>('preview')
  const sidebarOpen = shallowRef(false)
  const outlineOpen = shallowRef(true)
  const zenMode = shallowRef(false)
  const busy = shallowRef(false)
  const error = shallowRef('')
  const notice = shallowRef('')
  const highlightRevision = shallowRef(0)
  const systemThemeQuery = matchMedia('(prefers-color-scheme: dark)')
  const themePreference = shallowRef<ThemePreference>('system')
  const theme = shallowRef<ThemeMode>(systemThemeQuery.matches ? 'dark' : 'light')
  let zenSidebarOpen = false
  let zenOutlineOpen = true

  const activeTab = computed(() => tabs.value.find((tab) => tab.id === activeTabId.value) ?? tabs.value[0])
  const currentFile = computed<OpenedFile>(() => ({
    name: activeTab.value.name,
    path: activeTab.value.path,
    content: activeTab.value.content,
  }))
  const content = computed(() => activeTab.value.content)
  const renderedDocument = computed(() => {
    void highlightRevision.value
    return renderMarkdown(content.value)
  })
  const isDirty = computed(() => activeTab.value.content !== activeTab.value.savedContent)
  const canSave = computed(() => Boolean(activeTab.value.path))
  const hasFolder = computed(() => folderRoot.value !== null)
  const tabItems = computed<DocumentTab[]>(() => tabs.value.map((tab) => ({
    id: tab.id,
    name: tab.name,
    path: tab.path,
    dirty: tab.content !== tab.savedContent,
    closeable: Boolean(tab.path),
  })))

  systemThemeQuery.addEventListener('change', (event) => {
    if (themePreference.value === 'system') setResolvedTheme(event.matches ? 'dark' : 'light')
  })

  watch(content, async (source, _previousSource, onCleanup) => {
    let cancelled = false
    onCleanup(() => { cancelled = true })
    if (await loadMarkdownLanguages(source) && !cancelled) highlightRevision.value += 1
  }, { immediate: true })

  function setResolvedTheme(value: ThemeMode) {
    theme.value = value
    window.document.documentElement.dataset.theme = value
  }

  function applySettings(settings: AppSettings) {
    themePreference.value = settings.theme
    setResolvedTheme(settings.theme === 'system' ? (systemThemeQuery.matches ? 'dark' : 'light') : settings.theme)
    const root = window.document.documentElement
    const stack = fontStack(settings.fontFamily)
    root.style.fontSize = `${settings.fontSize}px`
    root.style.setProperty('--font-ui', stack)
    root.style.setProperty('--font-reading', stack)
    root.style.setProperty('--font-mono', stack)

    showWelcomePage.value = settings.showWelcome
    if (tabs.value.length === 1 && tabs.value[0].id === 'welcome') {
      tabs.value = [idleTab(settings.showWelcome)]
    }
  }

  function setActiveTab(id: string) {
    if (tabs.value.some((tab) => tab.id === id)) {
      activeTabId.value = id
      error.value = ''
    }
  }

  function setFile(file: OpenedFile) {
    const id = fileTabId(file.path)
    const existing = tabs.value.find((tab) => tab.id === id)
    if (existing) {
      activeTabId.value = id
      error.value = ''
      return
    }

    const next: WorkspaceTab = { ...file, id, savedContent: file.content }
    tabs.value = tabs.value.length === 1 && tabs.value[0].id === 'welcome'
      ? [next]
      : [...tabs.value, next]
    activeTabId.value = id
    error.value = ''
  }

  async function run(action: () => Promise<void>) {
    busy.value = true
    error.value = ''
    try {
      await action()
    } catch (reason) {
      error.value = reason instanceof Error ? reason.message : String(reason)
    } finally {
      busy.value = false
    }
  }

  async function openFile() {
    await run(async () => {
      const file = await openMarkdownFile()
      if (file) setFile(file)
    })
  }

  async function openLaunchFile() {
    await run(async () => {
      const file = await getLaunchMarkdownFile()
      if (file) setFile(file)
    })
  }

  async function newFile() {
    await run(async () => {
      const file = await createMarkdownFile(folderRoot.value?.path ?? '')
      if (file) {
        setFile(file)
        viewMode.value = 'source'
        notice.value = `已新建 ${file.name}`
        window.setTimeout(() => { notice.value = '' }, 1800)
      }
    })
  }

  async function openFolder() {
    await run(async () => {
      const folder = await openMarkdownFolder()
      if (folder) {
        folderRoot.value = folder.root
        sidebarOpen.value = true
        if (folder.file) setFile(folder.file)
      }
    })
  }

  async function selectFile(path: string) {
    const id = fileTabId(path)
    if (tabs.value.some((tab) => tab.id === id)) {
      setActiveTab(id)
      return
    }
    await run(async () => setFile(await readMarkdownFile(path)))
  }

  async function save() {
    const tab = activeTab.value
    if (!tab.path) {
      notice.value = '当前文档尚未关联本地文件'
      window.setTimeout(() => { notice.value = '' }, 1800)
      return
    }
    await run(async () => {
      await saveMarkdownFile(tab.path, tab.content)
      tabs.value = tabs.value.map((item) => item.id === tab.id ? { ...item, savedContent: item.content } : item)
      notice.value = '已保存'
      window.setTimeout(() => { notice.value = '' }, 1800)
    })
  }

  function closeTab(id: string) {
    const index = tabs.value.findIndex((tab) => tab.id === id)
    if (index < 0) return
    const tab = tabs.value[index]
    if (!tab.path) return
    if (tab.content !== tab.savedContent) {
      activeTabId.value = tab.id
      if (!window.confirm(`${tab.name} 还有未保存的修改，确定要放弃修改并关闭吗？`)) return
    }

    const nextTabs = tabs.value.filter((item) => item.id !== id)
    if (nextTabs.length === 0) {
      const nextWelcome = idleTab(showWelcomePage.value)
      tabs.value = [nextWelcome]
      activeTabId.value = nextWelcome.id
    } else {
      tabs.value = nextTabs
      if (activeTabId.value === id) {
        activeTabId.value = nextTabs[Math.min(index, nextTabs.length - 1)].id
      }
    }
    error.value = ''
  }

  function closeCurrentFile() {
    if (!activeTab.value.path) {
      notice.value = '当前没有可关闭的本地文件'
      window.setTimeout(() => { notice.value = '' }, 1800)
      return
    }
    closeTab(activeTab.value.id)
  }

  function closeFolder() {
    if (!folderRoot.value) return
    folderRoot.value = null
    sidebarOpen.value = false
    notice.value = '已关闭当前文件夹，已打开的标签页仍然保留'
    window.setTimeout(() => { notice.value = '' }, 2200)
  }

  function updateContent(value: string) {
    const id = activeTab.value.id
    tabs.value = tabs.value.map((tab) => tab.id === id ? { ...tab, content: value } : tab)
  }

  function setViewMode(value: ViewMode) { viewMode.value = value }
  function toggleSidebar() {
    if (!folderRoot.value) return
    zenMode.value = false
    sidebarOpen.value = !sidebarOpen.value
  }
  function toggleOutline() {
    zenMode.value = false
    outlineOpen.value = !outlineOpen.value
  }
  function toggleZenMode() {
    if (zenMode.value) {
      sidebarOpen.value = zenSidebarOpen
      outlineOpen.value = zenOutlineOpen
      zenMode.value = false
      return
    }
    zenSidebarOpen = sidebarOpen.value
    zenOutlineOpen = outlineOpen.value
    sidebarOpen.value = false
    outlineOpen.value = false
    zenMode.value = true
  }

  return {
    currentFile, folderRoot: readonly(folderRoot), content, tabs: tabItems, activeTabId: readonly(activeTabId),
    viewMode: readonly(viewMode), sidebarOpen: readonly(sidebarOpen), outlineOpen: readonly(outlineOpen),
    zenMode: readonly(zenMode), theme: readonly(theme), busy: readonly(busy), error: readonly(error), notice: readonly(notice),
    document: renderedDocument, isDirty, canSave, hasFolder, newFile, openFile, openLaunchFile, openFolder, selectFile,
    setActiveTab, closeTab, closeCurrentFile, closeFolder, save, updateContent, setViewMode, applySettings,
    toggleSidebar, toggleOutline, toggleZenMode,
  }
}
