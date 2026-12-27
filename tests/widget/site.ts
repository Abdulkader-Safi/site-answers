import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { buildSync } from 'esbuild'

import { BOT, KEY_A, KEY_B, KEY_C, NOT_ALLOWED, SITE_A, SITE_B, SITE_C } from './env'

const react = buildSync({ entryPoints: ['widget/samples/react/main.tsx'], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } })

/** Serves the sample pages as separate websites, each with the tag of a project. */
const samples = path.resolve('widget/samples')
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript' }

for (const [site, key] of [[SITE_A, KEY_A], [SITE_B, KEY_B], [NOT_ALLOWED, KEY_A], [SITE_C, KEY_C]]) {
  createServer((request, response) => {
    if (request.url === '/react/main.js') return response.writeHead(200, { 'Content-Type': types['.js'] }).end(react.outputFiles[0].text)
    const file = path.join(samples, path.normalize(new URL(request.url ?? '/', site).pathname))
    try {
      if (!file.startsWith(samples)) throw new Error()
      let text = readFileSync(file, 'utf8').replaceAll('%BOT%', BOT).replaceAll('%KEY%', key)
      const style = text.match(/<style>(.*?)<\/style>/s)?.[1] ?? ''
      text = text.replace('%STYLE%', createHash('sha256').update(style).digest('base64'))
      response.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'text/plain' }).end(text)
    } catch {
      response.writeHead(404).end('Not found')
    }
  }).listen(Number(new URL(site).port))
}
