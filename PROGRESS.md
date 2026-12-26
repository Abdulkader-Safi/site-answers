# Progress

## Milestones

| Milestone | Status |
| --- | --- |
| M0: de-risk the answers | Engine, entries and report built. Not passed: waiting for Safi's 50 questions |
| M1 to M8 | Not started |

Tasks are cards in `docs/site-answers-todo`.

## Decisions

- 2026-12-26: Safi signed off the build spec.
- 2026-12-26: commits happen after each task, not only after each milestone as section 13 says (Safi).
- 2026-12-26: the repo will be public (Safi). Stage 1 says private until Safi decides. No session links in commits, pull requests or files.
- 2026-12-26: the session link was removed from the first commit and `main` was force-pushed (Safi).
- `ASK` 0.45 and `ANSWER` 0.60 stay at the spec's starting values. A sweep on the development set showed little difference.

## M0 numbers

Development set, 27 hand-written entries beside 1,180 FAQs. Claude wrote the entries and the questions, so these are not proof. The held-out set is.

| Measure | Result | Target |
| --- | --- | --- |
| In scope, right first or in the choices | 96% of 140 | at least 75% |
| Confident answers that were wrong | 2% of 132 | at most 10% |
| Off-topic refused | 98% of 45 | at least 90% |
| Misspelt, same entry | 18 of 20 | at least 17 |
| Time per reply, 3,000 entries (laptop) | 0.3 ms | under 50 ms |

## Deviations from the spec

- The app is in `site-answer/`, where the Payload template was generated. Section 4 puts `src/` at the repo root. The engine goes in `site-answer/src/engine` for now. To settle at the start of M1.
- `answer()` also takes `choiceId` and `command`, which section 6 lists for `/v1/chat` but not for the engine.
- Two scoring rules were added to section 6: a small bonus when a line is worded like an example question, and less credit for one common word on its own ("time").
- The engine needs set sentences the `projects` table has no field for: "did you mean", the summary, cancelled, and the field errors. Add them to stage 5 before M2, because of FR-ANS-05.
- The template accepted pnpm 9 to 11. It now accepts 12 as well.

## Open questions for Safi

1. The 50 questions in `tests/questions/safi-questions.md`. The file is still the empty template. M1 cannot start until M0 passes on them.
2. Keep the app in `site-answer/`, or move it to the repo root as the spec says?
