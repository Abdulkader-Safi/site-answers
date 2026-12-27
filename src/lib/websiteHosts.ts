import type { Payload, PayloadRequest } from 'payload'

/** The names of a project's allowed websites. The import reads nothing else. */
export const websiteHosts = async (projectId: number, { payload, ...req }: { payload: Payload } & Partial<PayloadRequest>) => {
  const { allowedOrigins } = await payload.findByID({ collection: 'projects', id: projectId, depth: 0, req })
  return (allowedOrigins ?? []).map(({ origin }) => new URL(origin)).filter(({ protocol }) => protocol === 'https:').map(({ hostname }) => hostname)
}
