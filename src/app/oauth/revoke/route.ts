import config from '@payload-config'
import { getPayload } from 'payload'

import { json, preflight, readText } from '@/lib/oauth/http'
import { revokeToken } from '@/lib/oauth/tokens'

export const OPTIONS = preflight

export async function POST(request: Request) {
  const form = new URLSearchParams(await readText(request))
  if (!form.get('token')) return json({ error: 'invalid_request' }, 400)
  await revokeToken(await getPayload({ config }), form)
  return json({})
}
