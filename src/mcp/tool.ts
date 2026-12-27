import type { Payload } from 'payload'
import type { z } from 'zod'

import { isAdmin, projectIds } from '../lib/access'
import { forProject } from '../lib/forProject'
import type { Caller } from '../lib/oauth/tokens'

export type Context = { payload: Payload; caller: Caller }

export type Tool<Input extends z.ZodObject = z.ZodObject> = {
  name: string
  title: string
  description: string
  input: Input
  /** Changes nothing. */
  reads?: true
  /** Changes what visitors see. */
  destroys?: true
  run: (args: z.infer<Input>, context: Context) => Promise<object>
}

/** Ties the arguments of `run` to `input`. */
export const defineTool = <Input extends z.ZodObject>(tool: Tool<Input>) => tool as unknown as Tool

/** Its message goes to Claude as it is. The text of any other error stays here. */
export class ToolError extends Error {
  name = 'ToolError'
}

/** The projects this user may open, by the same rules as the dashboard. */
export const visibleProjects = async ({ payload, caller: { user } }: Context, slug?: string) => {
  // Payload refuses the question itself when a user has no project at all.
  if (!isAdmin(user) && !projectIds(user).length) return []
  const where = slug === undefined ? undefined : { slug: { equals: slug } }
  return (await payload.find({ collection: 'projects', where, depth: 0, pagination: false, sort: 'name', overrideAccess: false, user })).docs
}

/** One project by its short name. The same words when it does not exist as when it is not theirs. */
export async function openProject(context: Context, slug: string) {
  const [project] = await visibleProjects(context, slug)
  if (!project) throw new ToolError('Project not found. Use list_projects to see your projects.')
  return { project, mine: forProject(context.payload, project.id) }
}

export const mayPublish = ({ caller }: Context) => Boolean(caller.connection.canPublish)
