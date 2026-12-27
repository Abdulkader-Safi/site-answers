---
id: "read-pybot-before-writing-the-engine-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-26T19:47:38.000Z"
labels: ["m0", "engine"]
order: 2
---

# Read PyBot before writing the engine

Read `bot/knowledge/lookup.py`, `bot/runtime.py` and `bot/modules/arbiter.py` in `/Users/safi/Documents/Prog/pybot`. Read only, never change it. Rewrite the ideas. A line-by-line port must keep the Apache-2.0 notice.

## To do

- [x] Matcher rules: phrase 3, word 2, at least 4, avoid words block
- [x] One-letter slip rule
- [x] Propose, then one arbiter chooses

## Done

What the engine takes from PyBot, rewritten from the idea and not ported:

- A phrase scores 3 and a word 2. A line needs 4, so one passing word never answers.
- The first group is the subject and has to be said. One word cannot fill two groups.
- Avoid words block a match, misspelt ones included.
- A word is read as a slip only if it is unknown, at least four letters, starts with the same letter, and is one edit from exactly one word family.
- Every module proposes on its own, a failed proposal leaves no trace, and one arbiter chooses. A fallback only answers when nothing else does.
