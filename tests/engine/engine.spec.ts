// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { answer, buildIndex, type Action, type Entry, type Settings, type State } from '@/engine'
import { oneEdit, stem, words } from '@/engine/understand'

const settings: Settings = {
  botName: 'Mia',
  messages: {
    greeting: 'GREETING', thanks: 'THANKS', goodbye: 'GOODBYE', aboutBot: 'I am automated', unknown: 'UNKNOWN',
    choices: 'CHOICES', summary: 'SUMMARY', cancelled: 'CANCELLED', required: 'REQUIRED',
    invalidEmail: 'BAD EMAIL', invalidPhone: 'BAD PHONE', invalidChoice: 'BAD CHOICE',
  },
  suggestedEntries: ['websites'],
  contactAction: 'book',
  synonyms: [{ word: 'call', alternatives: ['zoom', 'video chat'] }],
}
const entry = (id: string, questions: string[], more: Partial<Entry> = {}): Entry => ({
  id, title: questions[0], answer: `${id} answer`, questions, priority: 2, ...more,
})
const entries = [
  entry('websites', ['Do you build websites'], { topic: 'services', keyGroups: [['website'], ['build', 'make', 'need']] }),
  entry('website-price', ['How much is a website'], {
    topic: 'services', keyGroups: [['how much', 'price', 'cost'], ['website', 'shop']], avoid: ['domain'],
  }),
  entry('logo-round', ['Can the logo be round']),
  entry('logo-square', ['Can the logo be square']),
  entry('chicken-coop', ['Is the coop heated in winter'], { priority: 0 }),
]
const book: Action = {
  id: 'book', name: 'Book a meeting', intro: 'INTRO', successText: 'SENT',
  keyGroups: [['book', 'schedule', 'arrange'], ['meeting', 'call']], phrases: ['talk to a person'], avoid: ['cancel'],
  fields: [
    { name: 'name', label: 'Name', prompt: 'NAME?', type: 'text', required: true },
    { name: 'email', label: 'Email', prompt: 'EMAIL?', type: 'email', required: true },
    { name: 'phone', label: 'Phone', prompt: 'PHONE?', type: 'phone' },
    { name: 'size', label: 'Size', prompt: 'SIZE?', type: 'choice', required: true, options: ['Small', 'Big'] },
  ],
}
const link: Action = { id: 'link', name: 'Calendar', phrases: ['open calendar'], fields: [], successText: 'LINK' }
const index = buildIndex({ entries, actions: [book, link], settings })
const ask = (text: string, state: State = {}) => answer({ text, state, index })
const chat = (...lines: string[]) =>
  lines.reduce((r, text) => answer({ text, state: r.state, index }), { state: {} } as ReturnType<typeof answer>)

describe('understanding', () => {
  it('expands chat spelling and contractions', () => {
    expect(words("Wat's ur price, pls?")).toEqual(['what', 'is', 'your', 'price', 'please'])
    expect(words('Next.js and web sites')).toEqual(['nextjs', 'and', 'website'])
  })
  it('gives forms of a word one stem', () => {
    for (const [a, b] of [['pricing', 'prices'], ['hosted', 'hosting'], ['agencies', 'agency'], ['built', 'building'], ['planned', 'plan']]) {
      expect(stem(a), `${a} and ${b}`).toBe(stem(b))
    }
  })
  it('sees one slip and no more', () => {
    for (const w of ['servises', 'service', 'servicess', 'sevrices']) expect(oneEdit(w, 'services'), w).toBe(true)
    for (const w of ['services', 'servisis', 'devices!']) expect(oneEdit(w, 'services'), w).toBe(false)
  })
})

describe('answering', () => {
  it.each([
    ['can you make me a website', 'entry:websites'],
    ['how much is a websiet', 'entry:website-price'],
    ['price for a small website for my bakery', 'entry:website-price'],
    ['is the coop heated', 'entry:chicken-coop'],
  ])('%s', (text, source) => expect(ask(text).sourceId).toBe(source))

  it('offers choices on a near tie, and a tap shows the answer', () => {
    const reply = ask('tell me about the logo')
    expect(reply.outcome).toBe('choices')
    expect(reply.choices?.map((c) => c.id).sort()).toEqual(['logo-round', 'logo-square'])
    expect(answer({ text: '', state: reply.state, index, choiceId: 'logo-round' }).text).toBe('logo-round answer')
  })
  it('says it does not know, with suggestions and the contact action', () => {
    const reply = ask('how do i roast a chicken')
    expect(reply).toMatchObject({ outcome: 'unknown', text: 'UNKNOWN', offerAction: { id: 'book' } })
    expect(reply.suggestions?.[0].id).toBe('websites')
  })
  it('answers an example question word for word, even with an avoid word or an action trigger in it', () => {
    const own = entry('refund', ['Can I cancel a call or book a meeting again'], { avoid: ['cancel'] })
    const with2 = buildIndex({ entries: [...entries, own], actions: [{ ...book, avoid: [] }], settings })
    expect(answer({ text: 'can i cancel a call or book a meeting again?', state: {}, index: with2 }).sourceId).toBe('entry:refund')
  })
  it('tells "how much" from "how long"', () => {
    const two = [entry('cost', ['How much is an app']), entry('time', ['How long is an app'])]
    const small = buildIndex({ entries: two, settings })
    expect(answer({ text: 'how long for an app', state: {}, index: small }).sourceId).toBe('entry:time')
    expect(answer({ text: 'how much for an app', state: {}, index: small }).sourceId).toBe('entry:cost')
  })
  it('respects avoid words', () => expect(ask('how much is a website domain').sourceId).not.toBe('entry:website-price'))
  it('reads a short follow-up with the last subject', () => {
    expect(chat('do you build websites', 'how much').sourceId).toBe('entry:website-price')
    expect(chat('do you build websites', 'who won').outcome).toBe('unknown')
  })
  it('uses set replies for small talk, only when it is the whole message', () => {
    expect(ask('hi mia!').text).toBe('GREETING')
    expect(ask('thanks a lot').text).toBe('THANKS')
    expect(ask('ok bye').text).toBe('GOODBYE')
    expect(ask('are you human?').text).toBe('I am automated')
    expect(ask('hi, how much is a website').sourceId).toBe('entry:website-price')
  })
  it('says what it is for when asked for help, unless an entry fits', () => {
    for (const text of ['how can you help me', 'How can u help me?', 'what can you do for me', 'what can I ask you', 'can you help me please', 'hi, i need help', 'help']) {
      expect(ask(text), text).toMatchObject({ text: 'I am automated', suggestions: [{ id: 'websites' }] })
    }
    for (const text of ['how can you help me with a website', 'can you help me roast a chicken', 'what do you do']) {
      expect(ask(text).outcome, text).not.toBe('smalltalk')
    }
    const own = buildIndex({ entries: [entry('own', ['How can you help me'])], settings })
    expect(answer({ text: 'how can you help me', state: {}, index: own }).sourceId).toBe('entry:own')
  })
  it('survives empty, huge and strange input', () => {
    for (const text of ['', '   ', '???', '\u{1f600}', 'a'.repeat(9999), 'constructor __proto__ toString']) {
      expect(ask(text).outcome).toBe('unknown')
    }
  })
  it('is deterministic and leaves the given state alone', () => {
    const state = Object.freeze({ lastEntry: 'websites' })
    expect(ask('how much', state)).toEqual(ask('how much', state))
  })
  it('gives every reply a source that exists', () => {
    for (const text of ['hi', 'website', 'logo', 'book a call', 'zzz', 'how much is a website']) {
      expect(ask(text).sourceId).toMatch(/^(entry|action|settings):\w/)
    }
  })
})

describe('actions', () => {
  it('starts on one word from each group, a synonym or a phrase', () => {
    for (const t of ['can we schedule a zoom', 'book a meeting', 'arrange a video chat', 'i want to talk to a person']) {
      expect(ask(t).action?.id, t).toBe('book')
    }
    for (const t of ['i read a book', 'cancel my booked meeting']) expect(ask(t).action, t).toBeUndefined()
  })
  it('asks field by field, then shows a summary and confirms', () => {
    let r = ask('book a meeting')
    expect(r.text).toBe('INTRO\n\nNAME?')
    r = answer({ text: 'Sam', state: r.state, index })
    r = answer({ text: 'sam@', state: r.state, index })
    expect(r.action).toMatchObject({ field: { name: 'email' }, error: 'BAD EMAIL' })
    r = answer({ text: 'sam@example.com', state: r.state, index })
    r = answer({ text: 'skip', state: r.state, index })
    expect(answer({ text: 'huge', state: r.state, index }).action?.error).toBe('BAD CHOICE')
    r = answer({ text: 'big', state: r.state, index })
    expect(r).toMatchObject({ text: 'SUMMARY', action: { status: 'summary' } })
    r = answer({ text: '', command: 'confirm', state: r.state, index })
    expect(r).toMatchObject({ text: 'SENT', action: { status: 'confirmed', answers: { name: 'Sam', email: 'sam@example.com', phone: '', size: 'Big' } } })
    expect(r.state.action).toBeUndefined()
  })
  it('can cancel and go back', () => {
    expect(chat('book a meeting', 'Sam', 'back').action?.field?.name).toBe('name')
    const r = chat('book a meeting', 'Sam', 'cancel')
    expect(r).toMatchObject({ text: 'CANCELLED', state: { action: undefined } })
  })
  it('answers a question in the middle, then asks again', () => {
    const r = chat('book a meeting', 'Sam', 'how much is a website?')
    expect(r.sourceId).toBe('entry:website-price')
    expect(r.action).toMatchObject({ status: 'asking', field: { name: 'email' } })
    expect(r.state.action?.step).toBe(1)
  })
  it('keeps what was typed when its button is pressed again, and after another entry was chosen', () => {
    const { state } = chat('book a meeting', 'Sam')
    expect(answer({ text: '', choiceId: 'book', state, index }).action).toMatchObject({ field: { name: 'email' }, answers: { name: 'Sam' } })
    const aside = answer({ text: '', choiceId: 'website-price', state, index })
    expect(aside).toMatchObject({ sourceId: 'entry:website-price', action: { field: { name: 'email' } } })
  })
  it('stops when the action is switched off, and asks for a detail that was added', () => {
    const { state } = chat('book a meeting', 'Sam')
    const without = buildIndex({ entries, actions: [], settings })
    expect(answer({ text: 'sam@example.com', state, index: without }).state.action).toBeUndefined()
    const done = { id: 'book', step: 99, answers: { name: 'Sam' } }
    expect(answer({ text: '', command: 'confirm', state: { action: done }, index }).action).toMatchObject({ status: 'asking', field: { name: 'email' } })
  })
  it('takes "No" as an answer when it is one of the options', () => {
    const field = { name: 'vat', label: 'VAT', prompt: 'VAT?', type: 'choice' as const, options: ['Yes', 'No'] }
    const own = buildIndex({ entries, actions: [{ ...book, fields: [field] }], settings })
    const { state } = answer({ text: 'book a meeting', state: {}, index: own })
    expect(answer({ text: 'no', state, index: own }).action?.answers).toEqual({ vat: 'No' })
  })
  it('offers a remembered name', () => {
    const r = chat("hi, i'm Sam", 'book a meeting')
    expect(r.action?.suggested).toBe('Sam')
    const company = { name: 'company_name', label: 'Company', prompt: 'COMPANY?', type: 'text' as const }
    const own = buildIndex({ entries, actions: [{ ...book, fields: [company] }], settings })
    expect(answer({ text: 'book a meeting', state: { name: 'Sam' }, index: own }).action?.suggested).toBeUndefined()
    expect(chat("i'm looking for a website").state.name).toBeUndefined()
  })
  it('goes straight to the result when there are no fields', () => {
    expect(ask('open calendar')).toMatchObject({ text: 'LINK', action: { status: 'confirmed' } })
  })
})

it('imports nothing from outside its own folder', () => {
  const dir = new URL('../../src/engine/', import.meta.url)
  for (const file of readdirSync(dir)) {
    const from = [...readFileSync(new URL(file, dir), 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1])
    expect(from.filter((f) => !/^\.\/[\w-]+$/.test(f)), file).toEqual([])
  }
})
