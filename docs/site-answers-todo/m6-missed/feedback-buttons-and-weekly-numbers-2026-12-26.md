---
id: "feedback-buttons-and-weekly-numbers-2026-12-26"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T09:56:20.000Z"
labels: ["m6", "widget", "dashboard"]
order: 33
---

# Feedback buttons and weekly numbers

`POST /v1/feedback`, and weekly counts per project.

## To do

- [x] A thumbs down adds a row
- [x] Numbers match the conversation records
- [x] Commit naming M6

## Covers

FR-MISS-03, FR-LOG-03. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

"Did this help?" stands under the last answer, once per answer. "No" lists the question with the entry that answered. The project page shows a table of the last eight weeks.
