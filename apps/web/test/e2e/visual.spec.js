// The visual layer: pictures first, words one tap away, scroll effects that never take the page away from the visitor.
import { test, expect } from '@playwright/test'
import { PUBLIC_URL } from './support/site.js'

test.describe.configure({ timeout: 120_000 })

const PHONE = { width: 390, height: 844 }
const COMPUTER = { width: 1280, height: 800 }
const PAGES = ['/', '/gateaux/', '/nous-trouver/', '/gateaux-personnalises-granby/', '/en/']

// Down the page as a visitor goes, so every effect has started and every picture is asked for.
const scrollThrough = (page) =>
  page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(innerHeight * 0.8)) {
      scrollTo({ top: y, behavior: 'instant' })
      await new Promise((done) => setTimeout(done, 90))
    }
  })

for (const [name, viewport] of [['small phone', { width: 320, height: 640 }], ['phone', PHONE], ['computer', COMPUTER]]) {
  test(`${name}: no page is wider than its screen, from top to bottom`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const problems = []
    page.on('pageerror', (e) => problems.push(String(e)))
    for (const path of PAGES) {
      await page.goto(`${PUBLIC_URL}${path}`)
      await scrollThrough(page)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (over > 0) problems.push(`${path}: ${over} px too wide`)
    }
    expect(problems).toEqual([])
  })
}

test.describe('phone', () => {
  test.use({ viewport: PHONE })

  test('home: the answer and every question open with one tap, their words already in the page', async ({ page }) => {
    await page.goto(`${PUBLIC_URL}/`)
    const answer = page.locator('.home-intro .answer')
    const more = answer.getByRole('button')
    await expect(more).toHaveAttribute('aria-expanded', 'false')
    const closed = (await answer.boundingBox()).height
    await more.click()
    await expect(more).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(async () => (await answer.boundingBox()).height).toBeGreaterThan(closed + 20)

    const rows = page.locator('.fold-row')
    expect(await rows.count()).toBeGreaterThanOrEqual(4)
    for (let i = 0; i < (await rows.count()); i++) {
      const row = rows.nth(i)
      const button = row.getByRole('button')
      await button.scrollIntoViewIfNeeded()
      await expect(button).toHaveAttribute('aria-expanded', 'false')
      await button.click()
      await expect(button).toHaveAttribute('aria-expanded', 'true')
      const text = row.locator('.clamp-body')
      expect(((await text.textContent()) || '').trim().length, `question ${i + 1}`).toBeGreaterThan(40)
      await expect.poll(async () => (await text.boundingBox())?.height || 0, { message: `question ${i + 1} shows its text` }).toBeGreaterThan(20)
    }
  })

  test('home: the cake is whole once the band has gone by, and nothing covers « Demander un gâteau »', async ({ page }) => {
    await page.goto(`${PUBLIC_URL}/`)
    const link = page.locator('.cake-band a.btn').first()
    await link.scrollIntoViewIfNeeded()
    const free = await link.evaluate((a) => {
      a.scrollIntoView({ block: 'center', behavior: 'instant' })
      const r = a.getBoundingClientRect()
      return a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })
    expect(free).toBe(true)
    // The last moment the band is held in view: every piece has landed before it leaves.
    await page.evaluate(() => {
      const band = document.querySelector('.cake-band')
      const held = band.querySelector('.cake-band-grid')
      const end = band.getBoundingClientRect().bottom + scrollY - parseFloat(getComputedStyle(band).paddingBottom)
      scrollTo({ top: end - held.offsetHeight - parseFloat(getComputedStyle(held).insetBlockStart) - 4, behavior: 'instant' })
    })
    await expect(page.locator('.cake-build')).toBeInViewport({ ratio: 0.9 })
    await expect.poll(() => page.locator('.cake-build g[class^="cb-"]').evaluateAll((parts) => parts.filter((g) => Number(getComputedStyle(g).opacity) < 0.99).length)).toBe(0)
  })

  test('footer: the hours and the guides open with one tap, « Témoins » is always in view', async ({ page }) => {
    await page.goto(`${PUBLIC_URL}/`)
    const hours = page.locator('.footer-hours details')
    await hours.scrollIntoViewIfNeeded()
    await expect(hours).not.toHaveAttribute('open', '')
    await expect(page.locator('.footer-legal-nav a[href="/temoins/"]')).toBeVisible()
    await hours.locator('summary').click()
    await expect(hours.locator('table.hours').first()).toBeVisible()
    await page.locator('.footer-explore summary').click()
    await expect(page.locator('.footer-explore a').first()).toBeVisible()
  })

  test('product: the sizes are cakes one can choose; the price, the servings and the bar follow', async ({ page }) => {
    await page.goto(`${PUBLIC_URL}/gateaux/gateau-aux-framboises/`)
    const sizes = page.locator('.size-option')
    test.skip((await sizes.count()) < 2, 'needs a product sold online in several sizes')
    await expect(sizes.first().getByRole('radio')).toBeChecked()
    const last = sizes.last()
    const price = ((await last.locator('.size-price').textContent()) || '').trim()
    await last.scrollIntoViewIfNeeded()
    // The page wakes up (LivePrice) a moment after its load.
    await expect(async () => {
      await sizes.first().click()
      await last.click()
      await expect(page.locator('.product-price .price-amount')).toHaveText(price, { timeout: 500 })
    }).toPass({ timeout: 20_000 })
    await expect(last.getByRole('radio')).toBeChecked()
    await expect(page.locator('.product-portions')).toContainText(((await last.getByRole('radio').getAttribute('data-portions')) || '').split(' ')[0])
    await expect(page.locator('.buybar-price .price-amount')).toHaveText(price)
    // The table with the price of a serving is one tap away.
    const table = page.locator('.product-sizes table.sizes')
    await expect(table).toBeHidden()
    await page.locator('.product-sizes summary').click()
    await expect(table).toBeVisible()
    // The neighbours on the menu.
    expect(await page.locator('.related-products a').count()).toBeGreaterThanOrEqual(3)
  })
})

test.describe('computer', () => {
  test.use({ viewport: COMPUTER })

  test('footer: the hours and the guides are open, without a button to press', async ({ page }) => {
    await page.goto(`${PUBLIC_URL}/`)
    await page.locator('.site-footer').scrollIntoViewIfNeeded()
    await expect(page.locator('.footer-hours table.hours').first()).toBeVisible()
    await expect(page.locator('.footer-explore a').first()).toBeVisible()
  })

  test('a product card shows its sentence under the mouse, over its own picture', async ({ page }) => {
    await page.goto(`${PUBLIC_URL}/gateaux/`)
    const card = page.locator('.product-card:has(.product-card-summary)').first()
    await card.scrollIntoViewIfNeeded()
    const sentence = card.locator('.product-card-summary')
    await expect(sentence).toHaveCSS('opacity', '0')
    await card.hover()
    await expect(sentence).toHaveCSS('opacity', '1')
    const [text, picture] = await Promise.all([sentence.boundingBox(), card.locator('.card-media').boundingBox()])
    expect(text.y).toBeGreaterThanOrEqual(picture.y - 6)
    expect(text.y + text.height).toBeLessThanOrEqual(picture.y + picture.height + 6)
  })
})

test.describe('less motion', () => {
  test.use({ viewport: PHONE, contextOptions: { reducedMotion: 'reduce' } })

  test('nothing moves, the cake and the week are drawn whole', async ({ page }) => {
    await page.goto(`${PUBLIC_URL}/`)
    await scrollThrough(page)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(await page.locator('.cake-build g[class^="cb-"]').evaluateAll((parts) => parts.filter((g) => Number(getComputedStyle(g).opacity) < 0.99).length)).toBe(0)
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.cake-band-grid')).position)).not.toBe('sticky')
  })
})
