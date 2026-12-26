# Site Answers

A self-hosted chatbot with no LLM. One app serves many websites, each site adds one script tag, and the bot answers only from that site's content. Based on the design of [PyBot](https://github.com/huggingface/pybot), rebuilt with Next.js and Payload.

Status, 2026-12-26: planning. Spec stages 01 to 05 are signed off. The build spec, `docs/spec/06-build-spec.md`, is waiting for Safi's sign-off. No code yet.

## Start the build

Read `docs/spec/06-build-spec.md`. If it looks right, open Claude Code in this folder and paste:

> I sign off docs/spec/06-build-spec.md. Mark it signed off, then build it, starting with M0. Follow section 13.

Before M0, fill in `tests/questions/safi-questions.md`: about 35 questions a visitor might really ask, and 15 off-topic.
