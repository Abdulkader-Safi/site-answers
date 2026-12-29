'use server'
import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { checkRequest, grant, returnTo } from '@/lib/oauth/authorize'

/** The form carries the request back, so it is checked again as if it were new. */
export async function answer(form: FormData) {
  const payload = await getPayload({ config })
  const query = String(form.get('request') ?? '')
  const page = `/oauth/authorize?${new URLSearchParams(query)}`
  const sent = await headers()
  const request = await checkRequest(payload, new URLSearchParams(query), sent)
  const { user } = await payload.auth({ headers: sent })
  // The page says what is wrong, or asks to sign in.
  if (!request || !user) redirect(page)
  if (form.get('answer') !== 'connect') redirect(returnTo(request, { error: 'access_denied' }))
  redirect(await grant(payload, request, user.id, { canPublish: form.get('canPublish') === 'on', fullAccess: form.get('fullAccess') === 'on' }))
}
