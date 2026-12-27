import { expect, it } from 'vitest'

import { hashOf, isWanted, readPage, readSitemap, toMarkdown } from '@/lib/readPage'

const URL_ = 'https://example.com/blog/post'
const faq = (...pairs: [string, string][]) => ({
  '@type': 'FAQPage',
  mainEntity: pairs.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
})
const page = (data: unknown, head = '<title>A &amp; B</title><meta name="description" content="What it&#39;s about.">') =>
  `<!doctype html><html><head>${head}<script type="application/ld+json">${JSON.stringify(data)}</script></head><body><svg><title>Icon</title></svg></body></html>`

it('reads sitemaps, and sitemaps of sitemaps', () => {
  const xml = '<?xml version="1.0"?><urlset xmlns:image="x"><url><loc> https://example.com/a?x=1&amp;y=2 </loc><image:image><image:loc>https://example.com/i.png</image:loc></image:image></url><url><loc>https://example.com/b</loc></url></urlset>'
  expect(readSitemap(xml)).toEqual({ pages: ['https://example.com/a?x=1&y=2', 'https://example.com/b'], sitemaps: [] })
  expect(readSitemap('<sitemapindex><sitemap><loc>https://example.com/s1.xml</loc></sitemap></sitemapindex>').sitemaps).toEqual(['https://example.com/s1.xml'])
  expect(() => readSitemap('<html><body>Not found</body></html>')).toThrow('not a sitemap')
})

it('gives an entry for the page and one for each question', () => {
  const items = readPage(page(faq(['How long?', 'Two weeks.'], ['How  much?', 'From $500.'], ['how much', 'Twice.'])), URL_)
  expect(items.map(({ title, answer, questions, topic }) => [title, answer, questions, topic])).toEqual([
    ['A & B', "What it's about.", [], 'blog'],
    ['How long?', 'Two weeks.', ['How long?'], 'blog'],
    ['How much?', 'From $500.', ['How much?'], 'blog'],
  ])
  expect(items[1]).toMatchObject({ linkUrl: URL_, linkLabel: 'A & B' })
  const named = '<title>Prices | My company</title><meta name="description" content="D">'
  expect(readPage(named, URL_)[0].title).toBe('Prices')
  expect(readPage(named, 'https://example.com/')[0].title).toBe('Prices | My company')
})

it('finds the questions wherever they are in the structured data, and skips broken data', () => {
  for (const data of [[faq(['Q?', 'A.'])], { '@graph': [{ '@type': 'WebPage' }, faq(['Q?', 'A.'])] }, { '@type': 'WebPage', hasPart: { ...faq(['Q?', 'A.']), '@type': ['WebPage', 'FAQPage'] } }]) {
    expect(readPage(page(data), URL_)).toHaveLength(2)
  }
  const odd = { '@type': 'FAQPage', mainEntity: [null, 'x', { name: 'No answer?' }, { name: 'Q?', acceptedAnswer: [{ text: 'First.' }] }] }
  expect(readPage(page(odd), URL_).map(({ answer }) => answer)).toEqual(["What it's about.", 'First.'])
  expect(readPage('<title>T</title><meta name=description content=D><script type="application/ld+json">{oops</script>', URL_)).toHaveLength(1)
  expect(() => readPage('<p>nothing</p>', URL_)).toThrow('no title')
})

it('keeps the key of a question when others move, and changes the hash with the answer', () => {
  const [, a] = readPage(page(faq(['One?', 'A.'], ['Two?', 'B.'])), URL_)
  const [, , b] = readPage(page(faq(['Two?', 'B.'], ['One?', 'A changed.'])), URL_)
  expect(b.key).toBe(a.key)
  expect(hashOf(b)).not.toBe(hashOf(a))
  expect(hashOf({ ...a })).toBe(hashOf(a))
})

it('turns HTML answers into safe markdown', () => {
  const html = '<p>Yes, <strong>all</strong> of it.</p><ul><li>One</li><li>Two</li></ul><p><a href="/x">Here</a> <a href="javascript:alert(1)">bad</a><script>alert(1)</script></p>'
  expect(toMarkdown(html, URL_)).toBe('Yes, **all** of it.\n\n- One\n- Two\n\n[Here](https://example.com/x) bad')
  expect(toMarkdown('5 &lt; 6 and a < b', URL_)).toBe('5 < 6 and a < b')
  const long = toMarkdown('A sentence of words. '.repeat(100), URL_)
  expect(long.length).toBeLessThanOrEqual(1200)
  expect(long.endsWith('words.')).toBe(true)
  expect(toMarkdown('word '.repeat(400), URL_)).toMatch(/word\.\.\.$/)
  const start = performance.now()
  toMarkdown('<b> </b>x<i> </i>'.repeat(100_000), URL_)
  toMarkdown(`${'<i> </i>'.repeat(100_000)}x`, URL_)
  expect(performance.now() - start).toBeLessThan(500)
})

it('follows the path rules', () => {
  const wanted = (path: string, include?: string[], exclude?: string[]) => isWanted(`https://example.com${path}`, include, exclude)
  expect(wanted('/terms', [], ['/terms'])).toBe(false)
  expect(wanted('/terms/old', [], ['terms/'])).toBe(false)
  expect(wanted('/terms-of-trade', [], ['/terms'])).toBe(true)
  expect(wanted('/blog/a', ['/blog/*'])).toBe(true)
  expect(wanted('/about', ['/blog'])).toBe(false)
  expect(wanted('/blog/private/a', ['/blog'], ['/blog/private'])).toBe(false)
  expect(wanted('/anything', ['/'])).toBe(true)
})
