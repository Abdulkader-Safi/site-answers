import type { UIFieldServerComponent } from 'payload'

import { isAdmin } from '../lib/access'
import { PROJECT_COLLECTIONS } from '../lib/forProject'
import { ConfirmDelete } from './ConfirmDelete'

export const DeleteProject: UIFieldServerComponent = async ({ id, payload, req, data }) => {
  if (!id || !isAdmin(req.user)) return null
  const counts = await Promise.all(
    PROJECT_COLLECTIONS.map(async (collection) => {
      const { totalDocs } = await payload.count({ collection, where: { project: { equals: id } } })
      const { singular, plural } = payload.collections[collection].config.labels
      return `${totalDocs} ${String(totalDocs === 1 ? singular : plural).toLowerCase()}`
    }),
  )
  return <ConfirmDelete id={Number(id)} name={data.name} contents={counts.join(', ')} />
}
