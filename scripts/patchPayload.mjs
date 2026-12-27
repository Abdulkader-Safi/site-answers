/**
 * Repairs Payload's form, until a stable version has the fix of payloadcms/payload issue 18425 (4.0.0-beta.12 has it).
 * When the server answers for an older version of the form, the form counted its newer changes as answered too, so
 * the fields that belong to them never appeared. Now it asks again. `pnpm build` and `pnpm dev` run this first.
 * It is no pnpm patch, because Payload's file is minified: the patch would hold hundreds of kilobytes.
 */
import { readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'

const file = realpathSync('node_modules/@payloadcms/ui/dist/exports/client/index.js')
const changes = [
  ['type:"MERGE_SERVER_STATE",prevStateRef:K,serverState:He', 'type:"MERGE_SERVER_STATE",sentState:ee,prevStateRef:K,serverState:He'],
  ['return r.current=s,s}case"MOVE_ROW"', 'return r.current=e.sentState&&e.sentState!==t?e.sentState:s,s}case"MOVE_ROW"'],
]

let code = readFileSync(file, 'utf8')
const before = code
for (const [from, to] of changes) {
  if (code.includes(to)) continue
  if (code.split(from).length !== 2) {
    throw new Error('Payload changed its form. See if it has the fix of issue 18425: then remove scripts/patchPayload.mjs, or else update it.')
  }
  code = code.replace(from, () => to)
}
if (code !== before) {
  // A new file, because pnpm may share the old one with other projects on this computer.
  writeFileSync(`${file}.new`, code)
  renameSync(`${file}.new`, file)
}
