import type { Settings } from '../engine'
import type { Project } from '../payload-types'

/** A project's settings in the shape the engine reads. */
export const engineSettings = ({ name, botName, smallTalk, messages, synonyms }: Project): Settings => {
  const { about, ...talk } = smallTalk
  const replies = { ...talk, aboutBot: about, ...messages }
  for (const key of Object.keys(replies) as (keyof typeof replies)[]) replies[key] = replies[key].replaceAll('{business}', () => name)
  return {
    botName,
    messages: replies,
    synonyms: synonyms?.map(({ word, alternatives }) => ({ word, alternatives: alternatives ?? [] })),
  }
}
