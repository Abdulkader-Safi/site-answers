---
id: "health-check-seed-ci-and-isolation-tests-2026-12-26"
status: "backlog"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:44:25.000Z"
labels: ["m1", "testing"]
order: 13
---

# Health check, seed, CI and isolation tests

`/healthz` checks the database. The seed makes two projects with clashing answers.

## To do

- [ ] `/healthz`
- [ ] Seed
- [ ] CI runs the tests on a real Postgres
- [ ] Isolation tests pass with an editor on one project
- [ ] Commit naming M1

## Covers

NFR-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.
