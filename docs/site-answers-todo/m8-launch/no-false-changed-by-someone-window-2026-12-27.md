---
id: "no-false-changed-by-someone-window-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T11:58:00.000Z"
modified: "2026-12-27T11:58:00.000Z"
labels: ["m8", "bug"]
order: 59
---

# No false "changed by someone else" window

After an owner saved a project and changed something again, the dashboard could say that somebody else had changed it. The second write after each save (the content version) also moved the time of the last change.

## To do

- [x] A test that fails without the fix
- [x] The content version leaves the time of the last change alone
- [x] Two saves in a row work in a slow browser

## Notes

- The time in the database was 12 ms later than the time the dashboard got back. `updatedAt: null` leaves it alone.
- The button test passed 1 of 5 runs in a slow Linux browser before this and the fix of the form, and every run after. The window took the focus, so an open list closed.
