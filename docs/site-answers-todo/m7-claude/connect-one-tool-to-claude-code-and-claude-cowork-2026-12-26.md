---
id: "connect-one-tool-to-claude-code-and-claude-cowork-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T10:20:39.000Z"
labels: ["m7", "mcp"]
order: 34
---

# Connect one tool to Claude Code and Claude Cowork

`list_projects` only, using the sign-in code from Almanac. Almanac is read only, and its `.env` is never copied.

## To do

- [x] OAuth and token collections, hashed
- [x] Works in Claude Code

## Covers

FR-MCP-01. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

The real Claude Code signed in and connected to a local install. The connect page was tested in Chrome, Firefox, Safari's engine and at iPhone size. Claude Cowork cannot reach a local address, so it has its own card: [[Connect Claude Cowork]].
