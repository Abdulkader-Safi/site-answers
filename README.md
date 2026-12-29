# Site Answers

A self-hosted chatbot with no LLM. One app serves many websites, each site adds one script tag, and the bot answers only from that site's content. Based on the design of [PyBot](https://github.com/huggingface/pybot), rebuilt with Next.js and Payload.

Status, 2026-12-27: the answers, the projects, the chat widget, the website import, actions (such as booking a call) and writing entries with Claude work. It is not live on a website yet. See `PROGRESS.md` for where things stand.

## Install on a server

You need Docker with Compose, and Caddy for the web address. For a real launch, follow `docs/deploy-checklist.md`. In short:

1. Get the code: `git clone <this repository> my-bot && cd my-bot`
2. Copy the settings: `cp .env.example .env`
3. Fill in `.env`: a name, a free port, the web address, a password and two secrets. The file says how to make the last three.
4. Start it: `docker compose up -d --build --wait`
5. Add the address to your Caddyfile, with the same port, and reload Caddy:

   ```
   bot.example.com {
     reverse_proxy 127.0.0.1:3040
   }
   ```

6. Open the address straight away and make the first account. It is the admin, and until it exists anyone who finds the page can make it.

For a second install on the same server, clone into another folder and give it its own `COMPOSE_PROJECT_NAME`, `APP_PORT` and `PUBLIC_URL`. Each has its own database.

To update: `git pull && docker compose up -d --build --wait`. Database changes run by themselves when the app starts. `/healthz` gives 200 when the app and its database work.

## Backups

Docker Compose makes a backup every night at 02:00 UTC, in the folder `backups`. The files hold visitors' details, so only root can read them. `docker compose ps` shows the `backup` service as unhealthy when the last one is more than 26 hours old. Old backups are not removed yet, so look at the folder now and then.

Copy the folder to another machine as well, because a backup on the same server is lost with it. For example every morning, from that machine: `rsync -a root@your-server:/path/to/my-bot/backups/ my-bot-backups/`. Keep a copy of `.env` too: without its `ENCRYPTION_KEY` the secret headers of actions have to be typed again.

To put a backup back:

```
docker compose stop app
docker compose exec backup sh /backup.sh restore 2026-12-27-020000.dump
docker compose start app
```

The database from before is kept under another name, which the command prints. `docker compose exec backup sh /backup.sh now` makes a backup at once, for example before an update.

## Put the chat on a website

1. In the dashboard, make a project and add the website's address to its allowed websites, such as `https://example.com`. Add `https://www.example.com` too if the site uses it.
2. Import the website, or add and publish some entries by hand. Try questions on the test page.
3. Copy the script tag from the project page and paste it before `</body>`, on every page:

   ```html
   <script async src="https://bot.example.com/widget.js" data-project="pk_..."></script>
   ```

The key is public. It only works on the allowed websites, and it is the same tag for plain HTML, Laravel, React and Next.js. `widget/samples` has an example of each.

A button on the website can open the chat, with or without a question:

```html
<button onclick="SiteAnswers.open({ question: 'What services do you offer?' })">Our services</button>
```

It can also start an action. Use the number at the end of the action's address in the dashboard:

```html
<button onclick="SiteAnswers.open({ action: 3 })">Book a call</button>
```

If the website sends a Content Security Policy, add the bot's address to `script-src` and `connect-src`. A picture from a web address also needs that address in `img-src`, and an uploaded one needs `data:` there. Browsers keep the widget for an hour, so an update of the app can take that long to reach visitors. Changes to the look and the answers show at once.

## Import a website

Add the address of the sitemap under Sources, save it, and press "Import now". Each page becomes an entry from its title and description, and so does each question in the page's `FAQPage` structured data. A website of 327 pages took 49 seconds.

- The import runs again every night at 3:00, in the server's time (UTC in Docker). It updates what changed, adds what is new and archives what is gone.
- An entry that someone changed by hand is left alone from then on. Adding example questions to it does not count, and they stay.
- A page that fails is listed with the reason, and its entries stay as they are.
- If more than 30% of the entries would be archived, nothing changes until someone agrees.
- An entry that was deleted for good comes back at the next import. Archive it to keep it out.
- It reads https pages of the project's allowed websites only, up to 2 MB each.

## Let visitors send a request

Make one under Actions: the words that start it, the details to ask for, and what happens at the end. It can email the details, send them to an API and show a link such as a calendar, or a mix.

- Emails need the `SMTP_` settings in `.env`, and an address under "Send requests to" in the project.
- For Payload's form builder, send to `https://example.com/api/form-submissions`, choose it as the receiver and give the ID of the form. The short names of the details have to match the names in the form.
- For Laravel, send to a route in `routes/api.php`. Web routes refuse requests without a CSRF token.
- Secret headers are encrypted with `ENCRYPTION_KEY` and not shown again. Keep a copy of that key.
- A calendar link can carry what the visitor said: `https://cal.com/me/call?name={{name}}&email={{email}}`.
- "Send a test" sends made-up details to the real addresses.

Every request is saved under Requests before it is sent. If sending fails, it is tried five times in about an hour, and then waits for someone to press "Send again".

An install from before this version needs an `ENCRYPTION_KEY` in `.env` before it is updated.

## See what the bot missed

Missed questions lists what visitors asked without getting an answer, and answers they marked as not helpful. "do you do seo" and "do u do SEO?" count as one question. Email addresses and phone numbers are hidden.

Open one and choose the entry that answers it, or make a new one with the plus button. The question is added to the entry's examples, and from then on the bot answers it. Set the status to Dismissed for what the bot does not have to answer.

The project page shows numbers for each of the last eight weeks: conversations, answered, "did you mean", missed and requests sent.

## When someone asks you to delete their details

1. Search for their email address, phone number or name under Requests, and again under Conversations. Look under Trash in both lists too.
2. Delete what you find for good. Only an admin can. A request takes the name and email that its conversation remembers with it, but not what was typed in the chat, so delete the conversation as well.
3. The backups still hold the details, until you remove those files. What a request sent by email or to another system has to be deleted there.

Missed questions hide email addresses and phone numbers, but not names.

## Let Claude write the entries

Claude Code and Claude Cowork can write entries and test them, go through missed questions, and start imports. They write drafts. They never see requests or conversations.

```
claude mcp add --transport http site-answers https://bot.example.com/mcp
claude mcp login site-answers
```

In Claude Cowork, add the same address as a connector. It needs a public https address. Either way a page opens where you sign in to the dashboard and choose whether the app may publish, and whether it gets full access: also requests, conversations, actions, sources and project settings. Both are off at first. You can change that later, or sign the app out, under Claude connections.

The skill in `skills/site-answers-content` teaches Claude how to write a good entry. For Claude Code, copy that folder to `~/.claude/skills/`. For Claude Cowork, zip it and upload it as a skill. Then ask, for example: "go through this week's missed questions for my-site".

## Work on it

You need Node 22.23.5 or newer, pnpm 12 and a Postgres 17.

```
docker run -d --name site-answers-dev -p 127.0.0.1:54339:5432 -e POSTGRES_USER=dev -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=dev postgres:17-alpine
docker exec site-answers-dev createdb -U dev site_answers_test
pnpm install
pnpm migrate
pnpm seed
pnpm dev
```

Set `DATABASE_URL=postgres://dev:dev@127.0.0.1:54339/dev` and `PUBLIC_URL=http://localhost:3000` in `.env` first. `pnpm seed` adds two demo projects and prints the sign-ins it made. `pnpm seed:website` adds abdulkadersafi.com as a project with its real content and about 150 test questions.

- `pnpm test` runs everything. The database tests empty their own database, whose name must end in `_test`.
- `pnpm build && pnpm test:widget` tries the widget in Chrome, Firefox and Safari, on four sample websites. The first time, run `pnpm exec playwright install`. It makes its own database, `site_answers_widget_test`.
- `tests/load.ts` sends 10 messages a second to projects with 3,000 entries. The file says how to run it. `tests/memory.ts` shows how much memory a large project takes.
- `pnpm report` shows how well the engine answers the question sets.
- After changing a collection: `pnpm generate:types`, then `pnpm payload migrate:create <name>`, and commit both.

## Where things are

- `docs/spec/06-build-spec.md`: what is being built. Start here.
- `docs/site-answers-todo`: one markdown card per task, read with mdk.
- `src/`: the app. The engine is in `src/engine`.
- `widget/`: the chat widget and the sample websites.
- `skills/`: the skill for Claude.
- `tests/questions/`: the question sets that measure the answers.
