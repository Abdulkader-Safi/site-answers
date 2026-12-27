---
id: "build-widget-js-2026-12-26"
status: "backlog"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:44:25.000Z"
labels: ["m3", "widget"]
order: 20
---

# Build widget.js

Plain TypeScript, esbuild, Shadow DOM, under 30 KB gzipped.

## To do

- [ ] All states in section 7
- [ ] Safe markdown with DOM calls, never `innerHTML`
- [ ] Conversation survives page changes
- [ ] Nothing shows if the server is down
- [ ] Typing indicator and retry
- [ ] `window.SiteAnswers` open and close

## Covers

FR-WIDG-01 to FR-WIDG-06, FR-STATE-02, FR-SUGG-01, FR-SUGG-02, NFR-01, NFR-06. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.
