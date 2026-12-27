import { chat, readTurn } from '@/lib/chat'
import { preflight, projectFor, publicEndpoint } from '@/lib/publicApi'

export const OPTIONS = preflight

export const POST = publicEndpoint('chat', async (payload, request, origin) => {
  const turn = await readTurn(request)
  const project = await projectFor(payload, turn.key, origin)
  const { outcome, ...body } = await chat(payload, project.id, turn, origin)
  return { project: project.id, outcome, body }
})
