import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload } from 'payload'

import { idOf, newContentVersion } from '../lib/contentVersion'
import { forProject } from '../lib/forProject'
import { hashOf, isWanted, readPage, readSitemap, type Item } from '../lib/readPage'
import { FetchError, safeFetch } from '../lib/safeFetch'
import { websiteHosts } from '../lib/websiteHosts'
import type { Entry } from '../payload-types'

const PAGES_AT_ONCE = 4
const MAX_PAGES = 5000
const MAX_SITEMAPS = 50
/** Above this share of the entries, someone has to agree before they are archived. */
const MOST_ARCHIVED = 0.3

export type ImportResult = {
  /** "ask": too much would be archived, so nothing was changed. */
  status: 'done' | 'ask' | 'failed'
  /** Why the whole import failed. */
  error?: string
  added: number
  changed: number
  archived: number
  /** Pages that could not be read, or not in full. Their entries were left alone. */
  failed: { url: string; reason: string }[]
  /** Titles of some of the entries that were, or would be, archived. */
  examples: string[]
}

type Fetch = typeof safeFetch

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : 'The page could not be read.')

/** Every page of a sitemap and of the sitemaps it points to. Fails as a whole, so that no page seems to be gone. */
async function listPages(sitemapUrl: string, hosts: string[], fetch: Fetch) {
  const sitemaps = new Set([sitemapUrl])
  const pages = new Set<string>()
  // The set grows while it is read.
  for (const address of sitemaps) {
    if (sitemaps.size > MAX_SITEMAPS) throw new FetchError(`There are more than ${MAX_SITEMAPS} sitemaps.`)
    try {
      const { status, body } = await fetch(address, hosts)
      if (status !== 200) throw new FetchError(`It answered with ${status}.`)
      const found = readSitemap(body)
      found.sitemaps.forEach((sitemap) => sitemaps.add(sitemap))
      found.pages.forEach((page) => pages.add(page))
    } catch (error) {
      throw new FetchError(`The sitemap ${address} could not be read. ${reasonOf(error)}`)
    }
  }
  return [...pages]
}

/** Reads the pages, four at once. Those that are gone are in neither list. */
async function readPages(pages: string[], hosts: string[], fetch: Fetch) {
  const items = new Map<string, Item>()
  const failed: ImportResult['failed'] = []
  const waiting = pages.values()
  const reader = async () => {
    for (const url of waiting) {
      try {
        const { status, body } = await fetch(url, hosts)
        if (status === 404 || status === 410) continue
        if (status !== 200) throw new FetchError(`The page answered with ${status}.`)
        for (const item of readPage(body, url)) items.set(item.key, item)
      } catch (error) {
        failed.push({ url, reason: reasonOf(error) })
      }
    }
  }
  await Promise.all(Array.from({ length: PAGES_AT_ONCE }, reader))
  return { items, failed }
}

/** What has to change, so that the entries of this source match the website. */
export function compare(items: Map<string, Item>, entries: Entry[], sourceId: number, failed: string[]) {
  const mine = entries.filter(({ source }) => source && idOf(source) === sourceId)
  const known = new Map(entries.map((entry) => [entry.sourceKey, entry]))
  const unread = new Set(failed)
  const add: Item[] = []
  const change: { id: number; item: Item }[] = []
  for (const item of items.values()) {
    const entry = known.get(item.key)
    if (!entry) add.push(item)
    // Changed by hand, or kept up to date by another source of the project.
    else if (entry.edited || (entry.source && idOf(entry.source) !== sourceId)) continue
    // Without a source, its source was removed and this one takes over. Archived, the page is back.
    else if (entry.sourceHash !== hashOf(item) || entry.deletedAt || !entry.source) change.push({ id: entry.id, item })
  }
  const live = mine.filter(({ deletedAt }) => !deletedAt)
  const archive = live.filter(({ edited, sourceKey, sourceUrl }) => !edited && !items.has(sourceKey!) && !unread.has(sourceUrl!))
  return { add, change, archive, live: live.length }
}

/** Saves all of it, or nothing. Visitors get the old answers until the end. */
async function save(payload: Payload, projectId: number, sourceId: number, plan: ReturnType<typeof compare>) {
  if (!plan.add.length && !plan.change.length && !plan.archive.length) return
  const req = await createLocalReq({ context: { import: true } }, payload)
  await initTransaction(req)
  try {
    const project = forProject(payload, projectId, req)
    const fields = (item: Item) => ({
      title: item.title, answer: item.answer, topic: item.topic, linkUrl: item.linkUrl, linkLabel: item.linkLabel,
      source: sourceId, sourceUrl: item.linkUrl, sourceHash: hashOf(item), _status: 'published' as const,
    })
    for (const item of plan.add) {
      await project.create('entries', { ...fields(item), questions: item.questions, origin: 'import', sourceKey: item.key, priority: 0 })
    }
    // Not the example questions: more may have been added since.
    for (const { id, item } of plan.change) await project.update('entries', id, { ...fields(item), deletedAt: null })
    const deletedAt = new Date().toISOString()
    for (const { id } of plan.archive) await project.update('entries', id, { deletedAt })
    await newContentVersion(projectId, req)
    await commitTransaction(req)
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

/**
 * Makes the entries of one source match its website, and keeps the result on the source.
 * `approved` is how many entries someone agreed to archive after an import that asked.
 */
export async function importSource(
  payload: Payload,
  projectId: number,
  sourceId: number,
  { approved = 0, fetch = safeFetch }: { approved?: number; fetch?: Fetch } = {},
): Promise<ImportResult | null> {
  const project = forProject(payload, projectId)
  const source = await project.get('sources', sourceId)
  if (!source) return null
  const result: ImportResult = { status: 'done', added: 0, changed: 0, archived: 0, failed: [], examples: [] }
  try {
    const hosts = await websiteHosts(projectId, { payload })
    const all = await listPages(source.sitemapUrl, hosts, fetch)
    const pages = all.filter((page) => URL.canParse(page) && isWanted(page, source.includePaths ?? [], source.excludePaths ?? []))
    if (pages.length > MAX_PAGES) throw new FetchError(`There are more than ${MAX_PAGES} pages. Choose which paths to read.`)
    const { items, failed } = await readPages(pages, hosts, fetch)
    // The newest version of each, so that a change saved as a draft counts as a change by hand.
    const entries = await project.find('entries', { where: { sourceKey: { exists: true } }, draft: true, trash: true })
    const plan = compare(items, entries, sourceId, failed.map(({ url }) => url))
    const tooMany = plan.archive.length > plan.live * MOST_ARCHIVED && plan.archive.length > approved
    if (!tooMany) await save(payload, projectId, sourceId, plan)
    Object.assign(result, {
      status: tooMany ? 'ask' : 'done',
      added: plan.add.length,
      changed: plan.change.length,
      archived: plan.archive.length,
      failed,
      examples: plan.archive.slice(0, 10).map(({ title }) => title),
    })
  } catch (error) {
    if (!(error instanceof FetchError)) payload.logger.error({ err: error, msg: `The import of source ${sourceId} failed` })
    result.status = 'failed'
    result.error = error instanceof FetchError ? error.message : 'Something went wrong while saving. Nothing was changed.'
  }
  await project.update('sources', sourceId, { lastRunAt: new Date().toISOString(), lastResult: result })
  return result
}
