import DOMPurify from 'dompurify'
import hl from 'highlight.js/lib/core'
import MarkdownIt from 'markdown-it'
import Token from 'markdown-it/lib/token.mjs'
import type { LanguageFn } from 'highlight.js'
import type { HeadingItem } from '@/types'
import { isExternalLink } from '@/utils/links'
import { enableMarkdownImageEmbeds, prepareMarkdownImages } from '@/utils/markdownImages'

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character] ?? character)
}

const taskListMarker = /^\[([ xX])\]\s+/

const languageAliases: Record<string, string> = {
  bat: 'dos', 'c++': 'cpp', 'c#': 'csharp', cc: 'cpp', cmd: 'dos', console: 'shell', cs: 'csharp', docker: 'dockerfile', dotnet: 'csharp',
  'f#': 'fsharp', fs: 'fsharp', golang: 'go', hs: 'haskell', java: 'java', jsx: 'javascript',
  htm: 'xml', html: 'xml', js: 'javascript', kt: 'kotlin', ps1: 'powershell',
  py: 'python', rb: 'ruby', rs: 'rust', shell: 'bash', 'shell-session': 'shell', sh: 'bash', svg: 'xml',
  text: 'plaintext', ts: 'typescript', tsx: 'typescript', vue: 'xml', yml: 'yaml', zsh: 'bash',
}

type LanguageModule = { default: LanguageFn }
const languageModules = import.meta.glob<LanguageModule>([
  '../../node_modules/highlight.js/es/languages/*.js',
  '!../../node_modules/highlight.js/es/languages/*.js.js',
])
const languageLoaders = new Map(
  Object.entries(languageModules).map(([path, loader]) => [
    path.slice(path.lastIndexOf('/') + 1, -3),
    loader,
  ]),
)
const languagePromises = new Map<string, Promise<boolean>>()

function resolveLanguage(language: string): string {
  return Object.hasOwn(languageAliases, language) ? languageAliases[language] : language
}

async function loadLanguage(resolvedLanguage: string): Promise<boolean> {
  const existing = languagePromises.get(resolvedLanguage)
  if (existing) return existing
  if (hl.getLanguage(resolvedLanguage)) return false

  const loader = languageLoaders.get(resolvedLanguage)
  if (!loader) return false

  const promise = loader()
    .then((module) => {
      hl.registerLanguage(resolvedLanguage, module.default)
      return true
    })
    .catch(() => false)
    .finally(() => languagePromises.delete(resolvedLanguage))
  languagePromises.set(resolvedLanguage, promise)
  return promise
}

function fenceLanguage(info: string): string {
  return info.trim().split(/\s+/, 1)[0].toLowerCase()
}

export async function loadMarkdownLanguages(document: ReturnType<typeof parseMarkdown>): Promise<boolean> {
  const languages = new Set<string>()
  for (const token of document.tokens) {
    if (token.type !== 'fence') continue
    const language = fenceLanguage(token.info)
    if (language && language !== 'mermaid') languages.add(resolveLanguage(language))
    if (language === 'jsx' || language === 'tsx') languages.add('xml')
  }
  if (languages.has('xml')) {
    languages.add('css')
    languages.add('javascript')
  }
  if (languages.has('shell')) languages.add('bash')
  const loaded = await Promise.all([...languages].map(loadLanguage))
  return loaded.some(Boolean)
}

const md: MarkdownIt = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: true,
})

md.enable(['table', 'strikethrough'])
enableMarkdownImageEmbeds(md)
md.renderer.rules.table_open = (tokens: Token[], index: number) => {
  const attributes = tokens[index].attrs
    ?.map(([name, value]) => ` ${escapeHtml(name)}="${escapeHtml(value)}"`)
    .join('') ?? ''
  return `<div class="table-scroll"><table${attributes}>\n`
}
md.renderer.rules.table_close = () => '</table></div>\n'

function renderMermaidBlock(code: string, sourceLine?: number): string {
  const sourceAttribute = sourceLine === undefined ? '' : ` data-source-line="${sourceLine}"`
  return `<div class="mermaid-diagram" data-mermaid-diagram${sourceAttribute}>
    <pre class="mermaid-source"><code>${escapeHtml(code)}</code></pre>
  </div>\n`
}

function renderCodeBlock(code: string, info: string, sourceLine?: number): string {
  const requestedLanguage = fenceLanguage(info)
  if (requestedLanguage === 'mermaid') return renderMermaidBlock(code, sourceLine)

  const resolvedLanguage = resolveLanguage(requestedLanguage)
  const languageLabel = escapeHtml(requestedLanguage || 'text')
  const isSupported = Boolean(resolvedLanguage && hl.getLanguage(resolvedLanguage))
  const highlighted = isSupported
    ? hl.highlight(code, { language: resolvedLanguage }).value
    : escapeHtml(code)
  const languageClass = isSupported ? ` language-${escapeHtml(resolvedLanguage)}` : ''
  const lineCount = Math.max(1, code.replace(/\n$/, '').split('\n').length)
  const lineNumbers = Array.from({ length: lineCount }, (_, index) => `<span>${index + 1}</span>`).join('')

  const sourceAttribute = sourceLine === undefined ? '' : ` data-source-line="${sourceLine}"`
  return `<div class="code-block" data-language="${languageLabel}"${sourceAttribute}>
    <div class="code-toolbar"><span class="code-language">${languageLabel}</span><button type="button" class="copy-code-button" data-copy-code aria-label="复制代码">复制</button></div>
    <div class="code-scroll"><span class="code-line-numbers" aria-hidden="true">${lineNumbers}</span><pre><code class="hljs${languageClass}">${highlighted}</code></pre></div>
  </div>\n`
}

md.renderer.rules.fence = (tokens: Token[], index: number) => renderCodeBlock(
  tokens[index].content,
  tokens[index].info,
  Number(tokens[index].attrGet('data-source-line')),
)
md.renderer.rules.code_block = (tokens: Token[], index: number) => renderCodeBlock(
  tokens[index].content,
  '',
  Number(tokens[index].attrGet('data-source-line')),
)

md.core.ruler.after('inline', 'task-lists', (state) => {
  for (let index = 2; index < state.tokens.length; index += 1) {
    const inline = state.tokens[index]
    const paragraphOpen = state.tokens[index - 1]
    const listItemOpen = state.tokens[index - 2]
    if (inline.type !== 'inline' || paragraphOpen.type !== 'paragraph_open' || listItemOpen.type !== 'list_item_open') continue

    const firstText = inline.children?.find((child) => child.type === 'text')
    const match = firstText?.content.match(taskListMarker)
    if (!firstText || !match) continue

    const checked = match[1].toLowerCase() === 'x'
    firstText.content = firstText.content.slice(match[0].length)
    inline.content = inline.content.slice(match[0].length)
    const checkbox = new Token('html_inline', '', 0)
    checkbox.content = `<input class="task-list-checkbox" type="checkbox" disabled${checked ? ' checked' : ''}>`
    inline.children?.unshift(checkbox)
    listItemOpen.attrJoin('class', 'task-list-item')
    if (checked) listItemOpen.attrJoin('class', 'is-complete')
  }
})

md.renderer.rules.link_open = (tokens: Token[], index: number, options, _env, self) => {
  const token = tokens[index]
  if (isExternalLink(token.attrGet('href') ?? '')) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
  }
  return self.renderToken(tokens, index, options)
}

function tokenText(tokens: Token[]): string {
  return tokens
    .map((token) => token.type === 'text' || token.type === 'code_inline' ? token.content : token.children ? tokenText(token.children) : '')
    .join('')
}

function slugify(text: string, used: Map<string, number>): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-') || 'section'
  const count = used.get(base) ?? 0
  used.set(base, count + 1)
  return count === 0 ? base : `${base}-${count + 1}`
}

function normalizeIndentation(source: string): string {
  return source
    .replace(/\r\n?/g, '\n')
    .replace(/^\uFEFF/gm, '')
    .replace(/^[\t \u00a0\u1680\u2000-\u200b\u202f\u205f\u2060\u3000]+/gm, (indent) => indent
      .replace(/[\u200b\u2060]/g, '')
      .replace(/\u3000/g, '  ')
      .replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f]/g, ' '))
}

interface NormalizedMarkdown {
  source: string
  lineMap: number[]
}

function stripFrontMatter(document: NormalizedMarkdown): NormalizedMarkdown {
  const lines = document.source.split('\n')
  if (lines[0]?.trim() !== '---') return document

  const closingIndex = lines.findIndex((line, index) => index > 0 && index <= 200 && /^(---|\.\.\.)\s*$/.test(line))
  if (closingIndex < 2) return document
  const looksLikeProperties = lines.slice(1, closingIndex).some((line) => /^[A-Za-z0-9_-]+\s*:/.test(line.trim()))
  return looksLikeProperties
    ? { source: lines.slice(closingIndex + 1).join('\n'), lineMap: document.lineMap.slice(closingIndex + 1) }
    : document
}

function tableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  if (!trimmed.includes('|')) return []
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.trim())
}

function isTableSeparator(line: string): boolean {
  const cells = tableCells(line)
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell))
}

function isTableRow(line: string): boolean {
  return tableCells(line).length >= 2
}

function nextNonBlankLine(lines: string[], start: number): number {
  let index = start
  while (index < lines.length && lines[index].trim() === '') index += 1
  return index
}

function normalizeLooseTables(document: NormalizedMarkdown): NormalizedMarkdown {
  const lines = document.source.split('\n')
  const output: string[] = []
  const lineMap: number[] = []
  let index = 0
  let fenceMarker = ''
  let fenceLength = 0

  while (index < lines.length) {
    const line = lines[index]
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/)
    if (fenceMarker) {
      output.push(line)
      lineMap.push(document.lineMap[index])
      if (fence && fence[1][0] === fenceMarker && fence[1].length >= fenceLength) {
        fenceMarker = ''
        fenceLength = 0
      }
      index += 1
      continue
    }
    if (fence) {
      fenceMarker = fence[1][0]
      fenceLength = fence[1].length
      output.push(line)
      lineMap.push(document.lineMap[index])
      index += 1
      continue
    }

    const separatorIndex = isTableRow(line) ? nextNonBlankLine(lines, index + 1) : -1
    if (separatorIndex < 0 || separatorIndex >= lines.length || !isTableSeparator(lines[separatorIndex])) {
      output.push(line)
      lineMap.push(document.lineMap[index])
      index += 1
      continue
    }

    output.push(line, lines[separatorIndex])
    lineMap.push(document.lineMap[index], document.lineMap[separatorIndex])
    index = separatorIndex + 1
    while (index < lines.length) {
      const rowIndex = nextNonBlankLine(lines, index)
      if (rowIndex < lines.length && isTableRow(lines[rowIndex])) {
        output.push(lines[rowIndex])
        lineMap.push(document.lineMap[rowIndex])
        index = rowIndex + 1
        continue
      }
      output.push(...lines.slice(index, rowIndex))
      lineMap.push(...document.lineMap.slice(index, rowIndex))
      index = rowIndex
      break
    }
  }

  return { source: output.join('\n'), lineMap }
}

function normalizeMarkdownSource(source: string): NormalizedMarkdown {
  const normalized = normalizeIndentation(source)
  const document = {
    source: normalized,
    lineMap: normalized.split('\n').map((_, index) => index),
  }
  return normalizeLooseTables(stripFrontMatter(document))
}

export function parseMarkdown(source: string) {
  const normalized = normalizeMarkdownSource(source)
  const env = {}
  const tokens = md.parse(normalized.source, env)
  const headings: HeadingItem[] = []
  const used = new Map<string, number>()

  tokens.forEach((token, index) => {
    if (token.map && (token.block || token.type === 'fence' || token.type === 'code_block')) {
      token.attrSet('data-source-line', String(normalized.lineMap[token.map[0]] ?? token.map[0]))
    }
    if (token.type !== 'heading_open') return
    const inline = tokens[index + 1]
    const text = inline?.type === 'inline' ? tokenText(inline.children ?? []) : ''
    const id = slugify(text, used)
    token.attrSet('id', id)
    headings.push({ id, text, level: Number(token.tag.slice(1)) })
  })

  return { tokens, env, headings }
}

export function renderMarkdown(document: ReturnType<typeof parseMarkdown>): { html: string; headings: HeadingItem[] } {
  return {
    html: DOMPurify.sanitize(prepareMarkdownImages(md.renderer.render(document.tokens, md.options, document.env)), {
      ADD_ATTR: ['target', 'data-source-line'],
    }),
    headings: document.headings,
  }
}
