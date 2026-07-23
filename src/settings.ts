import type { AppSettings } from '@/types'

export interface ShortcutDefinition {
  id: string
  label: string
}

export interface ShortcutGroup {
  title: string
  items: ShortcutDefinition[]
}

const systemFontStack = "-apple-system, BlinkMacSystemFont, 'Segoe UI Variable', 'Segoe UI', 'Microsoft YaHei UI', sans-serif"
const legacyFontFamilies: Record<string, string> = {
  'segoe-ui': 'Segoe UI',
  'microsoft-yahei': 'Microsoft YaHei',
  simsun: 'SimSun',
  'cascadia-code': 'Cascadia Code',
}

export const shortcutGroups: ShortcutGroup[] = [
  {
    title: '文件与应用',
    items: [
      { id: 'newFile', label: '新建 Markdown' },
      { id: 'openFile', label: '打开文件' },
      { id: 'openFolder', label: '打开文件夹' },
      { id: 'save', label: '保存当前文件' },
      { id: 'closeFile', label: '关闭当前文件' },
      { id: 'openSettings', label: '打开设置' },
      { id: 'showShortcuts', label: '快捷键面板' },
    ],
  },
  {
    title: '视图',
    items: [
      { id: 'viewSource', label: '源码模式' },
      { id: 'viewPreview', label: '预览模式' },
      { id: 'viewSplit', label: '实时分栏' },
      { id: 'toggleSidebar', label: '切换文件栏' },
      { id: 'toggleOutline', label: '切换章节目录' },
      { id: 'toggleZen', label: '切换 Zen 模式' },
    ],
  },
  {
    title: 'Markdown 编辑',
    items: [
      { id: 'bold', label: '粗体' },
      { id: 'italic', label: '斜体' },
      { id: 'insertLink', label: '插入链接' },
      { id: 'inlineCode', label: '行内代码' },
      { id: 'heading1', label: '一级标题' },
      { id: 'heading2', label: '二级标题' },
      { id: 'heading3', label: '三级标题' },
      { id: 'orderedList', label: '有序列表' },
      { id: 'unorderedList', label: '无序列表' },
      { id: 'codeBlock', label: '代码块' },
      { id: 'find', label: '查找与替换' },
      { id: 'undo', label: '撤销' },
      { id: 'redo', label: '重做' },
    ],
  },
]

export const fallbackSettings = (): AppSettings => ({
  fontFamily: 'system',
  fontSize: 16,
  theme: 'system',
  showWelcome: true,
  shortcuts: {
    newFile: 'Ctrl+N', openFile: 'Ctrl+O', openFolder: 'Ctrl+Shift+O', save: 'Ctrl+S',
    closeFile: 'Ctrl+W', openSettings: 'Ctrl+,', showShortcuts: 'F1', viewSource: 'Ctrl+1',
    viewPreview: 'Ctrl+2', viewSplit: 'Ctrl+3', toggleSidebar: 'Ctrl+Backslash',
    toggleOutline: 'Ctrl+Shift+Backslash', toggleZen: 'F11', bold: 'Ctrl+B', italic: 'Ctrl+I',
    insertLink: 'Ctrl+K', inlineCode: 'Ctrl+Backtick', heading1: 'Ctrl+Alt+1',
    heading2: 'Ctrl+Alt+2', heading3: 'Ctrl+Alt+3', orderedList: 'Ctrl+Shift+7',
    unorderedList: 'Ctrl+Shift+8', codeBlock: 'Ctrl+Shift+K', find: 'Ctrl+F',
    undo: 'Ctrl+Z', redo: 'Ctrl+Y',
  },
})

export function cloneSettings(settings: AppSettings): AppSettings {
  return { ...settings, shortcuts: { ...settings.shortcuts } }
}

export function fontStack(fontFamily: string): string {
  const normalized = legacyFontFamilies[fontFamily.toLocaleLowerCase()] ?? fontFamily
  return normalized === 'system' ? systemFontStack : `${JSON.stringify(normalized)}, ${systemFontStack}`
}

export function eventToShortcut(event: KeyboardEvent): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) return null
  const modifiers: string[] = []
  if (event.ctrlKey) modifiers.push('Ctrl')
  if (event.altKey) modifiers.push('Alt')
  if (event.shiftKey) modifiers.push('Shift')
  if (event.metaKey) modifiers.push('Meta')

  const codeKeys: Record<string, string> = {
    Backslash: 'Backslash', Backquote: 'Backtick', Space: 'Space', Comma: ',', Period: '.',
  }
  const key = codeKeys[event.code]
    ?? (event.code.startsWith('Key') ? event.code.slice(3) : undefined)
    ?? (event.code.startsWith('Digit') ? event.code.slice(5) : undefined)
    ?? (event.key === 'Esc' ? 'Escape' : event.key.length === 1 ? event.key.toUpperCase() : event.key)
  return [...modifiers, key].join('+')
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string | undefined): boolean {
  return Boolean(shortcut) && eventToShortcut(event)?.toLocaleLowerCase() === shortcut?.toLocaleLowerCase()
}

export function shortcutToCodeMirror(shortcut: string): string {
  const parts = shortcut.split('+')
  const key = parts.pop() ?? ''
  const keyMap: Record<string, string> = { Backslash: '\\', Backtick: '`', Space: 'Space' }
  return [...parts, keyMap[key] ?? key.toLocaleLowerCase()].join('-')
}
