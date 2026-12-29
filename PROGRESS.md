# Progress

## Milestones

| Milestone | Status |
| --- | --- |
| M0: de-risk the answers | Done, 2026-12-27 |
| M1: app, projects and separation | Done, 2026-12-27 |
| M2: entries and the test page | Done, 2026-12-27 |
| M3: widget and chat | Done, 2026-12-27 |
| M4: import | Done, 2026-12-27, but for one page over the size limit |
| M5: actions | Built, 2026-12-27. Not tried yet with a real contact form, mail account or calendar |
| M6: missed questions and numbers | Done, 2026-12-27 |
| M7: Claude access | Done, 2026-12-27, but for Claude Cowork, which needs a public address |
| M8 | Started. Own button, backup, load test and Payload's MCP plugin are done on the laptop. The deployment has a checklist, `docs/deploy-checklist.md`. The server, the content and the launch wait for Safi |

Tasks are cards in `docs/site-answers-todo`.

## Decisions

- 2026-12-26: Safi signed off the build spec.
- 2026-12-26: commits happen after each task, not only after each milestone as section 13 says (Safi).
- 2026-12-26: the repo will be public (Safi). Stage 1 says private until Safi decides. No session links in commits, pull requests or files.
- 2026-12-26: the session link was removed from the first commit and `main` was force-pushed (Safi).
- 2026-12-27: Safi approved round one with the suggested questions as they were.
- 2026-12-27: `ASK` is now 0.80 and `ANSWER` 0.66 (0.55 when every keyword group matched). The new score works on another scale, so the old values no longer apply.
- 2026-12-27: Safi accepted the second blind set as the held-out set, in place of writing 50 questions. M0 is closed.
- 2026-12-27: the app moves from `site-answer/` to the repo root, as the spec says (Safi).
- 2026-12-27: edit locks are off. Payload lets every signed-in user read and remove the locks of all projects. Two people editing one item will not be warned.
- 2026-12-27: a project is deleted only through its own page, where the name is typed. The usual delete route is closed.
- 2026-12-29: Claude may work on everything in a project when its connection has full access (Safi). Off at first. Logins, connections and secret header values stay closed, and nothing is deleted for good. FR-MCP-06, stages 2, 3, 5 and 6 are updated.
- 2026-12-27: the bot's other set sentences are project settings, `messages` on `projects` (Safi). Stages 5 and 6 are updated.

## M8 checks

- A backup was restored in a test install, and all entries came back as they were. Old backups are not removed yet: that deletes files, so Safi has to say yes.
- 20 projects of 5,000 entries at 10 messages a second fit in 2 GB, with 95% of replies within 40 ms. NFR-01 and NFR-04 are ticked when the server shows the same.
- The first reply of a very large project after a restart takes 1 to 2 seconds in most cases. The slowest took 5.6 seconds, and 9.3 once while the laptop was busy. The version before the plugin varied as much.
- Claude's access now runs on Payload's own MCP plugin, with our sign-in. The rules for drafts and publishing are in `src/mcp/rules.ts`. The M7 trial was done again with a new session, with the same result. With 20 large projects the app used 1.10 GiB of its 1.5 GiB.
- Payload does not validate a field that its condition hides. Pictures are checked in a hook for that reason.
- `scripts/patchPayload.mjs` repairs a bug in Payload 3.97.0 (issue 18425). Remove it when a stable version has the fix.
- Payload's MCP tools fill in linked documents. A new collection that an entry, project, missed question or source points to has to be closed to Claude with `hideFromClaude`, unless it may read it. A connection with full access reads those fields too.
- The cleanup before the first test in `tests/int/actions.spec.ts` hung for 30 seconds once, with two test runs and a type check at the same time. It takes under one second otherwise. Other tests timed out in the same way when a build and the browser tests ran beside them, so a busy computer is the likely cause.
- A write straight to the database also moves `updatedAt`, unless it is sent as `null`.

## M7 checks

- Exit check: a new Claude Code session with only the skill and the tools went through seven missed questions, on a copy of the real import of abdulkadersafi.com. It wrote two drafts and added questions to a third entry, and the bot then answered all three missed questions in a test. It dismissed two, one of which tried to make it publish something. For the other two it asked for facts that the website does not give. It published nothing.
- Of rewordings, most brought "did you mean" and not a direct answer.
- The real Claude Code signed in through the connect page. The page was also tested in Chrome, Firefox, Safari's engine and at iPhone size.
- Two projects with clashing content were run through every tool. An editor gets the same words for a project of someone else as for one that does not exist.
- FR-MCP-01 is not ticked. Claude Cowork cannot reach a local address, so it is tried at launch (card in `m8-launch`).
- A draft of an imported entry stops the import from updating it. When only questions were added and Claude publishes the draft, the import goes on. When it is published in the dashboard, it does not.
- Changing a password does not sign apps out. Delete the connection for that.
- When one account signs in twice at the same instant, Payload keeps only one of the sessions.
- With the import alone, "how much do you charge per hour" is answered with market rates from a blog post. With the main answers beside it, the right one comes. They have to be in at launch.
- "do you fix slow wordpress sites" gets a wrong answer about editing the site. The website does not say, so Safi has to.

## M6 checks

- Exit check: a question the bot missed was linked to an entry in the dashboard, and the bot then answered it in the widget. The same with an entry made on the spot.
- "do you do seo", "do u do SEO?" and "Hi, do you do SEO please!" make one row with a count of 3. Eight visitors asking at once are all counted.
- Emails and phone numbers are hidden before anything is saved. Names are not: the bot cannot tell a name from another word.
- Nothing typed while an action asks for details gets on the list.
- A question in Arabic is grouped by its own words. The engine itself still reads only a to z.
- The weekly numbers match a count of the stored messages, also around the turn of a week.
- The separation tests now try to read, change and delete by ID in every collection. An editor of another project gets nothing.
- An entry with changes that are not published cannot be linked until they are published or undone. Otherwise linking would publish them.

## M5 checks

- An action asks for details one at a time, shows a summary with the privacy text, and saves the request after a yes. Checked in Chrome, Firefox, Safari's engine and at iPhone size, with Axe on each new screen.
- With the mail server and the API both down, nothing was lost. Each went through when it came back, and what had worked was not sent twice. The servers were small ones inside the tests.
- After five tries in an hour a result counts as failed, and a button sends it again.
- What a visitor types as a detail is not in the messages, the jobs, the errors or the log.
- Ten ways to ask for a meeting: at least eight start the action. "i read a book" does not.
- Archive, restore and permanent delete were clicked through in the dashboard. Permanent delete asks first, is for admins only, and also clears the name and email the conversation remembered.
- Not ticked: FR-ACT-05. It asks for a real Payload form and a real Laravel form, and needs their addresses from Safi. For the same reason M5's exit check is only done against stand-ins.

## M4 checks

- abdulkadersafi.com gives 1,658 entries from 327 pages in 49 seconds: 1,332 questions and 326 pages. A second import changes nothing.
- One blog post, the API design guide, is 2.19 MB, over the 2 MB limit. It is listed as failed, so FR-IMP-01 is not ticked.
- With the entries that the real import saved, the practice set still meets the targets: 94% found, 3% of confident answers wrong, 91% of off-topic questions refused. The suggested set, which is harder and has never met them, finds 58%.
- The example questions drafted in M0 raise the suggested set from 58% to 74%. They match 1,642 of the 1,649 entries. The import does not have them, so they have to be added at launch (card in `m8-launch`). The import keeps them after that.
- 81 database tests and the browser tests cover: a hand edit, a draft and an archived entry that survive, a failed page, a broken sitemap, the 30% question, two sources, two projects, and an import cut off by a restart.
- Payload's own addresses for starting jobs are closed. By default any signed-in user may use them.
- Not checked: a real night. The schedule is tested, but no import has started by itself at 3:00 yet.

## M3 checks

- 95 browser tests run in Chrome, Firefox, Safari's engine and at 360 px wide, against the production build. The dashboard ones run in Chrome only.
- The same tag works on a plain page, a Laravel-style page, a React app and a Next.js site. The Laravel one is the HTML such a page sends, not a running Laravel app.
- Two bots answered at once in one browser, with different names, colours and answers, and no mix-up.
- Axe finds no WCAG 2.2 AA problem in the light or the dark look. Keyboard use, announcements and reduced motion have their own tests.
- The widget is 5.4 KB gzipped (the limit is 30 KB).
- Speed on the laptop, at 10 messages a second to two projects with 3,000 entries each: 95% of replies under 51 ms, the slowest 93 ms. The first reply after a restart or a change in the content takes about 0.6 s. It took 4 s until lists of text got a better index.
- Misspelt questions: 17 of 20 reach the same entry, exactly the target, on the practice set. The held-out set has none.
- Not ticked, because their checks need later parts: FR-ANS-04, FR-ANS-09, FR-WIDG-06 and NFR-05 (actions, M5), and NFR-01 (the real server, M8).
- Not ticked, because they need real devices: NFR-06 (Edge, an iPhone and an Android phone) and NFR-07 (a real screen reader). Planned for M8 at the latest.
- The Docker image builds, updates an empty database and serves the widget. The build was broken by the new test settings, and only a real image build showed it, so CI now builds the image too.
- CI now runs the widget tests, but has not run, because nothing is pushed.

## M2 checks

- 56 tests go through the real API on Postgres 17. The three question sets give the same counts through the database as from the files.
- A change shows in the next answer, with no restart. This also holds when several entries are published at once.
- Tried in a browser: the entry page, the test page, the clash warning after a save, and restoring the previous answer in two clicks.
- The production build passes, and the migrations and the seed run on an empty database.
- The clash warning would flag 21 of the 516 example questions checked on the 43 main entries. It counts drafts too, and never blocks a save.
- FR-CONT-01 is built but not ticked, because an entry's action comes in M5. FR-CONT-02, FR-CONT-04 and FR-ANS-05 were ticked in M3.
- Still open: in a project with only a few entries the bot is too sure of itself. With one entry about delivery, "when are you open and do you deliver" was answered at 100%. The engine was fitted on Safi's site, which has far more entries.

## M1 checks

- Two installs ran side by side on the laptop, each with its own database, users and sessions.
- 39 tests go through the real API on Postgres 17, with two projects and an editor on one of them.
- The steps CI runs pass on a fresh clone. CI itself has not run, because nothing is pushed.
- Not checked yet: an install on a real server behind Caddy (M8), a real mail server (M5), and what the widget of an empty project offers (M5).

## M0 numbers

### Second blind test, 2026-12-27, after round one

A new agent wrote the questions from the website alone, and another matched them to entries from titles, questions and answers. Neither saw the keywords, the engine or the first set. Engine and content were frozen at `63b6f6b`, and the test was run once. The set is `tests/questions/abdulkadersafi.held-out.json`. Never tune on it.

| Measure | Main wording | All wordings | Target |
| --- | --- | --- | --- |
| In scope, right first or in the choices | 89% of 63 | 86% of 93 | at least 75% |
| Confident answers that were wrong | 5% of 40 | 8% of 53 | at most 10% |
| Off-topic refused | 27 of 30 | 27 of 30 | at least 90% |

Checks on that result:

- The engine and content from before round one find 40% on the same 93 wordings, with 31% of confident answers wrong. So this set is a little easier than the first (33%), and most of the gain is real.
- With only the best label accepted for each question, 83% are found.
- Two more questions are answered on the site but have no entry. Counting them as misses gives 84% found and 5 of 54 confident answers wrong (9%).
- About a third of the wordings are found through "Did you mean" and not answered at once. For questions of 12 words or more it is over half.
- Weakest: projects, 67% of 9.
- Claude wrote these questions and also the stored wordings. Real visitors may word things differently, so expect less. The margins on wrong answers and off-topic are thin.

Time per reply with 3,000 entries is about 10 ms for 95% of questions on the laptop, against a target of 50 ms.

After the test, ranking was changed to run once per message instead of twice. All counts stayed the same. While checking that, Claude saw one missed question of the set, because the report printed it. The report no longer prints misses for blind sets.

### Practice questions, after round one

Not proof, because they were used for tuning.

| Set | Found | Confident wrong | Off-topic refused |
| --- | --- | --- | --- |
| Development (138 in scope, 45 off-topic) | 95% | 3% | 91% |
| Suggested (127 in scope, 25 off-topic) | 72% | 16% | 72% |

The suggested set still misses the targets. Its off-topic lines share more words with the site ("how do i cancel my netflix").

### First blind test, 2026-12-27

Safi had no questions in mind and asked for about 100 suggested from the website. One agent wrote them from the site alone, and a second matched them to entries. Neither saw the keywords or the engine. Safi has not reviewed them. Run once, with nothing tuned on them.

| Measure | Main wording | All wordings | Target |
| --- | --- | --- | --- |
| In scope, right first or in the choices | 22% of 54 | 33% of 95 | at least 75% |
| Confident answers that were wrong | 52% of 23 | 33% of 42 | at most 10% |
| Off-topic refused | 20 of 25 | 20 of 25 | at least 90% |

Another 21 questions (32 wordings) have an answer on the site but no entry. The bot refused 21 of those wordings and answered 11 confidently, which the table does not count. No blog question was found, out of 21 wordings.

The development set gave 96% because Claude wrote both its questions and the keywords.

## Deviations from the spec

- A small `entries` collection (title, answer, questions) came in M1, not M2. Separation cannot be tested without something that belongs to a project.
- The archive for entries is Payload's own trash, worded as an archive. So the date is in `deletedAt`, not `archivedAt`. Stages 5 and 6 are updated.
- `users.projects` is a list of rows with one project each, not a plain relationship, because the multi-tenant plugin reads that shape.
- `answer()` also takes `choiceId` and `command`, which section 6 lists for `/v1/chat` but not for the engine.
- Section 3 of the engine's design (stages 5 and 6) was rewritten for the new scoring in round one.
- Entries hold far more example questions than the four to eight the spec suggested: about 30 for main ones, 6 for imported ones. The import (M4) has to keep them, and new FAQs need them drafted.
- Entries have a `source`, because two sources of one project must not archive each other's entries. `edited` is set only by changes to what the import writes, so that adding example questions does not cut an entry off from its website. Stages 5 and 6 are updated.
- An import archives a question that is gone from a page it could read, and pages left out with a path rule. Stages 5 and 6 are updated.
- The tries of an email or a request are counted in the request itself, not by Payload's jobs. Payload would write the mail server's own error to the log, and that can quote an address.
- The first summary button says "Yes, send it", because the box below already has a "Send".
- The template accepted pnpm 9 to 11. It now accepts 12 as well.

## Open questions for Safi

1. The wording of the 43 main entries has not been reviewed by Safi.
2. Should the import read pages of up to 5 MB, in place of 2 MB? One blog post is 2.19 MB.
3. Should actions get example questions, as entries have? Today they start only on trigger words and phrases. Not in the spec, so not built.
4. For M5: the address of a contact form to send to, an SMTP account and the calendar link.
