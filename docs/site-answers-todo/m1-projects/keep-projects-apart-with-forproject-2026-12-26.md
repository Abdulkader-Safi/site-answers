---
id: "keep-projects-apart-with-forproject-2026-12-26"
status: "backlog"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:44:25.000Z"
labels: ["m1", "security"]
order: 11
---

# Keep projects apart with forProject

The multi-tenant plugin plus our own helper. Public, import and MCP code reach data only through `forProject(projectId)`.

## To do

- [ ] Multi-tenant plugin set up
- [ ] `forProject` helper
- [ ] `/api` closed to anyone not signed in
- [ ] Editors get "not found" outside their projects

## Covers

FR-USER-02, NFR-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.
