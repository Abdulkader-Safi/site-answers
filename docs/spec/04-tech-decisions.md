# Tech decisions

Status: signed off 2026-12-26

For each decision: what was chosen, what else was considered, and why, traced to a requirement (Stage 3) or the mission.

> **Constraints going in:** Next.js with Payload, its own Docker project and database, no LLM at answer time, embedded by script tag, PyBot as the base (all Safi, 2026-12-26). VPS with Caddy already in use.
> **Changes:** 2026-12-26, a Payload plugin and a build inside the existing CMS were both proposed and rejected by Safi. docs-ask was dropped as a reference because it did not work.

## Overall architecture

- **Choice:** One Next.js app holds the dashboard, the public chat API, the widget file and the MCP server. One Postgres database. Two containers: `app` and `postgres`.
- **Considered:** A Payload plugin (rejected by Safi). PyBot's Python core behind an API (two languages, and the matcher and language code is about 33,000 lines with cooking and health rules mixed in). One app per website (a dashboard and an update for each).
- **Why:** One place to manage every site (FR-PROJ-01) and the least to run (NFR-09).

## Answer engine

- **Choice:** A TypeScript rebuild of PyBot's core, in a folder with no imports from Payload or Next. It keeps PyBot's four stages:

| PyBot                                                                    | Here                                                                                                  |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `bot/understanding/`: what was typed and meant                           | `engine/understand`: clean text, expand chat spelling, fix typos, stem words                          |
| `bot/knowledge/*.py`: facts as `entry(id, key, reply, avoid, bias, ...)` | Entries in the database with the same ideas: keyword groups, answer, avoid words, priority            |
| `bot/modules/*.py`: each module may propose a reply                      | A short list of modules: action in progress, start an action, small talk, entries, follow-up, unknown |
| `bot/modules/arbiter.py`: picks one                                      | `engine/arbiter`: a fixed order plus score thresholds                                                 |
| `bot/memory/`: what was said so far                                      | Conversation state: last entry, name, action progress                                                 |

- **Matching:** PyBot's `find()` rules for entries with keyword groups (a phrase scores 3, a word 2, at least 4 needed, avoid words block a match). For imported entries, keywords are generated from the question and title, rare words count more, and the share of the visitor's question that was covered decides between answer, "did you mean" and "I don't know".
- **Considered:** Porting all of PyBot (most of it is the content and small talk being dropped). PyBot's matcher unchanged. A full-text search engine as the main method.
- **Why:** Tested on 2026-12-26 against all 1,180 public FAQs on abdulkadersafi.com. PyBot's matcher with generated keywords got 16 of 22 right and refused 10 of 10 off-topic questions. With rare-word weighting and coverage it got 20 of 22 and refused 9 of 10. The questions were written by Claude, so this shows the approach works, not the final accuracy. See `references/pybot-matcher-test/` (FR-ANS-01 to FR-ANS-04).
- **Landmines:** With many entries, common words such as "time" or "app" cause false matches, as "what time is it" did in the test. PyBot is Apache-2.0: if code is ported line by line, keep the licence and a notice.

- **Triggers:** Actions use the same matcher as entries. PyBot does it this way: an entry's `key` is a list of word groups (subject, then what is said about it), at least two signals must match, `avoid` words block it, and priority decides between modules. One matcher means one thing to learn in the CMS.

## App framework and dashboard

- **Choice:** Payload 3.97.0 with the Next.js version from its blank template at build time, TypeScript, pnpm. Payload's own admin for lists and forms, with custom views only for the test page, missed questions and project setup.
- **Considered:** A fully custom dashboard as in Almanac (more work, no gain here). Payload 4 (in beta on 2026-12-22 according to the Almanac spec).
- **Why:** Payload gives login, versions, drafts and access rules (FR-CONT-02, FR-CONT-03, FR-USER-01).
- **Landmines:** Next 16.5.3 is the latest on npm, but Almanac runs Payload 3.97.0 on 16.4.6. Use a pair Payload supports and pin exact versions.

## Database

- **Choice:** PostgreSQL 17 through `@payloadcms/db-postgres` 3.97.0. One database, where every row belongs to a project.
- **Considered:** A database per project. Payload connects to one database per running app, so this would mean one app container and one dashboard per website. MongoDB.
- **Why:** Safi asked for several projects in one instance with data kept apart. Project ownership on every row gives that, with one dashboard. Each client gets a separate install from the same image, with its own database (Safi, 2026-12-26).

## Keeping projects apart

- **Choice:** `@payloadcms/plugin-multi-tenant` 3.97.0 with projects as the tenants, plus our own rule: public API, engine, import and MCP code reach data only through a `forProject(projectId)` helper.
- **Considered:** The plugin alone. Access rules written entirely by hand.
- **Why:** The plugin adds the project field, the project switcher and the check on writes by signed-in users. Its docs do not settle whether API reads are filtered, and server code without a user skips its write check ([docs](https://payloadcms.com/docs/plugins/multi-tenant)). The helper and the tests close that gap (FR-PROJ-02, NFR-02).
- **Landmines:** Deleting a tenant deletes its documents by default. That is what FR-STATE-03 warns about.

## Widget

- **Choice:** Plain TypeScript built with esbuild into one `widget.js`, drawn inside a Shadow DOM.
- **Considered:** An iframe (strong separation, but harder to size on phones and to open from page buttons). React (too large for NFR-01).
- **Why:** Works on any stack from one tag (FR-WIDG-01), and styles do not leak (FR-WIDG-02).
- **Landmines:** Sites with a Content Security Policy must allow the bot's address in `script-src` and `connect-src`. Neither abdulkadersafi.com nor binafold.com sent that header on 2026-12-26. Safari can clear site storage after a week without a visit, which is fine for a chat.

## Import

- **Choice:** Read the sitemap, fetch each page, and take the title, description and `FAQPage` structured data.
- **Considered:** Reading each site's Payload API (works only for Payload sites). Reading full page text (long, messy answers).
- **Why:** It works the same for Next.js, Laravel and WordPress. Checked on 2026-12-26: blog and project pages on abdulkadersafi.com and service pages on binafold.com publish `FAQPage` data (FR-IMP-01).
- **Landmines:** A React app with no server rendering has nothing to read. Claude writes those entries over MCP. Not every page has FAQs, for example abdulkadersafi.com/services/automation.

## MCP server

- **Choice:** `@payloadcms/plugin-mcp` 3.97.0 at `/mcp`, with our own OAuth sign-in in place of its API keys. It has two small tools of ours: test a question, and run an import. The skill explains how to use Payload's tools. Sign-in reuses the OAuth code from Almanac (`~/Documents/Safi/MCP/Almanac-MCP/dashboard/src`), but its connect page uses the dashboard session in place of a password form.
- **Considered:** Our own server with `mcp-handler` 2.6.0 and 12 tools, which M7 built. `payload-mcp-oauth` by BrainWeb: OAuth for the same plugin, but our sign-in was already there, with the right to publish for each connection.
- **Why:** Safi chose it on 27 December 2026: less code of our own.
- **Landmines:** The plugin saves straight to the live version unless it is asked for a draft, and can change many entries in one call. So the rules for drafts, publishing and archiving stand in the entries collection, where every tool has to pass. Replies are longer than those of our own tools, and nothing reports clashing questions after a write.

## Background jobs

- **Choice:** Payload's jobs queue with `autoRun` inside the app container: nightly import, and sending emails and API requests with retries.
- **Considered:** A separate worker container (Almanac needs one for long backfills, this does not). n8n (logic outside the repo).
- **Why:** Fewer parts to run (NFR-09). `autoRun` needs a long-running server, which Docker gives ([docs](https://payloadcms.com/docs/jobs-queue/queues)).

## Email

- **Choice:** `@payloadcms/email-nodemailer` 3.97.0 with any SMTP account.
- **Why:** FR-ACT-04, FR-ACT-06. The submission is saved before the email is queued.

## Action results

- **Choice:** Three built-in results: API request, email and link. An API request is an address, method, headers and a JSON or form body with `{{field}}` placeholders, plus a preset for Payload's form builder and a generic JSON preset.
- **Considered:** A plugin system for results (nothing needs it yet). n8n in the middle for everything (still possible, since an n8n webhook is just an address).
- **Why:** Covers what Safi listed, set in the CMS (FR-ACT-04, FR-ACT-05).
- **Landmines:** Laravel web routes reject posts without a CSRF token, so a Laravel site needs an API route for this. Payload's form builder expects the form's ID and a list of field and value pairs, and its create access must allow the request. An API that times out may still have saved the request, so each one carries an `Idempotency-Key` header, which only helps if the receiver uses it.

## Hosting

- **Choice:** Docker Compose on the VPS, Caddy in front for HTTPS, any domain or subdomain, set per install in `.env`. The widget calls the address its own script was loaded from, so a project can also use its own subdomain once DNS and Caddy point it at the install. The Compose project name, port and address come from `.env`, so several installs fit on one server. Clients run the same tagged image, and updating means pulling the new tag and restarting. Nightly `pg_dump` kept for 14 days and copied off the server.
- **Why:** NFR-08, NFR-09.

## Testing

- **Choice:** Vitest for the engine and for isolation tests on a real Postgres. Playwright for the widget on four sample pages: plain HTML, React, Laravel-style server page and Next.js.
- **Why:** The question sets are the measure of quality, so they run on every push.

## Layers that don't apply

Payments: none. File storage: none, answers are text and links. LLM: none.

## Reused from existing work

- PyBot: the engine design. https://github.com/huggingface/pybot
- Almanac: MCP sign-in, Docker, Payload 3 and Next 16 setup, test layout.

## Cost

No new hosting cost if it runs on the existing VPS. No per-message cost. SMTP is whichever account Safi already uses.

## Licensing

Private at first. Payload, Vitest and esbuild are MIT. PyBot, `mcp-handler` and Playwright are Apache-2.0. The Payload plugin is MIT. All are fine for private or commercial use with notices kept.

## Top technical risks

1. **Answers may not be good enough on real questions.** The tests so far used questions written by Claude. Spike M0: build the engine alone, run it on 50 questions Safi writes without looking at the entries, and measure. If it misses the targets, improve keywords and entries before building anything else.
2. **1,180 blog FAQs could drown the answers that sell.** "How much does a website cost" must reach Safi's price entry, not a blog FAQ. Hand-written entries get higher priority than imported ones, and M0 includes these cases.
3. **Data crossing between projects.** Tested with two projects on every endpoint and tool.
4. **Claude Cowork connecting to the MCP server.** Reusing Almanac's sign-in lowers the risk. Test it early in its milestone.

---

### Open questions

None.

### Assumptions confirmed

1. **Database : RESOLVED.** One database per install, holding many projects. A separate install for each client.
2. **Address : RESOLVED.** Not fixed. Set per install or project.

See also `01-product.md`.
