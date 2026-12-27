import { expect, test as base, type Page } from '@playwright/test'

import { BOT } from './env'

export { expect }

let calls = 0
/** Each test is another visitor, so that the message limit does not get in the way. Page errors fail the test. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, run, info) => {
    const errors: string[] = []
    page.on('pageerror', (error) => {
      // Safari reports every refused request this way. It is a line in the console, not an error in a script.
      if (!error.message.includes('due to access control checks')) errors.push(error.message)
    })
    const address = `10.${info.workerIndex % 256}.${info.retry}.${++calls}`
    await page.route(`${BOT}/v1/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': address } }))
    await run(page)
    expect(errors).toEqual([])
  },
})

export const launcher = (page: Page) => page.getByRole('button', { name: /^Open chat/ })
export const panel = (page: Page) => page.getByRole('dialog')
export const box = (page: Page) => page.getByRole('textbox', { name: 'Your question' })
const say = async (page: Page, name: string, text: string) => {
  // While the bot is typing, the next message stays in the box.
  await expect(panel(page).getByRole('img', { name: /is typing$/ })).toHaveCount(0)
  const input = page.getByRole('textbox', { name })
  await input.fill(text)
  await input.press('Enter')
}
export const ask = (page: Page, text: string) => say(page, 'Your question', text)
/** To what an action asks. */
export const answer = (page: Page, text: string) => say(page, 'Your answer', text)
export const open = async (page: Page, url = '/plain.html') => {
  await page.goto(url)
  await launcher(page).click()
}
