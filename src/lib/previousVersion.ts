import type { Payload } from 'payload'

import type { Entry } from '../payload-types'

const content = ({ title, answer, questions, keyGroups, avoid, linkUrl, linkLabel }: Entry) =>
  JSON.stringify([title, answer, questions, keyGroups?.map((group) => group.words), avoid, linkUrl, linkLabel])

/** The last published version of an entry that reads differently from the current one. */
export const previousVersion = async (payload: Payload, id: number) => {
  const [current, { docs }] = await Promise.all([
    payload.findByID({ collection: 'entries', id, draft: true, depth: 0, trash: true }),
    payload.findVersions({
      collection: 'entries',
      where: { parent: { equals: id }, 'version._status': { equals: 'published' } },
      sort: '-createdAt',
      pagination: false,
      depth: 0,
      trash: true,
    }),
  ])
  return docs.find(({ version }) => content(version as Entry) !== content(current))
}
