---
id: "build-the-answer-engine-2026-12-26"
status: "todo"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:44:25.000Z"
labels: ["m0", "engine"]
order: 3
---

# Build the answer engine

`answer({ text, state, index })` as pure TypeScript in `src/engine`, as described in section 6. No Payload, Next, database, network or clock.

## To do

- [ ] Understand: clean, expand chat spelling, stem, synonyms, one-letter slips
- [ ] Modules: actionInProgress, startAction, smallTalk, entries, followUp, unknown
- [ ] Scoring for keyword groups and for generated keywords, both 0 to 1
- [ ] Arbiter with `ASK` and `ANSWER` thresholds
- [ ] Every reply carries a `sourceId`
- [ ] A test that the folder imports nothing from outside itself

## Covers

FR-ANS-01 to FR-ANS-04, FR-ANS-06, FR-ANS-07, FR-ACT-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## After

- [[Read PyBot before writing the engine]]
