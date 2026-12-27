---
id: "new-chat-and-a-window-to-resize-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T18:50:00.000Z"
modified: "2026-12-27T21:00:00.000Z"
labels: ["m8", "widget"]
order: 70
---

# A new chat, and a chat window that can be resized

Asked for by Safi on 27 December.

- [x] Spec first: stage 03 and 05, then 06
- [x] A visitor can start a new chat. The old one stays in the dashboard
- [x] A visitor can resize the window, between a smallest and a largest width and height. Not on a phone, where the chat fills the screen
- [x] Works with the keyboard and a screen reader, and the size is kept on the next page
- [x] Tests in the four browsers

## Done

- "New chat" (the plus in the header) shows once there is a message. It waits while an answer is on its way.
- The corner of the window changes its size: drag it, use the arrow keys, or press it to switch between the largest and the usual size. From 300 by 400 to 800 by 900 px, and never past the screen.
- The size is kept in the same place as the messages, so it lasts as long as the browser tab.
- The script is 7.4 KB gzipped, from 6.7 KB.
