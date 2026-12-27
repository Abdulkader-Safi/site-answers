import { expect, test } from '@playwright/test'

import { ADMIN, BOT, SITE_C } from './env'

test('shows a change at once in the preview, and on the website after it is saved', async ({ page }, info) => {
  test.skip(info.project.name !== 'chrome', 'One browser is enough for the dashboard, and the project is shared.')
  test.setTimeout(40_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { request } = page.context()
  const { token } = await (await request.post(`${BOT}/api/users/login`, { data: ADMIN })).json()
  const headers = { Authorization: `JWT ${token}` }
  const { docs } = await (await request.get(`${BOT}/api/projects?where[slug][equals]=cleo`, { headers })).json()
  await page.goto(`${BOT}/admin/collections/projects/${docs[0].id}`)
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
