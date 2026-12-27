import type { APIRequestContext } from '@playwright/test'

import { ADMIN, BOT, SITE_C } from './env'
import { ask, expect, launcher, open, panel, test } from './visitor'

// These change one project, so they run one after the other, and in one browser.
test.describe.configure({ mode: 'serial' })
test.beforeEach(({}, info) => test.skip(info.project.name !== 'chrome', 'One browser is enough for the dashboard, and the project is shared.'))

/** Calls the dashboard's API as the admin. */
async function owner(request: APIRequestContext) {
  const { token } = await (await request.post(`${BOT}/api/users/login`, { data: ADMIN })).json()
  const call = async (method: string, path: string, data?: object) => {
    const response = await request.fetch(`${BOT}/api${path}`, { method, data, headers: { Authorization: `JWT ${token}` } })
    expect(response.ok(), `${method} ${path}`).toBe(true)
    return response.json()
  }
  const { docs } = await call('GET', '/projects?where[slug][equals]=cleo')
  return { call, id: docs[0].id as number }
}

test('shows a change at once in the preview, and on the website after it is saved', async ({ page }) => {
  test.setTimeout(40_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { id } = await owner(page.context().request)
  await page.goto(`${BOT}/admin/collections/projects/${id}`)
  await page.getByRole('button', { name: 'Look' }).click()

  const preview = page.getByTestId('preview')
  const header = preview.locator('header')
  await expect(header).toHaveCSS('background-color', 'rgb(31, 79, 216)')
  await expect(preview.getByRole('button', { name: 'Tell me everything' })).toBeVisible()
  await expect(page.getByText('hard to read')).toHaveCount(0)
  await page.locator('#field-theme__accent').fill('#ffee00')
  await expect(header).toHaveCSS('background-color', 'rgb(255, 238, 0)')
  await expect(page.getByText('The text on the accent colour: 1.2 to 1')).toBeVisible()
  await page.locator('#field-theme__accent').fill('#0a5c36')
  await expect(page.getByText('hard to read')).toHaveCount(0)
  await page.locator('#field-theme__radius').fill('3')
  await expect(preview.getByRole('dialog')).toHaveCSS('border-radius', '3px')
  await page.locator('#field-title').fill('Bike help')
  await expect(preview.getByRole('heading', { name: 'Bike help' })).toBeVisible()
  // Beside the fields, and still in view while the last of them is changed.
  await page.locator('#field-theme__radius').scrollIntoViewIfNeeded()
  await expect(preview.getByRole('dialog')).toBeInViewport({ ratio: 0.9 })

  const visitor = await page.context().newPage()
  await visitor.goto(`${SITE_C}/plain.html`)
  await expect(visitor.getByRole('button', { name: 'Open chat: Cleo' })).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Updated successfully')).toBeVisible()
  await visitor.reload()
  await visitor.getByRole('button', { name: 'Open chat: Bike help' }).click()
  await expect(visitor.locator('header')).toHaveCSS('background-color', 'rgb(10, 92, 54)')
  await expect(visitor.getByRole('dialog')).toHaveCSS('border-radius', '3px')
})

test('follows what the owner publishes, suggests and pauses', async ({ page }) => {
  const { call, id } = await owner(page.context().request)
  const add = async (title: string, answer: string, question: string, _status: string) =>
    (await call('POST', '/entries', { title, answer, questions: [question], project: id, _status })).doc.id as number
  const draft = await add('Opening hours', 'Open from 9 to 5.', 'when are you open', 'draft')

  await open(page, `${SITE_C}/plain.html`)
  await ask(page, 'when are you open')
  await expect(panel(page)).toContainText("Sorry, I don't understand. I am here to help you with your questions about Cleo.")
  await call('PATCH', `/entries/${draft}`, { _status: 'published' })
  await ask(page, 'when are you open')
  await expect(panel(page)).toContainText('Open from 9 to 5.')

  await call('PATCH', `/projects/${id}`, { suggestedEntries: [draft] })
  await page.evaluate(() => sessionStorage.clear())
  await open(page, `${SITE_C}/plain.html`)
  await expect(panel(page).getByRole('button', { name: 'Opening hours' })).toBeVisible()
  await expect(panel(page).getByRole('button', { name: 'Tell me everything' })).toHaveCount(0)

  await call('PATCH', `/projects/${id}`, { status: 'paused' })
  const refused = page.waitForRequest(/v1\/config/)
  await page.reload()
  expect((await (await refused).response())?.status()).toBe(404)
  await expect(page.locator('[data-site-answers]')).toHaveCount(0)
  await call('PATCH', `/projects/${id}`, { status: 'active' })
  await page.reload()
  await expect(panel(page).or(launcher(page)).first()).toBeVisible()
})

test('gives the same replies as the test page', async ({ page }) => {
  const { call, id } = await owner(page.context().request)
  for (const [title, question] of [['Repair prices', 'how much is a bike repair'], ['Repair times', 'how long is a bike repair']]) {
    await call('POST', '/entries', { title, answer: `${title}.`, questions: [question], project: id, _status: 'published' })
  }
  const outcomes = []
  await open(page, `${SITE_C}/plain.html`)
  for (const text of ['what services do you offer', 'bike repair', 'hi', 'thanks', 'are you human', 'how do i roast a chicken']) {
    const { reply } = await call('POST', `/projects/${id}/test`, { text })
    const answer = page.waitForResponse(`${BOT}/v1/chat`)
    await ask(page, text)
    const [message] = (await (await answer).json()).messages
    expect(message).toMatchObject({ text: reply.text, outcome: reply.outcome })
    expect(message.choices).toEqual(reply.choices)
    await expect(panel(page).locator('.bot').last()).toContainText(reply.text.slice(0, 20))
    outcomes.push(reply.outcome)
    if (text === 'are you human') expect(reply.text).toContain('I am a bot')
    if (reply.outcome !== 'choices') continue
    await panel(page).getByRole('button', { name: 'Repair times' }).click()
    await expect(panel(page)).toContainText('Repair times.')
  }
  expect(outcomes.slice(0, 2)).toEqual(['answered', 'choices'])
  expect(outcomes.at(-1)).toBe('unknown')
})
