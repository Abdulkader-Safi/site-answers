import type { BotMessage } from '../../src/lib/chat'
import { mount, randomId, type Config, type Question, type Saved } from './view'

/** The action is the number at the end of its address in the dashboard. */
type Open = { question?: string; action?: string | number }
type Api = { open: (options?: Open) => void; close: () => void }
declare global {
  interface Window {
    SiteAnswers?: Api
  }
}

const script = document.currentScript as HTMLScriptElement | null
const key = script?.dataset.project
// A page may add the tag twice, for example when an app draws itself again.
if (script && key && !window.SiteAnswers) start(new URL(script.src).origin, key)

function start(server: string, key: string) {
  const place = `site-answers:${key}`
  let chat: ReturnType<typeof mount> | undefined
  let early: Open | undefined
  window.SiteAnswers = {
    // A button on the page may be pressed before the chat is ready.
    open: (options = {}) => (chat ? openWith(options) : (early = options)),
    close: () => (chat ? chat.close() : (early = undefined)),
  }
  const openWith = ({ question, action }: Open) => {
    if (action) chat?.open({ choiceId: `action-${action}` }, 'Start')
    else if (question) chat?.open({ text: String(question).slice(0, 500) })
    else chat?.open()
  }

  const stored = read(place)
  let token: string = stored?.token ?? randomId()

  async function call<T>(path: string, wait: number, body?: object): Promise<T> {
    const response = await fetch(server + path, {
      method: body ? 'POST' : 'GET',
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      credentials: 'omit',
      signal: AbortSignal.timeout(wait),
    }).catch(() => {
      throw new Error('Not sent.')
    })
    const reply = await response.json().catch(() => null)
    if (!response.ok || !reply) throw new Error(reply?.error?.message ?? 'Not sent.')
    return reply
  }

  const ask = async (question: Question) => {
    const pageUrl = location.origin + location.pathname
    const reply = await call<{ messages: BotMessage[] }>('/v1/chat', 15_000, { key, conversationToken: token, pageUrl, ...question })
    return reply.messages
  }

  const rate = (messageId: string, helpful: boolean) => call('/v1/feedback', 10_000, { key, conversationToken: token, messageId, helpful })

  call<Config>(`/v1/config?key=${encodeURIComponent(key)}`, 10_000)
    .then((config) => {
      const save = (saved: Saved) => write(place, { ...saved, token })
      const made = mount(config, { parent: document.body, saved: stored, save, ask, rate, renew: () => (token = randomId()) })
      chat = made
      stay(made.host)
      if (early) openWith(early)
    })
    // No bot is better than a broken one. The page goes on as if the tag were not there.
    .catch(() => {})
}

/** Puts the chat back when the page replaces its whole body, as some frameworks do between pages. */
function stay(host: HTMLElement) {
  const observer = new MutationObserver(() => {
    if (!host.isConnected && document.body) document.body.append(host)
    watch()
  })
  const watch = () => {
    observer.disconnect()
    observer.observe(document.documentElement, { childList: true })
    if (document.body) observer.observe(document.body, { childList: true })
  }
  watch()
}

type Stored = Saved & { token: string }

function read(place: string): Stored | undefined {
  try {
    const stored = JSON.parse(sessionStorage.getItem(place) ?? 'null')
    return stored && typeof stored.token === 'string' && Array.isArray(stored.items) ? stored : undefined
  } catch {
    return undefined
  }
}

function write(place: string, stored: Stored) {
  try {
    sessionStorage.setItem(place, JSON.stringify(stored))
  } catch {
    // Storage is full or switched off. The chat then lasts as long as the page.
  }
}
