import { projectIndex } from '@/lib/projectIndex'
import { preflight, projectFor, publicEndpoint } from '@/lib/publicApi'
import { widgetConfig } from '@/lib/widgetConfig'

export const OPTIONS = preflight

export const GET = publicEndpoint('config', async (payload, request, origin) => {
  const project = await projectFor(payload, new URL(request.url).searchParams.get('key'), origin)
  return { project: project.id, body: widgetConfig(project, await projectIndex(payload, project.id)) }
})
