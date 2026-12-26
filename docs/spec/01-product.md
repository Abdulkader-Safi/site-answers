# Site Answers

Status: signed off 2026-12-26

## Mission

Give any website a chat assistant that answers from content its owner wrote and approved, with no LLM, no per-message cost and no invented answers. That shapes everything after it: replies are stored text, every reply can be traced to one entry, and when nothing fits the bot says so and offers a person instead.

The first install is for Safi's own sites. It is an internal tool first, and can later be offered to dsrpt and freelance clients.

## One-liner

A self-hosted chatbot app that serves many websites from one dashboard: paste one script tag on a site, and the bot answers visitors from that site's data only, takes booking and contact requests, and emails them to you.

## The problem

- A visitor to abdulkadersafi.com with a question has to find the answer among about 270 blog posts, 42 projects and 5 services, or fill in a contact form and wait.
- PyBot (Hugging Face, Apache-2.0) shows a chatbot can work with rules alone, but its facts are written into about 640,000 lines of Python. Changing an answer means changing code, and it knows about cooking and pets, not about Safi. Asked "i want to book a meeting to talk about a project", it replied with small-talk tips (tested 2026-12-26).
- Hosted chatbots charge by usage. Chatbase plans run from about $40 a month, with message credits ([Chatbase pricing](https://www.chatbase.co/pricing), checked through search on 2026-12-26). Tidio meters its rule-based Flows and its AI agent separately ([Tidio pricing](https://www.tidio.com/en/pricing)). Third-party sources disagree on exact figures, so recheck before quoting them to a client.
- Self-hosted tools solve a different problem. Typebot builds scripted forms and lead capture and is not made to answer from a knowledge base. Rasa needs Python and NLP work ([overview](https://eesel.ai/blog/open-source-chatbot-platforms)).

The gap: a small self-hosted bot that answers from approved content, serves several sites, and lets Claude maintain that content.

## The value

A visitor opens the chat on abdulkadersafi.com and types "wat servises do u offer". They get the list of services with links, and three suggested questions. They tap "Book a meeting", answer four short questions in the chat, and Safi has an email a minute later. The same evening Safi tells Claude Code "check what the bot missed this week and write answers". Claude reads the missed questions, drafts six entries, and Safi publishes five.

Versus a hosted AI chatbot, the owner gets:

- No made-up answers: the bot can only send text someone approved.
- No cost per message: it runs on the VPS Safi already pays for.
- Many websites in one install, each with its own content.
- Content that Claude Code and Claude Cowork can edit through MCP.

What it gives up: it cannot reason, combine two entries into a new answer, or handle wording far from what its entries cover. The owner has to feed it.

What it deliberately is not: a general chatbot, a live chat inbox, a calendar, a Payload plugin or a CMS for the websites themselves.

## Product category

Website FAQ and lead-capture widget. It competes with Chatbase and Tidio on cost and control, not on conversation quality.

## Business model and licence

Internal tool on Safi's VPS. Private repo until Safi decides otherwise. The matching rules are inspired by PyBot (Apache-2.0). Any code ported from it, rather than rewritten from the idea, must keep its licence notice.

## Platforms

- The app: one Docker Compose project, behind Caddy. Safi's own sites share one install, and each client gets its own install from the same image.
- The widget: any website where a script tag can be added. That covers Next.js with or without Payload, React, Laravel, WordPress and plain HTML.

## What success looks like

In a year the bot runs on abdulkadersafi.com, Binafold and dsrpt from one install, and adding a fourth site takes under an hour. Signals for the first 90 days on abdulkadersafi.com:

- At least 75% of in-scope questions get the right answer, or the right entry among the suggestions.
- At most 10% of confident answers are wrong.
- At least one booking or contact request arrives through the chat each month.
- Safi spends under 30 minutes a week on content, using Claude.

## UI and product references

- PyBot: matching by keyword groups, a minimum score, and an honest "I don't know".
- The usual chat bubble in the bottom corner, with suggested questions as chips.
- Not a reference: docs-ask, Safi's earlier attempt at a no-LLM answer tool. It did not work, and this project does not build on it.

---

### Open questions

None.

### Assumptions confirmed by Safi (2026-12-26)

1. **No LLM at answer time.** Answers come from stored content.
2. **Standalone.** Its own project, Docker setup and database. Not a Payload plugin and not part of any existing CMS.
3. **Embedded by script tag** on any stack: Next.js without Payload, React, Laravel.
4. **Many projects in one running instance, one database.** Safi's own sites share one install. Each client gets a separate install with its own containers and database.
   The bot answers only from the project the website belongs to. Named examples: Abdulkader Safi, Binafold, dsrpt.
5. **First site is abdulkadersafi.com**, answering about blogs, projects, services, skills and Safi.
6. **Actions.** Trigger words start an action such as booking a meeting or starting a project. In the CMS, Safi chooses what each action does: ask for details line by line and send them to a contact form's API, email them over SMTP, show a calendar link such as Cal.com, or a mix.
7. **Content edited through MCP and skills** by Claude Code and Claude Cowork.
8. **Next.js with Payload** as the backend and dashboard.
9. **PyBot is the base.** Rebuild its core in TypeScript: read the message, modules propose replies, an arbiter picks one, the conversation is remembered. Its cooking, pets and health facts are dropped, and the knowledge comes from the database.
10. **English only.**
11. **Name.** The project is Site Answers. The bot's name is set per project, and on abdulkadersafi.com it is "Safi".
12. **Internal tool.** No billing or public sign-up.
13. **Success numbers.** As written above. They are targets, not measurements.
