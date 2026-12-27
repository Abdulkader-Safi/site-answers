import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { forProject, PROJECT_COLLECTIONS } from '@/lib/forProject'
import { api, PASSWORD, payload, signIn } from './api'

let admin: string
let editor: string
let nobody: string
let editorId: number
let a: number
let b: number
let entryA: number
let entryB: number

const user = async (name: string, role: 'admin' | 'editor', projects: number[] = []) => {
  const email = `${name}@example.com`
  const { id } = await payload.create({
    collection: 'users',
    data: { name, email, password: PASSWORD, role, projects: projects.map((project) => ({ project })) },
  })
  return { id, token: await signIn(email) }
}

beforeAll(async () => {
  await payload.delete({ collection: 'entries', where: {} })
  await payload.delete({ collection: 'users', where: {} })
  await payload.delete({ collection: 'projects', where: {} })
  a = (await payload.create({ collection: 'projects', data: { name: 'A', slug: 'a' } as never })).id
  b = (await payload.create({ collection: 'projects', data: { name: 'B', slug: 'b' } as never })).id
  entryA = (await forProject(payload, a).create('entries', { title: 'Price', answer: 'A costs 10.' })).id
  entryB = (await forProject(payload, b).create('entries', { title: 'Price', answer: 'B costs 99.' })).id
  admin = (await user('admin', 'admin')).token
  ;({ id: editorId, token: editor } = await user('editor', 'editor', [a]))
  nobody = (await user('nobody', 'editor')).token
})
afterAll(() => payload.destroy())

const answerOfB = async () => (await payload.findByID({ collection: 'entries', id: entryB })).answer

describe('an editor of project A', () => {
  it('sees only project A', async () => {
    const entries = await api('GET', '/entries?limit=100', { token: editor })
    expect(entries.body.docs.map((d: { id: number }) => d.id)).toEqual([entryA])
    const projects = await api('GET', '/projects', { token: editor })
    expect(projects.body.docs.map((d: { id: number }) => d.id)).toEqual([a])
    expect((await api('GET', '/entries/count', { token: editor })).body.totalDocs).toBe(1)
  })

  it('gets nothing of project B by asking for it in a filter', async () => {
    for (const where of [`where[project][equals]=${b}`, `where[or][0][project][equals]=${b}`, 'where[project.name][equals]=B', 'where[answer][like]=99']) {
      expect((await api('GET', `/entries?${where}`, { token: editor })).body.docs ?? [], where).toEqual([])
    }
  })

  it.each([
    ['GET', () => `/entries/${entryB}`],
    ['PATCH', () => `/entries/${entryB}`],
    ['DELETE', () => `/entries/${entryB}`],
    ['POST', () => `/entries/${entryB}/duplicate`],
    ['GET', () => `/projects/${b}`],
    ['PATCH', () => `/projects/${b}`],
    ['DELETE', () => `/projects/${b}`],
    ['POST', () => `/projects/${b}/replace-key`],
    ['POST', () => `/projects/${b}/delete`],
  ])('gets "not found" for %s on project B', async (method, path) => {
    const body = method === 'PATCH' ? { answer: 'changed', name: 'changed' } : undefined
    const response = await api(method, path(), { token: editor, body })
    expect(response.status).toBe(404)
    expect(JSON.stringify(response.body)).not.toMatch(/costs|"B"/)
    expect(await answerOfB()).toBe('B costs 99.')
    expect((await payload.findByID({ collection: 'projects', id: b })).name).toBe('B')
  })

  it('gets the same reply for an entry of B as for one that never existed', async () => {
    for (const method of ['GET', 'PATCH', 'DELETE']) {
      const body = method === 'PATCH' ? { answer: 'x' } : undefined
      const theirs = await api(method, `/entries/${entryB}`, { token: editor, body })
      expect(theirs, method).toEqual(await api(method, '/entries/999999', { token: editor, body }))
    }
  })

  it('changes nothing in B with a bulk update or delete', async () => {
    await api('PATCH', '/entries?where[id][exists]=true', { token: editor, body: { title: 'Bulk' } })
    await api('DELETE', `/entries?where[id][equals]=${entryB}`, { token: editor })
    expect((await payload.findByID({ collection: 'entries', id: entryB })).title).toBe('Price')
    expect((await payload.findByID({ collection: 'entries', id: entryA })).title).toBe('Bulk')
  })

  it('cannot put an entry into B, or move one there', async () => {
    const body = { title: 'Planted', answer: 'x', project: b }
    expect((await api('POST', '/entries', { token: editor, body })).status).toBe(400)
    expect((await api('PATCH', `/entries/${entryA}`, { token: editor, body: { project: b } })).status).toBe(400)
    expect((await api('POST', '/entries', { token: editor, body: { ...body, project: undefined } })).status).toBe(400)
    expect(await forProject(payload, b).find('entries')).toHaveLength(1)
  })

  it('can work in A, and loses it as soon as it is taken away', async () => {
    const made = await api('POST', '/entries', { token: editor, body: { title: 'New', answer: 'x', project: a } })
    expect(made.status).toBe(201)
    expect((await api('DELETE', `/entries/${made.body.doc.id}`, { token: editor })).status).toBe(200)
    await payload.update({ collection: 'users', id: editorId, data: { projects: [] } })
    expect((await api('GET', `/entries/${entryA}`, { token: editor })).status).not.toBe(200)
    await payload.update({ collection: 'users', id: editorId, data: { projects: [{ project: a }] } })
  })
})

it('an editor with no project sees nothing, and an admin sees both', async () => {
  for (const path of ['/entries', '/projects']) {
    expect((await api('GET', path, { token: nobody })).body.docs ?? []).toEqual([])
    expect((await api('GET', path, { token: admin })).body.totalDocs).toBe(2)
  }
})

describe('deleting a project', () => {
  it('needs an admin and the exact name', async () => {
    expect((await api('POST', `/projects/${a}/delete`, { token: editor, body: { name: 'A' } })).status).toBe(403)
    expect((await api('DELETE', `/projects/${a}`, { token: admin })).status).toBe(403)
    expect((await api('DELETE', `/projects?where[id][equals]=${a}`, { token: admin })).status).toBe(403)
    for (const body of [undefined, {}, { name: 'a' }, { name: 'B' }]) {
      expect((await api('POST', `/projects/${a}/delete`, { token: admin, body })).status).toBe(400)
    }
    expect((await payload.count({ collection: 'projects' })).totalDocs).toBe(2)
  })

  it('takes its entries and assignments with it, and nothing else', async () => {
    const c = (await payload.create({ collection: 'projects', data: { name: 'C', slug: 'c' } as never })).id
    const entry = await forProject(payload, c).create('entries', { title: 'T', answer: 'x' })
    const { id } = await user('both', 'editor', [a, c])
    expect((await api('POST', `/projects/${c}/delete`, { token: admin, body: { name: 'C' } })).status).toBe(200)
    expect(await payload.findByID({ collection: 'entries', id: entry.id, disableErrors: true })).toBeNull()
    const { projects } = await payload.findByID({ collection: 'users', id, depth: 0 })
    expect(projects?.map((row) => row.project)).toEqual([a])
    expect((await payload.count({ collection: 'entries' })).totalDocs).toBe(2)
    await payload.delete({ collection: 'users', id })
  })
})

describe('a visitor', () => {
  it('gets nothing from /api, whatever the collection', async () => {
    const slugs = Object.keys(payload.collections)
    expect(slugs).toEqual(expect.arrayContaining(['entries', 'projects', 'users']))
    for (const slug of slugs) {
      for (const [method, path] of [['GET', ''], ['GET', '/1'], ['GET', '/count'], ['POST', ''], ['PATCH', '/1'], ['PATCH', '?where[id][exists]=true'], ['DELETE', '/1'], ['DELETE', '?where[id][exists]=true']]) {
        const { status, body } = await api(method, `/${slug}${path}`, { body: method === 'GET' ? undefined : {} })
        // Payload answers 200 here, with nothing in it.
        if (slug === 'payload-preferences' && status === 200) {
          expect(body.value).toBeNull()
          continue
        }
        // 501 is Payload's reply for a collection with no routes at all.
        expect([401, 403, 404, 501], `${method} /${slug}${path} gave ${status}`).toContain(status)
      }
    }
    expect((await api('POST', '/graphql', { body: { query: '{ Entries { docs { id } } }' } })).status).toBe(404)
  })

  it('learns no project names from the sign-in page data', async () => {
    const { body } = await api('GET', '/projects/populate-tenant-options')
    expect(JSON.stringify(body)).not.toMatch(/"[AB]"/)
  })
})

describe('forProject', () => {
  it('keeps every call inside its project', async () => {
    const inA = forProject(payload, a)
    expect((await inA.find('entries')).map((d) => d.id)).toEqual([entryA])
    expect(await inA.find('entries', { where: { or: [{ project: { equals: b } }, { id: { equals: entryB } }] } })).toEqual([])
    expect(await inA.get('entries', entryB)).toBeNull()
    expect(await inA.update('entries', entryB, { answer: 'changed' })).toBeNull()
    expect(await inA.remove('entries', entryB)).toBe(false)
    expect(await answerOfB()).toBe('B costs 99.')
  })

  it('ignores a project slipped into the data', async () => {
    const inA = forProject(payload, a)
    const made = await inA.create('entries', { title: 'T', answer: 'x', project: b } as never)
    expect(made.project).toBe(a)
    expect((await inA.update('entries', made.id, { project: b } as never))?.project).toBe(a)
    expect(await inA.remove('entries', made.id)).toBe(true)
  })

  it('refuses to run without a project', () => {
    for (const id of [undefined, null, 0, NaN, '1']) expect(() => forProject(payload, id as never)).toThrow()
  })

  it('knows every collection that has a project', () => {
    const withProject = Object.values(payload.collections)
      .filter(({ config }) => config.flattenedFields.some((field) => field.name === 'project'))
      .map(({ config }) => config.slug)
    expect(withProject.sort()).toEqual([...PROJECT_COLLECTIONS].sort())
  })
})
