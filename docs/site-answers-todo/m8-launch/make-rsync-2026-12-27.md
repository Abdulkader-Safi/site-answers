---
id: "make-rsync-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T16:20:00.000Z"
modified: "2026-12-27T16:40:00.000Z"
labels: ["m8", "deploy"]
order: 67
---

# Copy the project to the server with make rsync

## To do

- [x] `make rsync` copies the project to the server over SSH
- [x] The server's `.env` and backups are never sent, changed or removed
- [x] Tried on a folder here, and as a dry run on the server
- [x] The Makefile stays out of GitHub

## Done

- The Makefile is only on Safi's computer: it is in `.gitignore`, as Safi asked.
- Tried on a folder here: its `.env` and backup stayed, an old source file went, and no source file was missing. The dry run on the server worked and copied nothing.
