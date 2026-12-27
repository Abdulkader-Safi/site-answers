---
id: "prove-the-open-checks-2026-12-27"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-27T14:45:00.000Z"
modified: "2026-12-27T15:00:00.000Z"
labels: ["m8", "tests"]
order: 65
---

# Prove the checks that are still open

Some requirements are built, but nothing proves their whole check. These need no server.

## To do

- [x] FR-PROJ-01: what is made in one project appears only there, in each kind of list
- [x] FR-STATE-01: a new project shows three steps, and its chat offers only the contact action
- [x] NFR-02: each endpoint of our own is tried from another project
- [x] Tick what is proven in `docs/spec/06-build-spec.md`

## Done

- The isolation test walks through all endpoints in Payload's config that take the id of a document, so a new one is tried too. Earlier versions of entries are tried as well.
- No gap was found.
- Still open, because they need the server, a device or an answer from Safi: FR-ACT-05, FR-IMP-01, FR-MCP-01, NFR-01, NFR-03, NFR-04, NFR-06 to NFR-09.
