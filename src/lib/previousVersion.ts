import type { PayloadRequest } from 'payload'

import type { Entry } from '../payload-types'

const content = ({ title, answer, questions, keyGroups, avoid, linkUrl, linkLabel }: Entry) =>
  JSON.stringify([title, answer, questions, keyGroups?.map((group) => group.words), avoid, linkUrl, linkLabel])

/**
 * The last published version of an entry that reads differently from the current one.
 * Throws "not found" when this user may not see the entry.
 */
export const previousVersion = async ({ payload, user }: Pick<PayloadRequest, 'payload' | 'user'>, id: number) => {
  // Without a user, Payload would check the access of a visitor, who has none.
  const access = { overrideAccess: false, user }
  const [current, { docs }] = await Promise.all([
    payload.findByID({ collection: 'entries', id, draft: true, depth: 0, trash: true, ...access }),
    payload.findVersions({
      collection: 'entries',
      where: { parent: { equals: id }, 'version._status': { equals: 'published' } },
      sort: '-createdAt',
      pagination: false,
      depth: 0,
      trash: true,
      ...access,
    }),
  ])
  return docs.find(({ version }) => content(version as Entry) !== content(current))
}
