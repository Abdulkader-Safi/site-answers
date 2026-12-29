import type { APIRequestContext, Page } from '@playwright/test'

import { ADMIN, BOT, SITE_C } from './env'
import { answer, ask, expect, launcher, open, panel, test } from './visitor'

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
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="tomato"/></svg>'
  await page.context().route(`${BOT}/test-picture.svg`, (route) => route.fulfill({ contentType: 'image/svg+xml', body: svg }))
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
  await page.getByLabel('Pick a colour: bot bubble').fill('#ffd9ec')
  await expect(page.locator('#field-theme__botBubble')).toHaveValue('#ffd9ec')
  await expect(preview.locator('.bot').first()).toHaveCSS('background-color', 'rgb(255, 217, 236)')

  // The icon can be a picture, and the page says what is missing.
  await page.locator('#field-theme__icon').click()
  await page.getByRole('option', { name: "The bot's picture" }).click()
  await expect(page.getByText('there is no picture of the bot yet')).toBeVisible()
  await page.locator('#field-avatarUrl').fill(`${SITE_C}/no-such-picture.png`)
  await expect(page.getByText('The picture does not load')).toBeVisible()
  await page.locator('#field-avatarUrl').fill(`${BOT}/test-picture.svg`)
  await expect(page.getByText('The picture does not load')).toHaveCount(0)
  await expect(header.locator('img')).toHaveCount(1)
  // A change to the button closes the chat, which would hide it.
  await expect(preview.locator('button.launcher img')).toBeVisible()
  await preview.getByRole('button', { name: /^Open chat/ }).click()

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

const pick = async (page: Page, field: string, name: string) => {
  await page.locator(`#field-theme__${field}`).click()
  await page.getByRole('option', { name, exact: true }).click()
}

test('puts an uploaded image and a text on the button', async ({ page, browser }) => {
  test.setTimeout(40_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { id, call } = await owner(page.context().request)
  await page.goto(`${BOT}/admin/collections/projects/${id}`)
  await page.getByRole('button', { name: 'Look' }).click()
  const launcher = page.getByTestId('preview').locator('button.launcher')

  await expect(page.locator('#field-theme__buttonText')).toHaveCount(0)
  await pick(page, 'icon', 'My own image')
  await expect(page.getByText('there is no button image yet')).toBeVisible()
  const file = page.getByTestId('field-theme__buttonImage-file')
  await file.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
  await expect(page.getByText('not an image that a browser can show')).toBeVisible()

  // An SVG that tries to run code: it is only drawn.
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" onload="parent.hacked=1"><script>parent.hacked=1</script><circle cx="12" cy="12" r="10" fill="gold"/></svg>'
  await file.setInputFiles({ name: 'sun.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) })
  await expect(launcher.locator('img.inside')).toBeVisible()
  await pick(page, 'buttonImageFit', 'Fills the whole button')
  await expect(launcher.locator('img')).toHaveCSS('width', '56px')
  await pick(page, 'buttonShows', 'An icon and a text')
  await page.locator('#field-theme__buttonText').fill('Need a hand?')
  await expect(launcher).toHaveText('Need a hand?')
  await page.locator('#field-theme__buttonText').scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/button.png' })
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Updated successfully')).toBeVisible()

  const visitor = await (await browser.newContext({ viewport: { width: 320, height: 600 } })).newPage()
  const button = visitor.getByRole('button', { name: 'Need a hand?. Open chat' })
  await visitor.goto(`${SITE_C}/plain.html`)
  await expect(button.locator('img')).toBeVisible()
  expect(await visitor.evaluate(() => 'hacked' in window)).toBe(false)

  // A photo is made small, whatever its size.
  const photo = await visitor.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 })
    const paper = canvas.getContext('2d')!
    for (let i = 0; i < 3000; i++) {
      paper.fillStyle = `hsl(${i * 7} 80% 50%)`
      paper.fillRect((i * 97) % 3000, (i * 61) % 2000, 200, 200)
    }
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await file.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') })
  await expect(launcher.locator('img')).toHaveAttribute('src', /^data:image\/webp/)
  await pick(page, 'buttonShows', 'A text')
  await expect(launcher.locator('img, svg')).toHaveCount(0)
  await page.getByRole('button', { name: 'Save' }).click()
  await visitor.waitForTimeout(500)
  await visitor.reload()
  await expect(button).toHaveText('Need a hand?')
  expect((await call('GET', `/projects/${id}`)).theme.buttonImage.length).toBeLessThan(40_000)
  await call('PATCH', `/projects/${id}`, { theme: { buttonShows: 'icon', icon: 'chat', buttonImage: '', buttonImageFit: 'inside' } })
  await visitor.context().close()
})

test('shows the field for a choice made while the server still answers the one before', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { id } = await owner(page.context().request)
  await page.goto(`${BOT}/admin/collections/projects/${id}`)
  await page.getByRole('button', { name: 'Look' }).click()
  await expect(page.locator('#field-theme__buttonText')).toHaveCount(0)
  await page.route(`**/admin/collections/projects/${id}`, async (route) => {
    if (route.request().method() === 'POST') await new Promise((done) => setTimeout(done, 1500))
    await route.continue()
  })
  const asked = page.waitForRequest((request) => request.method() === 'POST' && request.url().includes('/admin/'))
  await pick(page, 'icon', 'Question mark')
  await asked
  // Just before the slow answer comes, so that it lands before the form asks again.
  await page.waitForTimeout(1300)
  await pick(page, 'buttonShows', 'An icon and a text')
  await expect(page.locator('#field-theme__buttonText')).toBeVisible({ timeout: 8000 })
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

test('imports from a website, shows what happened, and asks before it archives a lot', async ({ page }) => {
  const { id } = await owner(page.context().request)
  // The project that is picked in the menu.
  await page.context().addCookies([{ name: 'payload-tenant', value: String(id), url: BOT }])
  await page.goto(`${BOT}/admin/collections/sources/create`)
  await expect(page.getByText('Save the address first.')).toBeVisible()
  await page.locator('#field-sitemapUrl').fill('https://nowhere.invalid/sitemap.xml')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Nothing has been imported yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Import now' }).click()
  await expect(page.getByText('The import failed.')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'The website was not found.' })).toBeVisible()

  // What a real website could have given.
  let approved: unknown
  const result = { status: 'ask', added: 1, changed: 0, archived: 1200, examples: ['Old prices'], failed: [{ url: 'https://nowhere.invalid/big', reason: 'The page is larger than 2 MB.' }] }
  await page.route('**/api/sources/*/import', async (route) => {
    if (route.request().method() === 'POST') approved = route.request().postDataJSON().approved
    await route.fulfill({ json: approved ? { running: false, lastRunAt: new Date().toISOString(), lastResult: { ...result, status: 'done' } } : { running: false, lastRunAt: new Date().toISOString(), lastResult: result } })
  })
  await page.reload()
  await expect(page.getByText('Nothing was changed yet.')).toBeVisible()
  await expect(page.getByText('The page is larger than 2 MB.')).toBeVisible()
  await page.screenshot({ path: 'test-results/import.png', fullPage: true })
  await page.getByRole('button', { name: 'Archive 1,200 entries and finish the import' }).click()
  expect(approved).toBe(1200)
  await expect(page.getByText('1 entry added, 0 changed, 1,200 archived, 1 page failed.')).toBeVisible()
})

test('shows a request, archives and restores it, and asks before it deletes one for good', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { call, id } = await owner(page.context().request)
  await page.context().addCookies([{ name: 'payload-tenant', value: String(id), url: BOT }])
  await call('PATCH', `/projects/${id}`, { notifyEmails: [{ email: 'owner@example.com' }] })

  // The test page, before anything is sent.
  await page.goto(`${BOT}/admin/test`)
  await page.getByLabel(/^Ask .* a question/).fill('book a call')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.getByText('It starts an action')).toBeVisible()
  await expect(page.getByText('Email the details to owner@example.com')).toBeVisible()
  await page.screenshot({ path: 'test-results/test-page.png', fullPage: true })

  await open(page, `${SITE_C}/plain.html`)
  await ask(page, 'book a call')
  for (const text of ['Sam', 'sam@example.com', 'Big', 'skip']) await answer(page, text)
  await expect(panel(page).getByRole('button', { name: 'Yes, send it' })).toBeVisible()
  await page.screenshot({ path: 'test-results/summary.png' })
  await panel(page).getByRole('button', { name: 'Yes, send it' }).click()
  await expect(panel(page)).toContainText('Thanks. We will write to you.')

  const list = `${BOT}/admin/collections/submissions`
  // Other tests send requests to other projects at the same time.
  const mine = `/submissions?where[project][equals]=${id}`
  await page.goto(list)
  await expect(page.getByRole('cell', { name: 'New', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Book a call' }).click()
  await expect(page.getByRole('region', { name: 'What the visitor sent' }).getByRole('link', { name: 'sam@example.com' })).toHaveAttribute('href', 'mailto:sam%40example.com')
  await expect(page.getByRole('region', { name: 'Where it was sent' })).toContainText(/Waiting to be sent|Failed/)
  await expect(page.getByText('The mail server is not set up on this server.')).toBeVisible()
  await page.screenshot({ path: 'test-results/request.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 900 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: 'test-results/request-narrow.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('link', { name: 'Read the conversation' }).click()
  await expect(page.getByRole('list', { name: 'Messages' })).toContainText('book a call')

  const pick = () => page.getByRole('row').nth(1).getByRole('checkbox').check()
  await page.goto(list)
  await pick()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /confirm/i }).click()
  await expect(page.getByRole('row')).toHaveCount(0)
  await page.goto(`${list}/trash`)
  await pick()
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /confirm/i }).click()
  await expect.poll(async () => (await call('GET', mine)).totalDocs).toBe(1)
  await page.goto(list)
  await expect(page.getByRole('link', { name: 'Book a call' })).toBeVisible()

  await pick()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const sure = page.getByRole('dialog')
  await sure.getByRole('checkbox').check()
  await page.screenshot({ path: 'test-results/delete.png' })
  expect((await call('GET', mine)).totalDocs).toBe(1)
  await sure.getByRole('button', { name: /confirm/i }).click()
  await expect.poll(async () => (await call('GET', `${mine}&trash=true`)).totalDocs).toBe(0)
})

test('sets up an action and sends a test from its page', async ({ page }) => {
  const { call, id } = await owner(page.context().request)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.context().addCookies([{ name: 'payload-tenant', value: String(id), url: BOT }])
  const { docs } = await call('GET', `/actions?where[project][equals]=${id}`)
  await page.goto(`${BOT}/admin/collections/actions/${docs[0].id}`)
  await page.getByRole('button', { name: 'Send a test' }).click()
  await expect(page.getByText('Email: The mail server is not set up on this server.')).toBeVisible()
  await page.screenshot({ path: 'test-results/action.png', fullPage: true })
})

test('closes missed questions with an entry, a new entry, or by dismissing them', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { call, id } = await owner(page.context().request)
  await page.context().addCookies([{ name: 'payload-tenant', value: String(id), url: BOT }])
  await open(page, `${SITE_C}/plain.html`)
  for (const text of ['do you repair zeppelins', 'do u repair Zeppelins?', 'can I rent a submarine', 'what is the best pizza']) await ask(page, text)
  const mine = `/missed-questions?where[project][equals]=${id}&limit=50`
  const row = async (text: string) => (await call('GET', mine)).docs.find((doc: { text: string }) => doc.text === text)
  await expect.poll(async () => (await row('what is the best pizza'))?.count).toBe(1)

  const list = `${BOT}/admin/collections/missed-questions`
  await page.goto(list)
  await expect(page.getByRole('row').nth(1)).toContainText('do you repair zeppelins')
  await page.screenshot({ path: 'test-results/missed-list.png' })

  // Link it to an entry that is there.
  await page.getByRole('link', { name: 'do you repair zeppelins' }).click()
  const picker = page.locator('#field-resolvedEntry')
  await picker.getByRole('combobox').fill('What services')
  await page.getByRole('option', { name: 'What services do you offer?' }).click()
  await page.screenshot({ path: 'test-results/missed.png' })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(async () => (await row('do you repair zeppelins')).status).toBe('resolved')

  // Write a new one without leaving the page.
  await page.goto(list)
  await page.getByRole('link', { name: 'can I rent a submarine' }).click()
  const drawer = page.getByRole('dialog')
  // The button is there a moment before it works.
  await expect(async () => {
    if (!(await drawer.isVisible())) await picker.getByRole('button', { name: /add new/i }).click({ timeout: 1000 })
    await expect(drawer.locator('#field-title')).toBeVisible({ timeout: 2000 })
  }).toPass()
  await drawer.locator('#field-title').fill('Submarines')
  await drawer.getByRole('textbox', { name: 'Answer' }).fill('No, only bikes.')
  await page.screenshot({ path: 'test-results/missed-new-entry.png' })
  await drawer.getByRole('button', { name: 'Publish changes' }).click()
  await expect(picker).toContainText('Submarines')
  // Payload leaves the new entry open.
  await drawer.getByRole('button', { name: /close/i }).first().click()
  await expect(drawer).toHaveCount(0)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(async () => (await row('can I rent a submarine')).status).toBe('resolved')

  await page.goto(list)
  await page.getByRole('link', { name: 'what is the best pizza' }).click()
  await page.locator('#field-status').getByRole('combobox').click()
  await page.getByRole('option', { name: 'Dismissed' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(async () => (await row('what is the best pizza')).status).toBe('dismissed')

  // The chat is still open from before.
  await page.goto(`${SITE_C}/plain-two.html`)
  await ask(page, 'do you repair zeppelins')
  await expect(panel(page).locator('.bot').last()).toContainText('Cleo fixes bikes.')
  await ask(page, 'can i rent a submarine')
  await expect(panel(page).locator('.bot').last()).toContainText('No, only bikes.')
  await page.screenshot({ path: 'test-results/rating.png' })

  await page.goto(`${BOT}/admin/collections/projects/${id}`)
  const numbers = page.getByRole('region', { name: 'Numbers per week' })
  await expect(numbers.getByRole('term')).toHaveText(['Conversations', 'Answered', 'Did you mean', 'Missed', 'Requests sent'])
  await expect(numbers.getByRole('definition').first()).toHaveText(/^[1-9]/)
  await page.screenshot({ path: 'test-results/numbers.png' })
})

test('finds a conversation by what was written in it', async ({ page }) => {
  await open(page, `${SITE_C}/plain.html`)
  await ask(page, 'my name is Zelda, write to zelda@example.net')
  await owner(page.context().request)
  await page.goto(`${BOT}/admin/collections/conversations`)
  await page.getByPlaceholder(/^Search by/).fill('zelda@example.net')
  await expect(page).toHaveURL(/search=zelda/)
  await expect(page.locator('.collection-list tbody tr')).toHaveCount(1)
  await page.locator('.collection-list tbody tr a').first().click()
  await expect(page.getByRole('list', { name: 'Messages' })).toContainText('write to zelda@example.net')
})

test('shows what to do first in a new project', async ({ page }) => {
  const { call } = await owner(page.context().request)
  const { doc } = await call('POST', '/projects', { name: 'Brand new', slug: `new-${Date.now()}` })
  const steps = page.getByRole('region', { name: 'First steps' }).getByRole('listitem')
  await page.goto(`${BOT}/admin/collections/projects/${doc.id}`)
  await expect(steps).toHaveText([/^Import your pages/, /^Add an entry/, /^Copy the script tag/])
  await expect(page.getByText(`data-project="${doc.publicKey}"`)).toBeVisible()
  await call('POST', '/entries', { project: doc.id, title: 'One', answer: 'One.' })
  await page.reload()
  await expect(page.getByText(`data-project="${doc.publicKey}"`)).toBeVisible()
  await expect(steps).toHaveCount(0)
})
