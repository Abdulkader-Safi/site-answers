import { Forbidden, type AfterErrorHook } from 'payload'

/**
 * Payload answers "forbidden" when someone changes a document outside their projects, which tells
 * them it exists. This says "not found" instead, as it already does for reads. Someone who can see
 * the document still gets "forbidden".
 */
export const notFound: AfterErrorHook = async ({ collection, error, req }) => {
  const id = req.routeParams?.id
  if (!(error instanceof Forbidden) || !collection || !req.user || id === undefined) return
  const visible = await req.payload
    .findByID({
      collection: collection.slug as 'entries',
      id: id as number,
      depth: 0,
      disableErrors: true,
      overrideAccess: false,
      user: req.user,
    })
    .catch(() => null)
  if (!visible) return { status: 404, response: { errors: [{ message: req.t('general:notFound') }] } }
}
