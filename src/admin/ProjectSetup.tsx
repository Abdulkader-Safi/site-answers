import type { UIFieldServerComponent } from 'payload'

import { forProject } from '../lib/forProject'
import { visibleProject } from '../lib/visibleProject'
import { CreateLink } from './CreateLink'
import { Panel } from './Panel'
import { ScriptTag } from './ScriptTag'

/** The script tag to copy, with the first steps while the project has no entries. */
export const ProjectSetup: UIFieldServerComponent = async ({ id, payload, req }) => {
  // The ID can come from the browser, so check that this user may see the project.
  if (!id || !(await visibleProject(req, Number(id)).catch(() => null))) return null
  const [entry] = await forProject(payload, Number(id)).find('entries', { limit: 1 })
  const tag = <ScriptTag address={payload.config.serverURL} />
  if (entry) return tag
  return (
    <>
      <Panel title="First steps">
        <ol className="sa-steps">
          <li>
            <strong>Import your pages.</strong>
            <p>Give the address of the sitemap. Each page and each published question becomes an entry.</p>
            <CreateLink projectId={Number(id)} collection="sources" label="Add a website" />
          </li>
          <li>
            <strong>Add an entry.</strong>
            <p>Write one answer, and the ways a visitor might ask for it.</p>
            <CreateLink projectId={Number(id)} collection="entries" label="Add an entry" />
          </li>
          <li>
            <strong>Copy the script tag.</strong>
            <p>It is just below.</p>
          </li>
        </ol>
      </Panel>
      {tag}
    </>
  )
}
