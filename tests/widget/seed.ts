import config from '@payload-config'
import { getPayload } from 'payload'

import { forProject } from '../../src/lib/forProject'
import { ADMIN, KEY_A, KEY_B, KEY_C, NEXT_SITE, SITE_A, SITE_B, SITE_C } from './env'

export const LONG = Array.from({ length: 14 }, (_, i) => `Paragraph ${i + 1} of a long answer that does not fit in the window at once.`).join('\n\n')
const HOSTILE = [
  'Safe **bold** text and `code`.',
  '<img src=x onerror="window.hacked = 1"> <script>window.hacked = 1</script>',
  '- [bad](javascript:window.hacked=1)\n- [good](https://example.com/page)\n- [mail](mailto:a@example.com)',
].join('\n\n')

const payload = await getPayload({ config })
const project = async (name: string, key: string, origin: string, services: string, more: object) => {
  const data = { name, slug: name.toLowerCase(), botName: name, allowedOrigins: [{ origin }], ...more }
  const { id } = await payload.create({ collection: 'projects', data: data as never })
  await payload.db.updateOne({ collection: 'projects', id, data: { publicKey: key } })
  const mine = forProject(payload, id)
  const add = (title: string, answer: string, questions: string[], extra = {}) =>
    mine.create('entries', { title, answer, questions, _status: 'published', ...extra })
  const first = await add('What services do you offer?', services, ['what services do you offer'], { linkUrl: `${origin}/plain-two.html`, linkLabel: 'All services' })
  const long = await add('Tell me everything', LONG, ['tell me everything'])
  await add('Show me formatting', HOSTILE, ['show me formatting'], { suggestions: [first.id, long.id] })
  // The first one made is number 1, which the button on the sample page opens.
  const action = await mine.create('actions', {
    name: 'Book a call',
    phrases: ['book a call'],
    intro: 'Happy to talk.',
    fields: [
      { name: 'name', label: 'Name', prompt: 'What is your name?', type: 'text', required: true },
      { name: 'email', label: 'Email', prompt: 'What is your email?', type: 'email', required: true },
      { name: 'size', label: 'Size', prompt: 'How big is the project?', type: 'choice', required: true, options: ['Small', 'Big'] },
      { name: 'when', label: 'When', prompt: 'When suits you?', type: 'datetime', required: false },
    ],
    results: [{ blockType: 'email', subject: 'New call' }],
    successText: 'Thanks. We will write to you.',
  })
  await payload.update({ collection: 'projects', id, data: { suggestedEntries: [first.id, long.id], contactAction: action.id } })
}
await project('Ada', KEY_A, SITE_A, 'Ada builds websites.', { title: 'Ask Ada', subtitle: 'Usually right', greeting: 'Hi, this is **Ada**.', privacyText: 'We use this to plan the call.', privacyUrl: `${SITE_A}/plain-two.html`, allowedOrigins: [SITE_A, NEXT_SITE].map((origin) => ({ origin })) })
await project('Bert', KEY_B, SITE_B, 'Bert bakes bread.', {
  greeting: 'Hello from Bert.', privacyUrl: `${SITE_B}/plain-two.html`,
  theme: { accent: '#7a1f4d', accentText: '#ffffff', background: '#1b1b1f', text: '#f4f4f6', botBubble: '#2c2c33', visitorBubble: '#5a2142', radius: 0, position: 'left', size: 'small', font: 'system', icon: 'question' },
})
await project('Cleo', KEY_C, SITE_C, 'Cleo fixes bikes.', { allowedOrigins: [SITE_C, 'https://nowhere.invalid'].map((origin) => ({ origin })) })
await payload.create({ collection: 'users', data: { ...ADMIN, name: 'Admin', role: 'admin' } })
for (const name of ['chrome', 'firefox', 'safari', 'iphone']) await payload.create({ collection: 'users', data: { ...ADMIN, email: `${name}@example.com`, name, role: 'admin' } })
await payload.destroy()
process.exit(0)
