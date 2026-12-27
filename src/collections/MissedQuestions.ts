import { APIError, type CollectionConfig } from 'payload'

import { adminOnly } from '../lib/access'
import { idOf } from '../lib/contentVersion'
import { forProject } from '../lib/forProject'
import { missedLock, normalize, unmask } from '../lib/missed'
import { lock } from '../lib/transaction'
import { entryLock } from '../mcp/rules'

const wrong = (message: string) => new APIError(message, 400, null, true)

/** Questions the bot could not answer, or whose answer did not help. Choosing an entry closes one. */
export const MissedQuestions: CollectionConfig = {
  slug: 'missed-questions',
  labels: { singular: 'Missed question', plural: 'Missed questions' },
  admin: {
    useAsTitle: 'text',
    defaultColumns: ['text', 'count', 'lastAskedAt', 'reason', 'status'],
    listSearchableFields: ['text'],
    description: 'What visitors asked without getting a good answer. Open ones first, the most asked at the top.',
  },
  // The database sorts the status in the order of its options.
  defaultSort: ['status', '-count', '-lastAskedAt'],
  lockDocuments: false,
  access: { create: () => false, delete: adminOnly },
  indexes: [{ fields: ['project', 'normalized', 'reason'], unique: true }],
  hooks: {
    beforeValidate: [
      // From the dashboard only the entry and the status change. The count may go up at this moment.
      async ({ data, originalDoc, req }) => {
        if (!data || !originalDoc?.id || req.payloadAPI === 'local') return data
        const project = idOf(originalDoc.project)
        const mine = forProject(req.payload, project, req)
        const row = await mine.get('missed-questions', originalDoc.id)
        if (!row) return data
        await lock(req, missedLock(project, row))
        const now = await mine.get('missed-questions', row.id)
        return { ...now, status: data.status ?? now?.status, resolvedEntry: 'resolvedEntry' in data ? data.resolvedEntry : now?.resolvedEntry }
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const before = originalDoc?.resolvedEntry ? idOf(originalDoc.resolvedEntry) : null
        const chosen = data.resolvedEntry ? idOf(data.resolvedEntry) : null
        if (chosen && chosen !== before) {
          await addExample(req, idOf(data.project), chosen, data.text)
          return { ...data, status: 'resolved' }
        }
        if (data.status !== 'resolved') return { ...data, resolvedEntry: null }
        if (originalDoc?.status !== 'resolved') throw wrong('Choose the entry that answers this question.')
        return data
      },
    ],
  },
  fields: [
    { name: 'text', type: 'textarea', required: true, label: 'Question', admin: { readOnly: true, description: 'Email addresses and phone numbers are hidden.' } },
    {
      name: 'answeredBy',
      type: 'relationship',
      relationTo: 'entries',
      label: 'Answer that did not help',
      // It may be archived by now.
      validate: () => true as const,
      admin: { readOnly: true, allowCreate: false, condition: (data) => data.reason === 'notHelpful' },
    },
    {
      name: 'resolvedEntry',
      type: 'relationship',
      relationTo: 'entries',
      label: 'Entry that answers this',
      // The hook above looks for it in this project.
      validate: () => true as const,
      admin: { description: "Choose an entry, or make one with the plus button: publish it and close its window. Then save here. The question is added to the entry's examples and this row is closed." },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'open',
      index: true,
      options: [
        { label: 'Open', value: 'open' },
        { label: 'Answered', value: 'resolved' },
        { label: 'Dismissed', value: 'dismissed' },
      ],
      admin: { position: 'sidebar', description: 'Dismiss what the bot does not have to answer.' },
    },
    {
      name: 'reason',
      type: 'select',
      required: true,
      options: [
        { label: 'No answer', value: 'unknown' },
        { label: 'Not helpful', value: 'notHelpful' },
      ],
      admin: { position: 'sidebar', readOnly: true },
    },
    { name: 'count', type: 'number', required: true, defaultValue: 1, label: 'Times asked', admin: { position: 'sidebar', readOnly: true } },
    { name: 'lastAskedAt', type: 'date', required: true, label: 'Last asked', admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'normalized', type: 'text', required: true, admin: { hidden: true } },
  ],
}

/** Adds a question to the examples of an entry, without touching changes that are not published yet. */
async function addExample(req: Parameters<typeof lock>[0], project: number, id: number, text: string) {
  const mine = forProject(req.payload, project, req)
  if (req.payloadAPI === 'MCP') await lock(req, entryLock(id))
  const entry = await mine.get('entries', id)
  if (!entry) throw wrong('That entry is not in this project, or it is archived.')
  const question = unmask(text)
  const [latest] = await mine.find('entries', { where: { id: { equals: id } }, draft: true })
  // Also when it waits in a draft. Claude puts it there first.
  if ([entry, latest].some(({ questions }) => questions?.some((one) => normalize(one) === normalize(question)))) return
  // Claude never changes what visitors get. Its example waits with the other changes.
  if (req.payloadAPI === 'MCP') return void (await mine.update('entries', id, { questions: [...(latest.questions ?? []), question], _status: 'draft' }, { draft: true }))
  if (latest._status !== entry._status) throw wrong('That entry has changes that are not published. Publish or undo them first.')
  await mine.update('entries', id, { questions: [...(entry.questions ?? []), question] })
}
