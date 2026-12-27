---
id: "missed-questions-page-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T09:51:46.000Z"
labels: ["m6", "dashboard"]
order: 32
---

# Missed questions page

Create an entry, link to one, or dismiss.

## To do

- [x] Linking adds the question to the entry and closes the row
- [x] The bot then answers it

## Covers

FR-MISS-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Choosing an entry, or making one from the picker, adds the question to its examples and closes the row. The bot then answers it. Rows can be dismissed. An entry with changes that are not published is refused, so that nothing is published by accident.
