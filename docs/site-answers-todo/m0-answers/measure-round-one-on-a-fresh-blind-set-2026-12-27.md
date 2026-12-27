---
id: "measure-round-one-on-a-fresh-blind-set-2026-12-27"
status: "done"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-27T05:09:21.000Z"
modified: "2026-12-27T05:29:41.000Z"
labels: ["m0", "round-1", "testing"]
order: 47
---

# Measure round one on a fresh blind set

A new agent writes questions from the site alone, and another matches them to entries. Run once.

## To do

- [x] New blind set
- [x] Score in `PROGRESS.md`
- [x] Result put to Safi

## Done

Passes: 86% of 93 found (target 75%), 4 of 53 confident answers wrong (target 10% at most), 27 of 30 off-topic refused (target 90%). The old engine finds 40% on the same questions. M0 stays open until Safi accepts this set or writes their own.

Follow-up: entries were ranked twice per message, which made one test time out. Now once, with the same answers. The speed check uses filler entries with six example questions, as real ones have.
