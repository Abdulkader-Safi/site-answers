import config from '@payload-config'
import { getPayload } from 'payload'

import { json, preflight, readText } from '@/lib/oauth/http'
import { answerToken } from '@/lib/oauth/tokens'

export const OPTIONS = preflight

export async function POST(request: Request) {
  const answer = await answerToken(await getPayload({ config }), new URLSearchParams(await readText(request)))
  return json(answer, 'error' in answer ? 400 : 200)
}
