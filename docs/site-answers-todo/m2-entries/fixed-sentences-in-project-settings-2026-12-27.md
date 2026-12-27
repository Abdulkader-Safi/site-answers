---
id: "fixed-sentences-in-project-settings-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T06:53:54.000Z"
modified: "2026-12-27T06:54:30.000Z"
labels: ["m2", "projects"]
order: 0
---

# Fixed sentences in project settings

The engine says a few set sentences, such as "Did you mean one of these?", that the `projects` table had no field for. Safi agreed to add them on 2026-12-27.

## To do

- [x] Stage 5, then stage 6 of the spec
- [x] Fields on `projects`, with defaults
- [x] One function turns a project into the engine's settings

## Covers

FR-ANS-05. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Stages 5 and 6 list them, and `projects` has a `messages` group with defaults. `src/lib/engineSettings.ts` turns a project into engine settings.
