import type { UIFieldServerComponent } from 'payload'

import { previousVersion } from '../lib/previousVersion'
import { RestorePrevious } from './RestorePrevious'

export const PreviousVersion: UIFieldServerComponent = async ({ id, payload }) => {
  if (!id) return null
  const previous = await previousVersion(payload, Number(id))
  if (!previous) return null
  return <RestorePrevious id={Number(id)} answer={previous.version.answer} />
}
