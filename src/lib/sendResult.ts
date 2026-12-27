import type { Payload } from 'payload'

import { isEmail } from '../engine'
import type { Action, Project, Submission } from '../payload-types'
import type { ApiResult, Secrets } from './checkAction'
import { checkAddress, FetchError, send } from './safeFetch'
import { decrypt } from './secrets'

/** Why a result was not sent, in words that hold no visitor's details. Final when another try would end the same way. */
export class DeliveryError extends Error {
  constructor(message: string, readonly final = false) {
    super(message)
  }
}

type Result = Action['results'][number]
export type SentResult = Exclude<Result, { blockType: 'link' }>
type EmailResult = Extract<Result, { blockType: 'email' }>
export type Request = Pick<Submission, 'actionName' | 'pageUrl' | 'createdAt'> & {
  id?: number
  fieldLabels: { name: string; label: string }[]
  data: Record<string, string>
  /** The same for each try, so that an API can tell a second try from a second request. */
  key: string
}

/** The body and headers for an API. Values go in as data, so nothing a visitor types can change the request around it. */
export function apiRequest(result: ApiResult, secrets: Secrets, { data, key }: Pick<Request, 'data' | 'key'>) {
  const names = new Map(result.mapping?.map(({ field, target }) => [field, target]))
  const values = Object.entries(data).filter(([, value]) => value).map(([name, value]) => [names.get(name) ?? name, value])
  const asForm = result.bodyType === 'form' && result.preset !== 'payload'
  const formId = result.formId ?? ''
  const body = asForm
    ? new URLSearchParams(values).toString()
    : JSON.stringify(
        result.preset === 'payload'
          ? { form: /^\d+$/.test(formId) ? Number(formId) : formId, submissionData: values.map(([field, value]) => ({ field, value })) }
          : Object.fromEntries(values),
      )
  const headers: Record<string, string> = {}
  for (const { id, name, value, secret } of result.headers ?? []) headers[name] = secret ? decrypt(secrets[id!] ?? '') : (value ?? '')
  return {
    body,
    headers: {
      ...headers,
      'Content-Type': asForm ? 'application/x-www-form-urlencoded' : 'application/json',
      // Laravel then answers a mistake with an error, and not with a redirect.
      ...(Object.keys(headers).some((name) => /^accept$/i.test(name)) ? {} : { Accept: 'application/json' }),
      'Idempotency-Key': key,
    },
  }
}

async function sendApi(result: ApiResult, secrets: Secrets, request: Request) {
  let made: ReturnType<typeof apiRequest>
  try {
    made = apiRequest(result, secrets, request)
  } catch {
    throw new DeliveryError('A secret header cannot be read. Type its value again in the action.', true)
  }
  let status: number
  try {
    const url = new URL(result.url)
    checkAddress(url)
    status = await send(url, { method: result.method, ...made })
  } catch (error) {
    throw new DeliveryError(error instanceof FetchError ? error.message : 'The connection failed.')
  }
  if (status >= 200 && status < 300) return
  throw new DeliveryError(`The API answered with ${status}.`, status < 500 && status !== 408 && status !== 429)
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

async function sendEmail(payload: Payload, project: Project, result: EmailResult, request: Request) {
  const to = (result.to?.length ? result.to : (project.notifyEmails ?? [])).map(({ email }) => email)
  if (!to.length) throw new DeliveryError("There is no address to send to. Add one to the project, under 'Send requests to'.", true)
  if (!process.env.SMTP_HOST) throw new DeliveryError('The mail server is not set up on this server.')
  const { actionName, data, fieldLabels, pageUrl, createdAt, id } = request
  const replyTo = result.replyTo ? data[result.replyTo] : undefined
  const text = [
    `${actionName}, ${project.name}`,
    fieldLabels.map(({ name, label }) => `${label}: ${data[name] || '-'}`).join('\n'),
    `Sent ${createdAt.slice(0, 16).replace('T', ' ')} UTC${pageUrl ? ` from ${pageUrl}` : ''}.`,
    ...(id ? [`${process.env.PUBLIC_URL}/admin/collections/submissions/${id}`] : ['This is a test. No visitor sent it.']),
  ].join('\n\n')
  try {
    await payload.sendEmail({ to, subject: oneLine(result.subject), text, ...(replyTo && isEmail(replyTo) ? { replyTo } : {}) })
  } catch (error) {
    // The server's own words may quote an address.
    const { code, responseCode } = error as { code?: string; responseCode?: number }
    if (code === 'EAUTH') throw new DeliveryError('The mail server refused the sign-in.')
    if (responseCode) throw new DeliveryError(`The mail server refused the email (${responseCode}).`)
    throw new DeliveryError('The mail server could not be reached.')
  }
}

export const sendResult = (payload: Payload, project: Project, action: Action, result: SentResult, request: Request) =>
  result.blockType === 'email' ? sendEmail(payload, project, result, request) : sendApi(result, (action.secrets ?? {}) as Secrets, request)
