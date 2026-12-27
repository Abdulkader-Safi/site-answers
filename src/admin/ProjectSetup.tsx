import type { UIFieldServerComponent } from 'payload'

import { forProject } from '../lib/forProject'
import { visibleProject } from '../lib/visibleProject'
import { ScriptTag } from './ScriptTag'
import { CreateLink } from './CreateLink'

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
          <strong>Import your pages.</strong> Give the address of the sitemap. Each page and each published question becomes an
          entry. <CreateLink projectId={Number(id)} collection="sources" label="Add a website" />
        </li>
        <li>
          <strong>Add an entry.</strong> Write one answer, and the ways a visitor might ask for it.{' '}
          <CreateLink projectId={Number(id)} collection="entries" label="Add an entry" />
        </li>
        <li>
          <strong>Copy the script tag.</strong> Paste it before the closing body tag on every page of the website.
        </li>
      </ol>
      {tag}
    </section>
  )
}
