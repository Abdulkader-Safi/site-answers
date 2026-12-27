---
id: "build-widget-js-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T07:18:38.000Z"
labels: ["m3", "widget"]
order: 20
---

# Build widget.js

Plain TypeScript, esbuild, Shadow DOM, under 30 KB gzipped.

## To do

- [x] All states in section 7
- [x] Safe markdown with DOM calls, never `innerHTML`
- [x] Conversation survives page changes
- [x] Nothing shows if the server is down
- [x] Typing indicator and retry
- [x] `window.SiteAnswers` open and close

## Covers

FR-WIDG-01 to FR-WIDG-06, FR-STATE-02, FR-SUGG-01, FR-SUGG-02, NFR-01, NFR-06. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

5.4 KB gzipped. Tested in Chrome, Firefox, Safari and at 360 px wide. A message without an answer is sent again on the next page, and the server answers it once. Messages are kept in the tab (sessionStorage), so a page change needs no extra request.
