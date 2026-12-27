---
id: "group-and-mask-missed-questions-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T09:43:26.000Z"
labels: ["m6", "data"]
order: 31
---

# Group and mask missed questions

Near-identical questions share a row with a count and last date.

## To do

- [x] Emails and phone numbers masked
- [x] "do you do seo" and "do u do SEO?" make one row

## Covers

FR-MISS-01. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Questions that differ only in case, punctuation, chat spelling, word endings or politeness share a row. Eight visitors asking at once are all counted. Nothing typed while an action asks for details is saved. The separation tests now try every collection by ID.
