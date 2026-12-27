---
id: "archive-permanent-delete-and-action-testing-2026-12-26"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T09:23:46.000Z"
labels: ["m5", "dashboard"]
order: 30
---

# Archive, permanent delete and action testing

No job ever deletes a conversation or submission.

## To do

- [x] Archive and restore, one or many
- [x] Admin-only permanent delete with confirmation
- [x] Test page shows which action would start
- [x] Commit naming M5

## Covers

FR-ACT-11, FR-LOG-04. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

The test page names the action, the matched words, what it asks for and what it would do, without sending. Archive, restore and permanent delete are checked in the dashboard.
