import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import config from '@payload-config'
import { getPayload } from 'payload'

import { importSource } from '../src/jobs/importSource'
import { chat } from '../src/lib/chat'
import { forProject } from '../src/lib/forProject'

/** Puts abdulkadersafi.com in a development dashboard: the real import, the main answers, two actions, and questions that visitors asked. */
if (process.env.NODE_ENV === 'production') throw new Error('This is for development only.')
const SITE = 'https://abdulkadersafi.com'
const slug = 'abdulkadersafi'
const read = (name: string) => JSON.parse(readFileSync(`tests/questions/${slug}.${name}.json`, 'utf8'))
const { settings, actions, entries } = read('entries')
const { inScope, otherWordings, offTopic } = read('suggested')

const payload = await getPayload({ config })
if ((await payload.count({ collection: 'projects', where: { slug: { equals: slug } } })).totalDocs) {
  console.log('The project is already there. Delete it in the dashboard first to start again.')
  process.exit(0)
}
const { id } = await payload.create({
  collection: 'projects',
  data: { name: 'Abdulkader Safi', slug, allowedOrigins: [{ origin: SITE }, { origin: 'http://localhost:4200' }], botName: settings.botName, synonyms: settings.synonyms } as never,
})
const mine = forProject(payload, id)

console.log('Importing the website. This takes a few minutes.')
const { id: source } = await payload.create({ collection: 'sources', data: { project: id, sitemapUrl: `${SITE}/sitemap.xml` } as never })
const imported = await importSource(payload, id, source)
console.log(`${imported?.added} entries from the website, ${imported?.failed.length} pages failed`)

const words = (groups: string[][] = []) => groups.map((group) => ({ words: group }))
const actionIds = new Map<string, number>()
for (const { id: key, keyGroups, ...action } of actions) {
  // A link, so that nothing is sent anywhere.
  const results = [{ blockType: 'link', label: 'Contact page', url: `${SITE}/contact` }]
  actionIds.set(key, (await payload.create({ collection: 'actions', data: { ...action, project: id, keyGroups: words(keyGroups), results } as never })).id)
}
const entryIds = new Map<string, number>()
for (const { id: key, link, keyGroups, action, suggestions: _, ...entry } of entries) {
  const data = { ...entry, keyGroups: words(keyGroups), linkUrl: link?.url, linkLabel: link?.label, action: actionIds.get(action), _status: 'published' }
  entryIds.set(key, (await mine.create('entries', data)).id)
}
const idsOf = (keys: string[] = []) => keys.flatMap((key) => entryIds.get(key) ?? [])
for (const { id: key, suggestions } of entries) if (suggestions?.length) await mine.update('entries', entryIds.get(key)!, { suggestions: idsOf(suggestions) })
await payload.update({ collection: 'projects', id, data: { suggestedEntries: idsOf(settings.suggestedEntries), contactAction: actionIds.get(settings.contactAction) } })
console.log(`${entryIds.size} main answers and ${actionIds.size} actions`)

const outcomes: Record<string, number> = {}
for (const text of [...[...inScope, ...otherWordings].map(({ q }) => q), ...offTopic]) {
  const turn = { key: null, conversationToken: randomUUID(), clientMessageId: randomUUID(), text, pageUrl: `${SITE}/` }
  const { outcome } = await chat(payload, id, turn, SITE, () => {})
  outcomes[outcome] = (outcomes[outcome] ?? 0) + 1
}
console.log('Test questions asked:', outcomes)
await payload.destroy()
process.exit(0)
