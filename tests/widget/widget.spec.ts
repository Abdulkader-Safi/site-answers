import { gzipSync } from 'node:zlib'
import { BOT, NOT_ALLOWED, SITE_B } from './env'
import { ask, box, expect, launcher, open, panel, test } from './visitor'

test('opens, greets, answers, and suggests what to ask', async ({ page }) => {
  await open(page)
  await expect(panel(page)).toHaveAccessibleName('Ask Ada')
  await expect(panel(page)).toContainText('Hi, this is Ada.')
  await expect(box(page)).toBeFocused()
  await panel(page).getByRole('button', { name: 'What services do you offer?' }).click()
  await expect(panel(page)).toContainText('Ada builds websites.')
  await expect(panel(page).getByRole('link', { name: 'All services' })).toHaveAttribute('href', /plain-two/)
  await ask(page, 'how do i roast a chicken')
  await expect(panel(page)).toContainText("Sorry, I don't understand. I am here to help you with your questions about Ada.")
  await expect(panel(page).getByRole('button', { name: 'Tell me everything' })).toBeVisible()
})

test('keeps two projects apart, each with its own look', async ({ page }) => {
  await open(page, `${SITE_B}/plain.html`)
  await ask(page, 'what services do you offer')
  await expect(panel(page)).toContainText('Bert bakes bread.')
  await expect(panel(page)).not.toContainText('Ada')
  await expect(panel(page)).toHaveCSS('background-color', 'rgb(27, 27, 31)')
  await expect(panel(page)).toHaveCSS('left', page.viewportSize()!.width > 480 ? '20px' : '0px')
})

test('stays the same from page to page', async ({ page }) => {
  await open(page)
  await ask(page, 'what services do you offer')
  await expect(panel(page)).toContainText('Ada builds websites.')
  await box(page).fill('not sent yet')
  await panel(page).getByRole('link', { name: 'All services' }).click()
  await expect(page.getByRole('heading', { name: 'A second plain page' })).toBeVisible()
  await expect(panel(page)).toContainText('Ada builds websites.')
  await expect(box(page)).toHaveValue('not sent yet')
  await expect(box(page)).not.toBeFocused()
  expect((await box(page).boundingBox())!.height).toBeGreaterThanOrEqual(42)
  await panel(page).getByRole('button', { name: 'Close chat' }).click()
  await expect(launcher(page)).toBeFocused()
  await page.reload()
  await expect(launcher(page)).toBeVisible()
  await expect(panel(page)).toBeHidden()
})

test('comes back when the page replaces its body', async ({ page }) => {
  await open(page)
  await ask(page, 'what services do you offer')
  await expect(panel(page)).toContainText('Ada builds websites.')
  for (const text of ['One', 'Two']) {
    await page.evaluate((title) => {
      const body = document.createElement('body')
      body.innerHTML = `<h1>${title}</h1>`
      document.documentElement.replaceChild(body, document.body)
    }, text)
    await expect(page.getByRole('heading', { name: text })).toBeAttached()
    await expect(panel(page)).toContainText('Ada builds websites.')
  }
})

test('keeps a message that failed, and sends it once', async ({ page }) => {
  await open(page)
  // The bot gets the message, but its answer is lost on the way.
  const sent: string[] = []
  await page.route(`${BOT}/v1/chat`, async (route) => {
    sent.push(route.request().postData()!)
    if (sent.length > 1) return route.fallback()
    await route.fetch()
    await route.abort()
  })
  await ask(page, 'what services do you offer')
  await expect(panel(page)).toContainText('Not sent.')
  await expect(panel(page)).toContainText('what services do you offer')
  await panel(page).getByRole('button', { name: 'Try again' }).click()
  await expect(panel(page)).toContainText('Ada builds websites.')
  expect(sent[1]).toBe(sent[0])
  await expect(panel(page).locator('.visitor')).toHaveCount(1)
})

test('shows that it is waiting, and finishes after a page change', async ({ page }) => {
  await open(page)
  await page.route(`${BOT}/v1/chat`, () => {})
  await ask(page, 'what services do you offer')
  await expect(panel(page).getByRole('img', { name: 'Ada is typing' })).toBeVisible()
  await page.unroute(`${BOT}/v1/chat`)
  await page.goto('/plain-two.html')
  await expect(panel(page)).toContainText('Ada builds websites.')
  await expect(panel(page).locator('.visitor')).toHaveCount(1)
})

test('does nothing to the page when the bot is down or the website is not allowed', async ({ page }) => {
  await page.route(`${BOT}/**`, (route) => route.abort())
  await page.goto('/plain.html')
  await page.evaluate(() => new Promise((done) => setTimeout(done, 300)))
  await expect(page.locator('[data-site-answers]')).toHaveCount(0)
  await page.unroute(`${BOT}/**`)
  const asked = page.waitForRequest(/v1\/config/)
  await page.goto(`${NOT_ALLOWED}/plain.html`)
  await asked
  await page.getByRole('button', { name: 'Ask about services' }).click()
  await page.evaluate(() => new Promise((done) => setTimeout(done, 500)))
  await expect(page.locator('[data-site-answers]')).toHaveCount(0)
})

test('shows formatting, and never runs what is in an answer', async ({ page }) => {
  await open(page)
  await ask(page, 'show me formatting')
  await expect(panel(page).locator('strong', { hasText: 'bold' })).toBeVisible()
  await expect(panel(page)).toContainText('<img src=x onerror="window.hacked = 1">')
  await expect(panel(page)).toContainText('[bad](javascript:window.hacked=1)')
  await expect(panel(page).locator('.bot img, .bot script')).toHaveCount(0)
  await expect(panel(page).getByRole('listitem')).toHaveCount(3)
  await expect(panel(page).getByRole('link', { name: 'good' })).toHaveAttribute('target', '_blank')
  await expect(panel(page).getByRole('link', { name: 'mail' })).toHaveAttribute('href', 'mailto:a@example.com')
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false)
})

test('shows a long answer from its start', async ({ page }) => {
  await open(page)
  await ask(page, 'tell me everything')
  await expect(panel(page).getByText('Paragraph 1 of')).toBeInViewport()
  await expect(panel(page).getByText('Paragraph 14 of')).not.toBeInViewport()
})

test('opens from the buttons of the page, even before it is ready', async ({ page }) => {
  await page.goto('/plain.html')
  await page.getByRole('button', { name: 'Ask about services' }).click()
  await expect(panel(page)).toContainText('Ada builds websites.')
  await page.evaluate(() => window.SiteAnswers!.close())
  await expect(panel(page)).toBeHidden()
})

test('looks the same on a page with loud styles and a strict security policy', async ({ page }) => {
  const look = async (url: string) => {
    await open(page, url)
    await ask(page, 'what services do you offer')
    const answer = panel(page).getByText('Ada builds websites.')
    await expect(answer).toBeVisible()
    return Promise.all([answer, box(page), panel(page).getByRole('heading')].map((part) => part.evaluate((node) => {
      const { fontSize, color, letterSpacing, lineHeight, transform } = getComputedStyle(node)
      return { fontSize, color, letterSpacing, lineHeight, transform, height: node.getBoundingClientRect().height }
    })))
  }
  const loud = await look('/loud.html')
  await page.evaluate(() => sessionStorage.clear())
  const plain = await look('/plain.html')
  // The font follows the website, so heights may differ by the font alone.
  const rest = (list: typeof plain) => list.map(({ height: _, ...style }) => style)
  expect(rest(loud)).toEqual(rest(plain))
  expect(plain[0].fontSize).toBe('15px')
})

test('is small, and cached for an hour', async ({ request }) => {
  const response = await request.get(`${BOT}/widget.js`)
  expect(response.headers()).toMatchObject({ 'cache-control': 'public, max-age=3600', 'cross-origin-resource-policy': 'cross-origin' })
  expect(gzipSync(await response.body()).length).toBeLessThan(30_000)
})

test('leaves the page as it was', async ({ page }) => {
  const sizes = () => page.evaluate(() => [...document.querySelectorAll('h1, p, button, a'), document.documentElement].map((node) => {
    const { x, y, width, height } = node.getBoundingClientRect()
    return [x, y, width, height, getComputedStyle(node).font, getComputedStyle(node).color, node.scrollWidth]
  }))
  await page.route(`${BOT}/**`, (route) => route.abort())
  await page.goto('/plain.html')
  const without = await sizes()
  await page.unroute(`${BOT}/**`)
  await page.goto('/plain.html')
  await expect(launcher(page)).toBeVisible()
  expect(await sizes()).toEqual(without)
  await launcher(page).click()
  await expect(panel(page)).toBeVisible()
  expect(await sizes()).toEqual(without)
})

test('asks once whether an answer helped', async ({ page }) => {
  await open(page)
  await ask(page, 'zebras and quarks')
  await expect(panel(page).locator('.bot')).toHaveCount(2)
  const rating = panel(page).getByRole('group', { name: 'Did this help?' })
  await expect(rating).toHaveCount(0)
  await ask(page, 'what services do you offer')
  const saved = page.waitForResponse(`${BOT}/v1/feedback`)
  await rating.getByRole('button', { name: 'No' }).click()
  expect((await saved).status()).toBe(200)
  await expect(panel(page)).toContainText('Thanks for telling us.')
  await expect(box(page)).toBeFocused()
  await page.reload()
  await expect(panel(page)).toContainText('Ada builds websites.')
  await expect(rating).toHaveCount(0)
})

test('starts a new chat, and keeps the old one apart', async ({ page }) => {
  const tokens: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/v1/chat') && request.method() === 'POST') tokens.push(request.postDataJSON().conversationToken)
  })
  await open(page)
  const fresh = panel(page).getByRole('button', { name: 'New chat' })
  await expect(fresh).toBeHidden()
  await ask(page, 'what services do you offer')
  await expect(panel(page)).toContainText('Ada builds websites.')
  await fresh.click()
  await expect(box(page)).toBeFocused()
  await expect(panel(page)).not.toContainText('Ada builds websites.')
  await expect(fresh).toBeHidden()
  await page.reload()
  await expect(panel(page)).toBeVisible()
  await expect(panel(page)).not.toContainText('Ada builds websites.')
  await ask(page, 'what services do you offer')
  await expect(panel(page)).toContainText('Ada builds websites.')
  expect(new Set(tokens).size).toBe(2)
})

test('can be resized between two limits, and keeps its size', async ({ page }) => {
  await page.goto('/plain.html')
  await launcher(page).click()
  const corner = panel(page).getByRole('button', { name: /^Resize chat/ })
  if (page.viewportSize()!.width <= 480) return expect(corner).toBeHidden()
  await page.setViewportSize({ width: 1200, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const size = async () => {
    const { width, height } = (await panel(page).boundingBox())!
    return [Math.round(width), Math.round(height)]
  }
  const drag = async (x: number, y: number) => {
    const at = (await corner.boundingBox())!
    await page.mouse.move(at.x + 12, at.y + 12)
    await page.mouse.down()
    await page.mouse.move(at.x + 12 + x, at.y + 12 + y, { steps: 4 })
    await page.mouse.up()
  }
  const [width, height] = await size()
  await drag(-60, -40)
  expect(await size()).toEqual([width + 60, height + 40])
  await corner.press('ArrowLeft')
  await corner.press('ArrowDown')
  expect(await size()).toEqual([width + 84, height + 16])
  await page.reload()
  await expect(panel(page)).toBeVisible()
  expect(await size()).toEqual([width + 84, height + 16])
  await drag(300, 400)
  expect(await size()).toEqual([300, 400])
  await drag(-600, -560)
  expect(await size()).toEqual([800, 900])
  await corner.click()
  expect(await size()).toEqual([width, height])
  await corner.press('Enter')
  expect(await size()).toEqual([800, 900])
  await page.setViewportSize({ width: 700, height: 500 })
  expect(await size()).toEqual([660, 460])
  // This one is on the left, so its corner is on the right.
  await page.setViewportSize({ width: 1200, height: 1000 })
  await open(page, `${SITE_B}/plain.html`)
  await drag(60, -40)
  expect(await size()).toEqual([400, 520])
})
