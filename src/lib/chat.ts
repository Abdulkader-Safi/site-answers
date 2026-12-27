import { createHash } from 'node:crypto'
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest } from 'payload'

import { answer, type Command, type Outcome, type Reply, type State } from '../engine'
import type { Message } from '../payload-types'
import { forProject } from './forProject'
import { projectIndex } from './projectIndex'
import { PublicError } from './publicApi'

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

/** Reads and checks what the browser sent. */
export async function readTurn(request: Request): Promise<VisitorTurn> {
  const chunks: Uint8Array[] = []
  let size = 0
  // Stops at the limit, whatever length the request claims to have.
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > MAX_BODY) throw new PublicError(413, 'too_long', 'That is too long.')
    chunks.push(chunk)
  }
  let body: Record<string, unknown>
  try {
    body = Object(JSON.parse(Buffer.concat(chunks).toString()))
  } catch {
    throw wrong('The request is not valid JSON.')
  }
  const { key, conversationToken, clientMessageId, choiceId, command, pageUrl } = body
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

/** The page without its query, which can hold a visitor's details. */
function pageOf(url: string | undefined, origin: string | null): string | undefined {
  const page = url && URL.canParse(url) ? new URL(url) : undefined
  return page && page.origin === origin ? (page.origin + page.pathname).slice(0, 500) : undefined
}

const extrasOf = ({ link, choices, suggestions, offerAction, action }: Reply) => ({ link, choices, suggestions, offerAction, action })

const publicMessage = (message: Message) => ({
  id: String(message.id),
  text: message.text ?? '',
  outcome: message.outcome as Outcome,
  ...(message.extras as Partial<ReturnType<typeof extrasOf>>),
})

export type BotMessage = ReturnType<typeof publicMessage>

/** Two messages of one conversation wait for each other, also when the conversation is not stored yet. */
async function lock(req: PayloadRequest, visitorToken: string) {
  const { sessions } = req.payload.db as unknown as PostgresAdapter
  const session = sessions[String(await req.transactionID)]
  if (!session) throw new Error('The chat needs a transaction')
  await session.db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${visitorToken}, 0))`)
}

/** One message of a visitor: finds the conversation, answers, and stores both sides. */
export async function chat(payload: Payload, projectId: number, turn: VisitorTurn, origin: string | null) {
  // Before the transaction, so that a waiting message never holds one connection while it asks for another.
  const index = await projectIndex(payload, projectId)
  const visitorToken = createHash('sha256').update(`${projectId}:${turn.conversationToken}`).digest('hex')
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    await lock(req, visitorToken)
    const mine = forProject(payload, projectId, req)
    const [known] = await mine.find('conversations', { where: { visitorToken: { equals: visitorToken } }, limit: 1, trash: true })
    if (known) {
      const where = { conversation: { equals: known.id }, clientMessageId: { equals: turn.clientMessageId }, role: { equals: 'bot' } }
      const [before] = await mine.find('messages', { where, limit: 1 })
      if (before) {
        await commitTransaction(req)
        return { outcome: 'repeated', conversationToken: turn.conversationToken, messages: [publicMessage(before)] }
      }
    }

    const { text, choiceId, command, clientMessageId } = turn
    const { state, ...reply } = answer({ text, choiceId, command, index, state: (known?.state ?? {}) as State })
    const lastMessageAt = new Date().toISOString()
    // A new message brings an archived conversation back.
    const conversation = known
      ? await mine.update('conversations', known.id, { state, lastMessageAt, deletedAt: null })
      : await mine.create('conversations', { visitorToken, state, lastMessageAt, startedOn: pageOf(turn.pageUrl, origin) })
    if (!conversation) throw new Error('The conversation is gone')

    const tapped = choiceId && (index.entries.get(choiceId)?.entry.title ?? index.actions.get(choiceId)?.action.name)
    const both = { conversation: conversation.id, clientMessageId }
    await mine.create('messages', { ...both, role: 'visitor', text: text || tapped || command })
    const [kind, id] = reply.sourceId.split(':')
    const said = await mine.create('messages', {
      ...both,
      role: 'bot',
      text: reply.text,
      outcome: reply.outcome,
      source: reply.sourceId,
      entry: kind === 'entry' ? Number(id) : undefined,
      score: reply.score,
      extras: extrasOf({ ...reply, state }),
    })
    await commitTransaction(req)
    return { outcome: reply.outcome, conversationToken: turn.conversationToken, messages: [publicMessage(said)] }
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}
