import config from '@payload-config'
import { getPayload } from 'payload'

import { limitConnecting } from '@/lib/limits'
import { registerClient } from '@/lib/oauth/clients'
import { json, preflight, readText } from '@/lib/oauth/http'

export const OPTIONS = preflight

export async function POST(request: Request) {
  try {
    limitConnecting(request.headers)
  } catch {
    return json({ error: 'temporarily_unavailable' }, 429)
  }
  const text = await readText(request)
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    // Refused below.
  }
  const { client, error } = await registerClient(await getPayload({ config }), body)
  if (!client) return json({ error }, 400)
  return json(
    {
      client_id: client.clientId,
      client_id_issued_at: Math.floor(Date.parse(client.createdAt) / 1000),
      client_name: client.name,
      redirect_uris: client.redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
    201,
  )
}
