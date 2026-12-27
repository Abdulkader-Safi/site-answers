import { z } from 'zod'

import { forProject } from '../lib/forProject'
import { defineTool, visibleProjects } from './tool'

const listProjects = defineTool({
  name: 'list_projects',
  title: 'List projects',
  description: 'The projects (websites) you can work on. Every other tool needs the slug of one of them. Also says whether this connection may publish.',
  input: z.object({}),
  reads: true,
  run: async (_, context) => {
    const projects = await visibleProjects(context)
    return {
      can_publish: Boolean(context.caller.connection.canPublish),
      projects: await Promise.all(
        projects.map(async ({ id, name, slug, status }) => {
          const mine = forProject(context.payload, id)
          const [entries, missed] = await Promise.all([mine.count('entries'), mine.count('missed-questions', { status: { equals: 'open' } })])
          return { project: slug, name, status, entries, open_missed_questions: missed }
        }),
      ),
    }
  },
})

export const tools = [listProjects]
