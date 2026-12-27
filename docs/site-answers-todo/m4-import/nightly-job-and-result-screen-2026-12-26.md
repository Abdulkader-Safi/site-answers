---
id: "nightly-job-and-result-screen-2026-12-26"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T08:43:35.000Z"
labels: ["m4", "import"]
order: 26
---

# Nightly job and result screen

On demand and every night, one at a time per project, four pages at once.

## To do

- [x] Added, changed, archived, failed with reasons
- [x] M0 report still meets its targets with the full import
- [x] Commit naming M4

## Covers

FR-IMP-03. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

81 database tests and 96 browser tests pass, and the Docker image updates an empty database. With the entries the real import saved, the practice set still meets the targets (94% found, 3% wrong, 91% refused). FR-IMP-01 stays open: one blog post is 2.19 MB, over the 2 MB limit.
