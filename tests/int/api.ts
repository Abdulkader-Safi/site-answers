import config from '@payload-config'
import { getPayload, handleEndpoints } from 'payload'

export const payload = await getPayload({ config })

export const PASSWORD = 'correct horse battery'

/** Calls /api as the browser would, through Payload's own routing and access rules. */
export const api = async (method: string, path: string, options: { token?: string; body?: unknown } = {}) => {
  const response = await handleEndpoints({
    config,
    request: new Request(`http://localhost:3000/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `JWT ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

export const signIn = async (email: string) =>
  (await api('POST', '/users/login', { body: { email, password: PASSWORD } })).body.token as string
