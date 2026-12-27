---
id: "entries-with-drafts-versions-and-archive-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T06:57:32.000Z"
labels: ["m2", "data"]
order: 14
---

# Entries with drafts, versions and archive

All fields from section 5.

## To do

- [x] Collection and form
- [x] Drafts, versions, restore in two clicks
- [x] Archive and restore
- [x] Filters for topic, status and origin

## Covers

FR-CONT-01, FR-CONT-02, FR-CONT-03. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

All fields but the action, which waits for M5. The archive is Payload's trash with our own words. "Previous version" on the entry page restores in two clicks, tried in a browser. Payload dropped the import's keys when a version was restored, so a hook keeps them.
