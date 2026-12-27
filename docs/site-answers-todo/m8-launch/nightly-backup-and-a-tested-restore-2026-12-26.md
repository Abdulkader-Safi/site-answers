---
id: "nightly-backup-and-a-tested-restore-2026-12-26"
status: "review"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T11:10:00.000Z"
labels: ["m8", "infra"]
order: 38
---

# Nightly backup and a tested restore

`pg_dump`, kept 14 days and copied off the server.

## To do

- [x] Backup runs nightly
- [x] One restore has worked, in a test install on the laptop
- [ ] Backups older than 14 days are removed. Waits for a yes from Safi, because it deletes files
- [ ] The folder is copied off the server. Waits for the server

## Covers

NFR-08. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.
