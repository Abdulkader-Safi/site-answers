import { randomBytes } from 'node:crypto'
import { APIError, Forbidden, ValidationError, type CollectionConfig, type Condition, type Field } from 'payload'

import { adminOnly, isAdmin, nobody, notClaude, projectIds } from '../lib/access'
import { explain } from '../lib/ask'
import { newContentVersion } from '../lib/contentVersion'
import { PROJECT_COLLECTIONS } from '../lib/forProject'
import { isColour, isOrigin, isPicture, isSlug, isTimezone, isWebAddress } from '../lib/validate'
import { visibleProject } from '../lib/visibleProject'
import { oneAtATime } from '../mcp/rules'

/** 18 random bytes are exactly 24 characters of base64url. */
const newKey = () => `pk_${randomBytes(18).toString('base64url')}`

/** Uploaded, or a web address. */
const picture = (name: string, label: string, description: string, condition?: Condition): Field => ({
  name,
  type: 'text',
  label,
  validate: isPicture,
  hooks: {
    // Payload does not validate a field that its condition hides.
    beforeValidate: [
      ({ value, path }) => {
        const message = isPicture(value)
        if (message !== true) throw new ValidationError({ errors: [{ message, path: path.join('.') }] })
        return value
      },
    ],
  },
  admin: { description, condition, components: { Field: '/admin/PictureField#PictureField' } },
})

const ownImage: Condition = (_, theme) => theme?.icon === 'image' && theme.buttonShows !== 'text'

const colour = (name: string, defaultValue: string): Field => ({
  name,
  type: 'text',
  required: true,
  defaultValue,
  validate: isColour,
  admin: { width: '50%', components: { afterInput: ['/admin/ColourPicker#ColourPicker'] } },
})

const reply = (name: string, defaultValue: string, description?: string): Field => ({
  name,
  type: 'textarea',
  required: true,
  defaultValue,
  admin: { description },
})

export const Projects: CollectionConfig = {
  slug: 'projects',
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'status', 'slug'] },
  // Payload lets every signed-in user read and remove the locks of all projects.
  lockDocuments: false,
  access: {
    create: adminOnly,
    // Only through /delete below, which asks for the name.
    delete: () => false,
    read: ({ req }) => isAdmin(req.user) || (req.user ? { id: { in: projectIds(req.user) } } : false),
    update: ({ req }) => isAdmin(req.user) || (req.user ? { id: { in: projectIds(req.user) } } : false),
  },
  hooks: {
    beforeOperation: [oneAtATime],
    beforeChange: [({ data, operation }) => (operation === 'create' ? { ...data, publicKey: newKey() } : data)],
    afterChange: [({ doc, req }) => newContentVersion(doc.id, req)],
    beforeDelete: [
      // Before, not after: deleting the project clears the link, and then nothing says what was in it.
      async ({ id, req }) => {
        for (const collection of PROJECT_COLLECTIONS) {
          await req.payload.delete({ collection, where: { project: { equals: id } }, trash: true, req })
        }
        const { docs: users } = await req.payload.find({
          collection: 'users',
          where: { 'projects.project': { equals: id } },
          pagination: false,
          depth: 0,
          req,
        })
        for (const user of users) {
          const projects = user.projects?.filter(({ project }) => project !== id)
          await req.payload.update({ collection: 'users', id: user.id, data: { projects }, req })
        }
      },
    ],
  },
  endpoints: [
    {
      path: '/:id/replace-key',
      method: 'post',
      handler: async (req) => {
        const { id } = await visibleProject(req)
        const { publicKey } = await req.payload.update({
          collection: 'projects',
          id,
          data: { publicKey: newKey() },
          req,
        })
        return Response.json({ publicKey })
      },
    },
    {
      path: '/:id/test',
      method: 'post',
      handler: async (req) => {
        const { id } = await visibleProject(req)
        const body = await req.json?.().catch(() => null)
        const text = typeof body?.text === 'string' ? body.text.trim() : ''
        if (!text || text.length > 500) throw new APIError('Type a question of up to 500 characters.', 400, null, true)
        return Response.json(await explain(req.payload, id, text, body.drafts === true))
      },
    },
    {
      path: '/:id/delete',
      method: 'post',
      handler: async (req) => {
        const { id, name } = await visibleProject(req)
        if (!isAdmin(req.user)) throw new Forbidden(req.t)
        const body = await req.json?.().catch(() => null)
        if (body?.name !== name) throw new APIError('The name does not match.', 400, null, true)
        await req.payload.delete({ collection: 'projects', id, req })
        return Response.json({ deleted: true })
      },
    },
  ],
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      validate: isSlug,
      admin: { position: 'sidebar', description: 'A short name, such as my-site.' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Paused', value: 'paused' },
      ],
      admin: { position: 'sidebar', description: 'A paused project gives no answers, and its widget is hidden.' },
    },
    {
      name: 'publicKey',
      type: 'text',
      unique: true,
      index: true,
      access: { create: nobody, update: nobody },
      admin: { position: 'sidebar', readOnly: true, condition: (data) => Boolean(data.id) },
    },
    {
      name: 'replaceKey',
      type: 'ui',
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data.id),
        components: { Field: '/admin/ReplaceKey#ReplaceKey' },
      },
    },
    {
      name: 'deleteProject',
      type: 'ui',
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data.id),
        components: { Field: '/admin/DeleteProject#DeleteProject' },
      },
    },
    {
      name: 'setup',
      type: 'ui',
      admin: {
        condition: (data) => Boolean(data.id),
        components: { Field: '/admin/ProjectSetup#ProjectSetup' },
      },
    },
    {
      name: 'numbers',
      type: 'ui',
      admin: {
        condition: (data) => Boolean(data.id),
        components: { Field: '/admin/WeeklyNumbers#WeeklyNumbers' },
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Website',
          fields: [
            {
              name: 'allowedOrigins',
              type: 'array',
              label: 'Allowed websites',
              labels: { singular: 'website', plural: 'websites' },
              fields: [{ name: 'origin', type: 'text', required: true, validate: isOrigin }],
            },
            { name: 'timezone', type: 'text', required: true, defaultValue: 'UTC', validate: isTimezone },
            { name: 'notifyEmails', type: 'array', access: { read: notClaude }, label: 'Send requests to', labels: { singular: 'email', plural: 'emails' }, fields: [{ name: 'email', type: 'email', required: true }] },
            {
              name: 'contactAction',
              type: 'relationship',
              relationTo: 'actions',
              filterOptions: ({ id }) => (id ? { project: { equals: id } } : false),
              admin: { description: 'A button on the opening screen, and when the bot has no answer.' },
            },
            { name: 'privacyText', type: 'textarea', admin: { description: 'Shown before a visitor sends their details. When empty: Your details are sent to (project name) to answer this request.' } },
            { name: 'privacyUrl', type: 'text', label: 'Privacy page', validate: isWebAddress },
          ],
        },
        {
          label: 'Replies',
          fields: [
            {
              name: 'smallTalk',
              type: 'group',
              fields: [
                reply('greeting', 'Hello. What would you like to know?'),
                reply('thanks', "You're welcome."),
                reply('goodbye', 'Bye, and thanks for stopping by.'),
                reply('about', 'I am a bot, created to help you with your questions about {business}.', 'When a visitor asks who or what the bot is. {business} becomes the project name, here and in the other replies.'),
                reply('unknown', "Sorry, I don't understand. I am here to help you with your questions about {business}.", 'When nothing fits the question. {business} becomes the project name.'),
              ],
            },
            {
              name: 'messages',
              type: 'group',
              label: 'Other set sentences',
              fields: [
                reply('choices', 'Did you mean one of these?', 'When two or three answers fit about equally.'),
                reply('summary', 'Please check your details before I send them.'),
                reply('cancelled', 'Cancelled. Nothing was sent.'),
                reply('required', 'I need this one to continue.', 'When a visitor skips a detail that is needed.'),
                reply('invalidEmail', "That doesn't look like a full email address. Try one like name@example.com."),
                reply('invalidPhone', "That doesn't look like a phone number. Use digits, with the country code if you can."),
                reply('invalidChoice', 'Please pick one of the options.'),
              ],
            },
          ],
        },
        {
          label: 'Look',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  type: 'group',
                  label: 'Name and colours',
                  admin: { width: '50%', hideGutter: true },
                  fields: [
                    { name: 'botName', type: 'text', required: true, defaultValue: 'Assistant' },
                    { name: 'title', type: 'text' },
                    { name: 'subtitle', type: 'text' },
                    picture('avatarUrl', 'Picture', 'Of the bot. It shows at the top of the chat, and on the button when its icon is the picture.'),
                    { name: 'greeting', type: 'textarea', required: true, defaultValue: 'Hi, how can I help?' },
                    {
                      name: 'suggestedEntries',
                      type: 'relationship',
                      relationTo: 'entries',
                      hasMany: true,
                      maxRows: 4,
                      label: 'Questions on the opening screen',
                      filterOptions: ({ id }) => (id ? { project: { equals: id } } : false),
                    },
                    {
                      name: 'theme',
                      type: 'group',
                      fields: [
                        { type: 'row', fields: [colour('accent', '#1f4fd8'), colour('accentText', '#ffffff')] },
                        { type: 'row', fields: [colour('background', '#ffffff'), colour('text', '#1c1c1c')] },
                        { type: 'row', fields: [colour('botBubble', '#f0f1f4'), colour('visitorBubble', '#dbe5ff')] },
                        {
                          name: 'radius',
                          type: 'number',
                          required: true,
                          defaultValue: 12,
                          min: 0,
                          max: 32,
                          admin: { description: 'Corner size in pixels, 0 to 32.' },
                        },
                        {
                          name: 'font',
                          type: 'select',
                          required: true,
                          defaultValue: 'website',
                          options: [
                            { label: "The website's own", value: 'website' },
                            { label: 'System', value: 'system' },
                          ],
                        },
                        { name: 'size', type: 'select', required: true, defaultValue: 'medium', options: ['small', 'medium', 'large'] },
                        {
                          name: 'buttonShows',
                          type: 'select',
                          required: true,
                          defaultValue: 'icon',
                          label: 'Button shows',
                          options: [
                            { label: 'An icon', value: 'icon' },
                            { label: 'An icon and a text', value: 'both' },
                            { label: 'A text', value: 'text' },
                          ],
                        },
                        {
                          name: 'buttonText',
                          type: 'text',
                          required: true,
                          defaultValue: 'Ask a question',
                          maxLength: 40,
                          admin: { condition: (_, theme) => theme?.buttonShows !== 'icon' },
                        },
                        {
                          name: 'icon',
                          type: 'select',
                          required: true,
                          defaultValue: 'chat',
                          options: [
                            { label: 'Speech bubble', value: 'chat' },
                            { label: 'Question mark', value: 'question' },
                            { label: "The bot's picture", value: 'avatar' },
                            { label: 'My own image', value: 'image' },
                          ],
                          admin: { condition: (_, theme) => theme?.buttonShows !== 'text' },
                        },
                        picture('buttonImage', 'Button image', 'An SVG or another image. It keeps its own colours.', ownImage),
                        {
                          name: 'buttonImageFit',
                          type: 'select',
                          required: true,
                          defaultValue: 'inside',
                          label: 'Size of the image',
                          options: [
                            { label: 'As an icon, inside the button', value: 'inside' },
                            { label: 'Fills the whole button', value: 'fill' },
                          ],
                          admin: { condition: (data, theme, more) => ownImage(data, theme, more) && theme?.buttonShows === 'icon' },
                        },
                        { name: 'position', type: 'select', required: true, defaultValue: 'right', options: ['left', 'right'] },
                      ],
                    },
                  ],
                },
                {
                  name: 'preview',
                  type: 'ui',
                  admin: { width: '50%', components: { Field: '/admin/LookPreview#LookPreview' } },
                },
              ],
            },
          ],
        },
        {
          label: 'Words',
          fields: [
            {
              name: 'synonyms',
              type: 'array',
              labels: { singular: 'word', plural: 'words' },
              admin: { description: 'Words that mean the same here, such as call: zoom, chat, meeting.' },
              fields: [
                { name: 'word', type: 'text', required: true },
                { name: 'alternatives', type: 'text', hasMany: true, required: true },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'contentVersion',
      type: 'number',
      required: true,
      defaultValue: 1,
      access: { create: nobody, update: nobody },
      admin: { hidden: true },
    },
  ],
}
