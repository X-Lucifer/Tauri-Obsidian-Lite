import { nextTick, watch } from 'vue'
import type { ThemeMode } from '@/types'

interface MermaidRendererOptions {
  html: () => string
  theme: () => ThemeMode
  onRendered?: () => void
}

let diagramSequence = 0

function showRenderError(element: HTMLElement) {
  element.querySelector(':scope > .mermaid-rendered')?.remove()
  element.querySelector(':scope > .mermaid-error')?.remove()
  element.classList.add('has-error')
  element.classList.remove('is-rendered')
  const message = document.createElement('div')
  message.className = 'mermaid-error'
  message.setAttribute('role', 'alert')
  message.textContent = 'Mermaid 图表渲染失败，请检查图表语法。'
  element.prepend(message)
}

export function useMermaidDiagrams(
  root: Readonly<{ value: HTMLElement | null }>,
  options: MermaidRendererOptions,
) {
  let revision = 0

  watch([options.html, options.theme], async (_value, _oldValue, onCleanup) => {
    const currentRevision = ++revision
    let cancelled = false
    onCleanup(() => { cancelled = true })

    await nextTick()
    const container = root.value
    const diagrams = container
      ? [...container.querySelectorAll<HTMLElement>('[data-mermaid-diagram]')]
      : []
    if (diagrams.length === 0 || cancelled) return

    const { default: mermaid } = await import('mermaid')
    if (cancelled || currentRevision !== revision) return

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      theme: options.theme() === 'dark' ? 'dark' : 'default',
    })

    for (const element of diagrams) {
      if (cancelled || currentRevision !== revision) return
      const source = element.querySelector('code')?.textContent ?? ''
      try {
        const id = `mermaid-diagram-${++diagramSequence}`
        const { svg, bindFunctions } = await mermaid.render(id, source)
        if (cancelled || currentRevision !== revision || !element.isConnected) return
        const output = document.createElement('div')
        output.className = 'mermaid-rendered'
        output.innerHTML = svg
        element.querySelector(':scope > .mermaid-rendered')?.remove()
        element.querySelector(':scope > .mermaid-error')?.remove()
        element.append(output)
        element.classList.add('is-rendered')
        element.classList.remove('has-error')
        bindFunctions?.(output)
      } catch (reason) {
        if (cancelled || currentRevision !== revision || !element.isConnected) return
        console.warn('Mermaid diagram rendering failed', reason)
        showRenderError(element)
      }
    }

    if (!cancelled && currentRevision === revision) options.onRendered?.()
  }, { immediate: true })
}
