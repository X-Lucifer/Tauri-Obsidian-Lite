<script setup lang="ts">
import { Compartment, EditorState } from '@codemirror/state'
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { defaultKeymap, history, indentWithTab, redo, undo } from '@codemirror/commands'
import { highlightSelectionMatches, openSearchPanel } from '@codemirror/search'
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark'
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers, rectangularSelection } from '@codemirror/view'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import type { ScrollSyncPosition, ThemeMode } from '@/types'
import { shortcutToCodeMirror } from '@/settings'
import ZoomControls from '@/components/ZoomControls.vue'
import { useZoom } from '@/composables/useZoom'

const props = defineProps<{ content: string; theme: ThemeMode; shortcuts: Record<string, string> }>()
const emit = defineEmits<{
  updateContent: [value: string]
  save: []
  scrollPosition: [position: ScrollSyncPosition]
}>()
const editorHost = useTemplateRef<HTMLDivElement>('editorHost')
const { zoomLevel, handleZoomWheel } = useZoom()
const themeCompartment = new Compartment()
let view: EditorView | undefined
let scrollFrame = 0
let suppressedScrollTop: number | undefined

type EditorCommand = (target: EditorView) => boolean

function wrapSelection(open: string, close = open): EditorCommand {
  return (target) => {
    const selection = target.state.selection.main
    const selected = target.state.sliceDoc(selection.from, selection.to)
    const before = target.state.sliceDoc(Math.max(0, selection.from - open.length), selection.from)
    const after = target.state.sliceDoc(selection.to, selection.to + close.length)

    if (selected && selected.startsWith(open) && selected.endsWith(close)) {
      target.dispatch({
        changes: [
          { from: selection.from, to: selection.from + open.length },
          { from: selection.to - close.length, to: selection.to },
        ],
        selection: { anchor: selection.from, head: selection.to - open.length - close.length },
        scrollIntoView: true,
      })
    } else if (before === open && after === close) {
      target.dispatch({
        changes: [
          { from: selection.from - open.length, to: selection.from },
          { from: selection.to, to: selection.to + close.length },
        ],
        selection: { anchor: selection.from - open.length, head: selection.to - open.length },
        scrollIntoView: true,
      })
    } else {
      target.dispatch({
        changes: [
          { from: selection.from, insert: open },
          { from: selection.to, insert: close },
        ],
        selection: selected
          ? { anchor: selection.from + open.length, head: selection.to + open.length }
          : { anchor: selection.from + open.length },
        scrollIntoView: true,
      })
    }
    return true
  }
}

const insertLink: EditorCommand = (target) => {
  const selection = target.state.selection.main
  const selected = target.state.sliceDoc(selection.from, selection.to)
  const label = selected || '链接文字'
  const url = 'https://'
  const insert = `[${label}](${url})`
  const urlFrom = selection.from + label.length + 3
  target.dispatch({
    changes: { from: selection.from, to: selection.to, insert },
    selection: selected
      ? { anchor: urlFrom, head: urlFrom + url.length }
      : { anchor: selection.from + 1, head: selection.from + 1 + label.length },
    scrollIntoView: true,
  })
  return true
}

function replaceLinePrefixes(kind: 'heading' | 'unordered' | 'ordered', level = 1): EditorCommand {
  return (target) => {
    const selection = target.state.selection.main
    const firstLine = target.state.doc.lineAt(selection.from)
    const selectionEnd = selection.to > selection.from && target.state.doc.lineAt(selection.to).from === selection.to
      ? selection.to - 1
      : selection.to
    const lastLine = target.state.doc.lineAt(selectionEnd)
    const lines: Array<{ from: number; to: number; text: string }> = []
    for (let position = firstLine.from; position <= lastLine.from;) {
      const line = target.state.doc.lineAt(position)
      lines.push(line)
      if (line.to >= lastLine.to || line.to === target.state.doc.length) break
      position = line.to + 1
    }

    const pattern = kind === 'heading' ? /^(#{1,6})\s+/ : kind === 'unordered' ? /^[-*+]\s+/ : /^\d+\.\s+/
    const desired = kind === 'heading' ? `${'#'.repeat(level)} ` : kind === 'unordered' ? '- ' : ''
    const removeOnly = lines.every((line) => kind === 'ordered' ? pattern.test(line.text) : line.text.startsWith(desired))
    const changes = lines.map((line, index) => {
      const existing = line.text.match(pattern)?.[0] ?? ''
      const insert = removeOnly ? '' : kind === 'ordered' ? `${index + 1}. ` : desired
      return { from: line.from, to: line.from + existing.length, insert }
    })
    target.dispatch({ changes, scrollIntoView: true })
    return true
  }
}

const insertCodeBlock: EditorCommand = (target) => {
  const selection = target.state.selection.main
  const selected = target.state.sliceDoc(selection.from, selection.to)
  const insert = `\`\`\`\n${selected}\n\`\`\``
  target.dispatch({
    changes: { from: selection.from, to: selection.to, insert },
    selection: selected
      ? { anchor: selection.from + 4, head: selection.from + 4 + selected.length }
      : { anchor: selection.from + 4 },
    scrollIntoView: true,
  })
  return true
}

const lightTheme = EditorView.theme({
  '&': { color: '#35383d', backgroundColor: '#ffffff' },
  '.cm-content': { caretColor: '#7852ee' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#7852ee' },
  '.cm-gutters': { backgroundColor: '#f6f6f6', color: '#a1a3a8', border: 'none' },
  '.cm-activeLine': { backgroundColor: '#7852ee0a' },
  '.cm-activeLineGutter': { backgroundColor: '#7852ee14', color: '#7852ee' },
  '&.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: '#7852ee35 !important' },
}, { dark: false })

const darkTheme = EditorView.theme({
  '&': { color: '#dadada', backgroundColor: '#1e1e1e' },
  '.cm-content': { caretColor: '#a882ff' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#a882ff' },
  '.cm-gutters': { backgroundColor: '#212121', color: '#666666', border: 'none' },
  '.cm-activeLine': { backgroundColor: '#ffffff08' },
  '.cm-activeLineGutter': { backgroundColor: '#a882ff1a', color: '#a882ff' },
  '&.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: '#a882ff40 !important' },
  '.cm-panels': { backgroundColor: '#242424', color: '#dadada' },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid #363636' },
  '.cm-searchMatch': { backgroundColor: '#d8b95f52', outline: '1px solid #d8b95f88' },
  '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#a882ff4d' },
}, { dark: true })

function editorTheme(theme: ThemeMode) {
  return theme === 'dark'
    ? [darkTheme, syntaxHighlighting(oneDarkHighlightStyle)]
    : [lightTheme, syntaxHighlighting(defaultHighlightStyle)]
}

function currentScrollPosition(): ScrollSyncPosition {
  if (!view) return { line: 0, ratio: 0 }
  const scroller = view.scrollDOM
  const maximum = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  const top = Math.min(maximum, Math.max(0, scroller.scrollTop))
  const ratio = maximum > 0 ? top / maximum : 0
  const lastLine = Math.max(0, view.state.doc.lines - 1)
  if (top <= 1) return { line: 0, ratio }
  if (maximum - top <= 1) return { line: lastLine, ratio: 1 }

  const block = view.lineBlockAtHeight(top)
  const line = view.state.doc.lineAt(block.from).number - 1
  const fraction = block.height > 0 ? Math.min(1, Math.max(0, (top - block.top) / block.height)) : 0
  return { line: Math.min(lastLine, line + fraction), ratio }
}

function handleEditorScroll() {
  if (!view) return
  const top = view.scrollDOM.scrollTop
  if (suppressedScrollTop !== undefined && Math.abs(top - suppressedScrollTop) <= 1) {
    suppressedScrollTop = undefined
    return
  }
  suppressedScrollTop = undefined
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    emit('scrollPosition', currentScrollPosition())
  })
}

function scrollToPosition(position: ScrollSyncPosition) {
  if (!view) return
  const scroller = view.scrollDOM
  const maximum = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  const lastLine = Math.max(0, view.state.doc.lines - 1)
  const line = Math.min(lastLine, Math.max(0, position.line))
  let target = maximum * Math.min(1, Math.max(0, position.ratio))

  if (lastLine > 0) {
    const wholeLine = Math.floor(line)
    const block = view.lineBlockAt(view.state.doc.line(wholeLine + 1).from)
    target = block.top + (line - wholeLine) * block.height
  }
  if (line <= 0) target = 0
  if (position.ratio >= .999 || line >= lastLine) target = maximum

  target = Math.min(maximum, Math.max(0, target))
  if (Math.abs(scroller.scrollTop - target) <= 1) return
  scroller.scrollTop = target
  suppressedScrollTop = scroller.scrollTop
}

defineExpose({
  getScrollPosition: currentScrollPosition,
  scrollToPosition,
})

onMounted(() => {
  if (!editorHost.value) return
  view = new EditorView({
    parent: editorHost.value,
    state: EditorState.create({
      doc: props.content,
      extensions: [
        lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(), history(), drawSelection(),
        rectangularSelection(), highlightActiveLine(), highlightSelectionMatches(), EditorView.lineWrapping,
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        keymap.of([
          { key: shortcutToCodeMirror(props.shortcuts.bold), run: wrapSelection('**') },
          { key: shortcutToCodeMirror(props.shortcuts.italic), run: wrapSelection('*') },
          { key: shortcutToCodeMirror(props.shortcuts.insertLink), run: insertLink },
          { key: shortcutToCodeMirror(props.shortcuts.inlineCode), run: wrapSelection('`') },
          { key: shortcutToCodeMirror(props.shortcuts.heading1), run: replaceLinePrefixes('heading', 1) },
          { key: shortcutToCodeMirror(props.shortcuts.heading2), run: replaceLinePrefixes('heading', 2) },
          { key: shortcutToCodeMirror(props.shortcuts.heading3), run: replaceLinePrefixes('heading', 3) },
          { key: shortcutToCodeMirror(props.shortcuts.orderedList), run: replaceLinePrefixes('ordered') },
          { key: shortcutToCodeMirror(props.shortcuts.unorderedList), run: replaceLinePrefixes('unordered') },
          { key: shortcutToCodeMirror(props.shortcuts.codeBlock), run: insertCodeBlock },
          { key: shortcutToCodeMirror(props.shortcuts.find), run: openSearchPanel },
          { key: shortcutToCodeMirror(props.shortcuts.undo), run: undo },
          { key: shortcutToCodeMirror(props.shortcuts.redo), run: redo },
          { key: shortcutToCodeMirror(props.shortcuts.save), run: () => { emit('save'); return true } },
          indentWithTab,
          ...defaultKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) emit('updateContent', update.state.doc.toString())
        }),
        EditorView.contentAttributes.of({ 'aria-label': 'Markdown 源码编辑器', spellcheck: 'true' }),
        themeCompartment.of(editorTheme(props.theme)),
      ],
    }),
  })
  view.scrollDOM.addEventListener('scroll', handleEditorScroll, { passive: true })
  view.scrollDOM.addEventListener('wheel', handleZoomWheel)
})

watch(() => props.content, (value) => {
  if (!view || value === view.state.doc.toString()) return
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
})

watch(() => props.theme, (value) => {
  view?.dispatch({ effects: themeCompartment.reconfigure(editorTheme(value)) })
})

onBeforeUnmount(() => {
  if (scrollFrame) cancelAnimationFrame(scrollFrame)
  view?.scrollDOM.removeEventListener('scroll', handleEditorScroll)
  view?.scrollDOM.removeEventListener('wheel', handleZoomWheel)
  view?.destroy()
})
</script>

<template>
  <section class="editor-pane" aria-label="源码">
    <div class="pane-label"><span>Markdown</span><span>UTF-8</span></div>
    <div ref="editorHost" class="editor-host" :style="{ '--editor-zoom': zoomLevel }" />
    <ZoomControls />
  </section>
</template>

<style scoped>
.editor-pane { position: relative; height: 100%; min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--editor-bg); }
.pane-label { height: 34px; flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding: 0 .8rem; border-bottom: 1px solid var(--border-subtle); color: var(--text-faint); font-family: var(--font-mono); font-size: .6rem; letter-spacing: .07em; text-transform: uppercase; }
.editor-host { flex: 1; min-height: 0; overflow: hidden; }
.editor-host :deep(.cm-editor) { height: 100%; background: var(--editor-bg); font-family: var(--font-mono); font-size: .82rem; zoom: var(--editor-zoom, 1); }
.editor-host :deep(.cm-scroller) { padding: .7rem 0 3rem; line-height: 1.75; overscroll-behavior: contain; scrollbar-gutter: stable; touch-action: pan-y; }
.editor-host :deep(.cm-content) { padding: 0 1rem; }
.editor-host :deep(.cm-gutters) { min-width: 46px; padding-left: .25rem; border-right: 1px solid var(--border-subtle); }
.editor-host :deep(.cm-lineNumbers .cm-gutterElement) { min-width: 38px; padding: 0 .65rem 0 .35rem; color: var(--text-faint); text-align: right; }
.editor-host :deep(.cm-lineNumbers .cm-gutterElement.cm-activeLineGutter) { color: var(--accent-strong); }
.editor-host :deep(.cm-focused) { outline: none; }
.editor-host :deep(.cm-panel.cm-search) { padding: .45rem .6rem; }
.editor-host :deep(.cm-panel.cm-search input) { min-height: 28px; border: 1px solid var(--border-default); border-radius: 5px; background: var(--surface-sunken); color: var(--text-primary); }
.editor-host :deep(.cm-panel.cm-search button) { min-height: 28px; border: 1px solid var(--border-default); border-radius: 5px; background: var(--surface-raised); color: var(--text-secondary); }
</style>
