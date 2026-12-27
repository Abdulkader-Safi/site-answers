import type { ProjectIndex, Line } from './project-index'
import { EXACT, rankEntries, scoreAction, type Scored } from './score'
import type { Action, ActionReply, ActionState, Choice, Command, Entry, Field, Messages, Reply, SmallTalk, State, Step } from './types'
import { stem, words } from './understand'

/** What a module proposes. The arbiter chooses one. */
export type Proposal = Omit<Reply, 'state'> & { state: State }

export type Turn = { text: string; line: Line; ranked: Scored[]; state: State; index: ProjectIndex; command?: Command }

const say = (key: keyof Messages, turn: Turn) => ({
  text: turn.index.settings.messages[key],
  sourceId: `settings:${key}`,
})

const entryChoice = (entry: Entry): Choice => ({ id: entry.id, label: entry.title })

const choicesFor = (ids: string[], index: ProjectIndex): Choice[] =>
  ids.flatMap((id) => index.entries.get(id)?.entry ?? []).map(entryChoice)

/** The project's own questions for the opening screen. */
const suggested = (index: ProjectIndex) => choicesFor(index.settings.suggestedEntries ?? [], index).slice(0, 4)

export function offer(id: string | undefined, index: ProjectIndex): Choice | undefined {
  const action = id ? index.actions.get(id)?.action : undefined
  return action && { id: action.id, label: action.name }
}

/** The entry's own next questions, or others on the same topic. */
function suggestionsFor(entry: Entry, index: ProjectIndex): Choice[] {
  if (entry.suggestions?.length) return choicesFor(entry.suggestions, index).slice(0, 3)
  if (!entry.topic) return []
  const same: Choice[] = []
  for (const { entry: other } of index.entries.values()) {
    if (other.topic === entry.topic && other.id !== entry.id) same.push(entryChoice(other))
    if (same.length === 3) break
  }
  return same
}

export function answerWith(entry: Entry, score: number, turn: Turn): Proposal {
  return {
    outcome: 'answered',
    text: entry.answer,
    link: entry.link,
    suggestions: suggestionsFor(entry, turn.index),
    offerAction: offer(entry.action, turn.index),
    sourceId: `entry:${entry.id}`,
    score,
    state: { ...turn.state, lastEntry: entry.id },
  }
}

// Actions

export const isEmail = (text: string) => EMAIL.test(text)
const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[a-z]{2,}$/i

/** The value to keep, or which message explains what is wrong. */
export function checkField(field: Field, text: string): { value: string } | { error: keyof Messages } {
  const value = text.trim()
  const option = field.options?.find((o) => o.toLowerCase() === value.toLowerCase())
  if (!value || (!field.required && !option && /^(skip|none|no)$/i.test(value))) {
    return field.required ? { error: 'required' } : { value: '' }
  }
  if (field.type === 'email') return EMAIL.test(value) ? { value } : { error: 'invalidEmail' }
  if (field.type === 'phone') {
    const digits = value.replace(/\D/g, '').length
    return /^[+\d\s().-]+$/.test(value) && digits >= 6 && digits <= 15 ? { value } : { error: 'invalidPhone' }
  }
  if (field.type === 'choice') return option ? { value: option } : { error: 'invalidChoice' }
  return { value }
}

/** Asks for the visitor's own name, and not for the name of a company or a pet. */
const isOwnName = (field: Field) => /^(your[_-]?|full[_-]?|first[_-]?)?name$/i.test(field.name)

const remembered = (field: Field, { name, email }: State) =>
  field.type === 'email' ? email : isOwnName(field) ? name : undefined

function actionReply(action: Action, progress: ActionState, turn: Turn, error?: keyof Messages, first = false): Proposal {
  const { step, answers } = progress
  const state = { ...turn.state, action: progress }
  const base = { outcome: 'action' as const, score: 1, state }
  const field = action.fields[step]
  if (!field) {
    // An action with no fields has nothing to confirm.
    if (!action.fields.length) return finish(action, progress, turn)
    return { ...base, ...say('summary', turn), action: { id: action.id, status: 'summary', answers } }
  }
  const ask: ActionReply = { id: action.id, status: 'asking', field, suggested: remembered(field, turn.state), answers }
  if (error) ask.error = turn.index.settings.messages[error]
  const text = first && action.intro ? `${action.intro}\n\n${field.prompt}` : field.prompt
  return { ...base, text, sourceId: `action:${action.id}`, action: ask }
}

/** Where an action in progress stands. */
export function currentStep({ action: progress, name, email }: State, index: ProjectIndex): Step | undefined {
  const action = progress && index.actions.get(progress.id)?.action
  if (!action) return undefined
  const field = action.fields[progress.step]
  if (!field) return { details: action.fields.map((f) => ({ label: f.label, value: progress.answers[f.name] ?? '' })) }
  const { type, prompt, options, required = false } = field
  return { first: progress.step === 0, field: { type, prompt, options, required }, suggested: remembered(field, { name, email }) }
}

function finish(action: Action, progress: ActionState, turn: Turn): Proposal {
  // The owner may have added a detail while the visitor was typing.
  const missing = action.fields.findIndex(({ name, required }) => required && !progress.answers[name])
  if (missing >= 0) return actionReply(action, { ...progress, step: missing }, turn)
  return {
    outcome: 'action',
    text: action.successText,
    sourceId: `action:${action.id}`,
    score: 1,
    action: { id: action.id, status: 'confirmed', answers: progress.answers },
    state: { ...turn.state, action: undefined },
  }
}

export function beginAction(action: Action, turn: Turn): Proposal {
  // Its button was pressed again. What was typed so far is kept.
  if (turn.state.action?.id === action.id) return actionReply(action, turn.state.action, turn)
  return actionReply(action, { id: action.id, step: 0, answers: {} }, turn, undefined, true)
}

/** Takes the answer to the current field, or handles cancel, back and confirm. */
export function actionInProgress(turn: Turn): Proposal | undefined {
  const progress = turn.state.action
  const action = progress && turn.index.actions.get(progress.id)?.action
  if (!progress || !action) return undefined
  const typed = words(turn.text).join(' ')
  const is = (command: Command, pattern: RegExp) => turn.command === command || (!turn.command && pattern.test(typed))

  if (is('cancel', /^(cancel|stop|quit|exit|never ?mind|forget it)( it| this| that)?( please)?$/)) {
    return {
      outcome: 'action', ...say('cancelled', turn), score: 1,
      action: { id: action.id, status: 'cancelled', answers: {} },
      state: { ...turn.state, action: undefined },
    }
  }
  if (is('back', /^(go )?(back|previous)$/)) {
    return actionReply(action, { ...progress, step: Math.max(0, progress.step - 1) }, turn)
  }
  const field = action.fields[progress.step]
  if (!field) {
    if (is('confirm', /^(yes|yep|yeah|confirm|send|send it|ok|okay|correct|looks good)( please)?$/)) return finish(action, progress, turn)
    return aside(turn, action, progress) ?? actionReply(action, progress, turn)
  }
  if (turn.command) return actionReply(action, progress, turn)

  const checked = checkField(field, turn.text)
  // A question in the middle is answered, and then the same field is asked again.
  const isQuestion = /\?\s*$/.test(turn.text) || /^(what|how|why|who|when|where|do you|can you|is|are) /.test(typed)
  if ('error' in checked || (isQuestion && field.type !== 'longtext')) {
    const answered = aside(turn, action, progress)
    if (answered) return answered
  }
  if ('error' in checked) return actionReply(action, progress, turn, checked.error)
  const answers = { ...progress.answers, [field.name]: checked.value }
  const state = { ...turn.state }
  if (field.type === 'email' && checked.value) state.email = checked.value
  if (isOwnName(field) && checked.value) state.name = checked.value
  return actionReply(action, { ...progress, step: progress.step + 1, answers }, { ...turn, state })
}

function aside(turn: Turn, action: Action, progress: ActionState): Proposal | undefined {
  const best = turn.ranked[0]
  return confident(best) ? answerAside(best.item.entry, best.score, turn, action, progress) : undefined
}

function answerAside(entry: Entry, score: number, turn: Turn, action: Action, progress: ActionState): Proposal {
  const { action: again } = actionReply(action, progress, turn)
  return { ...answerWith(entry, score, turn), suggestions: undefined, offerAction: undefined, action: again }
}

/** An entry that the visitor chose. An action in progress goes on after it. */
export function answerTapped(entry: Entry, turn: Turn): Proposal {
  const progress = turn.state.action
  const action = progress && turn.index.actions.get(progress.id)?.action
  return action ? answerAside(entry, 1, turn, action, progress) : answerWith(entry, 1, turn)
}

export function startAction(turn: Turn): Proposal | undefined {
  // "Can I talk to a person, not a bot" may be an entry's own question.
  if ((turn.ranked[0]?.match ?? 0) >= EXACT) return undefined
  const best = [...turn.index.actions.values()]
    .map((item) => ({ item, score: scoreAction(item, turn.line, turn.index) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || (b.item.action.priority ?? 0) - (a.item.action.priority ?? 0))[0]
  return best && { ...beginAction(best.item.action, turn), score: best.score }
}

// Small talk

const FILLER = 'there all everyone again so much a lot very for your the help you safi mate sir man guys bot good and that is ok okay great cool nice i am how are doing today'
const CORE: Record<Exclude<SmallTalk, 'aboutBot'>, string> = {
  greeting: 'hi hii hello hey heya hiya yo howdy salam greetings morning afternoon evening',
  thanks: 'thanks thank thankyou cheers appreciated',
  goodbye: 'bye goodbye cya later goodnight',
}
const ABOUT_BOT =
  /\b(are you|is this|is that|you are|am i (talking|speaking|chatting) (to|with)) (just )?(a |an )?(real|human|bot|chatbot|robot|ai|person|automated|machine|chatgpt|llm|computer)\b/
/** The whole message asks what the bot is for. "What do you do" is left out, because it is about the business. */
const HELP =
  /^((hi|hello|hey|so|ok|okay|please) )*((how|what) (can|could|will|would) you (help|do|answer|assist)( (me|us))?( with)?( for (me|us))?|what (can|could|should) i ask( you)?( about)?|(can|could|will) you (help|assist)( (me|us))?|(i )?(need|want) (some |your )?help|help( me)?)( here| today| please)*$/

export function smallTalk(turn: Turn): Proposal | undefined {
  const said = words(turn.text)
  if (!said.length) return undefined
  const reply = (key: SmallTalk): Proposal => ({ outcome: 'smalltalk', ...say(key, turn), score: 1, state: turn.state })
  if (said.length <= 9 && ABOUT_BOT.test(said.join(' '))) return reply('aboutBot')
  if (HELP.test(said.join(' ')) && !confident(turn.ranked[0])) return { ...reply('aboutBot'), suggestions: suggested(turn.index) }
  // The visitor's own name is part of a greeting: "hi, i'm Sam".
  const own = [turn.index.settings.botName, turn.state.name ?? ''].flatMap(words)
  const filler = new Set([...FILLER.split(' '), ...own])
  for (const key of ['thanks', 'goodbye', 'greeting'] as const) {
    const core = new Set(CORE[key].split(' '))
    if (said.some((w) => core.has(w)) && said.every((w) => core.has(w) || filler.has(w))) return reply(key)
  }
  return undefined
}

// Entries

/** How sure the engine has to be before it says anything. */
export const ASK = 0.8
/** How well an entry has to match to be the answer, and how far ahead of second place. */
export const ANSWER = 0.66
const CLEAR = 0.05
/** Enough of a match when every keyword group was matched too. */
const KEYED_ANSWER = 0.55

const confident = (r: Scored | undefined): r is Scored => !!r && r.score >= ASK && r.match >= (r.keyed ? KEYED_ANSWER : ANSWER)

export function entries(turn: Turn): Proposal | undefined {
  const near = turn.ranked.filter((r) => r.score >= ASK).slice(0, 3)
  const [first, second] = near
  if (!first) return undefined
  if (confident(first) && (!second || first.match - second.match >= CLEAR)) {
    return answerWith(first.item.entry, first.score, turn)
  }
  return {
    outcome: 'choices', ...say('choices', turn), score: first.score,
    choices: near.map((r) => entryChoice(r.item.entry)),
    state: turn.state,
  }
}

/** "how much" after an answer about websites is read as "how much, websites". */
export function followUp(turn: Turn): Proposal | undefined {
  const last = turn.state.lastEntry ? turn.index.entries.get(turn.state.lastEntry) : undefined
  if (!last || turn.line.content.length > 1 || turn.line.stems.length > 5) return undefined
  const subject = last.groups[0]?.[0] ?? [...last.title].slice(0, 1)
  const own = turn.line.stems
  const line = {
    stems: [...own, ...subject],
    content: [...new Set([...turn.line.content, ...subject])],
  }
  // The entry has to answer what was asked, not only share the subject.
  const asked = rankEntries(line, turn.index).filter(
    (r) => r.item !== last && r.matched.some((m) => !subject.includes(m) && m.split(' ').some((w) => own.includes(w))),
  )
  const best = asked[0]
  return confident(best) ? answerWith(best.item.entry, best.score, turn) : undefined
}

export function unknown(turn: Turn): Proposal {
  const { settings } = turn.index
  return {
    outcome: 'unknown', ...say('unknown', turn), score: 0,
    suggestions: suggested(turn.index),
    offerAction: offer(settings.contactAction, turn.index),
    state: turn.state,
  }
}

/** Remembers a name or email the visitor mentions. It never replies. */
export function observe(text: string, state: State, index: ProjectIndex): State {
  const next = { ...state }
  const email = text.match(/[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}/i)?.[0]
  if (email) next.email = email
  const named =
    text.match(/\b(?:my name is|my name's|call me)\s+([\p{L}][\p{L}'-]*)/iu) ??
    text.match(/^\s*(?:(?:hi|hello|hey)\b[\s,.!]*)?(?:i am|i'm|i\u2019m|im|this is)\s+([\p{L}][\p{L}'-]*)\s*[.!]*\s*$/iu)
  const name = named?.[1]
  if (name && !index.known.has(stem(name.toLowerCase())) && !/(ing|ed)$/i.test(name)) {
    next.name = name[0].toUpperCase() + name.slice(1)
  }
  return next
}
