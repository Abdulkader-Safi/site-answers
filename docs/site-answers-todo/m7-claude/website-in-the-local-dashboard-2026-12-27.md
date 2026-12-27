---
id: "website-in-the-local-dashboard-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T10:40:00.000Z"
modified: "2026-12-27T10:39:30.000Z"
labels: ["m7", "development"]
order: 54
---

# Put abdulkadersafi.com in the local dashboard

The seed only makes two demo projects with two entries each. Safi wants real content to test on.

- [x] A script that adds the project, imports the website, and adds the main answers and actions
- [x] Test questions asked through the bot, so that conversations and missed questions have data
- [x] Two problems found on the way: a test that fails in CI by file order, and generated types that change with `PUBLIC_URL`

## Done

`pnpm seed:website`: 1,658 imported entries, 43 main answers, 2 actions and 152 conversations, 49 of them with a question the bot could not answer. The actions only show a link, so nothing is sent. The main answers are published there for testing, and Safi has not reviewed them yet.

The CI failure was a test that expected empty tables, while another test file leaves some rows behind. It now compares before and after.
