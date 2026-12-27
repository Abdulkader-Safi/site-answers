---
id: "limits-for-messages-and-projects-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T07:12:03.000Z"
labels: ["m3", "security"]
order: 19
---

# Limits for messages and projects

In memory. IP addresses are never written to the database.

## To do

- [x] 20 messages a minute per IP
- [x] Total per project
- [x] 500-character messages
- [x] Forwarded address trusted only from Caddy

## Covers

NFR-05. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

20 messages a minute per visitor, 300 a minute per project, 500 characters and 8 KB per request. The address used is the last forwarded one, which is the one Caddy saw. Submissions get their own limit with the actions (M5).
