import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createHash } from 'node:crypto'

import { POST as TOKEN } from '@/app/oauth/token/route'
import { checkRequest, grant, secret } from '@/lib/oauth/authorize'
import { registerClient } from '@/lib/oauth/clients'
import { mcp } from '@/mcp/server'
import { payload } from './api'

export const REDIRECT = 'https://app.example.com/callback?a=1'
export const post = async (handler: (request: Request) => Promise<Response>, body: string | Record<string, string>) => {
  const response = await handler(new Request('http://bot/', { method: 'POST', body: typeof body === 'string' ? body : new URLSearchParams(body) }))
  return { status: response.status, body: await response.json() }
}

/** An app that has come back from the connect page with a code. */
export async function withCode(user: number, canPublish = false, fullAccess = false) {
  const { client } = await registerClient(payload, { client_name: 'Test app', redirect_uris: [REDIRECT] })
  const verifier = secret()
  const query = new URLSearchParams({
    client_id: client!.clientId, redirect_uri: REDIRECT, response_type: 'code', code_challenge_method: 'S256', state: 'a&b',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  })
  const back = new URL(await grant(payload, (await checkRequest(payload, query, new Headers()))!, user, { canPublish, fullAccess }))
  const client_id = client!.clientId
  return { back, client_id, form: { grant_type: 'authorization_code', client_id, code: back.searchParams.get('code')!, code_verifier: verifier, redirect_uri: REDIRECT } }
}

export async function tokensFor(user: number, canPublish = false, fullAccess = false) {
  const { form, client_id } = await withCode(user, canPublish, fullAccess)
  return { client_id, ...(await post(TOKEN, form)).body } as { client_id: string; access_token: string; refresh_token: string }
}

const open: Client[] = []
/** A real MCP client whose requests go straight to the route. */
export async function connect(token: string) {
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost:3000/mcp'), {
      fetch: (url, init) => mcp(new Request(url, init)),
      requestInit: { headers: { authorization: `Bearer ${token}` } },
    }),
  )
  open.push(client)
  return client
}
export const closeAll = () => Promise.all(open.splice(0).map((client) => client.close()))

/** What a tool answers: the data, or the words of the error. Payload puts its data in a block of JSON, inside a text. */
export async function run(client: Client, name: string, args: Record<string, unknown> = {}) {
  const answer = await client.callTool({ name, arguments: args })
  const { text } = (answer.content as { text: string }[])[0]
  if (answer.isError || /^\W*Error/.test(text)) return { error: text }
  const blocks = [...text.matchAll(/```json\n(.*?)\n```/gs)].map(([, json]) => JSON.parse(json))
  // A list has one block for each document.
  if (/^(Collection|No documents)/.test(text)) return { docs: blocks.flat() }
  // One document, asked for by its id, has no block around it.
  if (text.startsWith('Resource from')) return { docs: [JSON.parse(text.slice(text.indexOf('\n')))] }
  return blocks[0] ?? JSON.parse(text)
}
