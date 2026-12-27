---
id: "sitemap-and-page-reader-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T08:30:03.000Z"
labels: ["m4", "import"]
order: 24
---

# Sitemap and page reader

Each `FAQPage` item becomes an entry, and each page becomes a basic entry.

## To do

- [x] Include and exclude paths
- [x] At least 1,000 FAQ entries from abdulkadersafi.com

## Covers

FR-IMP-01, FR-IMP-04. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

The live site gives 1,332 FAQ entries and 326 page entries from 327 pages. One page is 2.19 MB, over the 2 MB limit, and is listed as failed. An FAQ entry is titled with its question, which scored as well as the page title on the practice sets.
