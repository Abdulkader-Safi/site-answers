---
id: "speed-check-with-3000-entries-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T07:25:49.000Z"
modified: "2026-12-27T07:29:51.000Z"
labels: ["m3", "testing"]
order: 48
---

# Speed check with 3,000 entries

A script that sends 10 messages a second through the real chat API. It runs on the laptop now, and on the server in M8.

## To do

- [x] Two projects with 3,000 entries each
- [x] 95% of replies under 300 ms
- [x] Every reply comes from the right project

## Covers

NFR-01, and part of NFR-04. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

On the laptop, 95% of 298 replies took under 51 ms at 10 messages a second, slowest 93 ms, none from the wrong project. The first reply after a restart or a change took 4 s, because Payload has no good index on lists of text. A new index brings it to about 0.6 s. The same script runs on the server in M8.
