---
id: "engine-index-per-project-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T06:58:42.000Z"
labels: ["m2", "engine"]
order: 15
---

# Engine index per project

Built in memory and rebuilt when `contentVersion` changes.

## To do

- [x] `contentVersion` goes up on publish
- [x] Published entries only
- [x] New answer within 10 seconds, no restart
- [x] M0 report gives the same numbers through the database

## Covers

FR-CONT-02, FR-ANS-05. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Built from published entries and kept in memory until the project changes, so a new answer shows on the next question. The version is a new value each time and not plus one, so two people publishing at once cannot hide a change. The three question sets give the same counts through the database as from the files.
