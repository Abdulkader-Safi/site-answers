---
id: "email-api-and-link-results-with-retries-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T09:06:25.000Z"
labels: ["m5", "jobs"]
order: 29
---

# Email, API and link results with retries

Save first, then one job per delivery, five tries over about an hour.

> [!warning]
> Needs the contact form address, SMTP account and calendar link from Safi.

## To do

- [x] Email with safe headers and `Reply-To`
- [x] API with mapping, presets and `Idempotency-Key`
- [x] Encrypted, write-only secret headers
- [x] Link with `{{name}}` and `{{email}}`
- [x] Send test and resend buttons
- [x] Mail server and API down: nothing lost

## Covers

FR-ACT-04, FR-ACT-05, FR-ACT-06, FR-ACT-10. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

Emails and API requests are sent by a job each, five tries in an hour, then failed with a Send again button. Checked against a mail server and an API on this machine, both down and back up. Not checked yet with a real contact form, mail account or calendar: those have to come from Safi, so FR-ACT-05 stays open.
