import type { UIFieldServerComponent } from 'payload'

import { forProject } from '../lib/forProject'
import { visibleProject } from '../lib/visibleProject'
import { ScriptTag } from './ScriptTag'
import { AddEntry } from './AddEntry'

/** The script tag to copy, with the first steps while the project has no entries. */
export const ProjectSetup: UIFieldServerComponent = async ({ id, payload, req }) => {
  // The ID can come from the browser, so check that this user may see the project.
  if (!id || !(await visibleProject(req, Number(id)).catch(() => null))) return null
  const [entry] = await forProject(payload, Number(id)).find('entries', { limit: 1 })
  const tag = <ScriptTag address={payload.config.serverURL} />
  if (entry) return tag
  return (
    <section aria-labelledby="first-steps" style={{ marginBottom: 'var(--base)' }}>
      <h3 id="first-steps">First steps</h3>
      <ol>
        <li>
          <strong>Import your pages.</strong> Not ready yet. It will read the website and make an entry from each page and
          question.
        </li>
        <li>
          <strong>Add an entry.</strong> Write one answer, and the ways a visitor might ask for it.{' '}
          <AddEntry projectId={Number(id)} />
        </li>
        <li>
          <strong>Copy the script tag.</strong> Paste it before the closing body tag on every page of the website.
        </li>
      </ol>
      {tag}
    </section>
  )
}
