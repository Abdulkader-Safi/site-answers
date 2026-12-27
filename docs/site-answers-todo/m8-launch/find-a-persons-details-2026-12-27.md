---
id: "find-a-persons-details-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T13:45:00.000Z"
modified: "2026-12-27T14:30:00.000Z"
labels: ["m8", "privacy"]
order: 64
---

# Find a person's details, to delete them

NFR-03 says that a person's details can be deleted if they ask. Deleting works, but nothing finds them: the search box looks at the name of the action only.

## To do

- [x] The search box under Requests finds a name, an email or a phone number that was sent
- [x] The search box under Conversations finds what was written in the chat
- [x] Archived ones can be searched too
- [x] An editor finds nothing of another project
- [x] README says how to delete a person's details, and that backups still hold them

## Done

- Payload cannot search in JSON, so a request now holds its details as text too. The migration fills this in for old requests.
- Deleting a request empties what its conversation remembers. What was typed in the chat goes with the conversation. The README says so.
