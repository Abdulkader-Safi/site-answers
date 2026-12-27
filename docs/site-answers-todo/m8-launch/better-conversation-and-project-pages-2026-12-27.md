---
id: "better-conversation-and-project-pages-2026-12-27"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-27T18:30:00.000Z"
modified: "2026-12-27T19:30:00.000Z"
labels: ["m8", "dashboard"]
order: 69
---

# Rebuild the conversation page and the project panels

Asked for by Safi on 27 December: use Payload's components, so that these parts look like the rest of the dashboard.

- [x] Conversation: bubbles, a label with the outcome, bold and links shown, local time
- [x] Project: panels for the first steps, the script tag and the numbers per week
- [x] Looked at in the dark and light theme, and on a narrow screen
- [x] Tests follow

## Done

- Payload's Collapsible, Table, Pill and Button. Only the bubbles and the tiles are our own, in `src/admin/panels.css`, with Payload's colours.
- Bold text and links in an answer are drawn by the widget's own code, so nothing in them can run.
- Times are in the time zone of the person who looks. They were in UTC, beside Payload's local times.
