---
id: "keep-projects-apart-with-forproject-2026-12-26"
status: "done"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T05:50:05.000Z"
labels: ["m1", "security"]
order: 11
---

# Keep projects apart with forProject

The multi-tenant plugin plus our own helper. Public, import and MCP code reach data only through `forProject(projectId)`.

## To do

- [x] Multi-tenant plugin set up
- [x] `forProject` helper
- [x] `/api` closed to anyone not signed in
- [x] Editors get "not found" outside their projects

## Covers

FR-USER-02, NFR-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

The multi-tenant plugin and `forProject` are in, with isolation tests through the real API. A small `entries` collection (title, answer, questions) came forward from M2, because separation cannot be tested without something that belongs to a project. Updates and deletes outside a project now say "not found" (Payload said "forbidden"). Edit locks are off, because every signed-in user could read and remove those of all projects.
