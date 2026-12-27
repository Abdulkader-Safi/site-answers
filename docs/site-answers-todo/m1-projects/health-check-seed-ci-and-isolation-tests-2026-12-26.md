---
id: "health-check-seed-ci-and-isolation-tests-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T06:27:02.000Z"
labels: ["m1", "testing"]
order: 13
---

# Health check, seed, CI and isolation tests

`/healthz` checks the database. The seed makes two projects with clashing answers.

## To do

- [x] `/healthz`
- [x] Seed
- [x] CI runs the tests on a real Postgres
- [x] Isolation tests pass with an editor on one project
- [x] Commit naming M1

## Covers

NFR-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

`pnpm seed` makes two demo projects with clashing answers and prints new passwords. CI runs lint, tests on Postgres 17, build and type check. Its steps pass on a fresh clone, but it has not run on GitHub, because nothing is pushed.
