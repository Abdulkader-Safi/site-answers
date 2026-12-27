import type { Payload } from 'payload'

import { answer, buildIndex, findClashes, rankEntries, readLine, type AnswerInput } from '../engine'
import { loadProject, projectIndex } from './projectIndex'

/** One turn for a project. The widget and the test page both come through here, so they cannot differ. */
export const ask = async (payload: Payload, projectId: number, input: Omit<AnswerInput, 'index'>) =>
  answer({ ...input, index: await projectIndex(payload, projectId) })

/** The same turn with the reasons for it, for the test page. */
export async function explain(payload: Payload, projectId: number, text: string, drafts: boolean) {
  const index = drafts
    ? buildIndex(await loadProject(payload, projectId, { drafts }))
    : await projectIndex(payload, projectId)
  const ranked = rankEntries(readLine(text, index), index).slice(0, 5)
  return {
    reply: answer({ text, state: {}, index }),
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
