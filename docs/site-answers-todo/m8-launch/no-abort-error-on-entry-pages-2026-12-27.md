---
id: "no-abort-error-on-entry-pages-2026-12-27"
status: "done"
priority: "medium"
assignee: "claude"
dueDate: null
created: "2026-12-27T12:00:00.000Z"
modified: "2026-12-27T12:00:00.000Z"
labels: ["m8", "bug"]
order: 60
---

# No abort error on entry pages

Safi sometimes saw "Runtime AbortError: signal is aborted without reason" from `src/admin/Clashes.tsx`, in development.

## To do

- [x] Leaving or saving a page no longer cancels a small request. A late answer is ignored
- [x] The same in the two other places that did this

## Notes

- Not reproduced: 8 page loads that cancelled their requests showed no error. The cancelling was the only source of this message in these files, and it is gone.
