---
id: "review-fixes-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T07:01:31.000Z"
modified: "2026-12-27T07:01:31.000Z"
labels: ["m2", "dashboard"]
order: 6
---

# Fix what the security review found

- [x] The dashboard panels for an entry and a project check that the user may see it, whatever ID is sent
- [x] A change always refreshes the bot, also when a request asks for other fields only
- [x] Both have a test

## Done

The panels now look with the access of the user. Entries always load their project for the hooks, and a save fails when there is no project to refresh.
