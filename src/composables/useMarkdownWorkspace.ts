import { computed, readonly, shallowRef, watch } from 'vue'
import type { AppSettings, DocumentTab, FileNode, OpenedFile, ThemeMode, ThemePreference, ViewMode } from '@/types'
import { createMarkdownFile, getLaunchMarkdownFile, openExternalUrl, openMarkdownFile, openMarkdownFolder, readMarkdownFile, resolveMarkdownLink, saveMarkdownFile } from '@/services/native'
import { loadMarkdownLanguages, parseMarkdown, renderMarkdown } from '@/utils/markdown'
import { isExternalLink, parseInternalLink } from '@/utils/links'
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

function normalizedPath(path: string): string {
  return path.replaceAll('\\', '/').replace(/\/+$/, '').toLocaleLowerCase()
}

function fileTabId(path: string): string {
  return `file:${normalizedPath(path)}`
}

function isPathInsideFolder(path: string, folderPath: string): boolean {
  return normalizedPath(path).startsWith(`${normalizedPath(folderPath)}/`)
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
  const currentFileFolder = computed(() => {
    const root = folderRoot.value?.path
    return root && isPathInsideFolder(activeTab.value.path, root) ? root : ''
  })
  const parsedDocument = computed(() => parseMarkdown(content.value))
  const renderedDocument = computed(() => {
    void highlightRevision.value
    return renderMarkdown(parsedDocument.value)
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

  watch(parsedDocument, async (document, _previousDocument, onCleanup) => {
    let cancelled = false
    onCleanup(() => { cancelled = true })
    if (await loadMarkdownLanguages(document) && !cancelled) highlightRevision.value += 1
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

  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    busy.value = true
    error.value = ''
    try {
      return await action()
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

  async function loadFile(path: string) {
    const id = fileTabId(path)
    if (tabs.value.some((tab) => tab.id === id)) {
      setActiveTab(id)
      return
    }
    setFile(await readMarkdownFile(path))
  }

  async function selectFile(path: string) {
    await run(() => loadFile(path))
  }

  async function openLink(href: string): Promise<string | null | undefined> {
    const sourcePath = activeTab.value.path
    return run(async () => {
      if (isExternalLink(href)) {
        await openExternalUrl(href.trim().startsWith('//') ? `https:${href.trim()}` : href.trim())
        return null
      }
      const { path, fragment } = parseInternalLink(href)
      if (path) await loadFile(await resolveMarkdownLink(sourcePath, path))
      return fragment
    })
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

  function removeTabs(ids: ReadonlySet<string>) {
    const activeIndex = tabs.value.findIndex((tab) => tab.id === activeTabId.value)
    const activeTabRemoved = ids.has(activeTabId.value)
    const nextTabs = tabs.value.filter((tab) => !ids.has(tab.id))

    if (nextTabs.length === 0) {
      const nextWelcome = idleTab(showWelcomePage.value)
      tabs.value = [nextWelcome]
      activeTabId.value = nextWelcome.id
      return
    }

    tabs.value = nextTabs
    if (activeTabRemoved) {
      activeTabId.value = nextTabs[Math.min(Math.max(activeIndex, 0), nextTabs.length - 1)].id
    }
  }

  function closeTab(id: string) {
    const tab = tabs.value.find((item) => item.id === id)
    if (!tab) return
    if (!tab.path) return
    if (tab.content !== tab.savedContent) {
      activeTabId.value = tab.id
      if (!window.confirm(`${tab.name} 还有未保存的修改，确定要放弃修改并关闭吗？`)) return
    }

    removeTabs(new Set([id]))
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
    const root = folderRoot.value
    if (!root) return

    const folderTabs = tabs.value.filter((tab) => tab.path && isPathInsideFolder(tab.path, root.path))
    const dirtyTabs = folderTabs.filter((tab) => tab.content !== tab.savedContent)
    if (dirtyTabs.length > 0 && !window.confirm(
      `${dirtyTabs.length} 个标签页还有未保存的修改，确定要放弃修改并关闭当前文件夹吗？`,
    )) return

    removeTabs(new Set(folderTabs.map((tab) => tab.id)))
    folderRoot.value = null
    sidebarOpen.value = false
    notice.value = folderTabs.length > 0
      ? `已关闭当前文件夹及其 ${folderTabs.length} 个标签页`
      : '已关闭当前文件夹'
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
    currentFile, currentFileFolder, folderRoot: readonly(folderRoot), content, tabs: tabItems, activeTabId: readonly(activeTabId),
    viewMode: readonly(viewMode), sidebarOpen: readonly(sidebarOpen), outlineOpen: readonly(outlineOpen),
    zenMode: readonly(zenMode), theme: readonly(theme), busy: readonly(busy), error: readonly(error), notice: readonly(notice),
    document: renderedDocument, isDirty, canSave, hasFolder, newFile, openFile, openLaunchFile, openFolder, selectFile, openLink,
    setActiveTab, closeTab, closeCurrentFile, closeFolder, save, updateContent, setViewMode, applySettings,
    toggleSidebar, toggleOutline, toggleZenMode,
  }
}
