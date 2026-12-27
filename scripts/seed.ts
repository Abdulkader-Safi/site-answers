import { randomBytes } from 'node:crypto'
import config from '@payload-config'
import { getPayload } from 'payload'

import { forProject } from '../src/lib/forProject'

/** Two demo projects that answer the same questions differently, for development. */
const DEMOS = [
  { name: 'Demo bakery', slug: 'demo-bakery', hours: 'We are open 7 am to 2 pm, every day but Monday.', price: 'A loaf costs $6.' },
  { name: 'Demo garage', slug: 'demo-garage', hours: 'We are open 9 am to 6 pm, Monday to Friday.', price: 'An oil change costs $80.' },
]

if (process.env.NODE_ENV === 'production') throw new Error('The seed is for development only.')
const payload = await getPayload({ config })

/** Leaves an account that is already there as it is. */
const account = async (email: string, role: 'admin' | 'editor', projects: number[] = []) => {
  const { totalDocs } = await payload.count({ collection: 'users', where: { email: { equals: email } } })
  if (totalDocs) return console.log(`${email} is already there`)
  const password = randomBytes(9).toString('base64url')
  await payload.create({
    collection: 'users',
    data: { email, password, name: `Demo ${role}`, role, projects: projects.map((project) => ({ project })) },
  })
  console.log(`${email}  ${password}  (${role})`)
}

const ids: number[] = []
for (const { name, slug, hours, price } of DEMOS) {
  const { docs } = await payload.find({ collection: 'projects', where: { slug: { equals: slug } }, limit: 1 })
  if (docs[0]) {
    ids.push(docs[0].id)
    continue
  }
  // The other fields have defaults, which the generated type does not know.
  const { id } = await payload.create({ collection: 'projects', data: { name, slug } as never })
  const project = forProject(payload, id)
  const open = await project.create('entries', { title: 'Opening hours', answer: hours, questions: ['when are you open', 'opening hours'], _status: 'published' })
  const prices = await project.create('entries', { title: 'Prices', answer: price, questions: ['how much does it cost', 'prices'], _status: 'published' })
  await payload.update({ collection: 'projects', id, data: { suggestedEntries: [open.id, prices.id] } })
  ids.push(id)
}

await account('admin@example.com', 'admin')
await account('editor@example.com', 'editor', [ids[0]])
await payload.destroy()
process.exit(0)
