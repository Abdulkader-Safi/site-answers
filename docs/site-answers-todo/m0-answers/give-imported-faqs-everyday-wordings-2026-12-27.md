---
id: "give-imported-faqs-everyday-wordings-2026-12-27"
status: "done"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-27T05:09:21.000Z"
modified: "2026-12-27T05:15:14.000Z"
labels: ["m0", "round-1", "content"]
order: 46
---

# Give imported FAQs everyday wordings

An imported FAQ knows only its own wording. Written once as stored text, so there is still no LLM at answer time.

## To do

- [x] Several wordings for each of the 1,180 FAQs
- [x] Written without seeing any test question
- [x] How the import keeps them is noted for M4

## Done

Five wordings for each of the 1,649 imported entries and 24 for each of the 43 main ones, written by nine agents from the question and answer alone (each read only its own input file). They are stored as example questions. For M4: the import must keep the wordings when it runs again, and new FAQs arrive without any until Claude drafts them over MCP. Alone they raise the suggested set from 45% to 61%, and also raise false matches, which the engine task has to fix.
