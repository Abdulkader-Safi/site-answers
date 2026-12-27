---
id: "chat-api-config-chat-and-conversations-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T07:09:49.000Z"
labels: ["m3", "api"]
order: 18
---

# Chat API: config, chat and conversations

`GET /v1/config` and `POST /v1/chat`, with conversations and messages stored.

## To do

- [x] Project from the public key, `Origin` checked
- [x] 403, 404 and paused cases
- [x] Same `clientMessageId` returns the first reply
- [x] Row lock per conversation
- [x] Only the token hash is stored
- [x] Bot messages link to their entry

## Covers

FR-PROJ-02, FR-PROJ-03, FR-ANS-01 to FR-ANS-04, FR-ANS-06, FR-ANS-07, FR-ANS-09, FR-LOG-02. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Tested through the real routes with two projects. The lock is on the token and not on the row, so it also covers the first message. Conversations are in the dashboard, with the entry behind each answer linked.
