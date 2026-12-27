import type { Payload } from 'payload'

import { answer, buildIndex, findClashes, rankEntries, readLine, scoreAction, type AnswerInput, type ProjectIndex } from '../engine'
import type { Action, Project } from '../payload-types'
import { actionIdOf } from './engineSettings'
import { forProject } from './forProject'
import { loadProject, projectIndex } from './projectIndex'

/** One turn for a project. The widget and the test page both come through here, so they cannot differ. */
export const ask = async (payload: Payload, projectId: number, input: Omit<AnswerInput, 'index'>) =>
  answer({ ...input, index: await projectIndex(payload, projectId) })

/** What an action would do at the end, in words. */
function describe(result: Action['results'][number], project: Project): string {
  if (result.blockType === 'link') return `Show the link "${result.label}"`
  if (result.blockType === 'api') return `Send the details to ${URL.canParse(result.url) ? new URL(result.url).host : 'an API'}`
  const to = (result.to?.length ? result.to : (project.notifyEmails ?? [])).map(({ email }) => email)
  return to.length ? `Email the details to ${to.join(', ')}` : 'Email the details, but there is no address to send to yet'
}

/** The action that a message starts, and why. Nothing is sent or saved. */
async function explainAction(payload: Payload, projectId: number, text: string, index: ProjectIndex, key?: string) {
  const item = key ? index.actions.get(key) : undefined
  const action = item && (await forProject(payload, projectId).get('actions', actionIdOf(item.action.id)))
  if (!action) return null
  const project = await payload.findByID({ collection: 'projects', id: projectId, depth: 0 })
  return {
    id: action.id,
    name: action.name,
    ...scoreAction(item, readLine(text, index), index),
    asks: (action.fields ?? []).map(({ label }) => label),
    results: action.results.map((result) => describe(result, project)),
  }
}

/** The same turn with the reasons for it, for the test page. */
export async function explain(payload: Payload, projectId: number, text: string, drafts: boolean) {
  const index = drafts
    ? buildIndex(await loadProject(payload, projectId, { drafts }))
    : await projectIndex(payload, projectId)
  const ranked = rankEntries(readLine(text, index), index).slice(0, 5)
  const reply = answer({ text, state: {}, index })
  return {
    reply,
    action: await explainAction(payload, projectId, text, index, reply.action?.id),
    entries: ranked.map(({ item, match, score, matched }) => ({
      id: item.entry.id,
      title: item.entry.title,
      match,
      score,
      matched,
    })),
  }
}

export type Explained = Awaited<ReturnType<typeof explain>>

/** Example questions of an entry that another entry of the project already has. Drafts count too. */
export const clashes = async (payload: Payload, projectId: number, entryId: number) =>
  findClashes(String(entryId), buildIndex(await loadProject(payload, projectId, { drafts: true })))

export type Clash = Awaited<ReturnType<typeof clashes>>[number]
