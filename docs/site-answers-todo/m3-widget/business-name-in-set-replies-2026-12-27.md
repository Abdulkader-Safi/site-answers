---
id: "business-name-in-set-replies-2026-12-27"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-27T08:11:00.000Z"
modified: "2026-12-27T08:12:26.000Z"
labels: ["m3", "replies"]
order: 51
---

# Business name in the set replies

Safi wants "are you human" and "I don't know" to say what the bot is for, with the name of the business.

## To do

- [x] `{business}` in a set reply becomes the project's name
- [x] New default sentences, also for projects that still have the old ones
- [x] Sentences that someone edited stay as they are

## Covers

FR-ANS-04, FR-ANS-06. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Works in every set reply on the Replies tab. The migration changes only projects that still had the old default sentences.
