# Site Answers

A self-hosted chatbot with no LLM. One app serves many websites, each site adds one script tag, and the bot answers only from that site's content. Based on the design of [PyBot](https://github.com/huggingface/pybot), rebuilt with Next.js and Payload.

Status, 2026-12-27: the answer engine and the projects are built. The chat widget is not, so there is nothing to put on a website yet. See `PROGRESS.md` for where things stand.

## Install on a server

You need Docker with Compose, and Caddy for the web address.

1. Get the code: `git clone <this repository> my-bot && cd my-bot`
2. Copy the settings: `cp .env.example .env`
3. Fill in `.env`: a name, a free port, the web address, a password and a secret. The file says how to make the last two.
4. Start it: `docker compose up -d --build --wait`
5. Add the address to your Caddyfile, with the same port, and reload Caddy:

   ```
   bot.example.com {
     reverse_proxy 127.0.0.1:3000
   }
   ```

6. Open the address straight away and make the first account. It is the admin, and until it exists anyone who finds the page can make it.

For a second install on the same server, clone into another folder and give it its own `COMPOSE_PROJECT_NAME`, `APP_PORT` and `PUBLIC_URL`. Each has its own database.

To update: `git pull && docker compose up -d --build --wait`. Database changes run by themselves when the app starts. `/healthz` gives 200 when the app and its database work.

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

Set `DATABASE_URL=postgres://dev:dev@127.0.0.1:54339/dev` in `.env` first. `pnpm seed` adds two demo projects and prints the sign-ins it made.

- `pnpm test` runs everything. The database tests empty their own database, whose name must end in `_test`.
- `pnpm report` shows how well the engine answers the question sets.
- After changing a collection: `pnpm generate:types`, then `pnpm payload migrate:create <name>`, and commit both.

## Where things are

- `docs/spec/06-build-spec.md`: what is being built. Start here.
- `docs/site-answers-todo`: one markdown card per task, read with mdk.
- `src/`: the app. The engine is in `src/engine`.
- `tests/questions/`: the question sets that measure the answers.
