import AxeBuilder from '@axe-core/playwright'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import { ADMIN, BOT } from './env'
import { expect, test } from './visitor'

test('connects an app through the dashboard sign-in', async ({ page, request }) => {
  test.setTimeout(60_000)
  // The app, as a program on this computer.
  const app = createServer((_, response) => response.end('Back in the app')).listen(0)
  const redirect_uri = `http://localhost:${(app.address() as AddressInfo).port}/callback`
  const verifier = 'v'.repeat(43)
  const { client_id } = await (await request.post(`${BOT}/oauth/register`, { data: { client_name: 'Test app', redirect_uris: [redirect_uri] } })).json()
  const address = `${BOT}/oauth/authorize?${new URLSearchParams({
    client_id, redirect_uri, response_type: 'code', code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'), state: 's', resource: `${BOT}/mcp`,
  })}`

  await page.goto(`${BOT}/oauth/authorize?client_id=x`)
  await expect(page.getByRole('heading', { name: 'This link does not work' })).toBeVisible()

  const response = await page.goto(address)
  expect(response?.url()).toContain('/admin/login')
  // Its own account for each browser. Payload loses a session when one account signs in twice at the same moment.
  await page.getByLabel('Email').fill(`${test.info().project.name}@example.com`)
  await page.getByLabel('Password', { exact: true }).fill(ADMIN.password)
  await page.getByRole('button', { name: 'Login' }).click()
  const heading = page.getByRole('heading', { name: 'Connect Test app to Site Answers?' })
  await expect(heading).toBeVisible({ timeout: 10_000 })
  await expect(page.getByLabel(/Let it publish too/)).not.toBeChecked()
  await expect(page.getByLabel(/Give it full access/)).not.toBeChecked()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.screenshot({ path: 'test-results/connect.png' })
  expect((await page.goto(address))?.headers()['content-security-policy']).toContain("frame-ancestors 'none'")

  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.waitForURL(/callback\?error=access_denied&iss=.*&state=s$/)
  await page.goto(address)
  await page.getByLabel(/Give it full access/).check()
  await page.getByRole('button', { name: 'Connect' }).click()
  await page.waitForURL(/callback\?code=[\w-]{43}&iss=.*&state=s$/)
  const form = { grant_type: 'authorization_code', client_id, redirect_uri, code_verifier: verifier, code: new URL(page.url()).searchParams.get('code')! }
  expect((await request.post(`${BOT}/oauth/token`, { form })).status()).toBe(200)
  app.close()

  await page.goto(`${BOT}/admin/collections/connections?sort=-createdAt`)
  await expect(page.getByText('Delete a connection to sign the app out.')).toContainText(`${BOT}/mcp`)
  await page.getByRole('link', { name: 'Test app' }).first().click()
  await expect(page.locator('#field-canPublish')).not.toBeChecked()
  await expect(page.locator('#field-canPublish')).toBeEnabled()
  await expect(page.locator('#field-fullAccess')).toBeChecked()
  await page.screenshot({ path: `test-results/connection-${test.info().project.name}.png` })
})
