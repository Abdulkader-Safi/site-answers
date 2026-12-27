import config from '@payload-config'
import { getPayload, handleEndpoints } from 'payload'

import { mcpUrl } from '../lib/oauth/metadata'
import { callerOf } from '../lib/oauth/tokens'
import { bearer } from './plugin'

/** Answers /mcp with Payload's MCP server. Without a good token it says where to sign in, which the plugin does not. */
export async function mcp(request: Request) {
  const started = performance.now()
  const token = bearer(request.headers)
  const caller = token && (await callerOf(await getPayload({ config }), token))
  if (!caller) {
    const metadata = new URL('/.well-known/oauth-protected-resource/mcp', mcpUrl()).href
    const headers = { 'WWW-Authenticate': `Bearer error="invalid_token", error_description="Sign in first", resource_metadata="${metadata}"` }
    return Response.json({ error: 'invalid_token', error_description: 'Sign in first' }, { status: 401, headers })
  }
  const response = await handleEndpoints({ config, request: new Request(new URL('/api/mcp', request.url), request) })
  // Never what was asked or answered.
  console.log(JSON.stringify({ endpoint: 'mcp', user: caller.user.id, status: response.status, ms: Math.round(performance.now() - started) }))
  return response
}
