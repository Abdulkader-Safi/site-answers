---
id: "projects-and-users-collections-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T05:44:20.000Z"
labels: ["m1", "data"]
order: 10
---

# Projects and users collections

Fields as in section 5, with admin and editor roles.

## To do

- [x] `projects` with a `pk_` key that can be replaced
- [x] `users` with role and assigned projects
- [x] No public sign-up, password reset by email
- [x] Project can be paused

## Covers

FR-PROJ-01, FR-PROJ-05, FR-USER-01. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Both collections, with 15 tests through the real API on Postgres. The key is made on the server and replaced from the project page. The first account is always an admin, and only admins add more. `suggestedEntries` and `contactAction` wait for the collections they point at (M2 and M5). Hiding a paused bot is checked in M3, where the widget is.
