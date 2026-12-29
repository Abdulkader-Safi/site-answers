import { randomBytes } from 'node:crypto'
import { APIError } from 'payload'

import type { Action } from '../payload-types'
import { checkAddress, FetchError } from './safeFetch'
import { encrypt } from './secrets'

export type ApiResult = Extract<Action['results'][number], { blockType: 'api' }>
/** The encrypted headers of an action, by header row. */
export type Secrets = Record<string, string>

const refuse = (message: string) => new APIError(message, 400, null, true)
const shortName = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[_\d]+|_+$/g, '')
/** What stands between the brackets still has to be trimmed. A pattern that trims is slow on a long row of spaces. */
export const PLACEHOLDER = /\{\{([^{}]*)\}\}/g
const MAX_URL = 2000

/** Fills in the short names of the fields, and refuses an action that could not work. */
export function checkAction(action: Partial<Action>) {
  const fields = action.fields ?? []
  for (const field of fields) {
    field.name = field.name?.trim() || shortName(field.label ?? '')
    if (!/^[a-z][a-z0-9_-]*$/i.test(field.name)) throw refuse(`"${field.label ?? ''}" needs a short name, with letters, numbers, - or _.`)
    if (field.type === 'choice' && !field.options?.length) throw refuse(`"${field.label}" needs options to choose from.`)
  }
  const names = fields.map(({ name }) => name!)
  const twice = names.find((name, i) => names.indexOf(name) !== i)
  if (twice) throw refuse(`Two details have the short name "${twice}".`)

  const results = action.results ?? []
  if (!results.length) throw refuse('Add at least one result.')
  if (results.filter(({ blockType }) => blockType === 'link').length > 1) throw refuse('An action can show one link.')
  for (const result of results) {
    if ('url' in result && (result.url?.length ?? 0) > MAX_URL) throw refuse(`An address can have up to ${MAX_URL} characters.`)
    if (result.blockType === 'link') {
      for (const [, name] of (result.url ?? '').matchAll(PLACEHOLDER)) {
        if (!['name', 'email'].includes(name.trim())) throw refuse('A link can hold {{name}} and {{email}} only.')
      }
      continue
    }
    if (!fields.length) throw refuse('An email or an API request needs at least one detail to send.')
    if (result.blockType === 'email' && result.replyTo && fields.find(({ name }) => name === result.replyTo)?.type !== 'email') {
      throw refuse(`"${result.replyTo}" is not the short name of an email detail.`)
    }
    if (result.blockType !== 'api') continue
    if (result.url && URL.canParse(result.url)) {
      try {
        checkAddress(new URL(result.url))
      } catch (error) {
        throw error instanceof FetchError ? refuse(error.message) : error
      }
    }
    if (result.preset === 'payload' && !result.formId) throw refuse("Payload's form builder needs the ID of the form.")
    for (const { field } of result.mapping ?? []) if (!names.includes(field)) throw refuse(`There is no detail with the short name "${field}".`)
    for (const { name } of result.headers ?? []) {
      if (!/^[!#$%&'*+.^`|~\w-]+$/.test(name ?? '')) throw refuse(`"${name}" is not a valid header name.`)
      if (/^(host|content-length|content-type|transfer-encoding|connection|idempotency-key)$/i.test(name)) throw refuse(`The "${name}" header is set by the app.`)
    }
  }
}

const apiResults = (action: Partial<Action> | undefined) => (action?.results ?? []).filter((result): result is ApiResult => result.blockType === 'api')

/** An editor may keep or remove what an admin set up, but not add or change it: it says where visitors' details go. */
export function keepApiResults(data: Partial<Action>, original: Partial<Action> | undefined) {
  if (!data.results) return
  const known = new Map(apiResults(original).map((result) => [result.id, result]))
  data.results = data.results.map((result) => {
    if (result.blockType !== 'api') return result
    const kept = known.get(result.id)
    if (!kept) throw new APIError('Only an admin can add a request to an API.', 403, null, true)
    return kept
  })
}

/** Claude may not send a saved secret to a new address, where someone else could read it. */
export function keepSecretsHome(data: Partial<Action>, original: Partial<Action> | undefined) {
  const saved = (original?.secrets ?? {}) as Secrets
  const homes = new Set(apiResults(original).flatMap(({ url, headers }) => (headers ?? []).map(({ id }) => `${id} ${url}`)))
  for (const { url, headers } of apiResults(data)) {
    for (const { id, value } of headers ?? []) {
      if (id && saved[id] && !value && !homes.has(`${id} ${url}`)) throw refuse('This address goes with a saved secret. Ask the user to change it in the dashboard.')
    }
  }
}

/** Moves secret header values out of the form, encrypted. A value that is left empty stays as it was. */
export function hideSecrets(data: Partial<Action>, original: Partial<Action> | undefined): Secrets {
  const before = (original?.secrets ?? {}) as Secrets
  const after: Secrets = {}
  for (const result of apiResults(data)) {
    for (const header of result.headers ?? []) {
      header.id ??= randomBytes(12).toString('hex')
      if (/[^\x20-\x7e]/.test(header.value ?? '')) throw refuse('A header value has to be on one line, with plain letters.')
      if (!header.secret) {
        if (!header.value) throw refuse(`The "${header.name}" header needs a value.`)
        continue
      }
      if (header.value) {
        try {
          after[header.id] = encrypt(header.value)
        } catch {
          throw refuse('Secret headers need ENCRYPTION_KEY in the settings of the server.')
        }
      } else if (before[header.id]) after[header.id] = before[header.id]
      else throw refuse(`The "${header.name}" header needs a value.`)
      header.value = null
    }
  }
  return after
}
