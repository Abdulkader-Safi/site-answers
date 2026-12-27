---
id: "the-other-mcp-tools-and-the-publish-right-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T10:23:32.000Z"
labels: ["m7", "mcp", "security"]
order: 35
---

# The other MCP tools and the publish right

Everything in the section 6 table.

## To do

- [x] Drafts by default
- [x] `canPublish` per connection
- [x] Same "project not found" for no access and no project
- [x] No tool returns submissions or conversations
- [x] Isolation tests for each tool
- [x] Set `edited` when Claude changes an imported title, answer, topic, link or status (the entries hook only sees people)

## Covers

FR-MCP-01, FR-MCP-02, FR-MCP-03, FR-MCP-05. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Twelve tools. Drafts by default, and `canPublish` is asked on the connect page and can be changed on the connection. Two projects with clashing content are run through every tool. The tests found that publishing would have thrown the draft away and kept the old text, which is fixed.
