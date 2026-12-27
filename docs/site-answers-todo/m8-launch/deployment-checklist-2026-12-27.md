---
id: "deployment-checklist-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T15:05:00.000Z"
modified: "2026-12-27T15:40:00.000Z"
labels: ["m8", "deploy"]
order: 66
---

# A checklist for the deployment

Asked for by Safi on 27 December: a list to follow, and an `.env.example` with a port that is free on the server.

## To do

- [x] `docs/deploy-checklist.md`
- [x] `.env.example` with port 3040, first what a server needs and then what development needs
- [x] The commands in the list were tried
- [x] README points to it, and names the same port

## Done

- Steps 3 and 7 were followed on a clean copy, on a laptop: all three services were healthy on port 3040 in under a minute, and a backup was made and copied off. The steps with Caddy, a real address and email wait for the server.
- Looked at the server without changing anything. Port 3040 is free, and there is enough memory and disk.
