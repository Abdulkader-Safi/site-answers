---
id: "own-button-image-and-text-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T11:00:00.000Z"
modified: "2026-12-27T10:58:26.000Z"
labels: ["m8", "widget"]
order: 57
---

# Own image and text on the chat button

Safi asked for more choice in the button: upload an SVG or image, and show an icon, a text, or both.

- [x] Upload an image or SVG for the button, and for the bot's picture
- [x] The button shows the icon, the icon and a text, or only a text
- [x] The preview shows the button while it is being changed
- [x] An uploaded file can never run code, and a large photo is made small

## Covers

FR-PROJ-04, FR-PROJ-06.

## Done

The picture is kept in the project as text, so there are no files to store. A photo is made about 128 pixels small in the browser before it is saved. An SVG that tries to run code was tested: it is only drawn. The same upload works for the bot's picture.
