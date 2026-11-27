import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { open, save } from '@tauri-apps/plugin-dialog'
import { openUrl } from '@tauri-apps/plugin-opener'
import type { AppSettings, ApplicationInfo, OpenedFile, OpenedFolder } from '@/types'

const markdownFilter = [{ name: 'Markdown', extensions: ['md', 'markdown', 'mdx'] }]

export async function openMarkdownFile(): Promise<OpenedFile | null> {
  const path = await open({ title: '打开 Markdown 文件', multiple: false, directory: false, filters: markdownFilter })
  return path ? invoke<OpenedFile>('read_markdown_file', { path }) : null
}

export async function createMarkdownFile(defaultDirectory: string): Promise<OpenedFile | null> {
  const defaultPath = defaultDirectory ? `${defaultDirectory.replace(/[\\/]$/, '')}\\未命名.md` : '未命名.md'
  const path = await save({
    title: '新建 Markdown 文件',
    defaultPath,
    canCreateDirectories: true,
    filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }],
  })
  return path ? invoke<OpenedFile>('create_markdown_file', { path }) : null
}

export async function openMarkdownFolder(): Promise<OpenedFolder | null> {
  const path = await open({ title: '打开 Markdown 文件夹', multiple: false, directory: true })
  return path ? invoke<OpenedFolder>('open_markdown_folder', { path }) : null
}

export const readMarkdownFile = (path: string) => invoke<OpenedFile>('read_markdown_file', { path })
export const resolveMarkdownLink = (sourcePath: string, target: string) => invoke<string>('resolve_markdown_link', { sourcePath, target })
export const readMarkdownImage = (sourcePath: string, target: string, workspaceRoot: string) =>
  invoke<string>('read_markdown_image', { sourcePath, target, workspaceRoot })
export const saveMarkdownFile = (path: string, content: string) => invoke<void>('save_markdown_file', { path, content })
export const getApplicationInfo = () => invoke<ApplicationInfo>('get_application_info')
export const getSystemFonts = () => invoke<string[]>('get_system_fonts')
export const getSettings = () => invoke<AppSettings>('get_settings')
export const getDefaultSettings = () => invoke<AppSettings>('get_default_settings')
export const saveSettings = (settings: AppSettings) => invoke<AppSettings>('save_settings', { settings })
export const getLaunchMarkdownFile = () => invoke<OpenedFile | null>('get_launch_markdown_file')

export const minimiseWindow = () => getCurrentWindow().minimize()
export const toggleMaximiseWindow = () => getCurrentWindow().toggleMaximize()
export const closeWindow = () => getCurrentWindow().close()
export const openExternalUrl = (url: string) => openUrl(url)
