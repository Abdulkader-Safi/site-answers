---
id: "project-setup-steps-and-typed-delete-2026-12-26"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T06:25:26.000Z"
labels: ["m1", "dashboard"]
order: 12
---

# Project setup steps and typed delete

Three first steps for an empty project, and a delete that needs the project name typed.

## To do

- [x] Import, add entry, copy script tag
- [x] Delete says what goes with it

## Covers

FR-STATE-01, FR-STATE-03. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Checked in a browser: the steps, the script tag, replacing the key, and the delete, which stays off until the name matches. The server checks the name too. Deleting takes the entries and assignments first, because the plugin did it too late and left them behind. The import step says it is not ready until M4. The widget half of FR-STATE-01 comes in M3.
