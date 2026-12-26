---
id: "settle-the-app-folder-and-run-it-on-postgres-2026-12-26"
status: "backlog"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:44:25.000Z"
labels: ["m1", "setup"]
order: 8
---

# Settle the app folder and run it on Postgres

The Payload 3.97.0 template is in `site-answer/`, while section 4 of the spec puts `src/` at the repo root.

## To do

- [ ] Agree the folder with Safi
- [ ] Postgres 17 and the first migration
- [ ] Remove template leftovers
- [ ] Exact versions pinned
- [ ] ESLint runs (the template misses `@eslint/eslintrc`)

## Covers

NFR-09. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## After

- [[Run the held-out questions and close M0]]
