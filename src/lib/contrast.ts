type Colours = Record<'accent' | 'accentText' | 'background' | 'text' | 'botBubble' | 'visitorBubble', string>

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** The contrast of two hex colours as WCAG counts it, from 1 to 21. */
export const contrast = (one: string, two: string) => {
  const [low, high] = [light(one), light(two)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

const PAIRS = [
  ['text', 'background', 'The text on the background'],
  ['text', 'botBubble', "The text in the bot's messages"],
  ['text', 'visitorBubble', "The text in the visitor's messages"],
  ['accentText', 'accent', 'The text on the accent colour'],
] as const

/** What is hard to read. WCAG AA asks for 4.5 to 1. */
export const hardToRead = (colours: Partial<Colours>): string[] =>
  PAIRS.flatMap(([front, back, what]) => {
    const [a, b] = [colours[front], colours[back]]
    // A colour that is still being typed is not judged.
    if (![a, b].every((colour) => /^#[0-9a-f]{6}$/i.test(colour ?? ''))) return []
    const ratio = contrast(a!, b!)
    return ratio < 4.5 ? [`${what}: ${(Math.floor(ratio * 10) / 10).toFixed(1)} to 1`] : []
  })
