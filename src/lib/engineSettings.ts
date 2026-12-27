import type { Settings } from '../engine'
import type { Project } from '../payload-types'

/** A project's settings in the shape the engine reads. */
export const engineSettings = ({ botName, smallTalk, messages, synonyms }: Project): Settings => {
  const { about, ...talk } = smallTalk
  return {
    botName,
    messages: { ...talk, aboutBot: about, ...messages },
    synonyms: synonyms?.map(({ word, alternatives }) => ({ word, alternatives: alternatives ?? [] })),
  }
}
