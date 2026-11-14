export function isExternalLink(href: string): boolean {
  const target = href.trim()
  if (/^(?:file:|[a-z]:[\\/])/i.test(target)) return false
  return target.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(target)
}

export function parseInternalLink(href: string): { path: string; fragment: string | null } {
  const target = href.trim()
  const hashIndex = target.indexOf('#')
  const path = (hashIndex < 0 ? target : target.slice(0, hashIndex)).split('?', 1)[0]
  let fragment = hashIndex < 0 ? null : target.slice(hashIndex + 1)
  if (fragment !== null) {
    try { fragment = decodeURIComponent(fragment) } catch { /* Keep literal percent signs in anchors. */ }
  }
  return { path, fragment }
}
