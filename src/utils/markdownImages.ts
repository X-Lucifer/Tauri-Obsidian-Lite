import type MarkdownIt from 'markdown-it'

const imageExtension = /\.(?:svg|png|apng|jpe?g|jfif|gif|webp|bmp|ico|avif)$/i
const imageDataUrl = /^data:image\/(?:svg\+xml|png|apng|jpeg|gif|webp|bmp|x-icon|vnd\.microsoft\.icon|avif)[;,]/i
const embed = /^!\[\[([^\]\r\n|]+)(?:\|([^\]\r\n]+))?\]\]/

export function localImageReference(source: string): { path: string; fragment: string } | null {
  const value = source.trim()
  const hashIndex = value.indexOf('#')
  const fragment = hashIndex === -1 ? '' : value.slice(hashIndex)
  const path = (hashIndex === -1 ? value : value.slice(0, hashIndex)).split('?', 1)[0]
  if (/^file:/i.test(path)) {
    return /^file:\/\/(?:localhost)?\/[^/\\].*$/i.test(path) ? { path, fragment } : null
  }
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(path)
  const windowsDrive = /^[a-z]:(?:[\/\\]|%2f|%5c)/i.test(path)
  if (!path || /^[\/\\]{2}/.test(path) || (hasScheme && !windowsDrive)) return null
  return { path, fragment }
}

export function enableMarkdownImageEmbeds(md: MarkdownIt) {
  const validateLink = md.validateLink
  md.validateLink = (url) =>
    validateLink(url) || imageDataUrl.test(url) || (/^file:/i.test(url) && localImageReference(url) !== null)

  md.inline.ruler.before('image', 'image_embed', (state, silent) => {
    if (!state.src.startsWith('![[', state.pos)) return false
    const match = embed.exec(state.src.slice(state.pos, state.posMax))
    if (!match) return false
    const source = md.normalizeLink(match[1].trim())
    const reference = localImageReference(source)
    if (!reference || !imageExtension.test(reference.path)) return false

    if (!silent) {
      const image = state.push('image', 'img', 0)
      const label = match[2]?.trim()
      const dimensions = label?.match(/^([1-9]\d{0,4})(?:x([1-9]\d{0,4}))?$/i)
      image.attrs = [['src', source], ['alt', '']]
      const alt = new state.Token('text', '', 0)
      alt.content = label && !dimensions ? label : match[1].trim().split(/[\/\\]/).at(-1) ?? ''
      image.children = [alt]
      if (dimensions) {
        image.attrSet('width', dimensions[1])
        if (dimensions[2]) image.attrSet('height', dimensions[2])
      }
    }
    state.pos += match[0].length
    return true
  })
}

export function prepareMarkdownImages(html: string): string {
  if (!/<img\b/i.test(html)) return html
  const template = document.createElement('template')
  template.innerHTML = html
  for (const image of template.content.querySelectorAll('img')) {
    image.removeAttribute('data-local-image')
    const source = image.getAttribute('src')
    if (!source || !localImageReference(source)) continue
    image.setAttribute('data-local-image', source)
    image.removeAttribute('src')
    image.removeAttribute('srcset')
  }
  return template.innerHTML
}
