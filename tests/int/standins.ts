import { createServer as createHttp } from 'node:http'
import { createServer, type AddressInfo, type Server } from 'node:net'

export type Mail = { from: string; to: string[]; raw: string }

/** A mail server that keeps what it gets. "refuse" makes it turn every recipient away. */
export async function mailServer(port: number) {
  const mails: Mail[] = []
  const state = { refuse: false }
  const server = createServer((socket) => {
    let mail: Mail = { from: '', to: [], raw: '' }
    let reading = false
    let rest = ''
    const say = (line: string) => socket.write(`${line}\r\n`)
    say('220 test')
    socket.on('error', () => {})
    socket.on('data', (chunk) => {
      rest += chunk
      for (let end = rest.indexOf('\r\n'); end >= 0; end = rest.indexOf('\r\n')) {
        const line = rest.slice(0, end)
        rest = rest.slice(end + 2)
        if (reading) {
          if (line !== '.') mail.raw += `${line}\n`
          else {
            reading = false
            mails.push(mail)
            mail = { from: '', to: [], raw: '' }
            say('250 kept')
          }
        } else if (/^MAIL FROM/i.test(line)) { mail.from = line; say('250 ok') }
        else if (/^RCPT TO/i.test(line)) {
          if (state.refuse) say(`550 No such user ${line.slice(8)}`)
          else { mail.to.push(line.replace(/^.*<|>.*$/g, '')); say('250 ok') }
        } else if (/^DATA/i.test(line)) { reading = true; say('354 go on') }
        else if (/^QUIT/i.test(line)) { say('221 bye'); socket.end() }
        else say('250 ok')
      }
    })
  })
  await new Promise<void>((done) => server.listen(port, '127.0.0.1', done))
  return { mails, state, close: () => close(server) }
}

export type Call = { method: string; path: string; headers: Record<string, string | string[] | undefined>; body: string }

/** An API that keeps what it gets, and answers with the status it is told to. */
export async function apiServer() {
  const calls: Call[] = []
  const state = { status: 201 }
  const server = createHttp((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
      calls.push({ method: request.method!, path: request.url!, headers: request.headers, body })
      response.writeHead(state.status, { Location: '/elsewhere' }).end('{"echo":"private"}')
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return { calls, state, port: (server.address() as AddressInfo).port, close: () => close(server) }
}

const close = (server: Server) => new Promise<void>((done) => void server.close(() => done()))
