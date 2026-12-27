import { startJobs } from '@/jobs/queue'
import { chat, readTurn } from '@/lib/chat'
import { limitProject, limitSubmissions, limitVisitor } from '@/lib/limits'
import { preflight, projectFor, publicEndpoint } from '@/lib/publicApi'

export const OPTIONS = preflight

export const POST = publicEndpoint('chat', async (payload, request, origin) => {
  // First, so that a flood costs no reading and no database.
  limitVisitor(request)
  const turn = await readTurn(request)
  const project = await projectFor(payload, turn.key, origin)
  limitProject(project.id)
  const { outcome, jobs, ...body } = await chat(payload, project.id, turn, origin, () => limitSubmissions(request, project.id))
  startJobs(payload, jobs)
  return { project: project.id, outcome, body }
})
