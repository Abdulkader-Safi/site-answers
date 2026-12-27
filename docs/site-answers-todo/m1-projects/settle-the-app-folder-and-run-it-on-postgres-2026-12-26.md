---
id: "settle-the-app-folder-and-run-it-on-postgres-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T05:41:22.000Z"
labels: ["m1", "setup"]
order: 8
---

# Settle the app folder and run it on Postgres

The Payload 3.97.0 template is in `site-answer/`, while section 4 of the spec puts `src/` at the repo root.

## To do

- [x] Agree the folder with Safi
- [x] Postgres 17 and the first migration
- [x] Remove template leftovers
- [x] Exact versions pinned
- [x] ESLint runs (the template misses `@eslint/eslintrc`)

## Covers

NFR-09. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## After

- [[Run the held-out questions and close M0]]

## Done

The app is at the repo root. Postgres 17 with a committed first migration, and no schema push in development. Removed the template page, media, GraphQL, rich text and unused packages. Exact versions pinned. Type check, ESLint, engine tests and build pass.
