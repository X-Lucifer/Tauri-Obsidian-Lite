<script setup lang="ts">
import { nextTick, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import { useMermaidDiagrams } from '@/composables/useMermaidDiagrams'
import { useMarkdownImages } from '@/composables/useMarkdownImages'
import ZoomControls from '@/components/ZoomControls.vue'
import { useZoom } from '@/composables/useZoom'
import type { ScrollSyncPosition, ThemeMode } from '@/types'

const props = defineProps<{ html: string; fileName: string; filePath: string; folderPath: string; lineCount: number; theme: ThemeMode }>()
const emit = defineEmits<{
  scrollPosition: [position: ScrollSyncPosition]
  openLink: [href: string]
}>()
const previewScroll = useTemplateRef<HTMLDivElement>('previewScroll')
const { zoomLevel, handleZoomWheel } = useZoom()
let scrollFrame = 0
let suppressedScrollTop: number | undefined
let lastExternalPosition: ScrollSyncPosition | undefined

interface ScrollAnchor {
  line: number
  top: number
}

function scrollMaximum(): number {
  const scroller = previewScroll.value
  return scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : 0
}

function scrollAnchors(): ScrollAnchor[] {
  const scroller = previewScroll.value
  if (!scroller) return []
  const maximum = scrollMaximum()
  const lastLine = Math.max(0, props.lineCount - 1)
  const scrollerTop = scroller.getBoundingClientRect().top
  const anchors: ScrollAnchor[] = [{ line: 0, top: 0 }]

  scroller.querySelectorAll<HTMLElement>('[data-source-line]').forEach((element) => {
    const line = Math.min(lastLine, Math.max(0, Number(element.dataset.sourceLine)))
    const top = Math.min(maximum, Math.max(0, element.getBoundingClientRect().top - scrollerTop + scroller.scrollTop))
    const previous = anchors[anchors.length - 1]
    if (!Number.isFinite(line) || line <= previous.line || top <= previous.top) return
    anchors.push({ line, top })
  })

  const previous = anchors[anchors.length - 1]
  if (lastLine > previous.line && maximum > previous.top) anchors.push({ line: lastLine, top: maximum })
  else if (lastLine === previous.line) previous.top = maximum
  return anchors
}

function interpolate(value: number, anchors: ScrollAnchor[], from: 'line' | 'top', to: 'line' | 'top'): number {
  if (anchors.length === 0) return 0
  for (let index = 1; index < anchors.length; index += 1) {
    const previous = anchors[index - 1]
    const next = anchors[index]
    if (value > next[from]) continue
    const distance = next[from] - previous[from]
    if (distance <= 0) return next[to]
    const progress = (value - previous[from]) / distance
    return previous[to] + progress * (next[to] - previous[to])
  }
  return anchors[anchors.length - 1][to]
}

function currentScrollPosition(): ScrollSyncPosition {
  const scroller = previewScroll.value
  if (!scroller) return { line: 0, ratio: 0 }
  const maximum = scrollMaximum()
  const top = Math.min(maximum, Math.max(0, scroller.scrollTop))
  const ratio = maximum > 0 ? top / maximum : 0
  const anchors = scrollAnchors()
  const line = anchors.length > 1
    ? interpolate(top, anchors, 'top', 'line')
    : ratio * Math.max(0, props.lineCount - 1)
  return { line, ratio }
}

function handlePreviewScroll() {
  const scroller = previewScroll.value
  if (!scroller) return
  if (suppressedScrollTop !== undefined && Math.abs(scroller.scrollTop - suppressedScrollTop) <= 1) {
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
  const scroller = previewScroll.value
  if (!scroller) return
  lastExternalPosition = position
  const maximum = scrollMaximum()
  const anchors = scrollAnchors()
  let target = anchors.length > 1
    ? interpolate(position.line, anchors, 'line', 'top')
    : maximum * Math.min(1, Math.max(0, position.ratio))
  if (position.ratio >= .999) target = maximum
  target = Math.min(maximum, Math.max(0, target))
  if (Math.abs(scroller.scrollTop - target) <= 1) return
  scroller.scrollTop = target
  suppressedScrollTop = scroller.scrollTop
}

useMermaidDiagrams(previewScroll, {
  html: () => props.html,
  theme: () => props.theme,
  onRendered: () => {
    if (lastExternalPosition) scrollToPosition(lastExternalPosition)
  },
})
useMarkdownImages(previewScroll, props)

defineExpose({
  getScrollPosition: currentScrollPosition,
  scrollToPosition,
  scrollToAnchor,
})

function scrollToAnchor(id: string) {
  const root = previewScroll.value
  if (!root) return
  if (!id) root.scrollTop = 0
  else Array.from(root.querySelectorAll<HTMLElement>('[id]')).find((element) => element.id === id)?.scrollIntoView({ block: 'start' })
  lastExternalPosition = currentScrollPosition()
}

watch(() => props.html, async () => {
  await nextTick()
  if (lastExternalPosition) scrollToPosition(lastExternalPosition)
})

onBeforeUnmount(() => {
  if (scrollFrame) cancelAnimationFrame(scrollFrame)
})

function fallbackCopy(text: string): boolean {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  return copied
}

async function handlePreviewClick(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element)) return
  const link = target.closest('a[href]')
  if (link) {
    if (event.type === 'auxclick' && event.button !== 1) return
    event.preventDefault()
    // Read the authored path; the href property resolves relative links against the WebView URL.
    emit('openLink', link.getAttribute('href') ?? '')
    return
  }
  if (event.type === 'auxclick') return
  const button = target.closest<HTMLButtonElement>('[data-copy-code]')
  if (!button) return

  const code = button.closest('.code-block')?.querySelector('code')?.textContent ?? ''
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code)
    } else if (!fallbackCopy(code)) {
      throw new Error('copy failed')
    }
    button.textContent = '已复制'
    button.classList.add('is-copied')
    window.setTimeout(() => {
      if (!button.isConnected) return
      button.textContent = '复制'
      button.classList.remove('is-copied')
    }, 1400)
  } catch {
    button.textContent = fallbackCopy(code) ? '已复制' : '复制失败'
    window.setTimeout(() => { if (button.isConnected) button.textContent = '复制' }, 1400)
  }
}
</script>

<template>
  <section class="preview-pane" aria-label="Markdown 预览">
    <div class="pane-label"><span>Rendered</span><span>{{ props.fileName }}</span></div>
    <div ref="previewScroll" class="preview-scroll" @scroll.passive="handlePreviewScroll" @wheel="handleZoomWheel">
      <article class="markdown-body" :style="{ zoom: zoomLevel }" @click="handlePreviewClick" @auxclick="handlePreviewClick" v-html="props.html" />
    </div>
    <ZoomControls />
  </section>
</template>

<style scoped>
.preview-pane { position: relative; height: 100%; min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--surface-document); }
.pane-label { height: 34px; flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding: 0 .9rem; border-bottom: 1px solid var(--border-subtle); color: var(--text-faint); font-family: var(--font-mono); font-size: .6rem; letter-spacing: .07em; text-transform: uppercase; }
.pane-label span:last-child { max-width: 55%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-transform: none; letter-spacing: 0; }
.preview-scroll { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; touch-action: pan-y; }
.markdown-body { width: min(800px, calc(100% - 3rem)); min-height: 100%; margin: 0 auto; padding: 2.4rem 0 5rem; color: var(--text-document); font-family: var(--font-reading); font-size: .95rem; line-height: 1.64; overflow-wrap: anywhere; }
.markdown-body :deep(h1), .markdown-body :deep(h2), .markdown-body :deep(h3), .markdown-body :deep(h4), .markdown-body :deep(h5), .markdown-body :deep(h6) { position: relative; margin: 1.65em 0 .6em; color: var(--text-primary); font-family: var(--font-ui); line-height: 1.28; scroll-margin-top: 1.5rem; }
.markdown-body :deep(h1) { margin-top: 0; font-size: 2.15rem; font-weight: 760; letter-spacing: -.04em; }
.markdown-body :deep(h2) { padding-bottom: .5rem; border-bottom: 1px solid var(--border-default); font-size: 1.45rem; }
.markdown-body :deep(h3) { font-size: 1.12rem; }
.markdown-body :deep(p) { margin: .68em 0; }
.markdown-body :deep(br) { content: ''; }
.markdown-body :deep(a) { color: var(--accent-strong); text-decoration-color: color-mix(in srgb, var(--accent) 40%, transparent); text-underline-offset: 3px; }
.markdown-body :deep(a:hover) { text-decoration-color: var(--accent); }
.markdown-body :deep(blockquote) { margin: 1rem 0; padding: .65rem .9rem; border-left: 3px solid var(--accent); background: var(--accent-soft); color: var(--text-secondary); }
.markdown-body :deep(blockquote p) { margin: 0; }
.markdown-body :deep(code) { padding: .16em .38em; border: 1px solid var(--border-subtle); border-radius: 4px; background: var(--surface-code); color: var(--code-inline); font-family: var(--font-mono); font-size: .86em; }
.markdown-body :deep(.code-block) { margin: 1rem 0; overflow: hidden; border: 1px solid var(--code-border); border-radius: var(--radius-md); background: var(--code-block); box-shadow: var(--shadow-inset); }
.markdown-body :deep(.code-toolbar) { height: 32px; display: flex; align-items: center; justify-content: space-between; padding: 0 .45rem 0 .75rem; border-bottom: 1px solid var(--code-border); background: var(--code-toolbar); }
.markdown-body :deep(.code-language) { color: var(--text-faint); font-family: var(--font-mono); font-size: .54rem; font-weight: 600; letter-spacing: .07em; text-transform: uppercase; }
.markdown-body :deep(.copy-code-button) { height: 24px; display: inline-flex; align-items: center; gap: .3rem; padding: 0 .48rem; border: 0; border-radius: 5px; background: transparent; color: var(--text-muted); font-family: var(--font-ui); font-size: .62rem; }
.markdown-body :deep(.copy-code-button::before) { content: ''; width: 9px; height: 9px; border: 1px solid currentColor; border-radius: 2px; box-shadow: 3px -3px 0 -1px var(--code-toolbar), 3px -3px 0 0 currentColor; }
.markdown-body :deep(.copy-code-button:hover) { background: var(--surface-hover); color: var(--text-primary); }
.markdown-body :deep(.copy-code-button.is-copied) { color: var(--accent-strong); }
.markdown-body :deep(.code-scroll) { display: grid; grid-template-columns: auto minmax(0, 1fr); overflow: hidden; }
.markdown-body :deep(.code-line-numbers) { display: block; padding: .85rem .65rem; border-right: 1px solid var(--code-border); background: color-mix(in srgb, var(--code-toolbar) 72%, transparent); color: var(--text-faint); font-family: var(--font-mono); font-size: .77rem; line-height: 1.52; text-align: right; user-select: none; }
.markdown-body :deep(.code-line-numbers span) { display: block; min-width: 1.5em; }
.markdown-body :deep(pre) { margin: 0; padding: .85rem 1rem; border: 0; border-radius: 0; background: transparent; box-shadow: none; overflow: auto; }
.markdown-body :deep(pre code) { display: block; padding: 0; border: 0; background: transparent; color: var(--code-normal); font-size: .77rem; line-height: 1.52; }
.markdown-body :deep(.hljs-comment), .markdown-body :deep(.hljs-quote) { color: var(--code-comment); font-style: italic; }
.markdown-body :deep(.hljs-keyword), .markdown-body :deep(.hljs-selector-tag), .markdown-body :deep(.hljs-doctag) { color: var(--code-keyword); }
.markdown-body :deep(.hljs-title), .markdown-body :deep(.hljs-section), .markdown-body :deep(.hljs-selector-id), .markdown-body :deep(.hljs-selector-class), .markdown-body :deep(.hljs-built_in) { color: var(--code-function); }
.markdown-body :deep(.hljs-string), .markdown-body :deep(.hljs-regexp), .markdown-body :deep(.hljs-addition), .markdown-body :deep(.hljs-meta .hljs-string) { color: var(--code-string); }
.markdown-body :deep(.hljs-number), .markdown-body :deep(.hljs-literal), .markdown-body :deep(.hljs-symbol), .markdown-body :deep(.hljs-bullet), .markdown-body :deep(.hljs-variable), .markdown-body :deep(.hljs-template-variable) { color: var(--code-value); }
.markdown-body :deep(.hljs-type), .markdown-body :deep(.hljs-class .hljs-title), .markdown-body :deep(.hljs-strong) { color: var(--code-important); }
.markdown-body :deep(.hljs-attr), .markdown-body :deep(.hljs-property), .markdown-body :deep(.hljs-attribute) { color: var(--code-property); }
.markdown-body :deep(.hljs-tag), .markdown-body :deep(.hljs-name), .markdown-body :deep(.hljs-deletion) { color: var(--code-tag); }
.markdown-body :deep(.hljs-operator) { color: var(--code-operator); }
.markdown-body :deep(.hljs-punctuation), .markdown-body :deep(.hljs-subst), .markdown-body :deep(.hljs-meta) { color: var(--code-punctuation); }
.markdown-body :deep(.mermaid-diagram) { margin: 1rem 0; padding: 1rem; overflow: auto hidden; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-sunken); text-align: center; }
.markdown-body :deep(.mermaid-diagram svg) { display: block; max-width: 100%; height: auto; margin: 0 auto; }
.markdown-body :deep(.mermaid-source) { padding: .85rem 1rem; text-align: left; }
.markdown-body :deep(.mermaid-diagram.is-rendered .mermaid-source) { display: none; }
.markdown-body :deep(.mermaid-rendered) { min-width: max-content; }
.markdown-body :deep(.mermaid-error) { margin-bottom: .75rem; color: var(--danger); font-family: var(--font-ui); font-size: .75rem; text-align: left; }
.markdown-body :deep(.mermaid-diagram.has-error) { border-color: color-mix(in srgb, var(--danger) 45%, var(--border-default)); }
.markdown-body :deep(img) { max-width: 100%; border-radius: var(--radius-md); }
.markdown-body :deep(img:not([height])) { height: auto; }
.markdown-body :deep(hr) { margin: 2.5rem 0; border: 0; border-top: 1px solid var(--border-default); }
.markdown-body :deep(.table-scroll) { width: 100%; margin: 1rem 0; overflow-x: auto; border: 1px solid var(--border-default); border-radius: var(--radius-md); }
.markdown-body :deep(table) { width: 100%; min-width: 480px; border-collapse: collapse; font-family: var(--font-ui); font-size: .82rem; }
.markdown-body :deep(th), .markdown-body :deep(td) { padding: .48rem .65rem; border-right: 1px solid var(--border-default); border-bottom: 1px solid var(--border-default); text-align: left; vertical-align: top; }
.markdown-body :deep(th:last-child), .markdown-body :deep(td:last-child) { border-right: 0; }
.markdown-body :deep(tr:last-child td) { border-bottom: 0; }
.markdown-body :deep(th) { background: var(--surface-sunken); color: var(--text-primary); font-weight: 650; white-space: nowrap; }
.markdown-body :deep(tbody tr:nth-child(even)) { background: color-mix(in srgb, var(--surface-sunken) 48%, transparent); }
.markdown-body :deep(ul), .markdown-body :deep(ol) { margin: .7rem 0; padding-left: 1.55rem; }
.markdown-body :deep(li) { margin: .16rem 0; }
.markdown-body :deep(li > p) { margin: .25rem 0; }
.markdown-body :deep(.task-list-item) { list-style: none; }
.markdown-body :deep(.task-list-checkbox) { position: relative; width: 16px; height: 16px; margin: 0 .48rem 0 -1.45rem; appearance: none; border: 1.5px solid var(--text-faint); border-radius: 3px; background: transparent; vertical-align: -.16em; }
.markdown-body :deep(.task-list-checkbox:checked) { border-color: var(--accent); background: var(--accent); }
.markdown-body :deep(.task-list-checkbox:checked::after) { content: ''; position: absolute; left: 4px; top: 1px; width: 4px; height: 8px; border: solid var(--accent-contrast); border-width: 0 2px 2px 0; transform: rotate(45deg); }
.markdown-body :deep(.task-list-item.is-complete) { color: var(--text-faint); text-decoration: line-through; text-decoration-thickness: 1px; }
.markdown-body :deep(details) { margin: .8rem 0; padding: .55rem .75rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--surface-sunken); }
.markdown-body :deep(summary) { color: var(--text-primary); font-family: var(--font-ui); font-weight: 650; cursor: pointer; }
.markdown-body :deep(kbd) { padding: .12em .38em; border: 1px solid var(--border-default); border-bottom-width: 2px; border-radius: 4px; background: var(--surface-sunken); color: var(--text-secondary); font-family: var(--font-mono); font-size: .78em; }
.markdown-body :deep(::selection) { background: color-mix(in srgb, var(--accent) 30%, transparent); }
@media (max-width: 700px) { .markdown-body { width: calc(100% - 2rem); padding-top: 1.75rem; } .markdown-body :deep(h1) { font-size: 1.75rem; } }
</style>
