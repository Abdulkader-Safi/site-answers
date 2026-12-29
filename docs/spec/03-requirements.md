# Functional requirements

Status: signed off 2026-12-26

Requirements say what the product must do, not how. Tech choices are in Stage 4.

"Entry" means one question-and-answer item. "In-scope" means a question the project has a published entry for.

## Core features (MVP)

### Projects

- **FR-PROJ-01 [Must]** An admin can create several projects in one running app, each with its own entries, actions, settings, conversations and submissions.
  _Acceptance:_ given projects A and B exist, when an entry is added to A, then it appears only in A's lists.
- **FR-PROJ-02 [Must]** The bot answers only from the project that the widget on the page belongs to.
  _Acceptance:_ given both projects have a different answer to "what services do you offer", when it is asked on each site, then each returns its own answer. An automated test runs this for every read path, including suggestions.
- **FR-PROJ-03 [Must]** Each project has a list of allowed website addresses, and the widget works only on those.
  _Acceptance:_ given `binafold.com` is not allowed for project A, when A's script tag is placed there, then the widget does not open and the API refuses the browser's request.
- **FR-PROJ-04 [Must]** Each project has its own bot: name, window title, short line under the title, picture, greeting, "I don't know" text and default notification emails.
  _Acceptance:_ the bot is "Safi" on abdulkadersafi.com and has another name on Binafold, from the same install.
- **FR-PROJ-06 [Must]** Each project can style its chat window in the dashboard: accent colour, background and text colours, message bubble colours, border radius, font, window size and position. The button shows an icon, a text or both, and the icon can be an uploaded image or SVG. A live preview shows the result before saving.
  _Acceptance:_ changing the accent colour and the radius shows in the preview at once, and on the website at the next page load, with no change to the website. The dashboard warns when text and background are too close in contrast.
- **FR-PROJ-05 [Must]** A project can be paused.
  _Acceptance:_ when paused, the widget disappears from the site and the API returns no answers.

### Embedded widget

- **FR-WIDG-01 [Must]** The widget is added with one script tag carrying a public project key. Nothing else is installed on the website.
  _Acceptance:_ the same tag works on a Next.js site without Payload, a React single-page app, a Laravel page and a plain HTML file.
- **FR-WIDG-02 [Must]** The widget and the host page do not change each other's styles.
  _Acceptance:_ on a page with aggressive CSS (`* { font-size: 40px !important }`) the widget looks normal, and the page looks the same with and without the widget.
- **FR-WIDG-03 [Must]** The conversation stays while the visitor moves between pages on the same site.
  _Acceptance:_ ask a question, go to another page by full reload and by client-side navigation, and the messages are still there.
- **FR-WIDG-04 [Must]** If the bot server is down or slow, the website is not affected.
  _Acceptance:_ with the server stopped, the page loads normally with no visible error and no chat button.
- **FR-WIDG-05 [Must]** Answers can show bold text, lists and links. They can never run code on the host site.
  _Acceptance:_ an entry containing `<img onerror=...>` and a `javascript:` link displays as harmless text.
- **FR-WIDG-06 [Should]** The website can open the chat from its own buttons, optionally with a question or an action.
  _Acceptance:_ a "Book a call" button on the page opens the chat on the booking action.
- **FR-WIDG-07 [Should]** The visitor can start a new chat. The old one stays in the dashboard.
  _Acceptance:_ ask a question and press "New chat". The window shows only the greeting, the next question starts another conversation, and both are in the dashboard.
- **FR-WIDG-08 [Should]** The visitor can make the chat window larger or smaller, between a smallest and a largest size. On a phone it fills the screen.
  _Acceptance:_ drag the corner, use the arrow keys, or press the corner once. The window stops at both limits, never leaves the screen, and has the same size on the next page.

### Answering

- **FR-ANS-01 [Must]** The bot finds the entry that fits a question by meaning-bearing words, not exact wording, and replies with that entry's answer and link.
  _Acceptance:_ on the project's held-out question set, at least 75% of in-scope questions return the right entry as the answer or among the suggestions.
- **FR-ANS-02 [Must]** It copes with typos, missing punctuation, lowercase and chat spelling ("wat servises do u offer").
  _Acceptance:_ the misspelt version of 20 test questions reaches the same entry as the clean version for at least 17.
- **FR-ANS-03 [Must]** When it is unsure between entries, it asks "Did you mean" with up to three choices instead of guessing.
  _Acceptance:_ a question that fits two entries about equally returns choices, and tapping one shows that answer.
- **FR-ANS-04 [Must]** When nothing fits, it says it does not know, and offers suggested questions and the project's contact action.
  _Acceptance:_ at least 90% of 20 off-topic questions ("how do i roast a chicken") get this reply.
- **FR-ANS-05 [Must]** It never sends text that is not in a published entry, an action or the project's settings.
  _Acceptance:_ every bot message in the log carries the ID of the item it came from.
- **FR-ANS-06 [Must]** Greetings, thanks, goodbye, "are you a bot" and "how can you help me" get short set replies that each project can edit.
  _Acceptance:_ "hi", "thanks" and "are you human" each return their reply, and the last one says it is automated.
- **FR-ANS-07 [Should]** A short follow-up is read with the subject of the last answer.
  _Acceptance:_ after the websites answer, "how much" returns the website price entry when one exists.
- **FR-ANS-09 [Should]** The bot remembers what the visitor said in this conversation, such as their name or email, and does not ask for it twice.
  _Acceptance:_ after "hi, i'm Sam", the booking action offers "Sam" as the name to confirm.

### Suggested questions

- **FR-SUGG-01 [Must]** The opening screen shows up to four suggested questions chosen per project.
  _Acceptance:_ the owner changes them in the dashboard and the widget shows the new ones.
- **FR-SUGG-02 [Must]** After an answer, the bot shows up to three next questions or actions.
  _Acceptance:_ the entry's chosen suggestions appear. If it has none, published entries on the same topic are used.

### Actions

An action is something the bot does when a visitor wants more than an answer: book a meeting, start a project, contact.

- **FR-ACT-01 [Must]** The owner creates actions per project in the dashboard: a name, what triggers it, what it asks for, and what happens at the end.
  _Acceptance:_ a new "Start a project" action works on the website with no code change or restart.
- **FR-ACT-02 [Must]** Triggers work the way PyBot matches: groups of words where one from each group must appear, exact phrases, words that block it, and a priority. A suggested question or a page button can start an action too.
  _Acceptance:_ with the groups "book, schedule, arrange" and "meeting, call, zoom", "can we schedule a zoom" starts the action and "i read a book" does not. Ten phrasings of a booking request start it in at least eight cases.
- **FR-ACT-03 [Must]** An action can ask for details one at a time. Fields are ordered and of type text, long text, email, phone, choice, or date and time preference. An action can also ask for nothing.
  _Acceptance:_ "sam@" is refused with a clear message, and an action with no fields goes straight to its result.
- **FR-ACT-04 [Must]** The owner picks one or more results for each action:
  - **Send to an API:** post the details to a website's own contact form or another service.
  - **Email:** send the details over SMTP to chosen addresses.
  - **Show a link:** a button to a calendar such as Cal.com, or to any page.

  _Acceptance:_ three actions in one project, one of each kind, all work. An action with email and a link does both.

- **FR-ACT-05 [Must]** For "send to an API", the owner sets the address, headers and how each field maps to the request, and can send a test.
  _Acceptance:_ a request reaches the contact form of a Payload site and of a Laravel site using settings only. Secret headers are never shown again after saving.
- **FR-ACT-06 [Must]** Collected details are shown as a summary to confirm. They are then saved in the dashboard before anything is sent, so a failed email or API call loses nothing.
  _Acceptance:_ with the mail server or the API down, the submission is saved, the failed delivery is marked, and it is retried without repeating the one that worked.
- **FR-ACT-07 [Must]** The visitor can cancel or go back a field at any time.
  _Acceptance:_ "cancel" and a cancel button both end the action and keep the chat open.
- **FR-ACT-08 [Must]** Before details are sent, the visitor sees what they are used for, with a link to the site's privacy page.
  _Acceptance:_ the text and link come from the project's settings and appear on every summary.
- **FR-ACT-09 [Should]** A question asked in the middle of an action is answered, and then the action continues.
  _Acceptance:_ "how much does it cost?" at the phone step gets the price answer, then the phone question again.
- **FR-ACT-10 [Should]** The calendar link can carry the visitor's name and email, so they don't type them twice.
  _Acceptance:_ with the link template set, the calendar page opens with both filled in, where that service supports it.
- **FR-ACT-11 [Should]** The test page shows which action a message would start, and why, without sending anything.
  _Acceptance:_ testing "book a call" shows the action, the matched words and the results that would run.

### Content

- **FR-CONT-01 [Must]** An entry has a title, topic, answer, example questions, keyword groups, words that rule it out, a link, suggested next questions and an optional action to start.
  _Acceptance:_ all of these can be edited in the dashboard with no code change or restart.
- **FR-CONT-02 [Must]** Entries are draft or published. Only published ones are used to answer.
  _Acceptance:_ a draft never appears in a widget reply. Publishing it makes it answerable within 10 seconds.
- **FR-CONT-03 [Must]** Entries keep earlier versions that can be restored.
  _Acceptance:_ after an edit, the previous answer can be restored in two clicks.
- **FR-CONT-04 [Must]** The dashboard has a test page: type a question for a project and see the answer, the score, the matched words and the runners-up.
  _Acceptance:_ the test page and the widget give the same result for the same question. It can include drafts.
- **FR-CONT-05 [Should]** On save, the editor warns when an example question already matches another entry.
  _Acceptance:_ adding "how much is a website" to a second entry names the first one.

### Import

- **FR-IMP-01 [Must]** A project can import from its website's sitemap. Every FAQ published in a page's structured data becomes an entry, and every page becomes a basic entry from its title, description and link.
  _Acceptance:_ an import of abdulkadersafi.com creates at least 1,000 FAQ entries and one entry per blog, project and service page.
- **FR-IMP-02 [Must]** Importing again updates changed entries, adds new ones, and archives entries whose page is gone. It never overwrites an entry a person or Claude has edited.
  _Acceptance:_ edit an imported answer, import again, and the edit is still there.
- **FR-IMP-03 [Must]** Imports run on demand and every night, and show what was added, changed, archived and failed.
  _Acceptance:_ a page that returns an error is listed and does not stop the rest, and its entries are not archived.
- **FR-IMP-04 [Should]** Include and exclude path rules per project.
  _Acceptance:_ excluding `/terms` skips it.

### Missed questions

- **FR-MISS-01 [Must]** Questions the bot could not answer are saved per project and grouped when they are nearly the same, with a count and last date.
  _Acceptance:_ "do you do seo" and "do u do SEO?" show as one row with a count of 2.
- **FR-MISS-02 [Must]** From a missed question, the owner can create an entry, link it to an existing entry, or dismiss it.
  _Acceptance:_ linking adds the question to that entry's examples and closes the row.
- **FR-MISS-03 [Should]** Visitors can mark an answer as helpful or not. "Not helpful" answers show in the same list.
  _Acceptance:_ a thumbs down adds a row with the question and the entry that answered.

### Claude access

- **FR-MCP-01 [Must]** An MCP server lets Claude Code and Claude Cowork list projects, search, read, create, update and archive entries, read missed questions, test a question and run an import.
  _Acceptance:_ from Claude Code, "add an answer about my Rust experience to abdulkadersafi" creates a draft in that project.
- **FR-MCP-02 [Must]** Every MCP call is limited to the projects of the user who connected, and an entry never moves to another project.
  _Acceptance:_ an editor of Binafold gets the same "project not found" for abdulkadersafi as for a project that does not exist.
- **FR-MCP-03 [Must]** Entries written over MCP are saved as drafts, whatever the call asks for. Publishing works only for connections allowed to publish.
  _Acceptance:_ without that permission, publishing is refused.
- **FR-MCP-04 [Must]** The project ships a skill for Claude Code and Claude Cowork that explains how to write a good entry, how to work through missed questions, and how to turn a page into entries.
  _Acceptance:_ in a new session with only the skill and the MCP connected, "go through this week's missed questions" produces drafts that match the missed questions when tested.
- **FR-MCP-05 [Must]** Visitor names, emails, phone numbers and form submissions are not available over MCP, unless the connection has full access.
  _Acceptance:_ no tool returns submissions, and missed questions have emails and phone numbers masked.
- **FR-MCP-06 [Must]** A connection with full access can also read and change project settings, actions and sources, read conversations and requests, set the status of a request, test an action, send a failed request again and read the numbers per week. It is off at first. Logins, connections and secret header values stay closed, and nothing is deleted for good.
  _Acceptance:_ without full access the tools are not listed. With it, an editor of one project still reaches nothing of another.

### Conversations and submissions

- **FR-LOG-01 [Must]** The dashboard lists submissions per project with status new, replied or closed.
  _Acceptance:_ a new request appears at the top as "new".
- **FR-LOG-02 [Must]** Conversations can be read per project, showing which entry gave each answer.
  _Acceptance:_ each bot message links to its entry.
- **FR-LOG-04 [Must]** Conversations and submissions are kept forever by default. The owner can archive them, one or many at a time, and restore them. An admin can also delete one for good.
  _Acceptance:_ nothing is removed by a scheduled job. Archived items leave the normal lists and can be brought back. A permanent delete asks for confirmation and removes the visitor's details.
- **FR-LOG-03 [Should]** Each project shows weekly numbers: conversations, answered, "did you mean", missed, and requests sent.
  _Acceptance:_ the numbers match the conversation records for that week.

## Standard states

- Undo and redo: covered by versions (FR-CONT-03). No live undo, out of scope since entries are short forms.
- **FR-STATE-01 [Must]** Empty states: a new project shows what to do first (import, add entry, copy script tag).
  _Acceptance:_ a project with no entries shows those three steps, and its widget offers only the contact action, if one is set.
- **FR-STATE-02 [Must]** Loading and errors in the widget: a typing indicator while waiting, and a retry button if a message fails.
  _Acceptance:_ with the network cut mid-chat, the message stays and can be sent again without being saved twice.
- **FR-STATE-03 [Must]** Confirm before destructive actions: deleting a project requires typing its name and says what goes with it.
  _Acceptance:_ the delete button is disabled until the name matches.
- Autosave: drafts autosave in the dashboard through Payload.
- Search and filter: entries by text, topic, status and origin, through Payload lists.
- Delete and restore: entries, conversations and submissions are archived and can be restored. Permanent delete is for admins (FR-LOG-04).
- Import and export: import is FR-IMP. Export is out of scope, database backups cover it.
- Permissions per role: FR-USER-02.
- Rate limits: NFR-05.
- Notifications: email from actions only.
- Accessibility, mobile and locale: NFR-06 and NFR-07.
- Keyboard: Enter sends, Shift+Enter adds a line, Escape closes the widget.
- Audit log: out of scope, entry versions record who changed what.
- Offline: out of scope, a chat needs the server.
- Settings that persist: project settings are stored, and the widget remembers open or closed for the visit.

## Account and auth

- **FR-USER-01 [Must]** Dashboard users sign in with email and password, and can reset the password by email. There is no public sign-up.
  _Acceptance:_ only an admin can create a user.
- **FR-USER-02 [Must]** Editors see and change only the projects assigned to them.
  _Acceptance:_ an editor who opens another project's entry by its direct address, or through the API, gets "not found".

Visitors have no accounts.

## Data the product handles

- **Project** : a website and its settings. Kept until deleted.
- **Entry** : a question-and-answer item, owned by one project, with versions.
- **Source** : where a project imports from, and the result of each run.
- **Action** : triggers, fields and results, owned by one project.
- **Submission** : a visitor's confirmed request, with personal data. Kept until someone archives or deletes it.
- **Conversation and message** : what was said and which entry answered. Kept until someone archives or deletes it.
- **Missed question** : grouped text and count, with emails and phone numbers masked. Kept until resolved.
- **User** : dashboard login, role, assigned projects.
- **MCP connection** : a token tied to a user, whether it may publish, and whether it has full access.

## Integrations

- **Website sitemaps** : read only, over HTTPS, no login.
- **SMTP server** : outgoing email.
- **Contact form APIs** : outgoing HTTPS requests set per action, with optional secret headers.
- **Claude Code and Claude Cowork** : MCP over HTTPS with sign-in.
- **Calendar link (Cal.com or similar)** : a link the visitor opens. The service handles slots and confirmations.

## Non-functional requirements

- **NFR-01 Performance:** a reply takes under 300 ms at the 95th percentile on the VPS, not counting network, for a project with 3,000 entries. The widget script is under 30 KB gzipped and does not block page loading.
- **NFR-02 Isolation:** no request can return another project's data. Automated tests cover each endpoint and MCP tool with two projects.
- **NFR-03 Privacy:** conversations carry no name or contact detail unless the visitor typed one or sent a request. IP addresses are not stored. Data is kept until archived or deleted by hand, and a person's details can be deleted if they ask. Visitor details go only where the project's actions send them.
- **NFR-04 Scale:** 20 projects, 5,000 entries each, 10 messages a second in total, on a VPS with 2 GB of memory free for this app.
- **NFR-05 Abuse:** limits per visitor and per project on messages and submissions, a 500-character message limit, and a hidden-field check on submissions.
- **NFR-06 Browsers:** the last two versions of Chrome, Safari, Firefox and Edge, including iOS Safari and Android Chrome from 360 px wide.
- **NFR-07 Accessibility:** WCAG 2.2 AA for the widget. Full keyboard use, focus kept inside the open panel, new messages announced to screen readers, reduced motion respected.
- **NFR-08 Recovery:** the database is backed up nightly and a restore has been tested once before launch.
- **NFR-09 Install:** a new server is running from the README with Docker Compose, one `.env` file and one Caddy entry. It runs on any domain or subdomain. Several installs run on one server without clashing, and nothing specific to an install is in the code.

## Out of scope for MVP

- **Any LLM in the visitor's chat** : against the mission.
- **Any language other than English** : decided by Safi.
- **Live chat handover** : actions cover it.
- **Choosing a time slot inside the chat** : the calendar link covers it.
- **WhatsApp, Instagram or other channels** : v2 at the earliest.
- **Billing, plans and public sign-up** : only if it becomes a product.
- **Answering questions across projects** : never, it breaks isolation.
- **Ready-made CRM connections** : "send to an API" covers services that accept a simple request.

---

### Open questions

None. Needed from Safi at setup, not before: the address that receives requests, the SMTP account, and the calendar link.

### Assumptions confirmed

1. **Booking : RESOLVED.** Not fixed in code. Each action's result is chosen in the CMS: API, email, calendar link, or a mix (Safi, 2026-12-26).
2. **Language : RESOLVED.** English only.
3. **Imported entries : RESOLVED.** Live at once. Anything Claude writes starts as a draft.
4. **Claude publishing : RESOLVED.** Off, switched on per connection. Full access works the same way (Safi, 2026-12-29).
5. **Keeping data : RESOLVED.** Forever, until Safi archives it.
6. **Saved copy : RESOLVED.** Details are always saved in the dashboard, wherever an action sends them.
7. **Look : RESOLVED.** Bot name, title, colours, radius and more are set per project in the CMS.

See also `01-product.md`.
