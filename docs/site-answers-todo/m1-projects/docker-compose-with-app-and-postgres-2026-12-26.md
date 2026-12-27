---
id: "docker-compose-with-app-and-postgres-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T06:25:26.000Z"
labels: ["m1", "infra"]
order: 9
---

# Docker Compose with app and postgres

Two containers, with the project name, port and address from `.env`.

## To do

- [x] `docker-compose.yml`, `Dockerfile`, `.env.example`
- [x] Migrations run before the app starts
- [x] Two installs side by side on one machine

## Covers

NFR-09. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Two installs ran side by side, each with its own database, users and sessions. Migrations run at the start. If the database is missing then, the app stops and Docker starts it again (it used to answer 500 for good). `/healthz` came with this card, because Compose needs it. The Caddy step in the README has not been tried on a server: that is M8.
