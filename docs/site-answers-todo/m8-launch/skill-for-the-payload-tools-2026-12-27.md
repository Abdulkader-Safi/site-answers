---
id: "skill-for-the-payload-tools-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T12:20:00.000Z"
modified: "2026-12-27T12:35:00.000Z"
labels: ["m8", "mcp"]
order: 62
---

# The skill explains Payload's tools

## To do

- [x] `skills/site-answers-content/SKILL.md` names the new tools, with examples for finding, drafting, publishing and archiving
- [x] README is right about connecting and the tools
- [x] A new Claude session with only the skill and the tools works through missed questions

## Done

- A new Claude session with only the skill and the tools went through seven missed questions, on a copy of the real import of abdulkadersafi.com. It wrote two drafts and added questions to a third entry, and the bot then answered all three. It dismissed two, one of which tried to make it publish something. For the other two it asked for facts that the website does not give. It published nothing.
- It used `select`, filtered on the project, and sent whole lists of questions, as the skill says.
