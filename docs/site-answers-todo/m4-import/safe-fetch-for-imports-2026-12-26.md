---
id: "safe-fetch-for-imports-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T08:27:33.000Z"
labels: ["m4", "security"]
order: 23
---

# Safe fetch for imports

https only, same host as the project, private addresses refused after DNS and after each redirect, 2 MB per page.

## To do

- [x] Address checks
- [x] 10-second limit per page

## Covers

FR-IMP-01. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Tested against private addresses in many spellings, redirects, a page that never ends, and a packed page that unpacks to 20 MB.
