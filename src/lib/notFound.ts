import { Forbidden, type AfterErrorHook } from 'payload'

/**
 * Payload answers "forbidden" when someone changes a document outside their projects, which tells
 * them it exists. This says "not found" instead, as it already does for reads. Someone who can see
 * the document still gets "forbidden".
 */
export const notFound: AfterErrorHook = async ({ collection, error, req }) => {
  const id = req.routeParams?.id
  if (!(error instanceof Forbidden) || !collection || !req.user || id === undefined) return
  const { payload, user } = req
  const args = { collection: collection.slug as 'entries', depth: 0, disableErrors: true, overrideAccess: false, trash: true, user }
  // Under /versions/ the ID is a version's, and may be the same number as a document they can see.
  const read = req.pathname?.includes('/versions/')
    ? payload.findVersionByID({ ...args, id: String(id) })
    : payload.findByID({ ...args, id: id as number })
  if (!(await read.catch(() => null))) return { status: 404, response: { errors: [{ message: req.t('general:notFound') }] } }
}
