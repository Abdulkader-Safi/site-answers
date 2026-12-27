import type { Access, FieldAccess, PayloadRequest } from 'payload'

export const isAdmin = (user: PayloadRequest['user']) => user?.role === 'admin'

export const adminOnly: Access = ({ req }) => isAdmin(req.user)
export const adminField: FieldAccess = ({ req }) => isAdmin(req.user)
/** For values only the server sets. */
export const nobody: FieldAccess = () => false

/** The IDs of the projects a user is assigned to, whether or not the relationship is loaded. */
export const projectIds = (user: PayloadRequest['user']): number[] =>
  (user?.projects ?? []).map(({ project }) => (typeof project === 'object' ? project.id : project))
