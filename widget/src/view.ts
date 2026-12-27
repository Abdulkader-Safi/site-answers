import type { Command } from '../../src/engine/types'
import type { BotMessage } from '../../src/lib/chat'
import type { WidgetConfig } from '../../src/lib/widgetConfig'
import { link, markdown } from './markdown'
import { styles } from './styles'

export type Config = WidgetConfig
type Said = { text?: string; choiceId?: string; command?: Command; website?: string }
export type Question = Said & { clientMessageId: string }

type VisitorItem = Question & { from: 'visitor'; label: string; status: 'waiting' | 'sent' | 'failed'; error?: string }
type BotItem = BotMessage & { from: 'bot'; rated?: boolean }
type Item = VisitorItem | BotItem

/** What is kept while the visitor moves between pages. */
export type Saved = { open: boolean; draft: string; items: Item[]; size?: Size }
/** Width and height in pixels, when the visitor chose them. */
type Size = [number, number]

type Options = {
  parent: HTMLElement
  saved?: Saved
  save?: (saved: Saved) => void
  /** Sends a question. Throws an error whose message may be shown. */
  ask: (question: Question) => Promise<BotMessage[]>
  /** Tells the owner whether an answer helped. */
  rate: (messageId: string, helpful: boolean) => Promise<unknown>
  /** The next question belongs to another conversation. */
  renew?: () => void
}

const SIZES = { small: ['340px', '480px'], medium: ['380px', '600px'], large: ['440px', '720px'] } as const
const SMALLEST: Size = [300, 400]
const LARGEST: Size = [800, 900]
const PATHS = {
  chat: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z',
  question: 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.1-1.5 2.4M12 17.5v.01',
  close: 'M6 6l12 12M18 6L6 18',
  fresh: 'M12 5v14M5 12h14',
  corner: 'M5 19V5h14',
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) {
  const node = document.createElement(tag)
  Object.assign(node, props)
  node.append(...children)
  return node
}

function icon(name: keyof typeof PATHS): SVGSVGElement {
  const make = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string>) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
    return node
  }
  const svg = make('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })
  svg.append(make('path', { d: PATHS[name] }))
  return svg
}

/** Random, and also on pages without https, where crypto.randomUUID is missing. */
export const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('')

/** Draws the chat. The script tag and the preview in the dashboard both use this. */
export function mount(first: Config, { parent, saved, save, ask, rate, renew }: Options) {
  let config = first
  const state: Saved = saved ?? { open: false, draft: '', items: [] }

  const host = el('div')
  host.setAttribute('data-site-answers', '')
  const shadow = host.attachShadow({ mode: 'open' })
  // Not a <style> element, which a strict content security policy of the page would block.
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(styles)
  shadow.adoptedStyleSheets = [sheet]

  const launcher = el('button', { type: 'button', className: 'launcher' })
  const title = el('h2', { id: 'title' })
  const subtitle = el('p')
  const names = el('div', {}, title, subtitle)
  const close = el('button', { type: 'button', ariaLabel: 'Close chat' }, icon('close'))
  const fresh = el('button', { type: 'button', ariaLabel: 'New chat', title: 'New chat' }, icon('fresh'))
  const corner = el('button', { type: 'button', className: 'corner', ariaLabel: 'Resize chat. Use the arrow keys, or press to switch to the largest size.' }, icon('corner'))
  const header = el('header', {}, corner, names, fresh, close)
  const log = el('div', { className: 'log', tabIndex: 0, role: 'log', ariaLabel: 'Conversation' })
  const input = el('textarea', { rows: 1, maxLength: 500, placeholder: 'Type a question...', ariaLabel: 'Your question', value: state.draft, enterKeyHint: 'send' })
  // No visitor sees or reaches this one. A script that fills in every field does.
  const trap = el('input', { name: 'website', className: 'trap', tabIndex: -1, autocomplete: 'off' })
  trap.setAttribute('aria-hidden', 'true')
  const form = el('form', {}, input, trap, el('button', { type: 'submit' }, 'Send'))
  const panel = el('section', { className: 'panel', role: 'dialog' }, header, log, form)
  panel.setAttribute('aria-labelledby', 'title')
  const root = el('div', { className: 'root' }, launcher, panel)
  shadow.append(root)

  const keep = () => save?.(state)
  const waiting = () => state.items.some((item) => item.from === 'visitor' && item.status === 'waiting')

  function picture(src = config.avatarUrl): HTMLImageElement | null {
    if (!src) return null
    return el('img', { src, alt: '', referrerPolicy: 'no-referrer' })
  }

  function dressLauncher() {
    const { icon: name, buttonShows, buttonText, buttonImage, buttonImageFit } = config.theme
    const text = buttonShows === 'icon' ? '' : buttonText
    const plain = icon(name === 'question' ? 'question' : 'chat')
    const face = name === 'avatar' ? picture() : name === 'image' ? picture(buttonImage || null) : null
    // A picture that does not load is replaced, so the button is never empty.
    face?.addEventListener('error', () => face.replaceWith(plain))
    if (name === 'image' && (text || buttonImageFit === 'inside')) face?.classList.add('inside')
    launcher.className = text ? 'launcher wide' : 'launcher'
    launcher.replaceChildren(...(buttonShows === 'text' && text ? [] : [face ?? plain]), ...(text ? [el('span', {}, text)] : []))
    // Starts with the words that are seen, for people who control the page by voice.
    launcher.ariaLabel = `${text ? `${text}. ` : ''}Open chat: ${config.title}`
  }

  function measure() {
    const [width, height] = state.size?.map((n) => `${n}px`) ?? SIZES[config.theme.size]
    root.style.setProperty('--width', width)
    root.style.setProperty('--height', height)
  }

  function resize(size?: Size) {
    state.size = size?.map((n, i) => Math.round(Math.min(LARGEST[i], Math.max(SMALLEST[i], n)))) as Size | undefined
    measure()
    grow()
  }

  function dress() {
    const { theme } = config
    root.className = `root ${theme.position}`
    for (const name of ['accent', 'accentText', 'background', 'text', 'botBubble', 'visitorBubble'] as const) {
      root.style.setProperty(`--${name}`, theme[name])
    }
    measure()
    root.style.setProperty('--radius', `${Number(theme.radius) || 0}px`)
    const system = 'system-ui, sans-serif'
    root.style.setProperty('--font', theme.font === 'website' ? getComputedStyle(document.body).fontFamily || system : system)
    title.textContent = config.title
    subtitle.textContent = config.subtitle ?? ''
    subtitle.hidden = !config.subtitle
    dressLauncher()
    header.querySelector('img')?.remove()
    const small = picture()
    if (small) {
      small.addEventListener('error', () => small.remove())
      corner.after(small)
    }
  }

  function button(label: string, said: Said, className = '') {
    const node = el('button', { type: 'button', className }, label)
    node.addEventListener('click', () => {
      send(said, label)
      // The button is gone now, so the focus needs a place inside the chat.
      input.focus({ preventScroll: true })
    })
    return node
  }

  const choices = (list: { id: string; label: string }[]) =>
    el('div', { className: 'choices' }, ...list.map(({ id, label }) => button(label, { choiceId: id })))

  /** What the visitor can press at this step of an action. */
  function steps({ status, field, first, suggested }: NonNullable<BotMessage['action']>) {
    const row = el('div', { className: 'choices' })
    if (status === 'summary') row.append(button('Yes, send it', { command: 'confirm' }, 'main'))
    if (suggested) row.append(button(suggested, { text: suggested }))
    for (const option of field?.options ?? []) row.append(button(option, { text: option }))
    if (field?.type === 'datetime') row.append(...picker())
    if (field && !field.required) row.append(button('Skip', { text: 'skip' }))
    if (!first) row.append(button('Back', { command: 'back' }))
    row.append(button('Cancel', { command: 'cancel' }))
    return row
  }

  function picker() {
    const when = el('input', { type: 'datetime-local', ariaLabel: 'Date and time' })
    const use = el('button', { type: 'button' }, 'Use this time')
    use.addEventListener('click', () => {
      if (!when.value) return when.focus()
      // The owner may be in another part of the world.
      const text = `${when.value.replace('T', ' ')} (${Intl.DateTimeFormat().resolvedOptions().timeZone})`
      send({ text }, text)
      input.focus({ preventScroll: true })
    })
    return [when, use]
  }

  /** Fits the box, and the keyboard of a phone, to what is asked. */
  function fit(type: string | undefined) {
    input.placeholder = type ? 'Type your answer...' : 'Type a question...'
    input.ariaLabel = type ? 'Your answer' : 'Your question'
    input.inputMode = type === 'email' ? 'email' : type === 'phone' ? 'tel' : ''
    input.autocomplete = type === 'email' ? 'email' : type === 'phone' ? 'tel' : ''
  }

  function bubble(item: Item): HTMLElement {
    const sender = el('span', { className: 'sr' }, item.from === 'bot' ? `${config.name}: ` : 'You: ')
    if (item.from === 'visitor') return el('div', { className: 'visitor' }, sender, item.label)
    const node = el('div', { className: 'bot' }, sender)
    const { action } = item
    if (action?.error) node.append(el('p', { className: 'error' }, action.error))
    node.append(markdown(item.text))
    const more = item.link && link(item.link.url, item.link.label || 'Read more')
    if (more) node.append(el('p', {}, more))
    // A question in between was answered. This is where the action goes on.
    if (item.outcome === 'answered' && action?.field) node.append(el('p', {}, action.field.prompt))
    if (action?.details) {
      const list = el('dl')
      for (const { label, value } of action.details) list.append(el('dt', {}, label), el('dd', {}, value || '-'))
      const { text, url } = config.privacy
      const page = url && link(url, 'Privacy')
      node.append(list, el('p', { className: 'privacy' }, text, ...(page ? [' ', page] : [])))
    }
    return node
  }

  /** Asks whether the answer helped, once. */
  function rating(item: BotItem) {
    const row = el('div', { className: 'rating', role: 'group', ariaLabel: 'Did this help?' }, el('span', {}, 'Did this help?'))
    for (const [label, helpful] of [['Yes', true], ['No', false]] as const) {
      const node = el('button', { type: 'button' }, label)
      node.addEventListener('click', () => {
        // Said at once. When it is lost, the visitor has nothing to do about it.
        item.rated = true
        rate(item.id, helpful).catch(() => {})
        keep()
        input.focus({ preventScroll: true })
        row.replaceChildren(el('span', {}, 'Thanks for telling us.'))
      })
      row.append(node)
    }
    return row
  }

  function failed(item: VisitorItem) {
    const again = el('button', { type: 'button' }, 'Try again')
    again.addEventListener('click', () => {
      deliver(item)
      input.focus({ preventScroll: true })
    })
    return el('div', { className: 'failed' }, `${item.error ?? 'Not sent.'} `, again)
  }

  /** Only what is new is added, so that a screen reader reads each message once. */
  let drawn = 0
  let tail: HTMLElement[] = []
  function draw() {
    for (const node of tail) node.remove()
    fresh.hidden = !state.items.length
    // The answer on its way belongs to this chat.
    fresh.disabled = waiting()
    if (!drawn) log.replaceChildren(el('div', { className: 'bot' }, markdown(config.greeting)))
    let question: HTMLElement | undefined
    for (const item of state.items.slice(drawn)) {
      const node = log.appendChild(bubble(item))
      if (item.from === 'visitor') question = node
    }
    drawn = state.items.length
    tail = []
    const last = state.items.at(-1)
    const step = last?.from === 'bot' && last.action && (last.action.field || last.action.details) ? last.action : undefined
    // Not while an answer is on its way, so that the box does not change twice.
    if (last?.from !== 'visitor') fit(step?.field?.type)
    if (!last) tail.push(choices(config.suggestions))
    else if (step) tail.push(steps(step))
    else if (last.from === 'bot') {
      if (last.outcome === 'answered' && !last.rated) tail.push(rating(last))
      const list = [...(last.choices ?? []), ...(last.offerAction ? [last.offerAction] : []), ...(last.suggestions ?? [])]
      if (list.length) tail.push(choices(list))
    } else if (last.status === 'failed') tail.push(failed(last))
    else {
      const typing = el('div', { className: 'bot typing', role: 'img', ariaLabel: `${config.name} is typing` })
      typing.append(el('i'), el('i'), el('i'))
      tail.push(typing)
    }
    log.append(...tail)
    // Shows the question with the start of its answer, also when the answer is long.
    const questions = log.querySelectorAll<HTMLElement>('.visitor')
    const at = question ?? questions[questions.length - 1]
    log.scrollTop = at ? at.offsetTop - 12 : 0
  }

  async function deliver(item: VisitorItem) {
    item.status = 'waiting'
    item.error = undefined
    draw()
    keep()
    try {
      const { text, choiceId, command, clientMessageId } = item
      const replies = await ask({ text, choiceId, command, clientMessageId, website: trap.value || undefined })
      item.status = 'sent'
      state.items.push(...replies.map((reply) => ({ ...reply, from: 'bot' as const })))
    } catch (error) {
      item.status = 'failed'
      item.error = error instanceof Error && error.message ? error.message : undefined
    }
    draw()
    keep()
  }

  function send(question: Said, label: string) {
    if (waiting()) return false
    // An unanswered question stays in view. The new one takes its place at the end.
    const item: VisitorItem = { ...question, from: 'visitor', label, status: 'waiting', clientMessageId: randomId() }
    state.items.push(item)
    void deliver(item)
    return true
  }

  function grow() {
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight + 2, 120)}px`
  }

  function show(open: boolean, focus = true) {
    state.open = open
    panel.hidden = !open
    launcher.hidden = open
    launcher.ariaExpanded = String(open)
    if (open) draw()
    if (open) grow()
    if (focus) (open ? input : launcher).focus({ preventScroll: true })
    keep()
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const text = input.value.trim()
    if (!text || !send({ text }, text)) return
    input.value = state.draft = ''
    grow()
    keep()
  })
  input.addEventListener('input', () => {
    state.draft = input.value
    grow()
    keep()
  })
  input.addEventListener('keydown', (event) => {
    // While a word is being composed (Arabic, Japanese), Enter accepts the word.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
    event.preventDefault()
    form.requestSubmit()
  })
  launcher.addEventListener('click', () => show(true))
  close.addEventListener('click', () => show(false))
  fresh.addEventListener('click', () => {
    renew?.()
    state.items = []
    drawn = 0
    draw()
    keep()
    input.focus({ preventScroll: true })
  })

  // The other corner stays where it is, so moving away from it makes the window larger.
  const outward = () => (config.theme.position === 'left' ? 1 : -1)
  let from: { x: number; y: number; size: Size; moved: boolean } | undefined
  corner.addEventListener('pointerdown', (event) => {
    if (event.button) return
    corner.setPointerCapture(event.pointerId)
    from = { x: event.clientX, y: event.clientY, size: [panel.offsetWidth, panel.offsetHeight], moved: false }
  })
  corner.addEventListener('pointermove', (event) => {
    if (!from || !corner.hasPointerCapture(event.pointerId)) return
    const [x, y] = [event.clientX - from.x, event.clientY - from.y]
    // A press is never quite still.
    if (!from.moved && Math.hypot(x, y) < 4) return
    from.moved = true
    resize([from.size[0] + x * outward(), from.size[1] - y])
  })
  // Most browsers end a drag with a click, straight after this. It is not a press.
  corner.addEventListener('pointerup', () => {
    keep()
    setTimeout(() => (from = undefined))
  })
  corner.addEventListener('click', () => {
    if (from?.moved) return
    resize(String(state.size) === String(LARGEST) ? undefined : LARGEST)
    keep()
  })
  corner.addEventListener('keydown', (event) => {
    const step = { ArrowUp: [0, 24], ArrowDown: [0, -24], ArrowLeft: [-24 * outward(), 0], ArrowRight: [24 * outward(), 0] }[event.key]
    if (!step) return
    event.preventDefault()
    resize([panel.offsetWidth + step[0], panel.offsetHeight + step[1]])
    keep()
  })
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.isComposing) return show(false)
    if (event.key !== 'Tab') return
    const stops = [...panel.querySelectorAll<HTMLElement>('button:enabled, a[href], textarea, input:not(.trap), [tabindex="0"]')].filter((node) => node.getClientRects().length)
    const [from, to] = event.shiftKey ? [stops[0], stops[stops.length - 1]] : [stops[stops.length - 1], stops[0]]
    if (shadow.activeElement !== from) return
    event.preventDefault()
    to.focus()
  })
  // The page's own keyboard shortcuts must not react to what is typed here.
  for (const type of ['keydown', 'keyup', 'keypress'] as const) root.addEventListener(type, (event) => event.stopPropagation())

  dress()
  // On the page first, because the size of the question box is measured.
  parent.append(host)
  show(state.open, false)
  // No answer yet when the visitor left the last page. Some browsers then cancel the request, which looks like a
  // failure. Sending it again is safe, because the server answers the same message only once.
  const last = state.items.at(-1)
  if (last?.from === 'visitor') void deliver(last)

  return {
    host,
    open: (question?: Said, label = question?.text ?? '') => {
      show(true)
      if (question) send(question, label)
    },
    close: () => {
      if (state.open) show(false)
    },
    update: (next: Config, open?: boolean) => {
      config = next
      // The preview shows the size that is being chosen for everyone.
      state.size = undefined
      if (open !== undefined) show(open, false)
      dress()
      drawn = 0
      draw()
    },
    remove: () => host.remove(),
  }
}
