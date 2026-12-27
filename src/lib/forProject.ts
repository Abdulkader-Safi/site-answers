import type { CollectionSlug, DataFromCollectionSlug, Payload, PayloadRequest, Sort, Where } from 'payload'

/** Every collection that belongs to a project. The plugin and project deletion use this list too. */
export const PROJECT_COLLECTIONS = ['missed-questions', 'submissions', 'messages', 'conversations', 'entries', 'actions', 'sources'] as const satisfies CollectionSlug[]
export type ProjectCollection = (typeof PROJECT_COLLECTIONS)[number]

type Doc<C extends ProjectCollection> = DataFromCollectionSlug<C>
/** What a new document needs. The other fields have defaults. */
type Needed = {
  entries: 'title' | 'answer'
  conversations: 'visitorToken' | 'lastMessageAt'
  messages: 'conversation' | 'clientMessageId' | 'role'
  sources: 'sitemapUrl'
  actions: 'name' | 'results' | 'successText'
  submissions: 'actionName' | 'fieldLabels' | 'data'
  'missed-questions': 'text' | 'normalized' | 'reason' | 'lastAskedAt'
}
type Data<C extends ProjectCollection> = Pick<Doc<C>, Needed[C] & keyof Doc<C>> & Partial<Omit<Doc<C>, 'id' | 'project'>>

/**
 * The only way public, import and MCP code may reach data. Everything it returns or changes
 * belongs to this one project.
 *
 * The ID must come from the public key or the signed-in user, never from an ID the browser sent.
 */
export const forProject = (payload: Payload, projectId: number, req?: PayloadRequest) => {
  // An empty ID would turn "equals" into no filter at all, or match nothing in a confusing way.
  if (!Number.isSafeInteger(projectId) || projectId < 1) throw new Error('forProject needs a project ID')

  const mine = (where?: Where): Where => ({ and: [{ project: { equals: projectId } }, ...(where ? [where] : [])] })
  const one = (id: number) => mine({ id: { equals: id } })
  // Linked documents are left as IDs, so nothing is loaded that was not asked for by project.
  // Hidden fields are included, because this is for the server's own use. Never send a document on as it is.
  const fixed = { depth: 0, overrideAccess: true, showHiddenFields: true, req } as const

  return {
    find: async <C extends ProjectCollection>(
      collection: C,
      { where, limit = 0, sort, draft, trash }: { where?: Where; limit?: number; sort?: Sort; draft?: boolean; trash?: boolean } = {},
    ) => {
      const { docs } = await payload.find({ collection, where: mine(where), limit, sort, draft, trash, pagination: false, joins: false as never, ...fixed })
      return docs as Doc<C>[]
    },

    count: async <C extends ProjectCollection>(collection: C, where?: Where) =>
      (await payload.count({ collection, where: mine(where), overrideAccess: true, req })).totalDocs,

    /** Null when the project has no such document, even if another project does. */
    get: async <C extends ProjectCollection>(collection: C, id: number) => {
      const { docs } = await payload.find({ collection, where: one(id), limit: 1, pagination: false, joins: false as never, ...fixed })
      return (docs[0] as Doc<C> | undefined) ?? null
    },

    create: async <C extends ProjectCollection>(collection: C, data: Data<C>) =>
      (await payload.create({ collection, data: { ...data, project: projectId } as never, ...fixed })) as Doc<C>,

    update: async <C extends ProjectCollection>(collection: C, id: number, data: Partial<Data<C>>, { draft }: { draft?: boolean } = {}) => {
      const { docs, errors } = await payload.update({
        collection,
        where: one(id),
        data: { ...data, project: projectId } as never,
        // Archived items too, or they could not be brought back.
        trash: true,
        // Beside what visitors see now, which stays as it is.
        draft,
        ...fixed,
      })
      if (errors.length) throw new Error(errors[0].message)
      return (docs[0] as Doc<C> | undefined) ?? null
    },

    remove: async <C extends ProjectCollection>(collection: C, id: number) => {
      const { docs, errors } = await payload.delete({ collection, where: one(id), ...fixed })
      if (errors.length) throw new Error(errors[0].message)
      return docs.length === 1
    },
  }
}
