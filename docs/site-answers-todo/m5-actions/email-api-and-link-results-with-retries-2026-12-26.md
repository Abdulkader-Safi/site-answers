---
id: "email-api-and-link-results-with-retries-2026-12-26"
status: "in-progress"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T09:00:34.000Z"
labels: ["m5", "jobs"]
order: 29
---

# Email, API and link results with retries

Save first, then one job per delivery, five tries over about an hour.

> [!warning]
> Needs the contact form address, SMTP account and calendar link from Safi.

## To do

- [ ] Email with safe headers and `Reply-To`
- [ ] API with mapping, presets and `Idempotency-Key`
- [ ] Encrypted, write-only secret headers
- [ ] Link with `{{name}}` and `{{email}}`
- [ ] Send test and resend buttons
- [ ] Mail server and API down: nothing lost

## Covers

FR-ACT-04, FR-ACT-05, FR-ACT-06, FR-ACT-10. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.
