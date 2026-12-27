import { APIError, type PayloadRequest } from 'payload'

/** The project in the address, if this user may see it. Throws "sign in first" or "not found" otherwise. */
export const visibleProject = async (req: PayloadRequest, id = Number(req.routeParams?.id)) => {
  if (!req.user) throw new APIError('Sign in first.', 401, null, true)
  return req.payload.findByID({ collection: 'projects', id, overrideAccess: false, user: req.user, req })
}
