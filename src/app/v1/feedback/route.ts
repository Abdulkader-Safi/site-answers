import { feedback, readFeedback } from '@/lib/chat'
import { limitProject, limitVisitor } from '@/lib/limits'
import { preflight, projectFor, publicEndpoint } from '@/lib/publicApi'

export const OPTIONS = preflight

export const POST = publicEndpoint('feedback', async (payload, request, origin) => {
  limitVisitor(request)
  const given = await readFeedback(request)
  const project = await projectFor(payload, given.key, origin)
  limitProject(project.id)
  await feedback(payload, project.id, given)
  return { project: project.id, outcome: given.helpful ? 'helpful' : 'not_helpful', body: { saved: true } }
})
