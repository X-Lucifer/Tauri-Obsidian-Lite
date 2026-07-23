export interface FileNode {
  name: string
  path: string
  isDir: boolean
  children?: readonly FileNode[]
}

export interface OpenedFile {
  name: string
  path: string
  content: string
}

export interface OpenedFolder {
  root: FileNode
  file?: OpenedFile
}

export interface DocumentTab {
  id: string
  name: string
  path: string
  dirty: boolean
  closeable: boolean
}

export interface ApplicationInfo {
  version: string
}

export type ThemePreference = 'system' | 'light' | 'dark'

export interface AppSettings {
  fontFamily: string
  fontSize: number
  theme: ThemePreference
  showWelcome: boolean
  shortcuts: Record<string, string>
}

export interface HeadingItem {
  id: string
  text: string
  level: number
}

export interface ScrollSyncPosition {
  line: number
  ratio: number
}

export type ViewMode = 'source' | 'preview' | 'split'
export type ThemeMode = 'light' | 'dark'
