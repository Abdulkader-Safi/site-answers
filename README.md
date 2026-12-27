# Site Answers

A self-hosted chatbot with no LLM. One app serves many websites, each site adds one script tag, and the bot answers only from that site's content. Based on the design of [PyBot](https://github.com/huggingface/pybot), rebuilt with Next.js and Payload.

Status, 2026-12-27: M0, the answer engine, is built and passes a fresh blind test. The spec is signed off. See `PROGRESS.md` for where things stand and `docs/site-answers-todo` for the task board.

## Where things are

- `docs/spec/06-build-spec.md`: what is being built. Start here.
- `docs/site-answers-todo`: one markdown card per task, read with mdk.
- `site-answer/`: the app. The engine is in `site-answer/src/engine`.
- `tests/questions/`: the question sets that measure the answers.
