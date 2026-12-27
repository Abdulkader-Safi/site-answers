# Site Answers

- Build from `docs/spec/06-build-spec.md`. Follow its section 13, one milestone at a time.
- Read `PROGRESS.md` first if it exists, and keep it up to date.
- To change what gets built, change the earlier spec stage (01 to 05) first, then the matching part of 06.
- No LLM calls in the app. Data of one project never reaches another.
- Never tune the engine on `tests/questions/safi-questions.md` or the held-out set.
- Specs, UI text and docs: plain English, no em dashes, straight quotes, sentence-case headings.

## Working on tasks

Always use the `mdk` skill. The board is `docs/site-answers-todo`, one folder per milestone, one card per task.

1. Before starting, list everything you plan to do as cards with `status: "todo"`. New work found on the way gets its own card first.
2. When you start a task, set its card to `in-progress`. Work on one task at a time.
3. When it is finished and checked, tick its boxes, note what was done, and set it to `done`.
4. Commit after each finished task, with the card's change in the same commit.

Do this for every task, every time.

## Commits and pull requests

- This will be a public repo. Never put a Claude session link (`Claude-Session:` or `https://claude.ai/code/...`) in a commit, pull request, issue, code or doc.
- Never commit secrets, `.env` files, or visitor and client details.

## Payload

The Payload CMS skill is in `.claude/skills/payload/`. Start with its `SKILL.md`, then see `reference/`.
