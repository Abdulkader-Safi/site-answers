# Users and usage

Status: signed off 2026-12-26

## Personas

### Primary: "Nora," the visitor

- **Background:** owns or works for a small business and is looking for someone to build a website, app or system. Arrives from Google or a shared link.
- **What drives them:** wants to know quickly whether this person does the work, has done it before, and how to start.
- **Current workaround:** skims the menu, opens two or three pages, then uses the contact form or leaves.
- **Tech comfort:** uses chat apps all day. Types short, misspelt, lowercase questions.
- **Relationship to bots:** tolerant if it is quick and honest, gone after two useless replies.
- **Devices and environment:** often a phone. English in v1.

### Secondary: "Safi," the owner

- **Background:** software engineer who runs several websites and uses Claude Code and Claude Cowork daily.
- **What drives them:** more leads with less upkeep, on infrastructure they control.
- **Current workaround:** contact forms, plus writing blog FAQs that visitors rarely find.
- **Tech comfort:** full. Runs Docker behind Caddy on a VPS.
- **Relationship to AI:** happy for Claude to write content, not for a model to answer visitors unchecked.

### Third user: Claude, the content editor

Claude Code and Claude Cowork connect over MCP. They need clear tools, small responses and a skill that explains what a good entry looks like. They act for a signed-in user, inside that user's projects.

### Not the target

- Companies that need live agents or ticketing.
- Visitors who expect open conversation, writing help or coding help.

## Roles and permissions

| Role            | Sees                                      | Can do                                                                                      |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| Admin           | Every project                             | Everything: create projects, users, actions, sources and keys                               |
| Editor          | Only assigned projects                    | Edit and publish entries, run imports, read missed questions, conversations and submissions |
| Claude over MCP | The projects of the user who connected it | Read and draft entries. Publish, or work on everything else, only when the connection was allowed to |
| Visitor         | Nothing but the widget                    | Ask questions, submit a form                                                                |

## Jobs to be done

- When **a visitor has a question about services or past work**, they want to **ask it in their own words**, so they can **decide without hunting through pages**.
- When **a visitor is ready to talk**, they want to **leave their details in the chat**, so they can **skip finding a form**.
- When **the bot does not know**, the visitor wants **a straight "I don't know" and another way forward**.
- When **Safi publishes a new post or project**, they want **the bot to pick it up**, so they can **avoid typing it twice**.
- When **visitors ask things the bot missed**, Safi wants to **see them grouped and have Claude draft answers**.
- When **Safi launches another site**, they want to **add a project and paste one script tag**.

## Primary user journey (visitor)

1. **Discovery:** notices the chat button on a page.
2. **Opening:** sees a greeting that says it is an automated assistant, and three or four suggested questions.
3. **First use:** taps a suggestion or types a question, and gets an answer with a link.
4. **Aha moment:** a misspelt, casual question still gets the right answer.
5. **Finish:** taps "Book a meeting", answers a few questions, checks the summary and sends.
6. **Afterwards:** sees a confirmation. Safi gets an email and replies.

## Owner journey

1. Create a project: name, allowed domains, colours, greeting, notification email.
2. Run an import from the site's sitemap. FAQs become entries.
3. Try questions in the test page and fix what misses.
4. Paste the script tag on the site.
5. Each week, ask Claude to go through the missed questions.

## Core loop

**Visitor:** ask -> answer with a link and suggestions -> ask again or send a request.

**Owner:** visitors ask -> misses collect -> Claude drafts entries -> Safi publishes -> fewer misses.

**What pulls the owner back:** the email when a request arrives, and the list of missed questions, which also shows what to blog about.

## Language, accessibility and locale

- English only. PyBot's language handling is English too.
- Widget and dashboard text meet WCAG 2.2 AA. The whole widget works by keyboard and screen reader.
- Dates and times show in the project's own time zone.

---

### Open questions

None.

### Assumptions confirmed

1. **Language : RESOLVED.** English only (Safi, 2026-12-26).
2. **Other logins : RESOLVED.** Yes, the Editor role, limited to assigned projects.

See also `01-product.md`.
