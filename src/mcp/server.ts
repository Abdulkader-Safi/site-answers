import config from '@payload-config'
import { createMcpHandler, withMcpAuth } from 'mcp-handler'
import { getPayload } from 'payload'

import { issuer } from '../lib/oauth/metadata'
import { callerOf } from '../lib/oauth/tokens'
import type { Tool } from './tool'
import { tools } from './tools'

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] })

/** The only way a tool runs: who is asking comes first, and errors come out in plain words. */
async function call(tool: Tool, args: Record<string, unknown>, token: string | undefined) {
  const started = performance.now()
  let user: number | undefined
  let outcome = 'ok'
  try {
    const payload = await getPayload({ config })
    const caller = token ? await callerOf(payload, token) : null
    if (!caller) return { ...text('You are signed out. Connect Site Answers again.'), isError: true }
    user = caller.user.id
    return text(JSON.stringify(await tool.run(args, { payload, caller })))
  } catch (error) {
    // By name, because the build can hold two copies of a class.
    const plain = error instanceof Error && error.name === 'ToolError'
    outcome = plain ? 'refused' : 'failed'
    if (!plain) console.error(JSON.stringify({ tool: tool.name, error: error instanceof Error ? error.name : 'unknown' }))
    return { ...text(plain ? error.message : 'Something went wrong in Site Answers. Try again later.'), isError: true }
  } finally {
    // Never what was asked or answered.
    console.log(JSON.stringify({ endpoint: 'mcp', tool: tool.name, user, outcome, ms: Math.round(performance.now() - started) }))
  }
}

const handler = createMcpHandler(
  (server) => {
    for (const tool of tools) {
      const { name, title, description, input: inputSchema, reads = false, destroys = false } = tool
      const annotations = { readOnlyHint: reads, destructiveHint: destroys, openWorldHint: false }
      server.registerTool(name, { title, description, inputSchema, annotations }, (args, context) => call(tool, args, context.http?.authInfo?.token))
    }
  },
  {
    serverInfo: { name: 'site-answers', version: '1.0.0' },
    instructions:
      'Site Answers is a chatbot that answers website visitors from entries written in advance. These tools write and test those entries. Start with list_projects, and make sure which project is meant before you write.',
  },
)

/** Answers /mcp. Without a good token it says where to sign in. */
export const mcp = withMcpAuth(
  handler,
  async (_, token) => {
    const caller = token && (await callerOf(await getPayload({ config }), token))
    if (!caller) return undefined
    return { token, clientId: String(caller.connection.id), scopes: [], expiresAt: Math.floor(caller.expiresAt.getTime() / 1000) }
  },
  { required: true, resourceMetadataPath: '/.well-known/oauth-protected-resource/mcp', resourceUrl: issuer() },
)
