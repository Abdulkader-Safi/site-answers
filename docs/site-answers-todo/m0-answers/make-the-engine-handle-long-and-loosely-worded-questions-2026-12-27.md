---
id: "make-the-engine-handle-long-and-loosely-worded-questions-2026-12-27"
status: "done"
priority: "critical"
assignee: "claude"
dueDate: null
created: "2026-12-27T05:09:21.000Z"
modified: "2026-12-27T05:25:21.000Z"
labels: ["m0", "round-1", "engine"]
order: 44
---

# Make the engine handle long and loosely worded questions

Most misses were refusals, and long questions did worst.

## To do

- [x] Extra words in a long line do not sink a good match
- [x] Wrong confident answers go down
- [x] Existing tests still pass

## Done

New scoring: rare words weigh more, word pairs keep "how much" apart from "how long", and a fitted number says how sure the engine is that the site can answer at all. Fitted on the development questions, hidden wordings and 400 off-topic practice lines. Suggested set (already studied): found 61% to 72%, wrong confident answers 33% to 16%, off-topic refused 64% to 72%. Development set: 95%, 3%, 91%. Also fixed: "constructor" crashed the stemmer, and an example question could be blocked by its own avoid words. Engine tests 31 of 31. ESLint still cannot run. Word matching looks near its limit on off-topic lines that share words with the site.
