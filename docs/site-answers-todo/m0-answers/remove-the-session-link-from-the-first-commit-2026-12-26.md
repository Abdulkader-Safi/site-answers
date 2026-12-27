---
id: "remove-the-session-link-from-the-first-commit-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:47:38.000Z"
modified: "2026-12-26T19:49:32.000Z"
labels: ["m0", "safi", "git"]
order: 41
---

# Remove the session link from the first commit

The message of the first commit on `main` ends with a Claude session link, and it is already pushed to the public repo.

## To do

- [x] Safi agrees
- [x] Rewrite the message and force-push `main`
- [x] Rebase open branches on the new `main`

## Done

Safi agreed on 2026-12-26. The message was rewritten with every file unchanged, and `main` was force-pushed. GitHub can still serve the old commit to someone who has its ID, until it clears unused commits.
