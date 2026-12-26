# Progress

## Milestones

| Milestone | Status |
| --- | --- |
| M0: de-risk the answers | In progress. Waiting for Safi's 50 questions |
| M1 to M8 | Not started |

Tasks are cards in `docs/site-answers-todo`.

## Decisions

- 2026-12-26: Safi signed off the build spec.
- 2026-12-26: commits happen after each task, not only after each milestone as section 13 says (Safi).
- 2026-12-26: the repo will be public (Safi). Stage 1 says private until Safi decides. No session links in commits, pull requests or files.

## Deviations from the spec

- The app is in `site-answer/`, where the Payload template was generated. Section 4 puts `src/` at the repo root. The engine goes in `site-answer/src/engine` for now. To settle at the start of M1.

## Open questions for Safi

1. The 50 questions in `tests/questions/safi-questions.md`. The file is still the empty template. M1 cannot start until M0 passes on them.
2. Keep the app in `site-answer/`, or move it to the repo root as the spec says?
