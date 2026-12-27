import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import type { Project } from '../payload-types'

/** An error the widget may read. */
export class PublicError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly retryAfter?: number) {
    super(message)
  }
}

type Handled = { body: unknown; project: number; outcome?: string }

/** The project of a public key, if the page that asks is on its list. */
export async function projectFor(payload: Payload, key: unknown, origin: string | null): Promise<Project> {
  const { docs } =
    typeof key === 'string' && key
      ? await payload.find({ collection: 'projects', where: { publicKey: { equals: key } }, limit: 1, pagination: false, depth: 0 })
      : { docs: [] }
  const project = docs[0]
  if (!project || project.status !== 'active') throw new PublicError(404, 'not_found', 'There is no bot here.')
  if (!origin || !project.allowedOrigins?.some((allowed) => allowed.origin === origin)) {
    throw new PublicError(403, 'wrong_website', 'This website is not on the list of the project.')
  }
  return project
}

/**
 * Runs a public endpoint: errors in one shape, the headers a browser needs, and one line in the log.
 * The log never holds message text, tokens, names or addresses.
 */
export const publicEndpoint =
  (endpoint: string, handle: (payload: Payload, request: Request, origin: string | null) => Promise<Handled>) =>
  async (request: Request): Promise<Response> => {
    const started = performance.now()
    const origin = request.headers.get('origin')
    let status = 200
    let handled: Handled | undefined
    let body: unknown
    let outcome: string | undefined
    let retryAfter: number | undefined
    try {
      handled = await handle(await getPayload({ config }), request, origin)
      body = handled.body
      outcome = handled.outcome
    } catch (error) {
      const known = error instanceof PublicError ? error : new PublicError(500, 'failed', 'Something went wrong. Try again.')
      status = known.status
      outcome = known.code
      retryAfter = known.retryAfter
      body = { error: { code: known.code, message: known.message } }
      // The kind of error only. Its message may quote what the visitor typed.
      if (status === 500) console.error(JSON.stringify({ endpoint, error: error instanceof Error ? error.name : 'unknown' }))
    }
    console.log(JSON.stringify({ endpoint, project: handled?.project, outcome, status, ms: Math.round(performance.now() - started) }))
    return Response.json(body, { status, headers: { ...corsHeaders(status === 403 ? null : origin), 'Cache-Control': 'no-store', ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}) } })
  }

const corsHeaders = (origin: string | null): Record<string, string> => ({
  Vary: 'Origin',
  ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}),
})

/** The browser asks this before it posts. It carries no key, so the real check is on the request that follows. */
export const preflight = (request: Request) =>
  new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders(request.headers.get('origin')),
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  })
