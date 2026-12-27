---
id: "suggest-100-questions-from-the-website-2026-12-26"
status: "done"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:55:58.000Z"
modified: "2026-12-27T05:07:48.000Z"
labels: ["m0", "testing"]
order: 42
---

# Suggest 100 questions from the website

Safi asked for about 100 suggested questions, some in several wordings, taken from the homepage, about, services, projects and blog of abdulkadersafi.com.

> [!note]
> A separate agent writes them from the website alone, without seeing the entries, keywords or engine. Nothing is tuned on them.

## To do

- [x] About 100 questions, some with other wordings
- [x] Each in-scope question matched to the entry that answers it, or marked as having none
- [x] In a file Safi can edit
- [x] First score reported

## After

- [[Safi writes 50 held-out questions]]

## Done

75 in scope and 25 off-topic, 40 of the 75 with other wordings. To edit: `tests/questions/suggested-questions.md`. First score: 22% of main questions found, 33% of all wordings, 20 of 25 off-topic refused. M0 fails on this set.
