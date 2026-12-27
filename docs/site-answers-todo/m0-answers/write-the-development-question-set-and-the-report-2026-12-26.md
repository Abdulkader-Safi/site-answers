---
id: "write-the-development-question-set-and-the-report-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:53:26.000Z"
labels: ["m0", "testing"]
order: 5
---

# Write the development question set and the report

A set to tune on, kept apart from the held-out set. The report prints right first, right in the choices, wrong and confident, refused, and the time per reply.

## To do

- [x] In-scope and off-topic questions
- [x] 20 clean and misspelt pairs
- [x] 10 booking phrasings
- [x] Timing with 3,000 entries
- [x] Tune on this set only

## Covers

FR-ANS-01 to FR-ANS-04, FR-ACT-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## After

- [[Build the answer engine]]
- [[Write about 20 entries and two actions for M0]]

## Done

Run it with `pnpm report` in `site-answer/`. 140 in scope, 45 off-topic, 20 misspelt pairs, all written by Claude. Result: 96% found, 2% of confident answers wrong, 98% of off-topic refused, 18 of 20 misspelt read the same, 0.3 ms per reply. `ASK` 0.45 and `ANSWER` 0.60 stay: moving them made little difference.
