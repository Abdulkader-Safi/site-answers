/** Reads what was typed: tidy text, chat spelling, word stems. The same reading is used for entries. */

const EXPAND: Record<string, string> = {
  u: 'you', ur: 'your', r: 'are', ya: 'you', wat: 'what', wut: 'what', wht: 'what', pls: 'please',
  plz: 'please', thx: 'thanks', tnx: 'thanks', ty: 'thank you', abt: 'about', cuz: 'because',
  coz: 'because', gonna: 'going to', wanna: 'want to', gimme: 'give me', lemme: 'let me',
  tmrw: 'tomorrow', tmr: 'tomorrow', msg: 'message', hw: 'how', hav: 'have', im: 'i am',
  ive: 'i have', id: 'i would', whats: 'what is', wats: 'what is', hows: 'how is', whos: 'who is',
  wheres: 'where is', thats: 'that is', dont: 'do not', doesnt: 'does not', cant: 'can not',
  cannot: 'can not', wont: 'will not', isnt: 'is not', arent: 'are not', didnt: 'did not',
  youre: 'you are', lets: 'let us', hru: 'how are you', appt: 'appointment', asap: 'soon',
}

const IRREGULAR: Record<string, string> = {
  built: 'build', made: 'make', paid: 'pay', wrote: 'write', written: 'write', took: 'take',
  bought: 'buy', cheaper: 'cheap', cheapest: 'cheap', studied: 'study', used: 'use', does: 'do',
}

/** Words that shape a question and never say what it is about. */
const STOP = new Set(
  (
    'a an the and or but if so as at by for from in into of on to up with about than that this these ' +
    'those it its is are was were be been being am do did done can could should would will may might ' +
    'must not no i me my we us our you your yours he she they him her them their there here when where ' +
    'what which who whom how why have has had get got any some really actually just please ok okay hi ' +
    'hello hey thanks thank one going want need let also too very much many tell know give like then ' +
    'now still ever only even more most other yes'
  ).split(' '),
)

export function stem(word: string): string {
  const w = Object.hasOwn(IRREGULAR, word) ? IRREGULAR[word] : word
  if (w.length <= 3 || /\d/.test(w)) return w
  let s = w
  if (/(ies|ied)$/.test(s) && s.length > 4) s = s.slice(0, -3) + 'y'
  else if (/(sses|xes|ches|shes|zzes)$/.test(s)) s = s.slice(0, -2)
  else if (/[^sui]s$/.test(s)) s = s.slice(0, -1)
  const cut = s.match(/^(.*[aeiouy].*?)(ing|ed)$/)
  if (cut && cut[1].length >= 3) {
    s = cut[1]
    if (/([^aeioulsz])\1$/.test(s)) s = s.slice(0, -1)
  }
  return s.length > 3 ? s.replace(/e$/, '') : s
}

/** Lowercase words in order, with chat spelling and contractions expanded. */
export function words(text: string): string[] {
  const clean = text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/\b([a-z]+)[. ]js\b/g, '$1js')
    .replace(/\be-mail/g, 'email')
    .replace(/\bweb ?sites?\b/g, 'website')
    .replace(/'/g, '')
  return (clean.match(/[a-z0-9]+(?:\.[0-9]+)*[+#]*/g) ?? []).flatMap((w) =>
    Object.hasOwn(EXPAND, w) ? EXPAND[w].split(' ') : [w],
  )
}

export const isStop = (word: string): boolean => STOP.has(word)

/** One letter wrong, missing, extra or swapped with its neighbour. */
export function oneEdit(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    a.slice(i) === b.slice(i + 1) ||
    a.slice(i + 1) === b.slice(i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  )
}
