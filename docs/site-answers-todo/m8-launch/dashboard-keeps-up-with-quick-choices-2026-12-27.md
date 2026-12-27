---
id: "dashboard-keeps-up-with-quick-choices-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T11:45:00.000Z"
modified: "2026-12-27T13:25:00.000Z"
labels: ["m8", "bug"]
order: 58
---

# The dashboard keeps up with quick choices

On a slow connection, a choice made while the server still answers the one before it is kept, but the fields that belong to it do not appear. Example: "An icon and a text" is chosen and the field for the text stays away.

It is a bug in Payload 3.97.0, reported as payloadcms/payload issue 18425 and fixed only in the version 4 beta.

## To do

- [x] A test that fails without the fix, with a slow answer from the server
- [x] The fix
- [x] The button test passes on GitHub

## Notes

- `scripts/patchPayload.mjs` changes two places in Payload's form before each build. It stops the build when Payload's code is different, so it cannot be forgotten at an update.
- The new test failed 3 of 3 times without it, and passed every time with it.
- It passed on GitHub on 27 December.
