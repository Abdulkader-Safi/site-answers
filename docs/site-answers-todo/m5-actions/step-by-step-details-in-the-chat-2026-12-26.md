---
id: "step-by-step-details-in-the-chat-2026-12-26"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-26T19:44:25.000Z"
modified: "2026-12-27T09:00:33.000Z"
labels: ["m5", "widget", "engine"]
order: 28
---

# Step-by-step details in the chat

One field at a time, then a summary to confirm.

## To do

- [x] Text, long text, email, phone, choice, date and time
- [x] Cancel and back
- [x] Privacy text on every summary
- [x] A question in the middle is answered, then the action continues
- [x] Remembered name offered
- [x] Details never stored in messages
- [x] 5 submissions an hour per IP and a hidden-field check
- [x] Details typed during an action are stored as "[detail]" in the messages

## Covers

FR-ACT-03, FR-ACT-06 to FR-ACT-09, NFR-05. Acceptance text is in `docs/spec/06-build-spec.md`, section 9.

## Done

The chat asks for one detail at a time, shows a summary with the privacy text, and saves the request only after a yes. Checked in Chrome, Firefox, Safari and at iPhone size, with the accessibility check on each new screen. Details are kept out of the messages and the log. Five requests an hour for each visitor, 100 for a project.
