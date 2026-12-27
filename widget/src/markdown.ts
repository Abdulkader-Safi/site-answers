/** Bold, code, links and lists, built as elements. Everything else stays plain text, so nothing in an answer can run. */
const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g
const LIST = /^\s*(?:([-*])|\d+\.)\s+(.*)$/

/** Null for anything but a web, email or phone link. */
export function safeUrl(url: string): string | null {
  try {
    const { protocol, href } = new URL(url, location.href)
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(protocol) ? href : null
  } catch {
    return null
  }
}

export function link(url: string, label: string): HTMLAnchorElement | null {
  const href = safeUrl(url)
  if (!href) return null
  const a = document.createElement('a')
  a.href = href
  a.textContent = label
  // The chat stays open on the same website, so only links that leave it get a new tab.
  if (/^https?:/.test(href) && new URL(href).origin !== location.origin) {
    a.target = '_blank'
    a.rel = 'noopener'
  }
  return a
}

function inline(parent: HTMLElement, text: string) {
  let from = 0
  for (const match of text.matchAll(INLINE)) {
    const [all, bold, code, label, url] = match
    parent.append(text.slice(from, match.index))
    from = match.index + all.length
    if (bold !== undefined) inline(parent.appendChild(document.createElement('strong')), bold)
    else if (code !== undefined) parent.appendChild(document.createElement('code')).textContent = code
    else parent.append(link(url, label) ?? all)
  }
  parent.append(text.slice(from))
}

export function markdown(text: string): DocumentFragment {
  const out = document.createDocumentFragment()
  for (const block of text.trim().split(/\n\s*\n/)) {
    let current: HTMLElement | undefined
    for (const line of block.split('\n')) {
      const item = line.match(LIST)
      const tag = item ? (item[1] ? 'ul' : 'ol') : 'p'
      if (current?.localName !== tag) current = out.appendChild(document.createElement(tag))
      else if (!item) current.append(document.createElement('br'))
      inline(item ? current.appendChild(document.createElement('li')) : current, item ? item[2] : line)
    }
  }
  return out
}
