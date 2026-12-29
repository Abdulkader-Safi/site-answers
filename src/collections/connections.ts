import type { Access, CollectionConfig } from 'payload'

import { isAdmin, nobody } from '../lib/access'
import { mcpUrl } from '../lib/oauth/metadata'

const own: Access = ({ req }) => isAdmin(req.user) || (req.user ? { user: { equals: req.user.id } } : false)

/** An app, such as Claude, that a user signed in to. Removing one signs it out. */
export const Connections: CollectionConfig = {
  slug: 'connections',
  labels: { singular: 'Claude connection', plural: 'Claude connections' },
  admin: {
    useAsTitle: 'app',
    defaultColumns: ['app', 'user', 'canPublish', 'fullAccess', 'lastUsedAt'],
    // A function, so that the address stays out of the generated types.
    description: () => `Apps that can work here for you. To connect one, give it this address: ${mcpUrl()}. Delete a connection to sign the app out.`,
  },
  lockDocuments: false,
  access: { create: () => false, read: own, update: own, delete: own },
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        for (const collection of ['oauth-codes', 'oauth-tokens'] as const) await req.payload.delete({ collection, where: { connection: { equals: id } }, req })
      },
    ],
  },
  fields: [
    { name: 'app', type: 'text', required: true, access: { update: nobody } },
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true, access: { update: nobody } },
    { name: 'canPublish', type: 'checkbox', defaultValue: false, label: 'May publish', admin: { description: 'Without this it writes drafts, and you publish them.' } },
    { name: 'fullAccess', type: 'checkbox', defaultValue: false, label: 'Full access', admin: { description: 'It can also read requests and conversations of visitors, and change actions, sources and project settings. Those changes are live at once.' } },
    { name: 'lastUsedAt', type: 'date', label: 'Last used', access: { update: nobody }, admin: { readOnly: true, description: 'To the hour.', date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'client', type: 'relationship', relationTo: 'oauth-clients', required: true, access: { read: nobody, update: nobody }, admin: { hidden: true } },
  ],
}

// Only the sign-in code reads and writes these. There is no access through the API, not even for admins.
const server = { access: { read: nobody, create: nobody, update: nobody, delete: nobody }, admin: { hidden: true }, lockDocuments: false } as const

/** Apps that asked to connect. */
export const OAuthClients: CollectionConfig = {
  slug: 'oauth-clients',
  ...server,
  fields: [
    // Random, or the web address of a document that describes the app.
    { name: 'clientId', type: 'text', required: true, unique: true },
    { name: 'name', type: 'text', required: true },
    { name: 'redirectUris', type: 'json', required: true },
    // Only for an app with a document.
    { name: 'fetchedAt', type: 'date' },
    // Empty until someone signs in through it.
    { name: 'lastUsedAt', type: 'date' },
  ],
}

export const OAuthCodes: CollectionConfig = {
  slug: 'oauth-codes',
  ...server,
  fields: [
    { name: 'codeHash', type: 'text', required: true, unique: true },
    { name: 'client', type: 'relationship', relationTo: 'oauth-clients', required: true },
    { name: 'user', type: 'relationship', relationTo: 'users', required: true },
    { name: 'canPublish', type: 'checkbox', defaultValue: false },
    { name: 'fullAccess', type: 'checkbox', defaultValue: false },
    { name: 'redirectUri', type: 'text', required: true },
    { name: 'codeChallenge', type: 'text', required: true },
    { name: 'expiresAt', type: 'date', required: true },
    // Set when the code is used.
    { name: 'connection', type: 'relationship', relationTo: 'connections' },
  ],
}

export const OAuthTokens: CollectionConfig = {
  slug: 'oauth-tokens',
  ...server,
  fields: [
    { name: 'tokenHash', type: 'text', required: true, unique: true },
    { name: 'type', type: 'select', required: true, options: ['access', 'refresh'] },
    { name: 'connection', type: 'relationship', relationTo: 'connections', required: true, index: true },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'usedAt', type: 'date' },
  ],
}
