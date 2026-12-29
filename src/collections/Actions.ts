import { randomUUID } from 'node:crypto'
import { APIError, type Block, type CollectionConfig, type PayloadRequest } from 'payload'

import { hideFromClaude, isAdmin } from '../lib/access'
import { checkAction, hideSecrets, keepApiResults, keepSecretsHome } from '../lib/checkAction'
import { idOf, newContentVersion } from '../lib/contentVersion'
import { DeliveryError, sendResult } from '../lib/sendResult'
import { isHttps, isWebAddress } from '../lib/validate'
import { oneAtATime } from '../mcp/rules'

const api: Block = {
  slug: 'api',
  labels: { singular: 'Send to an API', plural: 'Send to an API' },
  fields: [
    { name: 'url', type: 'text', required: true, label: 'Address', validate: isHttps, admin: { description: 'Such as https://example.com/api/contact. Only admins can add or change this result.' } },
    {
      type: 'row',
      fields: [
        { name: 'method', type: 'select', required: true, defaultValue: 'POST', options: ['POST', 'PUT'] },
        { name: 'bodyType', type: 'select', required: true, defaultValue: 'json', label: 'Format', options: [{ label: 'JSON', value: 'json' }, { label: 'Form', value: 'form' }] },
        { name: 'preset', type: 'select', required: true, defaultValue: 'generic', label: 'Receiver', options: [{ label: 'Any API', value: 'generic' }, { label: "Payload's form builder", value: 'payload' }] },
      ],
    },
    { name: 'formId', type: 'text', label: 'Form ID', admin: { condition: (_, block) => block?.preset === 'payload' } },
    {
      name: 'mapping',
      type: 'array',
      label: 'Names the API uses',
      labels: { singular: 'name', plural: 'names' },
      admin: { description: 'Only for details that the API calls something else. The others go under their own short name.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'field', type: 'text', required: true, label: 'Short name here' },
            { name: 'target', type: 'text', required: true, label: 'Name in the API' },
          ],
        },
      ],
    },
    {
      name: 'headers',
      type: 'array',
      labels: { singular: 'header', plural: 'headers' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', type: 'text', required: true },
            { name: 'value', type: 'text', admin: { description: 'A secret is not shown again. Leave it empty to keep the saved one.' } },
          ],
        },
        { name: 'secret', type: 'checkbox', defaultValue: true },
      ],
    },
  ],
}

const email: Block = {
  slug: 'email',
  labels: { singular: 'Send an email', plural: 'Send an email' },
  fields: [
    {
      name: 'to',
      type: 'array',
      label: 'Send to',
      labels: { singular: 'address', plural: 'addresses' },
      admin: { description: "Leave empty to use the project's own addresses." },
      fields: [{ name: 'email', type: 'email', required: true }],
    },
    { name: 'subject', type: 'text', required: true, defaultValue: 'New request from the website', maxLength: 150 },
    { name: 'replyTo', type: 'text', label: 'Reply to', admin: { description: "The short name of the visitor's email detail, such as email. A reply then goes to the visitor." } },
  ],
}

const link: Block = {
  slug: 'link',
  labels: { singular: 'Show a link', plural: 'Show a link' },
  fields: [
    { name: 'label', type: 'text', required: true, label: 'Text' },
    { name: 'url', type: 'text', required: true, label: 'Address', validate: isWebAddress, admin: { description: "Such as https://cal.com/me/call?name={{name}}&email={{email}}. The visitor's name and email are filled in." } },
  ],
}

const SAMPLES = { text: 'Test', longtext: 'This is a test.', email: 'test@example.com', phone: '+1 555 0100', datetime: '2030-01-01 10:00 (UTC)' }

/** Sends made-up details to every result of an action, if this user may see it. */
export async function testAction(req: PayloadRequest, id: number) {
  if (!req.user) throw new APIError('Sign in first.', 401, null, true)
  const action = await req.payload.findByID({ collection: 'actions', id, depth: 0, overrideAccess: false, user: req.user, showHiddenFields: true, req })
  const project = await req.payload.findByID({ collection: 'projects', id: idOf(action.project!), depth: 0 })
  const fields = action.fields ?? []
  const request = {
    actionName: action.name,
    createdAt: new Date().toISOString(),
    fieldLabels: fields.map(({ name, label }) => ({ name: name!, label })),
    data: Object.fromEntries(fields.map(({ name, type, options }) => [name!, type === 'choice' ? (options?.[0] ?? '') : SAMPLES[type]])),
    key: `test-${randomUUID()}`,
  }
  return Promise.all(action.results.flatMap((result) => result.blockType === 'link' ? [] : [
    sendResult(req.payload, project, action, result.blockType === 'email' ? { ...result, subject: `Test: ${result.subject}` } : result, request)
      .then(() => ({ kind: result.blockType, error: null }))
      .catch((error) => ({ kind: result.blockType, error: error instanceof DeliveryError ? error.message : 'It could not be sent.' })),
  ]))
}

/** What the bot can do for a visitor: ask for details, then send them or show a link. */
export const Actions: CollectionConfig = {
  slug: 'actions',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'enabled', 'updatedAt'],
    description: 'What the bot can do for a visitor, such as booking a call.',
  },
  lockDocuments: false,
  disableDuplicate: true,
  forceSelect: { project: true },
  hooks: {
    beforeOperation: [oneAtATime],
    beforeValidate: [
      ({ data, originalDoc, req }) => {
        if (!data) return data
        const next = { ...data }
        // Its requests stay in the project, so it does too.
        if (originalDoc?.project) next.project = originalDoc.project
        if (req.payloadAPI !== 'local' && !isAdmin(req.user)) keepApiResults(next, originalDoc)
        if (req.payloadAPI === 'MCP') keepSecretsHome(next, originalDoc)
        checkAction({ ...originalDoc, ...next })
        next.secrets = next.results ? hideSecrets(next, originalDoc) : (originalDoc?.secrets ?? {})
        return next
      },
    ],
    afterChange: [({ doc, req }) => newContentVersion(idOf(doc.project), req)],
    afterDelete: [({ doc, req }) => newContentVersion(idOf(doc.project), req)],
  },
  endpoints: [
    { path: '/:id/test', method: 'post', handler: async (req) => Response.json({ results: await testAction(req, Number(req.routeParams?.id)) }) },
  ],
  fields: hideFromClaude([
    { name: 'name', type: 'text', required: true, admin: { description: 'Also the text of its button, such as Book a meeting.' } },
    { name: 'enabled', type: 'checkbox', defaultValue: true, label: 'Switched on' },
    {
      type: 'collapsible',
      label: 'What starts it',
      fields: [
        {
          name: 'keyGroups',
          type: 'array',
          label: 'Keyword groups',
          labels: { singular: 'group', plural: 'groups' },
          admin: { description: 'One word from every group has to be in the message. Such as "book, schedule, arrange" and "meeting, call, zoom".' },
          fields: [{ name: 'words', type: 'text', hasMany: true, required: true }],
        },
        { name: 'phrases', type: 'text', hasMany: true, admin: { description: 'Any one of these starts it.' } },
        { name: 'avoid', type: 'text', hasMany: true, label: 'Words that block it' },
        { name: 'priority', type: 'number', required: true, defaultValue: 0, min: 0, max: 10, admin: { description: 'Decides when two actions fit equally well.' } },
      ],
    },
    { name: 'intro', type: 'textarea', label: 'First message', admin: { description: 'Shown before the first question.' } },
    {
      name: 'fields',
      type: 'array',
      label: 'Details to ask for',
      labels: { singular: 'detail', plural: 'details' },
      maxRows: 15,
      admin: { description: 'Asked one at a time, in this order.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', required: true, admin: { description: 'Shown when the visitor checks their details.' } },
            {
              name: 'type',
              type: 'select',
              required: true,
              defaultValue: 'text',
              options: [
                { label: 'Text', value: 'text' },
                { label: 'Long text', value: 'longtext' },
                { label: 'Email', value: 'email' },
                { label: 'Phone', value: 'phone' },
                { label: 'Choice', value: 'choice' },
                { label: 'Date and time', value: 'datetime' },
              ],
            },
          ],
        },
        { name: 'prompt', type: 'text', required: true, label: 'Question', admin: { description: 'Such as: What is your email address?' } },
        { name: 'options', type: 'text', hasMany: true, admin: { condition: (_, field) => field?.type === 'choice' } },
        { name: 'required', type: 'checkbox', defaultValue: true },
        { name: 'name', type: 'text', label: 'Short name', admin: { description: 'Used in emails and requests. Made from the label when it is empty.' } },
      ],
    },
    {
      name: 'results',
      type: 'blocks',
      required: true,
      minRows: 1,
      label: 'What happens at the end',
      labels: { singular: 'result', plural: 'results' },
      blocks: [email, api, link],
    },
    { name: 'sendTest', type: 'ui', admin: { components: { Field: '/admin/SendTest#SendTest' } } },
    { name: 'successText', type: 'textarea', required: true, defaultValue: 'Thanks. Your request was sent.', label: 'Last message' },
    { name: 'secrets', type: 'json', hidden: true },
  ]),
}
