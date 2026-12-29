---
id: "full-access-for-claude-2026-12-29"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-29T19:00:00.000Z"
modified: "2026-12-29T19:45:00.000Z"
labels: ["m8", "mcp"]
order: 72
---

# Full access for Claude, for each connection

Safi wants Claude to work on everything in the dashboard, not only entries. It is a second right on a connection, off at first, so that an install does not give away visitors' details by accident.

## To do

- [x] The spec says so first: stages 2, 3 and 5, then 6
- [x] "Full access" on the connect page and on the connection, with a migration
- [x] With it: read and change projects, actions and sources, read conversations and messages, read requests and set their status
- [x] With it: test an action, send a failed request again, read the numbers per week
- [x] Without it, nothing changes
- [x] One change at a time, and nothing is deleted for good
- [x] Two projects are run through every new tool
- [x] Logins, connections and secret header values stay closed

## Done

- `fullAccess` on the connection. The tools are listed only with it, and it is read again for every call. The rules are in `src/mcp/plugin.ts`, `src/mcp/rules.ts` and `src/lib/access.ts`.
- Payload's own tool to create a project asks for every setting that has a default, so there is a small one of ours, for admins.
- Claude cannot point an API result with a saved secret header at a new address. A test would send the secret there.
- `tests/int/full-access.spec.ts` runs two projects through every new tool. All database and browser tests pass.
