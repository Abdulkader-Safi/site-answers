---
id: "run-the-held-out-questions-and-close-m0-2026-12-26"
status: "backlog"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:44:25.000Z"
labels: ["m0", "testing"]
order: 7
---

# Run the held-out questions and close M0

Convert the questions to `tests/questions/abdulkadersafi.held-out.json` and run the report. Never tune on them. After two missed rounds, stop and discuss.

## To do

- [ ] At least 75% of in-scope right first or in the choices
- [ ] At most 10% of confident answers wrong
- [ ] At least 90% of off-topic refused
- [ ] Under 50 ms per reply with 3,000 entries
- [ ] Commit naming M0

## Covers

FR-ANS-01 to FR-ANS-04, FR-ACT-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## After

- [[Safi writes 50 held-out questions]]
- [[Write the development question set and the report]]
