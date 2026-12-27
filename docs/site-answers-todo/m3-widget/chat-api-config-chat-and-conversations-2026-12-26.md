---
id: "chat-api-config-chat-and-conversations-2026-12-26"
status: "backlog"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:44:25.000Z"
labels: ["m3", "api"]
order: 18
---

# Chat API: config, chat and conversations

`GET /v1/config` and `POST /v1/chat`, with conversations and messages stored.

## To do

- [ ] Project from the public key, `Origin` checked
- [ ] 403, 404 and paused cases
- [ ] Same `clientMessageId` returns the first reply
- [ ] Row lock per conversation
- [ ] Only the token hash is stored
- [ ] Bot messages link to their entry

## Covers

FR-PROJ-02, FR-PROJ-03, FR-ANS-01 to FR-ANS-04, FR-ANS-06, FR-ANS-07, FR-ANS-09, FR-LOG-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.
