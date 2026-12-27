import { createHash } from 'node:crypto'
import { DomUtils, parseDocument } from 'htmlparser2'

import { words } from '../engine/understand'

const { findAll, findOne, getAttributeValue, textContent } = DomUtils
type Node = ReturnType<typeof parseDocument>['children'][number]
type Tag = ReturnType<typeof findAll>[number]
const isTag = (node: Node): node is Tag => 'attribs' in node
const isText = (node: Node): node is Extract<Node, { type: 'text' }> => node.type === 'text'

export type Item = {
  key: string
  title: string
  answer: string
  /** How a visitor may ask it. Empty for a page, which is found by its title. */
  questions: string[]
  topic: string
  linkUrl: string
  linkLabel: string
}

const MAX_ANSWER = 1200
/** More than any real answer has, HTML included. Keeps a hostile page from taking long. */
const MAX_HTML = 20_000
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()
const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16)

/** Changes when anything the import would write changes. */
export const hashOf = ({ title, answer, questions, topic, linkUrl, linkLabel }: Item) =>
  hash(JSON.stringify([title, answer, questions, topic, linkUrl, linkLabel]))

/** The addresses in a sitemap, and the other sitemaps it points to. */
export function readSitemap(xml: string): { pages: string[]; sitemaps: string[] } {
  const document = parseDocument(xml, { xmlMode: true })
  const list = (parent: string) =>
    findAll((node) => node.name === parent, document.children).flatMap((node) => {
      // Not the addresses of images, which sit deeper.
      const loc = node.children.find((child) => isTag(child) && child.name === 'loc')
      return loc ? [textContent(loc).trim()] : []
    })
  const root = document.children.find(isTag)?.name
  if (root !== 'urlset' && root !== 'sitemapindex') throw new Error('That is not a sitemap.')
  return { pages: list('url'), sitemaps: list('sitemap') }
}

/** The answer in the small markdown that the widget shows. Search engines let an answer hold some HTML. */
export function toMarkdown(html: string, base: string): string {
  const inside = (node: { children: Node[] }): string => node.children.map(write).join('')
  const write = (node: Node): string => {
    if (isText(node)) return node.data.replace(/\s+/g, ' ')
    if (!isTag(node) || /^(script|style)$/.test(node.name)) return ''
    const text = inside(node)
    switch (node.name) {
      case 'br': return '\n'
      case 'b': case 'strong': return text.trim() ? `**${text.trim()}**` : ''
      case 'li': return `\n- ${text.trim()}`
      case 'a': {
        const href = node.attribs.href ?? ''
        const url = URL.canParse(href, base) ? new URL(href, base) : undefined
        return url && /^(https?|mailto|tel):$/.test(url.protocol) && text.trim() ? `[${text.trim()}](${url.href})` : text
      }
      case 'p': case 'div': case 'ul': case 'ol': case 'h1': case 'h2': case 'h3': case 'h4': return `\n\n${text}\n\n`
      default: return text
    }
  }
  const text = inside(parseDocument(html.slice(0, MAX_HTML))).replace(/ +/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (text.length <= MAX_ANSWER) return text
  // Ends with a whole sentence, or else a whole word.
  const cut = text.slice(0, MAX_ANSWER - 3)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'), cut.lastIndexOf('? '), cut.lastIndexOf('! '))
  return end > MAX_ANSWER / 2 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}...`
}

type Json = Record<string, unknown>
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value])
const isType = (value: Json, type: string) => asList(value['@type']).includes(type)

/** Every object in the structured data, however deep. */
function objects(value: unknown, depth = 0): Json[] {
  if (depth > 8 || typeof value !== 'object' || value === null) return []
  if (Array.isArray(value)) return value.flatMap((item) => objects(item, depth + 1))
  return [value as Json, ...Object.values(value).flatMap((item) => objects(item, depth + 1))]
}

/** What a page gives: one item for the page itself, and one for each question in its structured data. */
export function readPage(html: string, address: string): Item[] {
  const document = parseDocument(html)
  const meta = (name: string) => {
    const tag = findOne((node) => node.name === 'meta' && [node.attribs.name, node.attribs.property].some((n) => n?.toLowerCase() === name), document.children)
    return tidy(tag ? (getAttributeValue(tag, 'content') ?? '') : '')
  }
  const { pathname } = new URL(address)
  const head = findOne((node) => node.name === 'head', document.children)
  const titleTag = findOne((node) => node.name === 'title', head?.children ?? document.children)
  const whole = tidy(titleTag ? textContent(titleTag) : '') || meta('og:title')
  // "Prices | My company": the end is the name of the website, except on the home page.
  const title = pathname === '/' ? whole : whole.replace(/(?<=\S) \| [^|]+$/, '')
  if (!title) throw new Error('The page has no title.')

  const parts = pathname.split('/').filter(Boolean)
  const common = { topic: parts.length > 1 ? decodeURIComponent(parts[0]).toLowerCase() : 'site', linkUrl: address, linkLabel: title.slice(0, 200) }
  const items = new Map<string, Item>()
  const description = meta('description') || meta('og:description')
  if (description) items.set(address, { key: address, title: title.slice(0, 200), answer: toMarkdown(description.replace(/</g, '&lt;'), address), questions: [], ...common })

  for (const script of findAll((node) => node.name === 'script' && /^application\/ld\+json/i.test(node.attribs.type ?? ''), document.children)) {
    let data: unknown
    try {
      data = JSON.parse(textContent(script))
    } catch {
      continue
    }
    for (const page of objects(data).filter((object) => isType(object, 'FAQPage'))) {
      for (const question of asList(page.mainEntity) as Json[]) {
        if (typeof question !== 'object' || question === null) continue
        const asked = tidy(toMarkdown(String(question.name ?? ''), address)).slice(0, 300)
        const accepted = asList(question.acceptedAnswer)[0] as Json | undefined
        const answer = toMarkdown(String(accepted?.text ?? ''), address)
        // The key follows the question, not its place on the page, so that a new first question moves nothing.
        const key = `${address}#${hash(words(asked).join(' ') || asked)}`
        if (asked && answer && !items.has(key)) items.set(key, { key, title: asked, answer, questions: [asked], ...common })
      }
    }
  }
  return [...items.values()]
}

/** Whether the owner's path rules let a page in. A rule covers the path itself and everything under it. */
export function isWanted(address: string, include: string[] = [], exclude: string[] = []): boolean {
  const { pathname } = new URL(address)
  const covers = (rule: string) => {
    const path = `/${rule.trim().replace(/^\/|\/?\*?$/g, '')}`
    return path === '/' || pathname === path || pathname.startsWith(`${path}/`)
  }
  return (!include.length || include.some(covers)) && !exclude.some(covers)
}
