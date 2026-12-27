---
id: "four-sample-pages-and-widget-tests-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T07:25:40.000Z"
labels: ["m3", "testing"]
order: 22
---

# Four sample pages and widget tests

Plain HTML, React, Laravel-style and Next.js, with Playwright.

## To do

- [x] Same tag on all four
- [x] Two projects at once with no crossover
- [x] Accessibility check to WCAG 2.2 AA
- [x] Aggressive CSS page
- [x] Commit naming M3

## Covers

FR-WIDG-01, FR-WIDG-02, NFR-07. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

The same tag works on plain HTML, a Laravel-style page, a React app and a Next.js site, in Chrome, Firefox, Safari and at 360 px wide (93 tests). Two bots answer at once with no mix-up. Axe finds no WCAG 2.2 AA problem in the light and dark looks. It found links in lists too close together, now fixed. Keyboard use, announcements and reduced motion have their own tests. Not tried with a real screen reader or on a real phone.
