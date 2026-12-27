---
id: "bot-look-page-with-live-preview-2026-12-26"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T07:22:15.000Z"
labels: ["m3", "dashboard"]
order: 21
---

# Bot look page with live preview

Identity and theme beside a preview that uses the real widget.

## To do

- [x] Preview updates before saving
- [x] Contrast warning
- [x] Values checked on save

## Covers

FR-PROJ-04, FR-PROJ-06. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

The Look tab has the name, greeting, colours and shape beside a preview. The preview runs the same code as the widget and follows the form before saving. A note appears when text has less contrast than 4.5 to 1. The set replies moved to their own tab.
