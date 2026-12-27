---
id: "import-again-without-losing-edits-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T08:35:59.000Z"
labels: ["m4", "import"]
order: 25
---

# Import again without losing edits

Update, add and archive by `sourceKey` and `sourceHash`.

## To do

- [x] A second run changes nothing
- [x] An edited entry survives
- [x] Failed pages do not archive their entries
- [x] Stop and ask if over 30% would be archived

## Covers

FR-IMP-02, FR-IMP-03. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

All changes are saved together or not at all. On abdulkadersafi.com the first import added 1,658 entries (1,332 FAQ, 326 pages) in 49 seconds, and the second changed nothing. Adding example questions does not count as an edit, so the answer still follows the website.
