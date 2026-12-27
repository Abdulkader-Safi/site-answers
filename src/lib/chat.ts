import { createHash } from 'node:crypto'
import type { Payload } from 'payload'

import { answer, currentStep, type Command, type Outcome, type ProjectIndex, type Reply, type State, type Step } from '../engine'
import type { Message } from '../payload-types'
import { queueDelivery } from '../jobs/queue'
import { PLACEHOLDER } from './checkAction'
import { idOf } from './contentVersion'
import { actionIdOf } from './engineSettings'
import { forProject } from './forProject'
import { recordMissed } from './missed'
import { projectIndex } from './projectIndex'
import { PublicError } from './publicError'
import { inTransaction } from './transaction'

const COMMANDS: Command[] = ['start', 'cancel', 'back', 'confirm']
const MAX_TEXT = 500
const MAX_BODY = 8_000

export type VisitorTurn = {
  key: unknown
  conversationToken: string
  clientMessageId: string
  text: string
  choiceId?: string
  command?: Command
  pageUrl?: string
}

const wrong = (message: string) => new PublicError(400, 'bad_request', message)
/** Random text that the widget makes: 16 to 64 letters, digits, - or _. */
const isRandom = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{16,64}$/.test(value)

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const chunks: Uint8Array[] = []
  let size = 0
  // Stops at the limit, whatever length the request claims to have.
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > MAX_BODY) throw new PublicError(413, 'too_long', 'That is too long.')
    chunks.push(chunk)
  }
  try {
    return Object(JSON.parse(Buffer.concat(chunks).toString()))
  } catch {
    throw wrong('The request is not valid JSON.')
  }
}

/** Reads and checks what the browser sent. */
export async function readTurn(request: Request): Promise<VisitorTurn> {
  const body = await readBody(request)
  const { key, conversationToken, clientMessageId, choiceId, command, pageUrl } = body
  // A field that no visitor can see. Only a script fills it in.
  if (body.website) throw wrong('That could not be sent.')
  if (!isRandom(conversationToken) || !isRandom(clientMessageId)) throw wrong('The conversation or message ID is missing.')
  // Postgres cannot store a zero character or half of an emoji.
  const text = typeof body.text === 'string' ? Buffer.from(body.text).toString().replaceAll('\0', '').trim() : ''
  if (text.length > MAX_TEXT) throw new PublicError(400, 'too_long', `Use up to ${MAX_TEXT} characters.`)
  if (choiceId !== undefined && (typeof choiceId !== 'string' || choiceId.length > 40)) throw wrong('That choice is not valid.')
  if (command !== undefined && !COMMANDS.includes(command as Command)) throw wrong('That command is not valid.')
  if (!text && !choiceId && !command) throw wrong('Type a question first.')
  return {
    key, conversationToken, clientMessageId, text,
    choiceId: choiceId as string | undefined,
    command: command as Command | undefined,
    pageUrl: typeof pageUrl === 'string' ? pageUrl : undefined,
  }
}

/** What a visitor thought of an answer. */
export async function readFeedback(request: Request) {
  const { key, conversationToken, messageId, helpful } = await readBody(request)
  if (!isRandom(conversationToken) || !/^\d{1,9}$/.test(String(messageId)) || typeof helpful !== 'boolean') throw wrong('That feedback is not valid.')
  return { key, conversationToken, messageId: Number(messageId), helpful }
}

/** Only this hash is stored. The token stays in the visitor's browser. */
const tokenHash = (projectId: number, token: string) => createHash('sha256').update(`${projectId}:${token}`).digest('hex')

/** The page without its query, which can hold a visitor's details. */
function pageOf(url: string | undefined, origin: string | null): string | undefined {
  const page = url && URL.canParse(url) ? new URL(url) : undefined
  return page && page.origin === origin ? (page.origin + page.pathname).slice(0, 500) : undefined
}

/** What is stored with a message. Never what the visitor typed: that stays in the conversation's state. */
const extrasOf = ({ link, choices, suggestions, offerAction, action }: Reply) => ({
  link, choices, suggestions, offerAction,
  action: action && { status: action.status, error: action.error },
})

/** The link of an action opens with what the visitor already said: {{name}} and {{email}}. */
const filled = (url: string, { name, email }: State) =>
  url.replace(PLACEHOLDER, (_, key: string) => encodeURIComponent({ name, email }[key.trim()] ?? ''))

/** A stored message as the widget gets it, with the visitor's own details from the state. */
function publicMessage(message: Message, state: State, index: ProjectIndex) {
  const { action, link, ...extras } = (message.extras ?? {}) as Partial<ReturnType<typeof extrasOf>>
  return {
    id: String(message.id),
    text: message.text ?? '',
    outcome: message.outcome as Outcome,
    ...extras,
    ...(link && { link: action?.status === 'confirmed' ? { ...link, url: filled(link.url, state) } : link }),
    ...(action && { action: { ...action, ...(currentStep(state, index) satisfies Step | undefined) } as { status: typeof action.status; error?: string } & Step }),
  }
}

export type BotMessage = ReturnType<typeof publicMessage>

/** One message of a visitor: finds the conversation, answers, and stores both sides. */
export async function chat(payload: Payload, projectId: number, turn: VisitorTurn, origin: string | null, onSubmission: () => void) {
  // Before the transaction, so that a waiting message never holds one connection while it asks for another.
  const index = await projectIndex(payload, projectId)
  const visitorToken = tokenHash(projectId, turn.conversationToken)
  // Two messages of one conversation wait for each other, also when the conversation is not stored yet.
  return inTransaction(payload, visitorToken, async (req) => {
    const mine = forProject(payload, projectId, req)
    const [known] = await mine.find('conversations', { where: { visitorToken: { equals: visitorToken } }, limit: 1, trash: true })
    if (known) {
      const where = { conversation: { equals: known.id }, clientMessageId: { equals: turn.clientMessageId }, role: { equals: 'bot' } }
      const [before] = await mine.find('messages', { where, limit: 1 })
      if (before) {
        return { jobs: [], outcome: 'repeated', conversationToken: turn.conversationToken, messages: [publicMessage(before, known.state as State, index)] }
      }
    }

    const { text, choiceId, command, clientMessageId } = turn
    const old = (known?.state ?? {}) as State
    const { state, ...reply } = answer({ text, choiceId, command, index, state: old })
    const [kind, id] = reply.sourceId.split(':')
    const lastMessageAt = new Date().toISOString()
    // A new message brings an archived conversation back.
    const conversation = known
      ? await mine.update('conversations', known.id, { state, lastMessageAt, deletedAt: null })
      : await mine.create('conversations', { visitorToken, state, lastMessageAt, startedOn: pageOf(turn.pageUrl, origin) })
    if (!conversation) throw new Error('The conversation is gone')

    const tapped = choiceId && (index.entries.get(choiceId)?.entry.title ?? index.actions.get(choiceId)?.action.name)
    const both = { conversation: conversation.id, clientMessageId }
    const isDetail = old.action && kind !== 'entry' && !['cancelled', 'confirmed'].includes(reply.action?.status ?? '')
    await mine.create('messages', { ...both, role: 'visitor', text: tapped || command || (isDetail ? '[detail]' : text) })

    // Not while an action asks for details, because this could be one.
    if (reply.outcome === 'unknown' && text && !old.action) await recordMissed(req, projectId, 'unknown', text)

    let jobs: Awaited<ReturnType<typeof queueDelivery>>[] = []
    if (reply.action?.status === 'confirmed') {
      const action = await mine.get('actions', actionIdOf(reply.action.id))
      if (!action) throw new Error('The action is gone')
      const shown = action.results.find((result) => result.blockType === 'link')
      if (shown) reply.link = { url: shown.url, label: shown.label }
      if (action.fields?.length) {
        onSubmission()
        // Saved before anything is sent, in the same transaction as the reply that says so.
        const { id: submission, deliveries } = await mine.create('submissions', {
          action: action.id,
          actionName: action.name,
          conversation: conversation.id,
          pageUrl: pageOf(turn.pageUrl, origin),
          fieldLabels: action.fields.map(({ name, label }) => ({ name, label })),
          data: reply.action.answers,
          deliveries: action.results.flatMap(({ blockType, id: result }) =>
            blockType === 'link' ? [] : [{ kind: blockType, result: result!, status: 'pending' as const, tries: 0 }]),
        })
        jobs = await Promise.all((deliveries ?? []).map(({ id: delivery }) => queueDelivery(req, { project: projectId, submission, delivery: delivery! })))
      }
    }
    const said = await mine.create('messages', {
      ...both,
      role: 'bot',
      text: reply.text,
      outcome: reply.outcome,
      source: kind === 'action' ? `action:${actionIdOf(id)}` : reply.sourceId,
      entry: kind === 'entry' ? Number(id) : undefined,
      score: reply.score,
      extras: extrasOf({ ...reply, state }),
    })
    return { jobs, outcome: reply.outcome, conversationToken: turn.conversationToken, messages: [publicMessage(said, state, index)] }
  })
}

/** Keeps the first opinion about an answer. One that did not help goes to the missed questions. */
export async function feedback(payload: Payload, projectId: number, { conversationToken, messageId, helpful }: Awaited<ReturnType<typeof readFeedback>>) {
  const visitorToken = tokenHash(projectId, conversationToken)
  await inTransaction(payload, visitorToken, async (req) => {
    const mine = forProject(payload, projectId, req)
    const [conversation] = await mine.find('conversations', { where: { visitorToken: { equals: visitorToken } }, limit: 1, trash: true })
    const message = conversation && (await mine.get('messages', messageId))
    if (!message || idOf(message.conversation) !== conversation.id || message.outcome !== 'answered') {
      throw new PublicError(404, 'not_found', 'That answer is not in this conversation.')
    }
    if (message.helpful) return
    // Straight to the database, because the entry may be archived by now and would not pass the checks.
    await payload.db.updateOne({ collection: 'messages', id: message.id, data: { helpful: helpful ? 'yes' : 'no' }, req })
    if (helpful) return
    const where = { conversation: { equals: conversation.id }, clientMessageId: { equals: message.clientMessageId }, role: { equals: 'visitor' } }
    const [question] = await mine.find('messages', { where, limit: 1 })
    if (question?.text) await recordMissed(req, projectId, 'notHelpful', question.text, message.entry ? idOf(message.entry) : undefined)
  })
}
