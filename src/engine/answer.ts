import {
  actionInProgress, ANSWER, beginAction, answerTapped, entries, followUp, observe, smallTalk, startAction, unknown,
  type Turn,
} from './modules'
import { readLine, type ProjectIndex } from './project-index'
import { rankEntries } from './score'
import type { Command, Reply, State } from './types'

export type AnswerInput = {
  text: string
  state: State
  index: ProjectIndex
  /** A tapped choice: the ID of an entry or an action. */
  choiceId?: string
  command?: Command
}

/** One turn. No database, network or clock, so the same input always gives the same reply. */
export function answer(input: AnswerInput): Reply {
  const { index, choiceId, command } = input
  const text = input.text.slice(0, 500)
  // An action that was removed or switched off halfway no longer asks for anything.
  const going = input.state.action && index.actions.has(input.state.action.id)
  const state = going ? { ...input.state } : observe(text, { ...input.state, action: undefined }, index)
  const line = readLine(text, index)
  const turn: Turn = { text, line, ranked: rankEntries(line, index), state, index, command }

  if (choiceId) {
    const action = index.actions.get(choiceId)?.action
    if (action) return beginAction(action, turn)
    const entry = index.entries.get(choiceId)?.entry
    return entry ? answerTapped(entry, turn) : unknown(turn)
  }
  return arbiter(turn)
}

/** The fixed order: action in progress, start an action, small talk, follow-up or entries, unknown. */
function arbiter(turn: Turn): Reply {
  const going = actionInProgress(turn)
  if (going) return going
  const start = startAction(turn)
  if (start && start.score >= ANSWER) return start
  return smallTalk(turn) ?? followUp(turn) ?? entries(turn) ?? unknown(turn)
}
