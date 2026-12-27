---
id: "payload-mcp-plugin-with-oauth-2026-12-27"
status: "done"
priority: "high"
assignee: "claude"
dueDate: null
created: "2026-12-27T12:20:00.000Z"
modified: "2026-12-27T12:35:00.000Z"
labels: ["m8", "mcp"]
order: 61
---

# Payload's MCP plugin with our sign-in

Safi's choice of 27 December: no MCP server of our own. `@payloadcms/plugin-mcp` gives the tools, our OAuth stays the way to sign in, and the skill explains how to use it.

## To do

- [x] Spec 03 to 06 say so
- [x] The plugin answers at `/mcp`, and only for a token of our sign-in. Its own API keys are off
- [x] Claude's changes are saved as drafts, whatever it asks for. Publishing and archiving what visitors see needs the right
- [x] Publishing sends the whole draft, and never the old text
- [x] Nothing of another project, of requests or of conversations comes out
- [x] Two small tools inside the plugin: test a question, run an import
- [x] Our own server and its packages are gone
- [x] All tests pass, and the memory in Docker is measured

## Done

- The rules for drafts, publishing and archiving are in `src/mcp/rules.ts`, as a hook of the entries collection. A call that asks for `draft: false` still gives a draft, and a change of many entries at once is refused.
- `/mcp` checks our token first, then hands the call to Payload. The table `payload_mcp_api_keys` always comes with the plugin. It has no key fields, and nobody can open it.
- Different from before: replies are longer, one entry is made for each call, a list of questions is replaced as a whole, and nothing reports clashing questions after a write. The skill covers these.
- `payload-mcp-oauth` by BrainWeb was looked at. It adds sign-in to the same plugin, which we already had.
- With 20 projects of 5,000 entries the app used 1.10 GiB at most, inside its 1.5 GiB. That is the same as before.
- The plugin installs MCP SDK 1.32.0, while its own `mcp-handler` asks for 1.26.0. pnpm warns about it. All tests go through that pair.
