---
id: "claude-cannot-read-action-settings-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T13:20:00.000Z"
modified: "2026-12-27T13:35:00.000Z"
labels: ["m8", "mcp", "security"]
order: 63
---

# Claude cannot read action settings

With a higher `depth`, Payload's tools fill in what an entry or project points to. Claude could then read an action, with the address that requests are emailed to, and search on it. Visitor details and other projects stayed closed.

## To do

- [x] An action comes out only as its id, at any depth
- [x] "Send requests to" of a project does not come out
- [x] Neither can be used in a search
- [x] An entry keeps its action when Claude changes it

## Done

- `hideFromClaude` in `src/lib/access.ts` closes every field of an action to Claude's tools. The id stays, because Payload uses the same permission to check that an entry may link to the action.
- The new test fails without it.
- Left as it is: when a call has an impossible value, such as an id of 14 digits, Payload's tools return the database's error. It holds table names, which are public in this repo, and what the caller sent.
