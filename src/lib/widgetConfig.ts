import type { ProjectIndex } from '../engine'
import type { Project } from '../payload-types'

/** Everything the widget may know about a project before the first question. */
export const widgetConfig = (project: Project, index: ProjectIndex) => ({
  name: project.botName,
  title: project.title || project.botName,
  subtitle: project.subtitle || null,
  avatarUrl: project.avatarUrl || null,
  greeting: project.greeting,
  theme: project.theme,
  // From the index, so an entry that is a draft or archived is left out.
  suggestions: [
    ...(index.settings.suggestedEntries ?? []).flatMap((id) => {
      const entry = index.entries.get(id)?.entry
      return entry ? [{ id, label: entry.title }] : []
    }),
    ...[index.actions.get(index.settings.contactAction ?? '')?.action].flatMap((action) => (action ? [{ id: action.id, label: action.name }] : [])),
  ],
})

export type WidgetConfig = ReturnType<typeof widgetConfig>
