import { NEXT_SITE, SITE_A, SITE_B } from './env'
import { ask, box, expect, launcher, panel, test } from './visitor'

for (const [kind, url, second] of [
  ['plain HTML', `${SITE_A}/plain.html`, 'A second plain page'],
  ['Laravel', `${SITE_A}/laravel.html`, 'A second plain page'],
  ['React', `${SITE_A}/react.html`, 'A second React page'],
  ['Next.js', NEXT_SITE, 'A second Next.js page'],
]) {
  test(`the same tag works on a ${kind} page`, async ({ page }) => {
    await page.goto(url)
    await expect(launcher(page)).toBeVisible()
    await expect(launcher(page)).toHaveCSS('width', '56px')
    await page.getByRole('button', { name: 'Ask about services' }).click()
    await expect(panel(page)).toContainText('Ada builds websites.')
    await panel(page).getByRole('button', { name: 'Close chat' }).click()
    await page.getByRole('link', { name: 'Another page' }).or(page.getByRole('button', { name: 'Another page' })).click()
    await expect(page.getByRole('heading', { name: second })).toBeVisible()
    await launcher(page).click()
    await expect(panel(page)).toContainText('Ada builds websites.')
    await expect(page.locator('[data-site-answers]')).toHaveCount(1)
  })
}

test('two bots answer at once in one browser, with no mix-up', async ({ page: a, context }) => {
  const b = await context.newPage()
  await Promise.all([a.goto(`${SITE_A}/plain.html`), b.goto(`${SITE_B}/plain.html`)])
  await Promise.all([launcher(a).click(), launcher(b).click()])
  for (let round = 1; round <= 3; round++) {
    await Promise.all([ask(a, 'what services do you offer'), ask(b, 'what services do you offer')])
    await Promise.all([
      expect(panel(a).getByText('Ada builds websites.')).toHaveCount(round),
      expect(panel(b).getByText('Bert bakes bread.')).toHaveCount(round),
    ])
  }
  await expect(panel(a)).not.toContainText('Bert')
  await expect(panel(b)).not.toContainText('Ada')
  await expect(box(a)).toHaveValue('')
})
