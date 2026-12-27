import { afterAll, beforeEach, expect, it } from 'vitest'

import { queueNightlyImports, releaseJobs } from '@/jobs'
import { importSource } from '@/jobs/importSource'
import { isImporting } from '@/jobs/queue'
import { ask } from '@/lib/ask'
import { forProject } from '@/lib/forProject'
import { FetchError } from '@/lib/safeFetch'
import { api, PASSWORD, payload, signIn } from './api'

const SITE = 'https://example.com'
type Page = { title?: string; about?: string; faq?: Record<string, string>; status?: number; broken?: string }
let site: Record<string, Page>
let sitemapStatus: number

/** A website that lives in this file. */
const fetch = async (url: string) => {
  const { pathname } = new URL(url)
  if (pathname === '/sitemap.xml') {
    const list = Object.keys(site).filter((path) => site[path].status !== 0).map((path) => `<url><loc>${SITE}${path}</loc></url>`)
    return { status: sitemapStatus, url, body: `<urlset>${list.join('')}</urlset>` }
  }
  const { title = pathname, about = `About ${pathname}.`, faq = {}, status = 200, broken } = site[pathname]
  if (broken) throw new FetchError(broken)
  const mainEntity = Object.entries(faq).map(([name, text]) => ({ name, acceptedAnswer: { text } }))
  const data = JSON.stringify({ '@type': 'FAQPage', mainEntity })
  return { status, url, body: `<title>${title}</title><meta name="description" content="${about}"><script type="application/ld+json">${data}</script>` }
}

let a: number
let b: number
let source: number
let editor: string

const run = (options = {}, id = source, project = a) => importSource(payload, project, id, { fetch, ...options })
const all = (project = a) => forProject(payload, project).find('entries', { trash: true, draft: true, sort: 'id' })
const entry = async (title: string, project = a) => (await all(project)).find((one) => one.title === title)!
const live = async () => (await forProject(payload, a).find('entries', { where: { _status: { equals: 'published' } } })).map(({ title }) => title).sort()
const change = async (id: number, body: object) => expect((await api('PATCH', `/entries/${id}`, { token: editor, body })).status).toBe(200)
const version = async (project = a) => (await payload.findByID({ collection: 'projects', id: project })).contentVersion

beforeEach(async () => {
  await payload.delete({ collection: 'entries', where: {}, trash: true })
  await payload.delete({ collection: 'payload-jobs', where: {} })
  for (const collection of ['sources', 'users', 'projects'] as const) await payload.delete({ collection, where: {} })
  const project = async (slug: string) =>
    (await payload.create({ collection: 'projects', data: { name: slug, slug, allowedOrigins: [{ origin: SITE }, { origin: 'https://nowhere.invalid' }] } as never })).id
  a = await project('a')
  b = await project('b')
  await payload.create({ collection: 'users', data: { name: 'First', email: 'admin@example.com', password: PASSWORD, role: 'admin' } })
  await payload.create({ collection: 'users', data: { name: 'E', email: 'e@example.com', password: PASSWORD, role: 'editor', projects: [{ project: a }] } })
  editor = await signIn('e@example.com')
  source = (await forProject(payload, a).create('sources', { sitemapUrl: `${SITE}/sitemap.xml` })).id
  sitemapStatus = 200
  site = {
    '/': { title: 'Home' },
    '/prices': { title: 'Prices', faq: { 'How much is it?': 'It costs $5.', 'Can I pay later?': 'Yes, in two parts.' } },
    '/hours': { title: 'Hours', faq: { 'When are you open?': 'From 9 to 5.' } },
    '/terms': { title: 'Terms' },
  }
})
afterAll(() => payload.destroy())

it('makes an entry from each page and question, and changes nothing the second time', async () => {
  expect(await run()).toMatchObject({ status: 'done', added: 7, changed: 0, archived: 0, failed: [] })
  expect(await entry('How much is it?')).toMatchObject({
    answer: 'It costs $5.', questions: ['How much is it?'], origin: 'import', edited: false, priority: 0, _status: 'published',
    linkUrl: `${SITE}/prices`, linkLabel: 'Prices', topic: 'site',
  })
  expect(JSON.stringify(await ask(payload, a, { text: 'how much is it', state: {} }))).toContain('It costs $5.')
  expect(await all(b)).toEqual([])

  const before = [await all(), await version()]
  expect(await run()).toMatchObject({ status: 'done', added: 0, changed: 0, archived: 0 })
  expect([await all(), await version()]).toEqual(before)
  const saved = await forProject(payload, a).get('sources', source)
  expect(saved).toMatchObject({ lastResult: { status: 'done', added: 0 } })
  expect(Date.now() - Date.parse(saved!.lastRunAt!)).toBeLessThan(10_000)
})

it('follows the website: changed, new, gone and back again', async () => {
  await run()
  const old = await version()
  site['/prices'].faq = { 'How much is it?': 'It costs $6.', 'Is there a discount?': 'No.' }
  site['/hours'].status = 0
  expect(await run({ approved: 9 })).toMatchObject({ added: 1, changed: 1, archived: 3 })
  expect(await live()).toEqual(['Home', 'How much is it?', 'Is there a discount?', 'Prices', 'Terms'])
  expect((await entry('How much is it?')).answer).toBe('It costs $6.')
  expect(await version()).not.toBe(old)
  delete site['/hours'].status
  expect(await run()).toMatchObject({ added: 0, changed: 2, archived: 0 })
  expect(await live()).toContain('When are you open?')
})

it('never touches what a person changed', async () => {
  await run()
  const [price, later, hours, terms] = await Promise.all(['How much is it?', 'Can I pay later?', 'When are you open?', 'Terms'].map((t) => entry(t)))
  await change(price.id, { answer: 'Ask us.', _status: 'published' })
  await change(later.id, { answer: 'A draft.', _status: 'draft' })
  await change(terms.id, { deletedAt: new Date().toISOString() })
  // More example questions do not cut an entry off from the website.
  await change(hours.id, { questions: ['When are you open?', 'opening times'], _status: 'published' })
  site['/prices'].faq = { 'How much is it?': 'It costs $9.', 'Can I pay later?': 'No.' }
  site['/hours'].faq = { 'When are you open?': 'From 8 to 4.' }
  site['/terms'].about = 'New terms.'
  expect(await run()).toMatchObject({ added: 0, changed: 1, archived: 0 })
  const now = new Map((await all()).map((one) => [one.id, one]))
  expect(now.get(price.id)).toMatchObject({ answer: 'Ask us.', edited: true })
  expect(now.get(later.id)).toMatchObject({ answer: 'A draft.', _status: 'draft' })
  expect(now.get(terms.id)!.deletedAt).toBeTruthy()
  expect(now.get(hours.id)).toMatchObject({ answer: 'From 8 to 4.', edited: false, questions: ['When are you open?', 'opening times'] })
  // Not archived either, when the page goes.
  site['/prices'].status = 404
  await run({ approved: 9 })
  expect((await entry('How much is it?')).deletedAt).toBeFalsy()
})

it('lists a page that fails, goes on with the rest, and keeps its entries', async () => {
  await run()
  site['/prices'].status = 503
  site['/hours'].broken = 'No full reply within 10 seconds.'
  site['/new'] = { title: 'New' }
  const result = await run()
  expect(result).toMatchObject({ status: 'done', added: 1, archived: 0 })
  expect(result!.failed.sort((x, y) => x.url.localeCompare(y.url))).toEqual([
    { url: `${SITE}/hours`, reason: 'No full reply within 10 seconds.' },
    { url: `${SITE}/prices`, reason: 'The page answered with 503.' },
  ])
  // Gone for good is different.
  site['/prices'].status = 410
  expect(await run({ approved: 3 })).toMatchObject({ archived: 3 })
})

it('changes nothing when the sitemap cannot be read', async () => {
  await run()
  const before = await all()
  sitemapStatus = 500
  expect(await run({ approved: 99 })).toMatchObject({ status: 'failed', error: expect.stringContaining('answered with 500') })
  const html = async (url: string) => ({ status: 200, url, body: '<html><title>Down for maintenance</title></html>' })
  expect(await run({ fetch: html, approved: 99 })).toMatchObject({ status: 'failed', error: expect.stringContaining('not a sitemap') })
  expect(await all()).toEqual(before)
})

it('asks before it archives more than 30%, and agrees only to the number that was shown', async () => {
  await run()
  const before = await all()
  site['/prices'].status = 0
  site['/home'] = { title: 'New' }
  expect(await run()).toMatchObject({ status: 'ask', archived: 3, examples: expect.arrayContaining(['Prices']) })
  expect(await all()).toEqual(before)
  expect(await run({ approved: 2 })).toMatchObject({ status: 'ask' })
  expect(await run({ approved: 3 })).toMatchObject({ status: 'done', archived: 3, added: 1 })
})

it('follows path rules, and leaves the entries of another source alone', async () => {
  const other = (await forProject(payload, a).create('sources', { sitemapUrl: `${SITE}/sitemap.xml`, includePaths: ['/hours'] })).id
  expect(await run({}, other)).toMatchObject({ added: 2 })
  await forProject(payload, a).update('sources', source, { excludePaths: ['/terms'] })
  expect(await run()).toMatchObject({ added: 4, changed: 0 })
  expect(await run({}, other)).toMatchObject({ added: 0, changed: 0, archived: 0 })
  // Once its source is removed, the other one takes over.
  await payload.delete({ collection: 'sources', id: other })
  site['/hours'].faq = { 'When are you open?': 'Never.' }
  expect(await run()).toMatchObject({ added: 0, changed: 2 })
  expect((await entry('When are you open?')).answer).toBe('Never.')
})

it('saves nothing when one entry cannot be saved', async () => {
  const taken = await forProject(payload, a).create('entries', { title: 'In the way', answer: 'x', sourceKey: `${SITE}/terms`, _status: 'published' })
  const { find } = payload
  // The entry that is in the way appears after the import has looked.
  payload.find = (async (args: Parameters<typeof find>[0]) => {
    const found = await find.call(payload, args)
    return args.collection === 'entries' ? { ...found, docs: [] } : found
  }) as typeof find
  try {
    expect(await run()).toMatchObject({ status: 'failed', error: 'Something went wrong while saving. Nothing was changed.' })
  } finally {
    payload.find = find
  }
  expect((await all()).map(({ id }) => id)).toEqual([taken.id])
})

it('keeps projects apart', async () => {
  await run()
  expect(await run({}, source, b)).toBeNull()
  const ofB = (await forProject(payload, b).create('sources', { sitemapUrl: `${SITE}/sitemap.xml` })).id
  expect(await run({}, ofB, b)).toMatchObject({ added: 7 })
  site['/prices'].faq = {}
  await run({}, ofB, b)
  expect((await entry('How much is it?')).deletedAt).toBeFalsy()
  expect((await api('GET', `/sources/${ofB}`, { token: editor })).status).toBe(404)
  expect((await api('PATCH', `/sources/${ofB}`, { token: editor, body: { enabled: false } })).status).toBe(404)
  // Moved to another project, an entry is nobody's import any more.
  const admin = await signIn('admin@example.com')
  const { id } = await entry('Terms')
  expect((await api('PATCH', `/entries/${id}`, { token: admin, body: { project: b } })).status).toBe(200)
  expect((await all(b)).find((one) => one.id === id)).toMatchObject({ title: 'Terms', source: null, sourceKey: null })
  expect(await run()).toMatchObject({ added: 1 })
})

it('takes only the https sitemap of an allowed website, and keeps its own result', async () => {
  const make = (body: object) => api('POST', '/sources', { token: editor, body: { project: a, ...body } })
  for (const sitemapUrl of ['http://example.com/sitemap.xml', 'https://evil.com/sitemap.xml', 'https://127.0.0.1/', 'sitemap', '']) {
    expect((await make({ sitemapUrl })).status, sitemapUrl).toBe(400)
  }
  const { status, body } = await make({ sitemapUrl: `${SITE}/map.xml`, lastResult: { status: 'done' }, lastRunAt: new Date().toISOString() })
  expect(status, JSON.stringify(body)).toBe(201)
  expect(body.doc.lastResult ?? null).toBeNull()
  expect(body.doc.lastRunAt ?? null).toBeNull()
  await api('PATCH', `/sources/${body.doc.id}`, { token: await signIn('admin@example.com'), body: { project: b } })
  expect(await forProject(payload, b).get('sources', body.doc.id)).toBeNull()
})

const jobs = async () => (await payload.find({ collection: 'payload-jobs', pagination: false, sort: 'id' })).docs
/** Its website does not exist, so its imports end at once, without the internet. */
const nowhere = async (project: number, more = {}) =>
  (await forProject(payload, project).create('sources', { sitemapUrl: 'https://nowhere.invalid/sitemap.xml', ...more })).id
const lastResult = async (id: number, project = a) => (await forProject(payload, project).get('sources', id))!.lastResult

it('imports when someone asks, once at a time, and only for their own project', async () => {
  const mine = await nowhere(a)
  const ofB = await nowhere(b)
  for (const method of ['GET', 'POST']) {
    expect((await api(method, `/sources/${mine}/import`)).status).toBe(401)
    expect((await api(method, `/sources/${ofB}/import`, { token: editor })).status).toBe(404)
  }
  expect(await jobs()).toEqual([])
  const look = async () => (await api('GET', `/sources/${mine}/import`, { token: editor })).body
  expect(await look()).toMatchObject({ running: false })
  expect(await api('POST', `/sources/${mine}/import`, { token: editor, body: {} })).toMatchObject({ status: 200, body: { running: true } })
  await expect.poll(async () => (await look()).running, { timeout: 5000 }).toBe(false)
  expect((await look()).lastResult).toMatchObject({ status: 'failed', error: expect.stringContaining('was not found') })
  expect(await jobs()).toEqual([])
  // Payload's own way to start jobs is closed, even to an admin.
  const admin = await signIn('admin@example.com')
  for (const path of ['run', 'handle-schedules']) expect((await api('GET', `/payload-jobs/${path}`, { token: admin })).status).toBe(401)
  // So are the jobs themselves, which name a project.
  const { id } = await payload.jobs.queue({ task: 'import', input: { project: b, source: ofB, approved: 0 } })
  const job = { taskSlug: 'import', queue: 'default', input: { project: b, source: ofB, approved: 999 } }
  for (const token of [admin, editor]) {
    for (const [method, path] of [['GET', ''], ['GET', `/${id}`], ['POST', ''], ['PATCH', `/${id}`], ['PATCH', '?where[id][exists]=true'], ['DELETE', `/${id}`], ['DELETE', '?where[id][exists]=true']]) {
      expect((await api(method, `/payload-jobs${path}`, { token, body: method === 'GET' ? undefined : job })).status, `${method} ${path}`).toBeOneOf([403, 404])
    }
  }
  expect(await jobs()).toMatchObject([{ id, input: { approved: 0 } }])
})

it('imports every source that is switched on at night, one at a time per project', async () => {
  await payload.delete({ collection: 'sources', where: {} })
  const [first, second, off, other] = [await nowhere(a), await nowhere(a), await nowhere(a, { enabled: false }), await nowhere(b)]
  await payload.jobs.handleSchedules()
  const [nightly] = await jobs()
  expect(nightly).toMatchObject({ taskSlug: 'nightlyImports' })
  expect(new Date(nightly.waitUntil!).getHours()).toBe(3)
  await payload.delete({ collection: 'payload-jobs', where: {} })

  await queueNightlyImports(payload)
  await queueNightlyImports(payload)
  expect((await jobs()).map(({ input }) => (input as { source: number }).source).sort()).toEqual([first, second, other].sort())
  await payload.jobs.run()
  const finished = async () => (await Promise.all([first, second].map((id) => lastResult(id)))).filter(Boolean).length
  expect(await lastResult(other, b)).toMatchObject({ status: 'failed' })
  expect(await finished()).toBe(1)
  await payload.jobs.run()
  expect(await finished()).toBe(2)
  expect(await lastResult(off) ?? null).toBeNull()
})

it('runs an import again that a restart cut off', async () => {
  const mine = await nowhere(a)
  const { id } = await payload.jobs.queue({ task: 'import', input: { project: a, source: mine, approved: 0 } })
  await payload.update({ collection: 'payload-jobs', id, data: { processing: true } })
  await releaseJobs(payload)
  await payload.jobs.run()
  expect(await isImporting(payload, a, mine)).toBe(true)
  process.env.NEXT_RUNTIME = 'nodejs'
  try {
    await releaseJobs(payload)
  } finally {
    delete process.env.NEXT_RUNTIME
  }
  await payload.jobs.run()
  expect(await isImporting(payload, a, mine)).toBe(false)
  expect(await lastResult(mine)).toMatchObject({ status: 'failed' })
})
