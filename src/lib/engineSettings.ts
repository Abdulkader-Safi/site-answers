import type { Settings } from '../engine'
import type { Project } from '../payload-types'
import { idOf } from './contentVersion'

/** Entries and actions share one list of choices, and their numbers overlap. */
export const actionKey = (id: number) => `action-${id}`
export const actionIdOf = (key: string) => Number(key.replace('action-', ''))

/** A project's settings in the shape the engine reads. */
export const engineSettings = ({ name, botName, smallTalk, messages, synonyms, contactAction }: Project): Settings => {
  const { about, ...talk } = smallTalk
  const replies = { ...talk, aboutBot: about, ...messages }
  for (const key of Object.keys(replies) as (keyof typeof replies)[]) replies[key] = replies[key].replaceAll('{business}', () => name)
  return {
    botName,
    messages: replies,
    contactAction: contactAction ? actionKey(idOf(contactAction)) : undefined,
    synonyms: synonyms?.map(({ word, alternatives }) => ({ word, alternatives: alternatives ?? [] })),
  }
}
