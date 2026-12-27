import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { BOT, SITE_A, SITE_B } from './env'
import { answer, ask, box, expect, launcher, panel, test } from './visitor'

const check = async (page: Page, when: string) => {
  const { violations, passes } = await new AxeBuilder({ page })
    .include('[data-site-answers]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)]), when).toEqual([])
  expect(passes.length, when).toBeGreaterThan(5)
}

for (const [name, site] of [['light', SITE_A], ['dark', SITE_B]]) {
  test(`has no WCAG 2.2 AA problem that a tool can find, in the ${name} look`, async ({ page }) => {
    // Seven full checks, which take a while on a small machine.
    test.setTimeout(60_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`${site}/plain.html`)
    await expect(launcher(page)).toBeVisible()
    await check(page, 'closed')
    await launcher(page).click()
    await check(page, 'opened')
    await ask(page, 'show me formatting')
    await expect(panel(page).getByRole('listitem')).toHaveCount(3)
    await check(page, 'answered')
    await ask(page, 'book a call')
    await answer(page, 'Sam')
    await answer(page, 'sam@')
    await expect(panel(page)).toContainText('full email address')
    await check(page, 'a detail that is wrong')
    await answer(page, 'sam@example.com')
    await answer(page, 'Big')
    await expect(panel(page).getByLabel('Date and time')).toBeVisible()
    await check(page, 'date and time')
    await answer(page, 'skip')
    await expect(panel(page)).toContainText('Privacy')
    await check(page, 'summary')
    await panel(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(panel(page)).toContainText('Cancelled.')
    await page.route(`${BOT}/v1/chat`, (route) => route.abort())
    await ask(page, 'what services do you offer')
    await expect(panel(page)).toContainText('Not sent.')
    await check(page, 'failed')
  })
}

test('works with the keyboard alone', async ({ page, browserName }) => {
  const phone = page.viewportSize()!.width <= 480
  // Safari skips links and buttons unless Option is held, or a setting is on.
  const next = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  const back = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab'
  await page.goto(`${SITE_A}/plain.html`)
  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await expect(box(page)).toBeFocused()
  const close = panel(page).getByRole('button', { name: 'Close chat' })
  await page.keyboard.press(next)
  await expect(panel(page).getByRole('button', { name: 'Send' })).toBeFocused()
  await page.keyboard.press(next)
  // A phone has no corner to resize with.
  const first = phone ? close : panel(page).getByRole('button', { name: /^Resize chat/ })
  await expect(first).toBeFocused()
  await page.keyboard.press(back)
  await expect(panel(page).getByRole('button', { name: 'Send' })).toBeFocused()
  await page.keyboard.press(next)
  if (!phone) await page.keyboard.press(next)
  await page.keyboard.press(next)
  await expect(panel(page).getByRole('log')).toBeFocused()
  await page.keyboard.press(next)
  await expect(panel(page).getByRole('button', { name: 'What services do you offer?' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(panel(page)).toContainText('Ada builds websites.')
  await expect(box(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(launcher(page)).toBeFocused()
})

test('announces each new message once, and names who said it', async ({ page }) => {
  await page.goto(`${SITE_A}/plain.html`)
  await launcher(page).click()
  await panel(page).getByRole('log').evaluate((log) => {
    const heard: string[] = []
    Object.assign(window, { heard })
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes) for (const node of addedNodes) heard.push(node.textContent ?? '')
    }).observe(log, { childList: true })
  })
  await ask(page, 'what services do you offer')
  await expect(panel(page)).toContainText('Ada builds websites.')
  const heard = await page.evaluate(() => (window as unknown as { heard: string[] }).heard)
  expect(heard.filter((text) => text.includes('Ada builds websites.'))).toEqual([expect.stringContaining('Ada: ')])
  expect(heard.filter((text) => text.includes('what services do you offer'))).toEqual([expect.stringContaining('You: ')])
})

test('stays still when the visitor asks for less motion, and fits a page zoomed to 400%', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 256 })
  await page.goto(`${SITE_A}/plain.html`)
  await launcher(page).click()
  await expect(panel(page)).toHaveCSS('animation-name', 'none')
  await expect(box(page)).toBeInViewport({ ratio: 1 })
  await expect(panel(page).getByRole('button', { name: 'Close chat' })).toBeInViewport({ ratio: 1 })
  expect(await panel(page).evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
})
