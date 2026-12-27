import type { Payload } from 'payload'

import { buildIndex, type Action as EngineAction, type Entry as EngineEntry, type ProjectIndex } from '../engine'
import type { Action, Entry } from '../payload-types'
import { idOf } from './contentVersion'
import { actionKey, engineSettings } from './engineSettings'
import { forProject } from './forProject'

const engineEntry = (entry: Entry): EngineEntry => ({
  id: String(entry.id),
  title: entry.title,
  topic: entry.topic ?? undefined,
  answer: entry.answer,
  questions: entry.questions ?? [],
  keyGroups: entry.keyGroups?.map(({ words }) => words ?? []) ?? [],
  avoid: entry.avoid ?? [],
  priority: entry.priority,
  link: entry.linkUrl ? { url: entry.linkUrl, label: entry.linkLabel ?? undefined } : undefined,
  action: entry.action ? actionKey(idOf(entry.action)) : undefined,
  suggestions: entry.suggestions?.map((suggestion) => String(idOf(suggestion))),
})

const engineAction = ({ id, ...action }: Action): EngineAction => ({
  id: actionKey(id),
  name: action.name,
  enabled: action.enabled ?? false,
  keyGroups: action.keyGroups?.map(({ words }) => words ?? []) ?? [],
  phrases: action.phrases ?? [],
  avoid: action.avoid ?? [],
  priority: action.priority ?? 0,
  intro: action.intro ?? undefined,
  fields: (action.fields ?? []).map(({ name, label, prompt, type, required, options }) => ({
    name: name!, label, prompt, type, required: required ?? false, options: options?.length ? options : undefined,
  })),
  successText: action.successText,
})

/** What the engine needs of one project: its settings, and its entries that are not archived. */
export async function loadProject(payload: Payload, projectId: number, { drafts = false } = {}) {
  const [project, entries, actions] = await Promise.all([
    payload.findByID({ collection: 'projects', id: projectId, depth: 0 }),
    forProject(payload, projectId).find('entries', {
      draft: drafts,
      where: drafts ? undefined : { _status: { equals: 'published' } },
      sort: 'id',
    }),
    forProject(payload, projectId).find('actions', { where: { enabled: { equals: true } }, sort: 'id' }),
  ])
  const suggestedEntries = project.suggestedEntries?.map((entry) => String(idOf(entry)))
  return { entries: entries.map(engineEntry), actions: actions.map(engineAction), settings: { ...engineSettings(project), suggestedEntries } }
}

const cache = new Map<number, { version: number; index: Promise<ProjectIndex> }>()

/** The index of a project's published entries. Kept in memory until something in the project changes. */
export async function projectIndex(payload: Payload, projectId: number): Promise<ProjectIndex> {
  // The version is read before the entries. If one changes in between, the next call sees a new version.
  const { contentVersion: version } = await payload.findByID({
    collection: 'projects',
    id: projectId,
    depth: 0,
    select: { contentVersion: true },
  })
  const known = cache.get(projectId)
  if (known?.version === version) return known.index
  const index = loadProject(payload, projectId).then(buildIndex)
  cache.set(projectId, { version, index })
  // A failed load must not stay in memory.
  index.catch(() => cache.delete(projectId))
  return index
}
