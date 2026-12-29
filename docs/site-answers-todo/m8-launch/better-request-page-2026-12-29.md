---
id: "better-request-page-2026-12-29"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-29T19:50:00.000Z"
modified: "2026-12-29T20:10:00.000Z"
labels: ["m8", "dashboard"]
order: 75
---

# Rebuild the request page

Asked for by Safi on 29 December: the same look as [[Rebuild the conversation page and the project panels]].

- [x] A panel with what the visitor sent. An email address opens a new email
- [x] A panel with where it was sent, a coloured label for each, and what went wrong
- [x] When and from which page it came, in local time, with a button to the conversation
- [x] Looked at in the dark theme, which the dashboard is fixed to, and on a narrow screen
- [x] Tests follow

## Done

- `src/admin/Submission.tsx` uses the panels and labels of the other pages. Times are in the time zone of the person who looks.
- Only a plain email address becomes a link, because a visitor typed it.
