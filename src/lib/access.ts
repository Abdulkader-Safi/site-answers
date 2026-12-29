import type { Access, Field, FieldAccess, PayloadRequest } from 'payload'

export const isAdmin = (user: PayloadRequest['user']) => user?.role === 'admin'

export const adminOnly: Access = ({ req }) => isAdmin(req.user)
export const adminField: FieldAccess = ({ req }) => isAdmin(req.user)
/** For values only the server sets. */
export const nobody: FieldAccess = () => false

/** The IDs of the projects a user is assigned to, whether or not the relationship is loaded. */
export const projectIds = (user: PayloadRequest['user']): number[] =>
  (user?.projects ?? []).map(({ project }) => (typeof project === 'object' ? project.id : project))

/** Claude's tools fill in, and search, what a document points to. This keeps a field out of both, unless the connection has full access. */
export const notClaude: FieldAccess = ({ req }) => req.payloadAPI !== 'MCP' || req.context.fullAccess === true

/** The same for all fields of a collection. Its documents then come out as an id, and can still be linked to. */
export const hideFromClaude = (fields: Field[]): Field[] =>
  fields.map((field) => {
    if (field.type === 'collapsible' || field.type === 'row') return { ...field, fields: hideFromClaude(field.fields) }
    if (!('name' in field) || field.type === 'ui') return field
    return { ...field, access: { ...field.access, read: notClaude } } as Field
  })
