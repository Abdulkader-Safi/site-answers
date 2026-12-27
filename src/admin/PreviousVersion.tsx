import type { UIFieldServerComponent } from 'payload'

import { previousVersion } from '../lib/previousVersion'
import { RestorePrevious } from './RestorePrevious'

export const PreviousVersion: UIFieldServerComponent = async ({ id, req }) => {
  if (!id) return null
  // The ID can come from the browser, so this looks with the user's own access.
  const previous = await previousVersion(req, Number(id)).catch(() => null)
  if (!previous) return null
  return <RestorePrevious id={Number(id)} answer={previous.version.answer} />
}
